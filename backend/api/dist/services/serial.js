"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateTwinCode = generateTwinCode;
exports.generateSerialNumber = generateSerialNumber;
const crypto_1 = __importDefault(require("crypto"));
function generateTwinCode() {
    return crypto_1.default.randomBytes(4).toString('hex').toUpperCase();
}
const CAT3_MAP = {
    WATCH: 'WCH',
    APPAREL: 'APP',
    FOOTWEAR: 'FTW',
    ACCESSORY: 'ACC',
    OTHER: 'OTH',
};
function generateSerialNumber(category, year, seq) {
    const cat3 = CAT3_MAP[category] ?? category.substring(0, 3).toUpperCase();
    return `VT-${cat3}-${year}-${seq.toString().padStart(6, '0')}`;
}
