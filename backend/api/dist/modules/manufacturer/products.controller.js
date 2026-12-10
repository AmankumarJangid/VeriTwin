"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProductSchema = exports.createProductSchema = void 0;
exports.createProduct = createProduct;
exports.listProducts = listProducts;
exports.getProduct = getProduct;
exports.updateProduct = updateProduct;
exports.deleteProduct = deleteProduct;
const zod_1 = require("zod");
const pool_1 = require("../../db/pool");
const errors_1 = require("../../utils/errors");
const pagination_1 = require("../../utils/pagination");
const cleanup_service_1 = require("./cleanup.service");
// ─── Zod Schemas ────────────────────────────────────────────────────────────
exports.createProductSchema = zod_1.z.object({
    sku: zod_1.z.string().min(1).max(64),
    name: zod_1.z.string().min(1).max(160),
    brand: zod_1.z.string().min(1).max(120),
    category: zod_1.z.enum(['WATCH', 'APPAREL', 'FOOTWEAR', 'ACCESSORY', 'OTHER']),
    mrp: zod_1.z.number().nonnegative(),
    currency: zod_1.z.string().length(3).default('INR'),
    material: zod_1.z.string().max(255).optional(),
    specs: zod_1.z.record(zod_1.z.unknown()).optional(),
    description: zod_1.z.string().optional(),
});
exports.updateProductSchema = zod_1.z.object({
    name: zod_1.z.string().min(1).max(160).optional(),
    mrp: zod_1.z.number().nonnegative().optional(),
    material: zod_1.z.string().max(255).optional(),
    specs: zod_1.z.record(zod_1.z.unknown()).optional(),
    description: zod_1.z.string().optional(),
});
// ─── Helpers ─────────────────────────────────────────────────────────────────
function mapProduct(row) {
    return {
        product_id: row.id,
        sku: row.sku,
        name: row.name,
        brand: row.brand,
        category: row.category,
        mrp: row.mrp,
        currency: row.currency,
        material: row.material,
        specs: row.specs,
        description: row.description,
        created_at: row.created_at,
    };
}
// ─── POST /api/manufacturer/products ─────────────────────────────────────────
async function createProduct(req, res, next) {
    try {
        const { sku, name, brand, category, mrp, currency, material, specs, description } = req.body;
        const manufacturerId = req.user.id;
        const result = await pool_1.pool.query(`INSERT INTO products (manufacturer_id, sku, name, brand, category, mrp, currency, material, specs, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`, [
            manufacturerId,
            sku,
            name,
            brand,
            category,
            mrp,
            currency,
            material ?? null,
            JSON.stringify(specs ?? {}),
            description ?? null,
        ]);
        res.status(201).json({ success: true, data: { product: mapProduct(result.rows[0]) } });
    }
    catch (err) {
        if (err instanceof Error && err.code === '23505') {
            return next((0, errors_1.conflict)('A product with this SKU already exists'));
        }
        next(err);
    }
}
// ─── GET /api/manufacturer/products ──────────────────────────────────────────
async function listProducts(req, res, next) {
    try {
        const manufacturerId = req.user.id;
        const { page, limit, offset } = (0, pagination_1.parsePagination)(req.query);
        const q = req.query.q;
        const category = req.query.category;
        const conditions = ['manufacturer_id = $1'];
        const params = [manufacturerId];
        let idx = 2;
        if (q) {
            conditions.push(`(name ILIKE $${idx} OR sku ILIKE $${idx})`);
            params.push(`%${q}%`);
            idx++;
        }
        if (category) {
            conditions.push(`category = $${idx}`);
            params.push(category);
            idx++;
        }
        const where = conditions.join(' AND ');
        const countResult = await pool_1.pool.query(`SELECT COUNT(*) AS count FROM products WHERE ${where}`, params);
        const total = parseInt(countResult.rows[0].count, 10);
        const dataResult = await pool_1.pool.query(`SELECT * FROM products WHERE ${where} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`, [...params, limit, offset]);
        res.json({
            success: true,
            data: { products: dataResult.rows.map(mapProduct) },
            meta: (0, pagination_1.buildMeta)(page, limit, total),
        });
    }
    catch (err) {
        next(err);
    }
}
// ─── GET /api/manufacturer/products/:productId ────────────────────────────────
async function getProduct(req, res, next) {
    try {
        const manufacturerId = req.user.id;
        const { productId } = req.params;
        const productResult = await pool_1.pool.query(`SELECT * FROM products WHERE id = $1 AND manufacturer_id = $2`, [productId, manufacturerId]);
        if (!productResult.rows.length) {
            return next((0, errors_1.notFound)('Product not found'));
        }
        const product = productResult.rows[0];
        const statsResult = await pool_1.pool.query(`SELECT
         COUNT(*) AS twins_total,
         COUNT(*) FILTER (WHERE status = 'SOLD') AS sold,
         COUNT(*) FILTER (WHERE status = 'IN_RETAIL') AS in_retail
       FROM digital_twins
       WHERE product_id = $1`, [productId]);
        const stats = statsResult.rows[0];
        res.json({
            success: true,
            data: {
                product: mapProduct(product),
                stats: {
                    twins_total: parseInt(stats.twins_total, 10),
                    sold: parseInt(stats.sold, 10),
                    in_retail: parseInt(stats.in_retail, 10),
                },
            },
        });
    }
    catch (err) {
        next(err);
    }
}
// ─── PATCH /api/manufacturer/products/:productId ──────────────────────────────
async function updateProduct(req, res, next) {
    try {
        const manufacturerId = req.user.id;
        const { productId } = req.params;
        const updates = req.body;
        // Fetch current product
        const productResult = await pool_1.pool.query(`SELECT * FROM products WHERE id = $1 AND manufacturer_id = $2`, [productId, manufacturerId]);
        if (!productResult.rows.length) {
            return next((0, errors_1.notFound)('Product not found'));
        }
        const before = productResult.rows[0];
        const setFields = ['updated_at = now()'];
        const setValues = [productId, manufacturerId];
        let idx = 3;
        if (updates.name !== undefined) {
            setFields.push(`name = $${idx++}`);
            setValues.push(updates.name);
        }
        if (updates.mrp !== undefined) {
            setFields.push(`mrp = $${idx++}`);
            setValues.push(updates.mrp);
        }
        if (updates.material !== undefined) {
            setFields.push(`material = $${idx++}`);
            setValues.push(updates.material);
        }
        if (updates.specs !== undefined) {
            setFields.push(`specs = $${idx++}`);
            setValues.push(JSON.stringify(updates.specs));
        }
        if (updates.description !== undefined) {
            setFields.push(`description = $${idx++}`);
            setValues.push(updates.description);
        }
        const client = await pool_1.pool.connect();
        try {
            await client.query('BEGIN');
            const afterResult = await client.query(`UPDATE products SET ${setFields.join(', ')} WHERE id = $1 AND manufacturer_id = $2 RETURNING *`, setValues);
            const after = afterResult.rows[0];
            await client.query(`INSERT INTO product_audit (product_id, changed_by, before, after) VALUES ($1,$2,$3,$4)`, [productId, manufacturerId, JSON.stringify(before), JSON.stringify(after)]);
            await client.query('COMMIT');
            res.json({ success: true, data: { product: mapProduct(after) } });
        }
        catch (err) {
            await client.query('ROLLBACK');
            throw err;
        }
        finally {
            client.release();
        }
    }
    catch (err) {
        next(err);
    }
}
// ─── DELETE /api/manufacturer/products/:productId ─────────────────────────────
async function deleteProduct(req, res, next) {
    const client = await pool_1.pool.connect();
    try {
        const manufacturerId = req.user.id;
        const { productId } = req.params;
        const productRes = await client.query(`SELECT id, sku FROM products WHERE id = $1 AND manufacturer_id = $2`, [productId, manufacturerId]);
        if (!productRes.rows.length) {
            return next((0, errors_1.notFound)('Product not found'));
        }
        const { sku } = productRes.rows[0];
        const batchesRes = await client.query(`SELECT id FROM batches WHERE product_id = $1`, [productId]);
        const twinsRes = await client.query(`SELECT id FROM digital_twins WHERE product_id = $1`, [productId]);
        const twinIds = twinsRes.rows.map((r) => r.id);
        const force = req.query.force === 'true';
        await (0, cleanup_service_1.assertDeletionAllowed)(client, twinIds, force);
        await client.query('BEGIN');
        const assets = await (0, cleanup_service_1.purgeTwinsInTx)(client, twinIds);
        await client.query(`DELETE FROM batches WHERE product_id = $1`, [productId]);
        await client.query(`DELETE FROM product_audit WHERE product_id = $1`, [productId]);
        await client.query(`DELETE FROM products WHERE id = $1 AND manufacturer_id = $2`, [
            productId,
            manufacturerId,
        ]);
        await client.query('COMMIT');
        await (0, cleanup_service_1.deleteOrphanedAssets)(assets);
        res.json({
            success: true,
            data: {
                deleted: true,
                product_id: productId,
                sku,
                deleted_batches: batchesRes.rows.length,
                deleted_twins: twinIds.length,
            },
        });
    }
    catch (err) {
        await client.query('ROLLBACK').catch(() => { });
        next(err);
    }
    finally {
        client.release();
    }
}
