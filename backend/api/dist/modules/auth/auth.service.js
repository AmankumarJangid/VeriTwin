"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.refresh = refresh;
exports.logout = logout;
exports.getMe = getMe;
const bcrypt_1 = __importDefault(require("bcrypt"));
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const pool_1 = require("../../db/pool");
const env_1 = require("../../config/env");
const hash_1 = require("../../utils/hash");
const errors_1 = require("../../utils/errors");
function formatUser(row) {
    return {
        id: row.id,
        user_id: row.id,
        full_name: row.full_name,
        email: row.email,
        role: row.role,
        organization_name: row.organization_name ?? null,
        created_at: row.created_at,
    };
}
async function generateTokens(userId, role) {
    const accessToken = jsonwebtoken_1.default.sign({ sub: userId, role }, env_1.env.JWT_ACCESS_SECRET, { expiresIn: env_1.env.ACCESS_TOKEN_TTL_SECONDS });
    const rawRefresh = crypto_1.default.randomBytes(48).toString('hex');
    const tokenHash = (0, hash_1.sha256hex)(rawRefresh);
    const expiresAt = new Date(Date.now() + env_1.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await pool_1.pool.query(`INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`, [userId, tokenHash, expiresAt.toISOString()]);
    return {
        access_token: accessToken,
        refresh_token: rawRefresh,
        expires_in: env_1.env.ACCESS_TOKEN_TTL_SECONDS,
    };
}
async function register(input) {
    const { full_name, email, password, role, organization_name, invite_code } = input;
    // Validate invite codes for non-consumer roles
    if (role === 'MANUFACTURER') {
        if (invite_code !== env_1.env.MANUFACTURER_INVITE_CODE) {
            throw (0, errors_1.forbidden)('Invalid manufacturer invite code');
        }
        if (!organization_name) {
            throw (0, errors_1.validationError)([{ field: 'organization_name', message: 'organization_name is required for MANUFACTURER' }]);
        }
    }
    if (role === 'RETAILER') {
        if (invite_code !== env_1.env.RETAILER_INVITE_CODE) {
            throw (0, errors_1.forbidden)('Invalid retailer invite code');
        }
        if (!organization_name) {
            throw (0, errors_1.validationError)([{ field: 'organization_name', message: 'organization_name is required for RETAILER' }]);
        }
    }
    // Check email uniqueness
    const existing = await pool_1.pool.query(`SELECT id FROM users WHERE lower(email) = lower($1)`, [email]);
    if (existing.rows.length > 0) {
        throw (0, errors_1.conflict)('Email already registered');
    }
    const passwordHash = await bcrypt_1.default.hash(password, 10);
    const result = await pool_1.pool.query(`INSERT INTO users (full_name, email, password_hash, role, organization_name)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, full_name, email, role, organization_name, created_at`, [full_name, email, passwordHash, role, organization_name ?? null]);
    const user = formatUser(result.rows[0]);
    const tokens = await generateTokens(user.id, user.role);
    return { user, tokens };
}
async function login(input) {
    const { email, password } = input;
    const result = await pool_1.pool.query(`SELECT id, full_name, email, role, organization_name, created_at, password_hash
     FROM users WHERE lower(email) = lower($1)`, [email]);
    if (!result.rows.length) {
        throw (0, errors_1.unauthenticated)();
    }
    const user = result.rows[0];
    const valid = await bcrypt_1.default.compare(password, user.password_hash);
    if (!valid) {
        throw (0, errors_1.unauthenticated)();
    }
    const tokens = await generateTokens(user.id, user.role);
    return { user: formatUser(user), tokens };
}
async function refresh(input) {
    const tokenHash = (0, hash_1.sha256hex)(input.refresh_token);
    const result = await pool_1.pool.query(`SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at, u.role
     FROM refresh_tokens rt
     JOIN users u ON u.id = rt.user_id
     WHERE rt.token_hash = $1`, [tokenHash]);
    if (!result.rows.length) {
        throw (0, errors_1.unauthenticated)();
    }
    const token = result.rows[0];
    if (token.revoked_at) {
        throw (0, errors_1.unauthenticated)();
    }
    if (new Date(token.expires_at) < new Date()) {
        throw new errors_1.AppError('TOKEN_EXPIRED', 'Refresh token has expired', 401);
    }
    // Revoke old token
    await pool_1.pool.query(`UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1`, [token.id]);
    // Issue new token pair
    return generateTokens(token.user_id, token.role);
}
async function logout(input) {
    const tokenHash = (0, hash_1.sha256hex)(input.refresh_token);
    if (input.userId) {
        await pool_1.pool.query(`UPDATE refresh_tokens SET revoked_at = now()
       WHERE token_hash = $1 AND user_id = $2 AND revoked_at IS NULL`, [tokenHash, input.userId]);
    }
    else {
        await pool_1.pool.query(`UPDATE refresh_tokens SET revoked_at = now()
       WHERE token_hash = $1 AND revoked_at IS NULL`, [tokenHash]);
    }
}
async function getMe(userId) {
    const result = await pool_1.pool.query(`SELECT id, full_name, email, role, organization_name, created_at
     FROM users WHERE id = $1`, [userId]);
    if (!result.rows.length) {
        throw (0, errors_1.notFound)('User not found');
    }
    return formatUser(result.rows[0]);
}
