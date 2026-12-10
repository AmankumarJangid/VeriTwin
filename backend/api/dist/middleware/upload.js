"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.multerUpload = exports.upload = void 0;
exports.validateMagicBytes = validateMagicBytes;
const multer_1 = __importDefault(require("multer"));
const env_1 = require("../config/env");
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'];
// Magic bytes for JPEG (FFD8) and PNG (89504E47)
const MAGIC_BYTES = {
    'image/jpeg': Buffer.from([0xff, 0xd8]),
    'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47]),
};
function checkMagicBytes(buffer, mimeType) {
    const magic = MAGIC_BYTES[mimeType];
    if (!magic)
        return false;
    return buffer.subarray(0, magic.length).equals(magic);
}
const storage = multer_1.default.memoryStorage();
exports.upload = (0, multer_1.default)({
    storage,
    limits: {
        fileSize: env_1.env.MAX_UPLOAD_MB * 1024 * 1024,
    },
    fileFilter(req, file, cb) {
        if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`));
            return;
        }
        cb(null, true);
    },
});
exports.multerUpload = exports.upload.single('image');
function validateMagicBytes(buffer, mimeType) {
    return checkMagicBytes(buffer, mimeType);
}
