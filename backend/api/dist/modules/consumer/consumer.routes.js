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
const consumerController = __importStar(require("./consumer.controller"));
const router = (0, express_1.Router)();
// All consumer endpoints require authentication and CONSUMER role
router.use(auth_1.requireAuth, (0, requireRole_1.requireRole)('CONSUMER'));
// GET /api/consumer/vault (Owned twins list)
router.get('/vault', consumerController.getVault);
// GET /api/consumer/vault/:twinId (Owned twin detail)
router.get('/vault/:twinId', consumerController.getVaultTwin);
// POST /api/consumer/transfers (Seller initiates P2P transfer handshake)
router.post('/transfers', (0, validate_1.validate)(consumerController.createTransferSchema), consumerController.createTransfer);
// GET /api/consumer/transfers/:transferId (Seller polls status)
router.get('/transfers/:transferId', consumerController.getTransfer);
// DELETE /api/consumer/transfers/:transferId (Seller cancels transfer)
router.delete('/transfers/:transferId', consumerController.cancelTransfer);
// POST /api/consumer/transfers/claim (Buyer claims transfer)
router.post('/transfers/claim', (0, validate_1.validate)(consumerController.claimTransferSchema), consumerController.claimTransfer);
exports.default = router;
