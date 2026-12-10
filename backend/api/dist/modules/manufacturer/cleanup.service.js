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
exports.assertDeletionAllowed = assertDeletionAllowed;
exports.purgeTwinsInTx = purgeTwinsInTx;
exports.deleteOrphanedAssets = deleteOrphanedAssets;
const pool_1 = require("../../db/pool");
const storage = __importStar(require("../../services/storage"));
const errors_1 = require("../../utils/errors");
/**
 * Prevents accidental deletion of twins that have entered retail/consumer custody
 * unless the caller explicitly sets force=true.
 */
async function assertDeletionAllowed(client, twinIds, force) {
    if (force || twinIds.length === 0)
        return;
    const statusRes = await client.query(`SELECT status, COUNT(*) AS count
     FROM digital_twins
     WHERE id = ANY($1::uuid[])
       AND status IN ('IN_TRANSIT', 'IN_RETAIL', 'SOLD')
     GROUP BY status`, [twinIds]);
    if (statusRes.rows.length === 0)
        return;
    const breakdown = {};
    let circulatedCount = 0;
    for (const row of statusRes.rows) {
        const n = parseInt(row.count, 10);
        breakdown[row.status] = n;
        circulatedCount += n;
    }
    throw (0, errors_1.resourceInCirculation)(circulatedCount, breakdown);
}
function extractFilename(assetUrl) {
    if (!assetUrl)
        return null;
    const clean = assetUrl.split('?')[0];
    const parts = clean.split('/');
    const last = parts[parts.length - 1];
    return last || null;
}
/**
 * Deletes digital_twins and all dependent child rows (scan_logs, transfer_tokens,
 * lifecycle_events) inside an active DB transaction. Returns deleted asset refs
 * so orphaned files on disk can be removed after COMMIT.
 */
async function purgeTwinsInTx(client, twinIds) {
    if (twinIds.length === 0)
        return [];
    const assetRes = await client.query(`SELECT original_logo_url, watermarked_logo_url, fallback_qr_url
     FROM digital_twins
     WHERE id = ANY($1::uuid[])`, [twinIds]);
    // Scoped to this transaction only; append-only immutability remains enforced everywhere else.
    await client.query(`SET LOCAL veritwin.allow_cascade_purge = 'on'`);
    await client.query(`DELETE FROM scan_logs WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
    await client.query(`DELETE FROM transfer_tokens WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
    await client.query(`DELETE FROM lifecycle_events WHERE twin_id = ANY($1::uuid[])`, [twinIds]);
    await client.query(`DELETE FROM digital_twins WHERE id = ANY($1::uuid[])`, [twinIds]);
    return assetRes.rows;
}
/**
 * Removes watermarked/QR PNG files for deleted twins, plus original logo files
 * that are no longer referenced by any remaining twin.
 */
async function deleteOrphanedAssets(assets) {
    if (assets.length === 0)
        return;
    const originalUrls = new Set();
    for (const a of assets) {
        const wmFile = extractFilename(a.watermarked_logo_url);
        if (wmFile)
            storage.deleteFile('watermarked', wmFile);
        const qrFile = extractFilename(a.fallback_qr_url);
        if (qrFile)
            storage.deleteFile('qr', qrFile);
        if (a.original_logo_url)
            originalUrls.add(a.original_logo_url);
    }
    for (const origUrl of originalUrls) {
        try {
            const refCheck = await pool_1.pool.query(`SELECT 1 FROM digital_twins WHERE original_logo_url = $1 LIMIT 1`, [origUrl]);
            if (refCheck.rows.length === 0) {
                const origFile = extractFilename(origUrl);
                if (origFile)
                    storage.deleteFile('originals', origFile);
            }
        }
        catch {
            // Non-fatal file cleanup
        }
    }
}
