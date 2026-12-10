"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalLimiter = exports.scanLimiter = exports.authLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const env_1 = require("../config/env");
const shouldSkip = (req) => {
    return (env_1.env.NODE_ENV === 'test' ||
        process.env.NODE_ENV === 'test' ||
        req.headers['x-test-suite'] === 'true');
};
exports.authLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: env_1.env.NODE_ENV === 'production' ? 10 : 1000,
    skip: shouldSkip,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later.' },
    },
});
exports.scanLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: env_1.env.NODE_ENV === 'production' ? 30 : 1000,
    skip: shouldSkip,
    keyGenerator: (req) => req.user?.id ?? req.ip ?? 'unknown',
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many scan requests, please try again later.' },
    },
});
exports.globalLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: env_1.env.NODE_ENV === 'production' ? 300 : 5000,
    skip: shouldSkip,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later.' },
    },
});
