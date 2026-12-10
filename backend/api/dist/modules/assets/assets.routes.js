"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const env_1 = require("../../config/env");
const errors_1 = require("../../utils/errors");
const auth_1 = require("../../middleware/auth");
const requireRole_1 = require("../../middleware/requireRole");
const router = (0, express_1.Router)();
// GET /api/assets/:kind/:filename — MANUFACTURER only
router.get('/:kind/:filename', auth_1.requireAuth, (0, requireRole_1.requireRole)('MANUFACTURER'), (req, res, next) => {
    const { kind, filename } = req.params;
    const allowedKinds = ['originals', 'watermarked', 'qr'];
    if (!allowedKinds.includes(kind)) {
        return next((0, errors_1.notFound)('Invalid asset kind'));
    }
    // Prevent path traversal: filename must be a 36-char UUID + .png
    if (!/^[0-9a-f-]{36}\.png$/i.test(filename)) {
        return next((0, errors_1.notFound)('Invalid filename format'));
    }
    const filePath = path_1.default.join(env_1.env.STORAGE_DIR, kind, filename);
    if (!fs_1.default.existsSync(filePath)) {
        return next((0, errors_1.notFound)('Asset not found'));
    }
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('Content-Type', 'image/png');
    res.sendFile(path_1.default.resolve(filePath));
});
exports.default = router;
