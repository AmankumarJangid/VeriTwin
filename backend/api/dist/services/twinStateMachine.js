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
exports.applyEvent = applyEvent;
const eventLog = __importStar(require("./eventLog"));
const errors_1 = require("../utils/errors");
const TRANSITIONS = {
    MANUFACTURED: {
        fromStatus: [],
        toStatus: 'MANUFACTURED',
        allowedRoles: ['MANUFACTURER'],
    },
    QA_PASSED: {
        fromStatus: ['MANUFACTURED'],
        toStatus: 'QA_PASSED',
        allowedRoles: ['MANUFACTURER'],
    },
    DISPATCHED_TO_RETAIL: {
        fromStatus: ['QA_PASSED'],
        toStatus: 'IN_TRANSIT',
        allowedRoles: ['MANUFACTURER'],
    },
    RECEIVED_AT_RETAIL: {
        fromStatus: ['IN_TRANSIT'],
        toStatus: 'IN_RETAIL',
        allowedRoles: ['RETAILER'],
    },
    INSPECTED: {
        fromStatus: ['IN_RETAIL'],
        toStatus: 'IN_RETAIL',
        allowedRoles: ['RETAILER'],
    },
    FIRST_SALE: {
        fromStatus: ['IN_RETAIL'],
        toStatus: 'SOLD',
        allowedRoles: ['RETAILER', 'CONSUMER'],
    },
    RESOLD: {
        fromStatus: ['SOLD'],
        toStatus: 'SOLD',
        allowedRoles: ['CONSUMER'],
    },
};
async function applyEvent(client, twinId, eventType, actor, payload = {}) {
    // Lock the twin row
    const twinResult = await client.query(`SELECT id, status, current_owner_id, current_retailer_id FROM digital_twins WHERE id = $1 FOR UPDATE`, [twinId]);
    if (!twinResult.rows.length) {
        throw new Error(`Twin not found: ${twinId}`);
    }
    const twin = twinResult.rows[0];
    const rule = TRANSITIONS[eventType];
    if (!rule) {
        throw new Error(`Unknown event type: ${eventType}`);
    }
    // Validate role
    if (!rule.allowedRoles.includes(actor.role)) {
        throw (0, errors_1.forbidden)(`Role '${actor.role}' cannot perform event '${eventType}'`);
    }
    // Validate current status (empty fromStatus means genesis only)
    if (rule.fromStatus.length > 0 && !rule.fromStatus.includes(twin.status)) {
        throw (0, errors_1.invalidStateTransition)(twin.status, rule.fromStatus);
    }
    const fromStatus = twin.status;
    const toStatus = rule.toStatus;
    const fromOwnerId = twin.current_owner_id;
    const toOwnerId = payload.toOwnerId ?? twin.current_owner_id;
    // Update twin columns
    const updateFields = ['status = $2', 'updated_at = now()'];
    const updateValues = [twinId, toStatus];
    let paramIdx = 3;
    if (payload.currentRetailerId !== undefined) {
        updateFields.push(`current_retailer_id = $${paramIdx++}`);
        updateValues.push(payload.currentRetailerId);
    }
    if (payload.toOwnerId !== undefined) {
        updateFields.push(`current_owner_id = $${paramIdx++}`);
        updateValues.push(payload.toOwnerId);
        if (toStatus === 'SOLD' && fromStatus !== 'SOLD') {
            updateFields.push(`claimed_at = $${paramIdx++}`);
            updateValues.push(new Date().toISOString());
        }
    }
    await client.query(`UPDATE digital_twins SET ${updateFields.join(', ')} WHERE id = $1`, updateValues);
    // Append lifecycle event
    const createdEvent = await eventLog.append(client, {
        twinId,
        eventType,
        actorId: actor.id,
        actorRole: actor.role,
        fromStatus,
        toStatus,
        fromOwnerId,
        toOwnerId: typeof toOwnerId === 'string' ? toOwnerId : null,
        notes: payload.notes,
        metadata: payload.metadata ?? {},
    });
    return createdEvent;
}
