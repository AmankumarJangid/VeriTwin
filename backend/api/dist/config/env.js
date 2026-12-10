"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
require("dotenv/config");
const zod_1 = require("zod");
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'production', 'test']).default('development'),
    PORT: zod_1.z.coerce.number().default(4000),
    PUBLIC_BASE_URL: zod_1.z.string().url(),
    DATABASE_URL: zod_1.z.string().min(1),
    JWT_ACCESS_SECRET: zod_1.z.string().min(1),
    ACCESS_TOKEN_TTL_SECONDS: zod_1.z.coerce.number().default(900),
    REFRESH_TOKEN_TTL_DAYS: zod_1.z.coerce.number().default(7),
    QR_HMAC_SECRET: zod_1.z.string().min(1),
    TRANSFER_TTL_SECONDS: zod_1.z.coerce.number().default(120),
    IMAGE_SERVICE_URL: zod_1.z.string().url(),
    IMAGE_SERVICE_KEY: zod_1.z.string().min(1),
    WM_CONFIDENCE_THRESHOLD: zod_1.z.coerce.number().default(0.75),
    IMAGE_SERVICE_MOCK: zod_1.z
        .string()
        .optional()
        .transform((v) => v === 'true')
        .default('false'),
    MANUFACTURER_INVITE_CODE: zod_1.z.string().min(1),
    RETAILER_INVITE_CODE: zod_1.z.string().min(1),
    STORAGE_DIR: zod_1.z.string().default('./storage'),
    MAX_UPLOAD_MB: zod_1.z.coerce.number().default(8),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('❌ Invalid environment variables:', JSON.stringify(parsed.error.format(), null, 2));
    process.exit(1);
}
exports.env = parsed.data;
const INSECURE_DEFAULTS = [
    ['JWT_ACCESS_SECRET', 'change-me-access-secret-32plus-chars'],
    ['QR_HMAC_SECRET', 'change-me-qr-hmac-secret-32plus-chars'],
    ['IMAGE_SERVICE_KEY', 'internal-shared-secret'],
];
const exposedDefaults = INSECURE_DEFAULTS.filter(([key, placeholder]) => exports.env[key] === placeholder).map(([key]) => key);
if (exposedDefaults.length > 0) {
    const msg = `Insecure dev secret(s) detected: ${exposedDefaults.join(', ')}`;
    if (exports.env.NODE_ENV === 'production') {
        console.error(`❌ [SECURITY] ${msg}. Refusing production startup.`);
        process.exit(1);
    }
    else if (exports.env.NODE_ENV !== 'test') {
        console.warn(`⚠️ [SECURITY] ${msg}. Replace before production deployment.`);
    }
}
