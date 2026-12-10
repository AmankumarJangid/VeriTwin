"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBatchSchema = void 0;
exports.createBatch = createBatch;
exports.listBatches = listBatches;
exports.deleteBatch = deleteBatch;
const zod_1 = require("zod");
const pool_1 = require("../../db/pool");
const errors_1 = require("../../utils/errors");
const pagination_1 = require("../../utils/pagination");
const cleanup_service_1 = require("./cleanup.service");
// ─── Zod Schemas ─────────────────────────────────────────────────────────────
exports.createBatchSchema = zod_1.z.object({
    product_id: zod_1.z.string().uuid(),
    batch_no: zod_1.z.string().min(1).max(64),
    planned_quantity: zod_1.z.number().int().positive(),
    manufactured_on: zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be a date string YYYY-MM-DD'),
    factory_location: zod_1.z.string().max(160).optional(),
    notes: zod_1.z.string().optional(),
});
// ─── Helpers ──────────────────────────────────────────────────────────────────
function mapBatch(row) {
    return {
        batch_id: row.id,
        batch_no: row.batch_no,
        product_id: row.product_id,
        planned_quantity: row.planned_quantity,
        manufactured_on: row.manufactured_on,
        factory_location: row.factory_location,
        notes: row.notes,
        created_at: row.created_at,
    };
}
// ─── POST /api/manufacturer/batches ──────────────────────────────────────────
async function createBatch(req, res, next) {
    try {
        const manufacturerId = req.user.id;
        const { product_id, batch_no, planned_quantity, manufactured_on, factory_location, notes } = req.body;
        // Verify product belongs to this manufacturer
        const productResult = await pool_1.pool.query(`SELECT id FROM products WHERE id = $1 AND manufacturer_id = $2`, [product_id, manufacturerId]);
        if (!productResult.rows.length) {
            return next((0, errors_1.notFound)('Product not found or does not belong to you'));
        }
        const result = await pool_1.pool.query(`INSERT INTO batches (product_id, batch_no, planned_quantity, manufactured_on, factory_location, notes)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`, [product_id, batch_no, planned_quantity, manufactured_on, factory_location ?? null, notes ?? null]);
        res.status(201).json({ success: true, data: { batch: mapBatch(result.rows[0]) } });
    }
    catch (err) {
        if (err instanceof Error && err.code === '23505') {
            return next((0, errors_1.conflict)('A batch with this batch_no already exists'));
        }
        next(err);
    }
}
// ─── GET /api/manufacturer/batches ───────────────────────────────────────────
async function listBatches(req, res, next) {
    try {
        const manufacturerId = req.user.id;
        const { page, limit, offset } = (0, pagination_1.parsePagination)(req.query);
        const productId = req.query.product_id;
        // If product_id filter is provided, verify it belongs to this manufacturer
        if (productId) {
            const productResult = await pool_1.pool.query(`SELECT id FROM products WHERE id = $1 AND manufacturer_id = $2`, [productId, manufacturerId]);
            if (!productResult.rows.length) {
                return next((0, errors_1.notFound)('Product not found or does not belong to you'));
            }
        }
        const conditions = ['p.manufacturer_id = $1'];
        const params = [manufacturerId];
        let idx = 2;
        if (productId) {
            conditions.push(`b.product_id = $${idx}`);
            params.push(productId);
            idx++;
        }
        const where = conditions.join(' AND ');
        const countResult = await pool_1.pool.query(`SELECT COUNT(*) AS count
       FROM batches b
       JOIN products p ON p.id = b.product_id
       WHERE ${where}`, params);
        const total = parseInt(countResult.rows[0].count, 10);
        const dataResult = await pool_1.pool.query(`SELECT b.*, COUNT(dt.id) AS twins_count
       FROM batches b
       JOIN products p ON p.id = b.product_id
       LEFT JOIN digital_twins dt ON dt.batch_id = b.id
       WHERE ${where}
       GROUP BY b.id
       ORDER BY b.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`, [...params, limit, offset]);
        const batches = dataResult.rows.map((row) => ({
            ...mapBatch(row),
            twins_count: parseInt(String(row.twins_count), 10),
        }));
        res.json({
            success: true,
            data: { batches },
            meta: (0, pagination_1.buildMeta)(page, limit, total),
        });
    }
    catch (err) {
        next(err);
    }
}
// ─── DELETE /api/manufacturer/batches/:batchId ───────────────────────────────
async function deleteBatch(req, res, next) {
    const client = await pool_1.pool.connect();
    try {
        const manufacturerId = req.user.id;
        const { batchId } = req.params;
        const batchRes = await client.query(`SELECT b.id, b.batch_no
       FROM batches b
       JOIN products p ON p.id = b.product_id
       WHERE b.id = $1 AND p.manufacturer_id = $2`, [batchId, manufacturerId]);
        if (!batchRes.rows.length) {
            return next((0, errors_1.notFound)('Batch not found or does not belong to you'));
        }
        const { batch_no } = batchRes.rows[0];
        const twinsRes = await client.query(`SELECT id FROM digital_twins WHERE batch_id = $1`, [batchId]);
        const twinIds = twinsRes.rows.map((r) => r.id);
        const force = req.query.force === 'true';
        await (0, cleanup_service_1.assertDeletionAllowed)(client, twinIds, force);
        await client.query('BEGIN');
        const assets = await (0, cleanup_service_1.purgeTwinsInTx)(client, twinIds);
        await client.query(`DELETE FROM batches WHERE id = $1`, [batchId]);
        await client.query('COMMIT');
        await (0, cleanup_service_1.deleteOrphanedAssets)(assets);
        res.json({
            success: true,
            data: {
                deleted: true,
                batch_id: batchId,
                batch_no,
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
