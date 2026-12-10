"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = validate;
const errors_1 = require("../utils/errors");
function validate(schema) {
    return (req, res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            const err = (0, errors_1.validationError)(result.error.flatten());
            res.status(err.statusCode).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
            return;
        }
        req.body = result.data;
        next();
    };
}
