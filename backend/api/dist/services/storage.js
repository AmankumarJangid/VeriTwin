"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteFile = exports.buildUrl = exports.getFilePath = exports.saveFile = exports.storageProvider = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const env_1 = require("../config/env");
class LocalDiskStorageProvider {
    saveFile(dir, filename, buffer) {
        const targetDir = path_1.default.join(env_1.env.STORAGE_DIR, dir);
        fs_1.default.mkdirSync(targetDir, { recursive: true });
        fs_1.default.writeFileSync(path_1.default.join(targetDir, filename), buffer);
    }
    getFilePath(dir, filename) {
        return path_1.default.join(env_1.env.STORAGE_DIR, dir, filename);
    }
    buildUrl(kind, filename) {
        return `${env_1.env.PUBLIC_BASE_URL}/api/assets/${kind}/${filename}`;
    }
    deleteFile(dir, filename) {
        try {
            const fullPath = path_1.default.join(env_1.env.STORAGE_DIR, dir, filename);
            if (fs_1.default.existsSync(fullPath)) {
                fs_1.default.unlinkSync(fullPath);
            }
        }
        catch {
            // Ignore deletion errors in rollback cleanup
        }
    }
}
exports.storageProvider = new LocalDiskStorageProvider();
const saveFile = (dir, filename, buffer) => exports.storageProvider.saveFile(dir, filename, buffer);
exports.saveFile = saveFile;
const getFilePath = (dir, filename) => exports.storageProvider.getFilePath(dir, filename);
exports.getFilePath = getFilePath;
const buildUrl = (kind, filename) => exports.storageProvider.buildUrl(kind, filename);
exports.buildUrl = buildUrl;
const deleteFile = (dir, filename) => exports.storageProvider.deleteFile(dir, filename);
exports.deleteFile = deleteFile;
