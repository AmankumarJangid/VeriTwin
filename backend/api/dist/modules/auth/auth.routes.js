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
const express_1 = require("express");
const zod_1 = require("zod");
const validate_1 = require("../../middleware/validate");
const auth_1 = require("../../middleware/auth");
const rateLimit_1 = require("../../middleware/rateLimit");
const authController = __importStar(require("./auth.controller"));
const router = (0, express_1.Router)();
const registerSchema = zod_1.z.object({
    full_name: zod_1.z.string().min(2).max(120),
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    role: zod_1.z.enum(['MANUFACTURER', 'RETAILER', 'CONSUMER']).default('CONSUMER'),
    organization_name: zod_1.z.string().max(160).optional(),
    invite_code: zod_1.z.string().optional(),
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
const refreshSchema = zod_1.z.object({
    refresh_token: zod_1.z.string().optional(),
});
const logoutSchema = zod_1.z.object({
    refresh_token: zod_1.z.string().optional(),
});
router.post('/register', rateLimit_1.authLimiter, (0, validate_1.validate)(registerSchema), authController.register);
router.post('/login', rateLimit_1.authLimiter, (0, validate_1.validate)(loginSchema), authController.login);
router.post('/refresh', rateLimit_1.authLimiter, (0, validate_1.validate)(refreshSchema), authController.refresh);
router.post('/logout', auth_1.optionalAuth, (0, validate_1.validate)(logoutSchema), authController.logout);
router.get('/me', auth_1.requireAuth, authController.me);
exports.default = router;
