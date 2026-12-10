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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const requestId_1 = require("./middleware/requestId");
const rateLimit_1 = require("./middleware/rateLimit");
const errorHandler_1 = require("./middleware/errorHandler");
const pool_1 = require("./db/pool");
const imageServiceClient = __importStar(require("./services/imageServiceClient"));
const auth_routes_1 = __importDefault(require("./modules/auth/auth.routes"));
const manufacturer_routes_1 = __importDefault(require("./modules/manufacturer/manufacturer.routes"));
const retailer_routes_1 = __importDefault(require("./modules/retailer/retailer.routes"));
const consumer_routes_1 = __importDefault(require("./modules/consumer/consumer.routes"));
const scan_routes_1 = __importDefault(require("./modules/scan/scan.routes"));
const assets_routes_1 = __importDefault(require("./modules/assets/assets.routes"));
const app = (0, express_1.default)();
// Security & parsing
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: true, // Echo origin to allow cross-origin cookies with credentials
    credentials: true,
    exposedHeaders: ['X-Request-Id'],
}));
app.use((0, cookie_parser_1.default)());
app.use(express_1.default.json());
// Request tracing
app.use(requestId_1.requestId);
// Global rate limit
app.use(rateLimit_1.globalLimiter);
// Health check
app.get('/api/health', async (req, res) => {
    let dbStatus = 'ok';
    let imageStatus = 'ok';
    try {
        await pool_1.pool.query('SELECT 1');
    }
    catch {
        dbStatus = 'error';
    }
    imageStatus = await imageServiceClient.healthCheck();
    res.json({
        success: true,
        data: {
            api: 'ok',
            db: dbStatus,
            image_service: imageStatus,
            time: new Date().toISOString(),
        },
    });
});
// Routes
app.use('/api/auth', auth_routes_1.default);
app.use('/api/manufacturer', manufacturer_routes_1.default);
app.use('/api/retailer', retailer_routes_1.default);
app.use('/api/consumer', consumer_routes_1.default);
app.use('/api/products', scan_routes_1.default);
app.use('/api/assets', assets_routes_1.default);
// Error handler (must be last)
app.use(errorHandler_1.errorHandler);
exports.default = app;
