"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTransferToken = createTransferToken;
exports.findPendingToken = findPendingToken;
exports.claimTransferToken = claimTransferToken;
exports.expireStaleTokens = expireStaleTokens;
exports.cancelTransferToken = cancelTransferToken;
const crypto_1 = __importDefault(require("crypto"));
const pool_1 = require("../db/pool");
const env_1 = require("../config/env");
async function createTransferToken(twinId, sellerId) {
    const rawToken = crypto_1.default.randomBytes(32).toString('hex');
    const tokenHash = crypto_1.default.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + env_1.env.TRANSFER_TTL_SECONDS * 1000);
    await pool_1.pool.query(`INSERT INTO transfer_tokens (twin_id, seller_id, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`, [twinId, sellerId, tokenHash, expiresAt.toISOString()]);
    return rawToken;
}
async function findPendingToken(rawToken) {
    const tokenHash = crypto_1.default.createHash('sha256').update(rawToken).digest('hex');
    const result = await pool_1.pool.query(`SELECT * FROM transfer_tokens WHERE token_hash = $1 AND status = 'PENDING'`, [tokenHash]);
    return result.rows[0] ?? null;
}
async function claimTransferToken(tokenId, buyerId) {
    await pool_1.pool.query(`UPDATE transfer_tokens
     SET status = 'CLAIMED', buyer_id = $2, claimed_at = now()
     WHERE id = $1`, [tokenId, buyerId]);
}
async function expireStaleTokens() {
    await pool_1.pool.query(`UPDATE transfer_tokens
     SET status = 'EXPIRED'
     WHERE status = 'PENDING' AND expires_at < now()`);
}
async function cancelTransferToken(twinId, sellerId) {
    await pool_1.pool.query(`UPDATE transfer_tokens
     SET status = 'CANCELLED'
     WHERE twin_id = $1 AND seller_id = $2 AND status = 'PENDING'`, [twinId, sellerId]);
}
