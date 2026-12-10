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
Object.defineProperty(exports, "__esModule", { value: true });
exports.scanQrSchema = void 0;
exports.scanLogo = scanLogo;
exports.scanQr = scanQr;
exports.getTwin = getTwin;
const zod_1 = require("zod");
const uuid_1 = require("uuid");
const pool_1 = require("../../db/pool");
const env_1 = require("../../config/env");
const errors_1 = require("../../utils/errors");
const imageServiceClient = __importStar(require("../../services/imageServiceClient"));
const qrSigner = __importStar(require("../../services/qrSigner"));
const verdict_1 = require("./verdict");
const twinView_1 = require("../../services/twinView");
exports.scanQrSchema = zod_1.z.object({
    qr_payload: zod_1.z.string().min(1),
});
async function scanLogo(req, res, next) {
    try {
        if (!req.file) {
            throw (0, errors_1.validationError)([{ field: 'image', message: 'Image file is required' }]);
        }
        const mockTwinCode = req.header('x-mock-twin-code') || req.query.mock_twin_code;
        // Call Python image service decode
        const reqId = req.id;
        const decodeResult = await imageServiceClient.decode(req.file.buffer, mockTwinCode, reqId);
        const confidence = decodeResult.confidence ?? 0;
        const threshold = env_1.env.WM_CONFIDENCE_THRESHOLD;
        // Check if confidence falls below threshold or not decoded
        if (!decodeResult.decoded || confidence < threshold) {
            const scanId = (0, uuid_1.v4)();
            await pool_1.pool.query(`INSERT INTO scan_logs (id, twin_id, scanned_by, scanner_role, method, verdict, confidence, decoded_code, reason, ip)
         VALUES ($1, NULL, $2, $3, 'WATERMARK', 'LOW_CONFIDENCE', $4, $5, 'LOW_CONFIDENCE', $6)`, [
                scanId,
                req.user.id,
                req.user.role,
                confidence,
                decodeResult.twin_code ?? null,
                req.ip,
            ]);
            throw (0, errors_1.watermarkLowConfidence)({
                confidence,
                threshold,
                fallback_required: true,
                suggested_action: 'SWITCH_TO_QR',
                scan_id: scanId,
            });
        }
        const evaluation = await (0, verdict_1.evaluateAndLog)({
            twinCode: decodeResult.twin_code,
            caller: req.user,
            method: 'WATERMARK',
            confidence,
            ip: req.ip,
        });
        res.json({
            success: true,
            data: evaluation,
        });
    }
    catch (error) {
        next(error);
    }
}
async function scanQr(req, res, next) {
    try {
        const parseRes = exports.scanQrSchema.safeParse(req.body);
        if (!parseRes.success) {
            throw (0, errors_1.validationError)(parseRes.error.errors.map((e) => ({
                field: e.path.join('.'),
                message: e.message,
            })));
        }
        const { qr_payload } = parseRes.data;
        // A transfer QR scanned in product verify mode -> hint TRANSFER_QR
        if (qr_payload.startsWith('VTX1.')) {
            throw (0, errors_1.invalidQrFormat)({ hint: 'TRANSFER_QR' });
        }
        if (!qr_payload.startsWith('VT1.')) {
            throw (0, errors_1.invalidQrFormat)();
        }
        const verification = qrSigner.verify(qr_payload);
        let evaluation;
        if (!verification.valid) {
            evaluation = await (0, verdict_1.evaluateAndLog)({
                caller: req.user,
                method: 'QR',
                confidence: 1.0,
                reason: 'INVALID_SIGNATURE',
                ip: req.ip,
            });
        }
        else {
            evaluation = await (0, verdict_1.evaluateAndLog)({
                twinId: verification.twinId,
                caller: req.user,
                method: 'QR',
                confidence: 1.0,
                ip: req.ip,
            });
        }
        res.json({
            success: true,
            data: evaluation,
        });
    }
    catch (error) {
        next(error);
    }
}
async function getTwin(req, res, next) {
    try {
        const { twinId } = req.params;
        const caller = req.user;
        const twinRes = await pool_1.pool.query(`SELECT
        t.*,
        p.sku AS product_sku, p.name AS product_name, p.brand AS product_brand,
        p.category AS product_category, p.mrp AS product_mrp, p.currency AS product_currency,
        p.material AS product_material, p.specs AS product_specs,
        b.batch_no, b.manufactured_on AS batch_manufactured_on, b.factory_location AS batch_factory_location,
        ret.organization_name AS current_retailer_org,
        own.full_name AS current_owner_name
       FROM digital_twins t
       JOIN products p ON t.product_id = p.id
       JOIN batches b ON t.batch_id = b.id
       LEFT JOIN users ret ON t.current_retailer_id = ret.id
       LEFT JOIN users own ON t.current_owner_id = own.id
       WHERE t.id = $1`, [twinId]);
        if (!twinRes.rows.length) {
            throw (0, errors_1.notFound)('Digital twin not found');
        }
        const row = twinRes.rows[0];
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
        const isOwner = rawTwin.current_owner_id === caller.id;
        const isSold = rawTwin.status === 'SOLD';
        const isManufacturer = caller.role === 'MANUFACTURER';
        if (isSold && !isOwner && !isManufacturer) {
            return void res.json({
                success: true,
                data: {
                    twin: (0, twinView_1.buildLimitedView)(rawTwin),
                    role_view: 'LIMITED',
                    allowed_actions: [],
                },
            });
        }
        const eventsRes = await pool_1.pool.query(`SELECT
        e.*,
        u.full_name AS actor_name,
        u.organization_name AS actor_org
       FROM lifecycle_events e
       LEFT JOIN users u ON e.actor_id = u.id
       WHERE e.twin_id = $1
       ORDER BY e.id ASC`, [rawTwin.id]);
        const twinView = (0, twinView_1.buildTwinView)(rawTwin, eventsRes.rows, caller.role, caller.id);
        const allowedActions = (0, twinView_1.computeAllowedActions)(rawTwin, caller.role, caller.id);
        res.json({
            success: true,
            data: {
                twin: twinView,
                role_view: 'FULL',
                allowed_actions: allowedActions,
            },
        });
    }
    catch (error) {
        next(error);
    }
}
