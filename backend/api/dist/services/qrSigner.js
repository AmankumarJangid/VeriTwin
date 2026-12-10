"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sign = sign;
exports.verify = verify;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
function sign(twinId) {
    const prefix = 'VT1.' + Buffer.from(twinId).toString('base64url');
    const hmac = crypto_1.default
        .createHmac('sha256', env_1.env.QR_HMAC_SECRET)
        .update('VT1.' + twinId)
        .digest('base64url');
    return `${prefix}.${hmac}`;
}
function verify(payload) {
    const parts = payload.split('.');
    if (parts.length !== 3 || parts[0] !== 'VT1') {
        return { valid: false };
    }
    let twinId;
    try {
        twinId = Buffer.from(parts[1], 'base64url').toString('utf8');
    }
    catch {
        return { valid: false };
    }
    const expectedHmac = crypto_1.default
        .createHmac('sha256', env_1.env.QR_HMAC_SECRET)
        .update('VT1.' + twinId)
        .digest('base64url');
    const expectedBuf = Buffer.from(expectedHmac);
    const actualBuf = Buffer.from(parts[2]);
    if (expectedBuf.length !== actualBuf.length) {
        return { valid: false };
    }
    const valid = crypto_1.default.timingSafeEqual(expectedBuf, actualBuf);
    return valid ? { valid: true, twinId } : { valid: false };
}
