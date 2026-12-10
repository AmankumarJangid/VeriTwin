"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTwinsSchema = void 0;
exports.createTwins = createTwins;
exports.listTwins = listTwins;
exports.getTwinById = getTwinById;
exports.deleteTwin = deleteTwin;
const zod_1 = require("zod");
const uuid_1 = require("uuid");
const qrcode_1 = __importDefault(require("qrcode"));
const image_size_1 = __importDefault(require("image-size"));
const pool_1 = require("../../db/pool");
const errors_1 = require("../../utils/errors");
const pagination_1 = require("../../utils/pagination");
const serial = __importStar(require("../../services/serial"));
const qrSigner = __importStar(require("../../services/qrSigner"));
const imageService = __importStar(require("../../services/imageServiceClient"));
const storage = __importStar(require("../../services/storage"));
const eventLog = __importStar(require("../../services/eventLog"));
const twinView_1 = require("../../services/twinView");
const cleanup_service_1 = require("./cleanup.service");
exports.createTwinsSchema = zod_1.z.object({
    product_id: zod_1.z.string().uuid(),
    batch_id: zod_1.z.string().uuid(),
    quantity: zod_1.z
        .union([zod_1.z.string(), zod_1.z.number()])
        .transform((val) => Number(val))
        .pipe(zod_1.z.number().int().min(1).max(25))
        .default(1),
});
async function createTwins(req, res, next) {
    const writtenFiles = [];
    const client = await pool_1.pool.connect();
    try {
        if (!req.file) {
            throw (0, errors_1.validationError)([{ field: 'logo', message: 'Logo file is required' }]);
        }
        const parseResult = exports.createTwinsSchema.safeParse(req.body);
        if (!parseResult.success) {
            throw (0, errors_1.validationError)(parseResult.error.errors.map((e) => ({
                field: e.path.join('.'),
                message: e.message,
            })));
        }
        const { product_id, batch_id, quantity } = parseResult.data;
        const manufacturerId = req.user.id;
        // Validate logo dimensions (min 512x512)
        try {
            const dimensions = (0, image_size_1.default)(req.file.buffer);
            if (!dimensions.width ||
                !dimensions.height ||
                dimensions.width < 512 ||
                dimensions.height < 512) {
                throw (0, errors_1.validationError)([
                    {
                        field: 'logo',
                        message: 'Logo dimensions must be at least 512x512 pixels',
                    },
                ]);
            }
        }
        catch (err) {
            if (err instanceof errors_1.AppError)
                throw err;
            throw (0, errors_1.validationError)([
                { field: 'logo', message: 'Invalid image format or cannot read dimensions' },
            ]);
        }
        // Verify product belongs to manufacturer
        const productRes = await client.query(`SELECT id, category FROM products WHERE id = $1 AND manufacturer_id = $2`, [product_id, manufacturerId]);
        if (!productRes.rows.length) {
            throw (0, errors_1.notFound)('Product not found or not owned by manufacturer');
        }
        const productCategory = productRes.rows[0].category;
        // Verify batch belongs to product
        const batchRes = await client.query(`SELECT id FROM batches WHERE id = $1 AND product_id = $2`, [batch_id, product_id]);
        if (!batchRes.rows.length) {
            throw (0, errors_1.notFound)('Batch not found or does not belong to the product');
        }
        // Save original logo once
        const originalLogoFilename = `${(0, uuid_1.v4)()}.png`;
        storage.saveFile('originals', originalLogoFilename, req.file.buffer);
        writtenFiles.push({ dir: 'originals', filename: originalLogoFilename });
        const originalLogoUrl = storage.buildUrl('originals', originalLogoFilename);
        const year = new Date().getFullYear();
        const createdTwins = [];
        await client.query('BEGIN');
        for (let i = 0; i < quantity; i++) {
            const twinId = (0, uuid_1.v4)();
            const twinCode = serial.generateTwinCode();
            // Get next serial number sequence
            const seqRes = await client.query(`SELECT nextval('twin_serial_seq')`);
            const seq = parseInt(seqRes.rows[0].nextval, 10);
            const serialNumber = serial.generateSerialNumber(productCategory, year, seq);
            // Watermark image
            let watermarkedBuffer;
            try {
                const reqId = req.id;
                watermarkedBuffer = await imageService.encode(req.file.buffer, twinCode, reqId);
            }
            catch (encodeErr) {
                throw (0, errors_1.imageServiceUnavailable)('Image watermarking service failed or unavailable');
            }
            const assetFilename = `${twinId}.png`;
            storage.saveFile('watermarked', assetFilename, watermarkedBuffer);
            writtenFiles.push({ dir: 'watermarked', filename: assetFilename });
            const watermarkedLogoUrl = storage.buildUrl('watermarked', assetFilename);
            // Generate fallback QR
            const qrPayload = qrSigner.sign(twinId);
            const qrBuffer = await qrcode_1.default.toBuffer(qrPayload, {
                errorCorrectionLevel: 'M',
                type: 'png',
                margin: 2,
                width: 512,
            });
            storage.saveFile('qr', assetFilename, qrBuffer);
            writtenFiles.push({ dir: 'qr', filename: assetFilename });
            const fallbackQrUrl = storage.buildUrl('qr', assetFilename);
            // Insert twin
            const insertRes = await client.query(`INSERT INTO digital_twins (
          id, twin_code, serial_number, product_id, batch_id, status,
          original_logo_url, watermarked_logo_url, fallback_qr_payload, fallback_qr_url,
          created_by
        ) VALUES ($1,$2,$3,$4,$5,'MANUFACTURED',$6,$7,$8,$9,$10)
        RETURNING *`, [
                twinId,
                twinCode,
                serialNumber,
                product_id,
                batch_id,
                originalLogoUrl,
                watermarkedLogoUrl,
                qrPayload,
                fallbackQrUrl,
                manufacturerId,
            ]);
            const twinRow = insertRes.rows[0];
            // Append MANUFACTURED genesis lifecycle event
            await eventLog.append(client, {
                twinId,
                eventType: 'MANUFACTURED',
                actorId: manufacturerId,
                actorRole: 'MANUFACTURER',
                fromStatus: null,
                toStatus: 'MANUFACTURED',
                fromOwnerId: null,
                toOwnerId: null,
                notes: 'Twin created at factory',
                metadata: {
                    batch_id,
                    product_id,
                    serial_number: serialNumber,
                },
            });
            createdTwins.push({
                twin_id: twinRow.id,
                serial_number: twinRow.serial_number,
                twin_code: twinRow.twin_code,
                status: twinRow.status,
                watermarked_logo_url: twinRow.watermarked_logo_url,
                fallback_qr_url: twinRow.fallback_qr_url,
                fallback_qr_payload: twinRow.fallback_qr_payload,
                created_at: new Date(twinRow.created_at).toISOString(),
            });
        }
        await client.query('COMMIT');
        res.status(201).json({
            success: true,
            data: {
                count: createdTwins.length,
                twins: createdTwins,
            },
        });
    }
    catch (error) {
        await client.query('ROLLBACK');
        // Cleanup any files written during this request
        for (const f of writtenFiles) {
            storage.deleteFile(f.dir, f.filename);
        }
        next(error);
    }
    finally {
        client.release();
    }
}
async function listTwins(req, res, next) {
    try {
        const { page, limit, offset } = (0, pagination_1.parsePagination)(req.query);
        const { status, product_id, batch_id, q } = req.query;
        const manufacturerId = req.user.id;
        const conditions = ['p.manufacturer_id = $1'];
        const values = [manufacturerId];
        let idx = 2;
        if (status) {
            conditions.push(`t.status = $${idx++}`);
            values.push(status);
        }
        if (product_id) {
            conditions.push(`t.product_id = $${idx++}`);
            values.push(product_id);
        }
        if (batch_id) {
            conditions.push(`t.batch_id = $${idx++}`);
            values.push(batch_id);
        }
        if (q) {
            conditions.push(`t.serial_number ILIKE $${idx++}`);
            values.push(`%${q}%`);
        }
        const whereClause = conditions.join(' AND ');
        const countRes = await pool_1.pool.query(`SELECT COUNT(*) FROM digital_twins t
       JOIN products p ON t.product_id = p.id
       WHERE ${whereClause}`, values);
        const total = parseInt(countRes.rows[0].count, 10);
        const query = `
      SELECT
        t.id AS twin_id,
        t.serial_number,
        t.status,
        p.name AS product_name,
        p.sku AS product_sku,
        b.batch_no,
        ret.organization_name AS current_retailer_name,
        own.full_name AS owner_name,
        t.created_at
      FROM digital_twins t
      JOIN products p ON t.product_id = p.id
      JOIN batches b ON t.batch_id = b.id
      LEFT JOIN users ret ON t.current_retailer_id = ret.id
      LEFT JOIN users own ON t.current_owner_id = own.id
      WHERE ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
        values.push(limit, offset);
        const result = await pool_1.pool.query(query, values);
        const formattedTwins = result.rows.map((row) => ({
            twin_id: row.twin_id,
            serial_number: row.serial_number,
            status: row.status,
            product: {
                name: row.product_name,
                sku: row.product_sku,
            },
            batch_no: row.batch_no,
            current_retailer_name: row.current_retailer_name ?? null,
            owner_name: row.owner_name ?? null,
            created_at: new Date(row.created_at).toISOString(),
        }));
        res.json({
            success: true,
            data: { twins: formattedTwins },
            meta: (0, pagination_1.buildMeta)(page, limit, total),
        });
    }
    catch (error) {
        next(error);
    }
}
async function getTwinById(req, res, next) {
    try {
        const { twinId } = req.params;
        const manufacturerId = req.user.id;
        // Fetch twin + product + batch + retailer + owner
        const twinRes = await pool_1.pool.query(`SELECT
        t.*,
        p.sku AS product_sku, p.name AS product_name, p.brand AS product_brand,
        p.category AS product_category, p.mrp AS product_mrp, p.currency AS product_currency,
        p.material AS product_material, p.specs AS product_specs, p.manufacturer_id,
        b.batch_no, b.manufactured_on AS batch_manufactured_on, b.factory_location AS batch_factory_location,
        ret.organization_name AS current_retailer_org,
        own.full_name AS current_owner_name
       FROM digital_twins t
       JOIN products p ON t.product_id = p.id
       JOIN batches b ON t.batch_id = b.id
       LEFT JOIN users ret ON t.current_retailer_id = ret.id
       LEFT JOIN users own ON t.current_owner_id = own.id
       WHERE t.id = $1 AND p.manufacturer_id = $2`, [twinId, manufacturerId]);
        if (!twinRes.rows.length) {
            throw (0, errors_1.notFound)('Digital twin not found');
        }
        const row = twinRes.rows[0];
        // Fetch lifecycle events with actor info
        const eventsRes = await pool_1.pool.query(`SELECT
        e.*,
        u.full_name AS actor_name,
        u.organization_name AS actor_org
       FROM lifecycle_events e
       LEFT JOIN users u ON e.actor_id = u.id
       WHERE e.twin_id = $1
       ORDER BY e.id ASC`, [twinId]);
        const rawTwin = {
            id: row.id,
            twin_code: row.twin_code,
            serial_number: row.serial_number,
            product_id: row.product_id,
            batch_id: row.batch_id,
            status: row.status,
            current_retailer_id: row.current_retailer_id,
            current_owner_id: row.current_owner_id,
            claimed_at: row.claimed_at,
            original_logo_url: row.original_logo_url,
            watermarked_logo_url: row.watermarked_logo_url,
            fallback_qr_payload: row.fallback_qr_payload,
            fallback_qr_url: row.fallback_qr_url,
            created_by: row.created_by,
            created_at: row.created_at,
            updated_at: row.updated_at,
            product: {
                id: row.product_id,
                sku: row.product_sku,
                name: row.product_name,
                brand: row.product_brand,
                category: row.product_category,
                mrp: row.product_mrp,
                currency: row.product_currency,
                material: row.product_material,
                specs: row.product_specs,
            },
            batch: {
                id: row.batch_id,
                batch_no: row.batch_no,
                manufactured_on: row.batch_manufactured_on,
                factory_location: row.batch_factory_location,
            },
            current_retailer_org: row.current_retailer_org,
            current_owner_name: row.current_owner_name,
        };
        const twinView = (0, twinView_1.buildTwinView)(rawTwin, eventsRes.rows, req.user.role, req.user.id);
        res.json({
            success: true,
            data: {
                twin: twinView,
                assets: {
                    watermarked_logo_url: row.watermarked_logo_url,
                    fallback_qr_url: row.fallback_qr_url,
                    fallback_qr_payload: row.fallback_qr_payload,
                },
            },
        });
    }
    catch (error) {
        next(error);
    }
}
async function deleteTwin(req, res, next) {
    const client = await pool_1.pool.connect();
    try {
        const { twinId } = req.params;
        const manufacturerId = req.user.id;
        const twinCheck = await client.query(`SELECT t.id, t.serial_number
       FROM digital_twins t
       JOIN products p ON t.product_id = p.id
       WHERE t.id = $1 AND p.manufacturer_id = $2`, [twinId, manufacturerId]);
        if (!twinCheck.rows.length) {
            throw (0, errors_1.notFound)('Digital twin not found');
        }
        const { serial_number } = twinCheck.rows[0];
        const force = req.query.force === 'true';
        await (0, cleanup_service_1.assertDeletionAllowed)(client, [twinId], force);
        await client.query('BEGIN');
        const assets = await (0, cleanup_service_1.purgeTwinsInTx)(client, [twinId]);
        await client.query('COMMIT');
        await (0, cleanup_service_1.deleteOrphanedAssets)(assets);
        res.json({
            success: true,
            data: {
                deleted: true,
                twin_id: twinId,
                serial_number,
            },
        });
    }
    catch (error) {
        await client.query('ROLLBACK').catch(() => { });
        next(error);
    }
    finally {
        client.release();
    }
}
