"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.encode = encode;
exports.decode = decode;
exports.healthCheck = healthCheck;
const axios_1 = __importDefault(require("axios"));
const form_data_1 = __importDefault(require("form-data"));
const env_1 = require("../config/env");
async function encode(imageBuffer, twinCode, requestId) {
    if (env_1.env.IMAGE_SERVICE_MOCK) {
        return imageBuffer;
    }
    const form = new form_data_1.default();
    form.append('image', imageBuffer, { filename: 'image.png', contentType: 'image/png' });
    form.append('twin_code', twinCode);
    const response = await axios_1.default.post(`${env_1.env.IMAGE_SERVICE_URL}/internal/watermark/encode`, form, {
        headers: {
            ...form.getHeaders(),
            'X-Internal-Key': env_1.env.IMAGE_SERVICE_KEY,
            ...(requestId ? { 'X-Request-Id': requestId } : {}),
        },
        responseType: 'arraybuffer',
    });
    return Buffer.from(response.data);
}
async function decode(imageBuffer, mockTwinCode, requestId) {
    if (mockTwinCode) {
        return { decoded: true, twin_code: mockTwinCode.toUpperCase(), confidence: 1.0 };
    }
    if (env_1.env.IMAGE_SERVICE_MOCK) {
        return { decoded: false, confidence: 0 };
    }
    const form = new form_data_1.default();
    form.append('image', imageBuffer, { filename: 'image.png', contentType: 'image/png' });
    const response = await axios_1.default.post(`${env_1.env.IMAGE_SERVICE_URL}/internal/watermark/decode`, form, {
        headers: {
            ...form.getHeaders(),
            'X-Internal-Key': env_1.env.IMAGE_SERVICE_KEY,
            ...(requestId ? { 'X-Request-Id': requestId } : {}),
        },
    });
    return response.data;
}
async function healthCheck() {
    try {
        const res = await axios_1.default.get(`${env_1.env.IMAGE_SERVICE_URL}/health`, { timeout: 2000 });
        return res.status === 200 && res.data?.status === 'ok' ? 'ok' : 'error';
    }
    catch {
        return 'error';
    }
}
