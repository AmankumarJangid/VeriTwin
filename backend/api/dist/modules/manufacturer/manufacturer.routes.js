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
const auth_1 = require("../../middleware/auth");
const requireRole_1 = require("../../middleware/requireRole");
const validate_1 = require("../../middleware/validate");
const upload_1 = require("../../middleware/upload");
const productsController = __importStar(require("./products.controller"));
const batchesController = __importStar(require("./batches.controller"));
const twinsController = __importStar(require("./twins.controller"));
const eventsController = __importStar(require("./events.controller"));
const analyticsController = __importStar(require("./analytics.controller"));
const router = (0, express_1.Router)();
// All manufacturer endpoints require authentication and MANUFACTURER role
router.use(auth_1.requireAuth, (0, requireRole_1.requireRole)('MANUFACTURER'));
// ─── Products ────────────────────────────────────────────────────────────────
router.post('/products', (0, validate_1.validate)(productsController.createProductSchema), productsController.createProduct);
router.get('/products', productsController.listProducts);
router.get('/products/:productId', productsController.getProduct);
router.patch('/products/:productId', (0, validate_1.validate)(productsController.updateProductSchema), productsController.updateProduct);
router.delete('/products/:productId', productsController.deleteProduct);
// ─── Batches ─────────────────────────────────────────────────────────────────
router.post('/batches', (0, validate_1.validate)(batchesController.createBatchSchema), batchesController.createBatch);
router.get('/batches', batchesController.listBatches);
router.delete('/batches/:batchId', batchesController.deleteBatch);
// ─── Retailers list for Dispatch dropdown ─────────────────────────────────────
router.get('/retailers', analyticsController.listRetailers);
// ─── Digital Twins ───────────────────────────────────────────────────────────
router.post('/twins', upload_1.upload.single('logo'), twinsController.createTwins);
router.get('/twins', twinsController.listTwins);
router.get('/twins/:twinId', twinsController.getTwinById);
router.delete('/twins/:twinId', twinsController.deleteTwin);
// ─── Events (Single & Bulk) ──────────────────────────────────────────────────
router.post('/twins/:twinId/events', (0, validate_1.validate)(eventsController.twinEventSchema), eventsController.createTwinEvent);
router.post('/batches/:batchId/events', (0, validate_1.validate)(eventsController.batchEventSchema), eventsController.createBatchEvents);
// ─── Analytics, Audit, Integrity ─────────────────────────────────────────────
router.get('/analytics/overview', analyticsController.getAnalyticsOverview);
router.get('/audit', analyticsController.getAuditFeed);
router.get('/twins/:twinId/integrity', analyticsController.checkTwinIntegrity);
exports.default = router;
