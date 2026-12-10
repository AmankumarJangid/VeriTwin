"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const errors_1 = require("../utils/errors");
function errorHandler(err, req, res, next) {
    const reqId = req.id;
    if (err instanceof errors_1.AppError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
                ...(reqId ? { request_id: reqId } : {}),
            },
        });
        return;
    }
    // Unknown errors
    console.error(`[errorHandler]${reqId ? ` [req:${reqId}]` : ''} Unhandled error:`, err);
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
            ...(reqId ? { request_id: reqId } : {}),
        },
    });
}
