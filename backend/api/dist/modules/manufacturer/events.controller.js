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
exports.batchEventSchema = exports.twinEventSchema = void 0;
exports.createTwinEvent = createTwinEvent;
exports.createBatchEvents = createBatchEvents;
const zod_1 = require("zod");
const pool_1 = require("../../db/pool");
const errors_1 = require("../../utils/errors");
const stateMachine = __importStar(require("../../services/twinStateMachine"));
const twinView_1 = require("../../services/twinView");
exports.twinEventSchema = zod_1.z.object({
    event_type: zod_1.z.enum(['QA_PASSED', 'DISPATCHED_TO_RETAIL']),
    notes: zod_1.z.string().optional(),
    metadata: zod_1.z.record(zod_1.z.unknown()).optional(),
});
exports.batchEventSchema = zod_1.z.object({
    event_type: zod_1.z.enum(['QA_PASSED', 'DISPATCHED_TO_RETAIL']),
    notes: zod_1.z.string().optional(),
    retailer_id: zod_1.z.string().uuid().optional(),
});
async function createTwinEvent(req, res, next) {
    const client = await pool_1.pool.connect();
    try {
        const { twinId } = req.params;
        const { event_type, notes, metadata = {} } = req.body;
        const manufacturerId = req.user.id;
        // Verify twin belongs to this manufacturer
        const twinCheck = await client.query(`SELECT t.id, t.status FROM digital_twins t
       JOIN products p ON t.product_id = p.id
       WHERE t.id = $1 AND p.manufacturer_id = $2`, [twinId, manufacturerId]);
        if (!twinCheck.rows.length) {
            throw (0, errors_1.notFound)('Digital twin not found or not owned by manufacturer');
        }
        let retailerId = null;
        if (event_type === 'DISPATCHED_TO_RETAIL') {
            const rid = metadata.retailer_id;
            if (!rid) {
                throw (0, errors_1.validationError)([
                    {
                        field: 'metadata.retailer_id',
                        message: 'retailer_id is required for DISPATCHED_TO_RETAIL',
                    },
                ]);
            }
            // Check retailer exists and has role RETAILER
            const retCheck = await client.query(`SELECT id, organization_name FROM users WHERE id = $1 AND role = 'RETAILER'`, [rid]);
            if (!retCheck.rows.length) {
                throw (0, errors_1.notFound)('Retailer not found or not valid RETAILER role');
            }
            retailerId = rid;
        }
        await client.query('BEGIN');
        const createdEventRow = await stateMachine.applyEvent(client, twinId, event_type, { id: manufacturerId, role: 'MANUFACTURER' }, {
            notes: notes ?? null,
            metadata,
            currentRetailerId: retailerId,
        });
        // Fetch actor info for building TimelineEvent
        const actorRes = await client.query(`SELECT organization_name, full_name FROM users WHERE id = $1`, [manufacturerId]);
        const actor = actorRes.rows[0];
        await client.query('COMMIT');
        const rawEvent = {
            ...createdEventRow,
            actor_org: actor?.organization_name,
            actor_name: actor?.full_name,
        };
        const timelineEvent = (0, twinView_1.buildTimelineEvent)(rawEvent, req.user.role);
        const newStatus = event_type === 'QA_PASSED' ? 'QA_PASSED' : 'IN_TRANSIT';
        res.status(201).json({
            success: true,
            data: {
                event: timelineEvent,
                twin_status: newStatus,
            },
        });
    }
    catch (error) {
        await client.query('ROLLBACK');
        next(error);
    }
    finally {
        client.release();
    }
}
async function createBatchEvents(req, res, next) {
    const client = await pool_1.pool.connect();
    try {
        const { batchId } = req.params;
        const { event_type, notes, retailer_id } = req.body;
        const manufacturerId = req.user.id;
        // Verify batch belongs to manufacturer
        const batchCheck = await client.query(`SELECT b.id FROM batches b
       JOIN products p ON b.product_id = p.id
       WHERE b.id = $1 AND p.manufacturer_id = $2`, [batchId, manufacturerId]);
        if (!batchCheck.rows.length) {
            throw (0, errors_1.notFound)('Batch not found or not owned by manufacturer');
        }
        if (event_type === 'DISPATCHED_TO_RETAIL') {
            if (!retailer_id) {
                throw (0, errors_1.validationError)([
                    {
                        field: 'retailer_id',
                        message: 'retailer_id is required for DISPATCHED_TO_RETAIL',
                    },
                ]);
            }
            const retCheck = await client.query(`SELECT id FROM users WHERE id = $1 AND role = 'RETAILER'`, [retailer_id]);
            if (!retCheck.rows.length) {
                throw (0, errors_1.notFound)('Retailer not found or not valid RETAILER role');
            }
        }
        const expectedFromStatus = event_type === 'QA_PASSED' ? 'MANUFACTURED' : 'QA_PASSED';
        // Fetch all twins in batch
        const twinsRes = await client.query(`SELECT id, status FROM digital_twins WHERE batch_id = $1 ORDER BY serial_number ASC`, [batchId]);
        let updated = 0;
        const skipped = [];
        const actor = { id: manufacturerId, role: 'MANUFACTURER' };
        const metadata = retailer_id ? { retailer_id } : {};
        for (const twin of twinsRes.rows) {
            if (twin.status !== expectedFromStatus) {
                skipped.push({
                    twin_id: twin.id,
                    reason: 'INVALID_STATE_TRANSITION',
                    current_status: twin.status,
                });
                continue;
            }
            await client.query('BEGIN');
            try {
                await stateMachine.applyEvent(client, twin.id, event_type, actor, {
                    notes,
                    metadata,
                    currentRetailerId: retailer_id ?? null,
                });
                await client.query('COMMIT');
                updated++;
            }
            catch (err) {
                await client.query('ROLLBACK');
                skipped.push({
                    twin_id: twin.id,
                    reason: 'UPDATE_FAILED',
                    current_status: twin.status,
                });
            }
        }
        res.json({
            success: true,
            data: {
                updated,
                skipped,
            },
        });
    }
    catch (error) {
        next(error);
    }
    finally {
        client.release();
    }
}
