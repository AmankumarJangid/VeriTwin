"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
exports.errorEnvelope = errorEnvelope;
exports.validationError = validationError;
exports.unauthenticated = unauthenticated;
exports.tokenExpired = tokenExpired;
exports.forbidden = forbidden;
exports.notAssigned = notAssigned;
exports.notOwner = notOwner;
exports.notFound = notFound;
exports.conflict = conflict;
exports.resourceInCirculation = resourceInCirculation;
exports.invalidStateTransition = invalidStateTransition;
exports.cannotClaimOwn = cannotClaimOwn;
exports.transferInvalid = transferInvalid;
exports.transferAlreadyUsed = transferAlreadyUsed;
exports.transferExpired = transferExpired;
exports.payloadTooLarge = payloadTooLarge;
exports.unsupportedMediaType = unsupportedMediaType;
exports.watermarkLowConfidence = watermarkLowConfidence;
exports.invalidQrFormat = invalidQrFormat;
exports.imageServiceUnavailable = imageServiceUnavailable;
class AppError extends Error {
    code;
    message;
    statusCode;
    details;
    constructor(code, message, statusCode, details) {
        super(message);
        this.code = code;
        this.message = message;
        this.statusCode = statusCode;
        this.details = details;
        this.name = 'AppError';
    }
}
exports.AppError = AppError;
function errorEnvelope(err) {
    return {
        success: false,
        error: {
            code: err.code,
            message: err.message,
            details: err.details,
        },
    };
}
function validationError(fields) {
    return new AppError('VALIDATION_ERROR', 'Validation failed', 400, { fields });
}
function unauthenticated(msg) {
    return new AppError('UNAUTHENTICATED', msg ?? 'Authentication required', 401);
}
function tokenExpired() {
    return new AppError('TOKEN_EXPIRED', 'Token has expired', 401);
}
function forbidden(msg) {
    return new AppError('FORBIDDEN', msg ?? 'Access denied', 403);
}
function notAssigned() {
    return new AppError('NOT_ASSIGNED', 'Twin is not assigned to you', 403);
}
function notOwner() {
    return new AppError('NOT_OWNER', 'You are not the owner of this twin', 403);
}
function notFound(msg) {
    return new AppError('NOT_FOUND', msg ?? 'Resource not found', 404);
}
function conflict(msg) {
    return new AppError('CONFLICT', msg ?? 'Resource already exists', 409);
}
function resourceInCirculation(circulatedCount, breakdown) {
    return new AppError('RESOURCE_IN_CIRCULATION', `${circulatedCount} digital twin(s) are already in retail or consumer custody. Retry with ?force=true to cascade delete anyway.`, 409, {
        circulated_count: circulatedCount,
        breakdown,
        force_required: true,
    });
}
function invalidStateTransition(currentStatus, allowedFrom) {
    return new AppError('INVALID_STATE_TRANSITION', `Cannot transition from '${currentStatus}'. Allowed: ${allowedFrom.join(', ')}`, 409, { current_status: currentStatus, allowed_from: allowedFrom });
}
function cannotClaimOwn() {
    return new AppError('CANNOT_CLAIM_OWN', 'Cannot claim your own transfer token', 400);
}
function transferInvalid() {
    return new AppError('TRANSFER_INVALID', 'Invalid transfer token', 404);
}
function transferAlreadyUsed() {
    return new AppError('TRANSFER_ALREADY_USED', 'Transfer token already claimed or cancelled', 409);
}
function transferExpired() {
    return new AppError('TRANSFER_EXPIRED', 'Transfer token has expired', 410);
}
function payloadTooLarge(msg) {
    return new AppError('PAYLOAD_TOO_LARGE', msg ?? 'Payload too large', 413);
}
function unsupportedMediaType(msg) {
    return new AppError('UNSUPPORTED_MEDIA_TYPE', msg ?? 'Unsupported media type', 415);
}
function watermarkLowConfidence(details) {
    return new AppError('WATERMARK_LOW_CONFIDENCE', "We couldn't read the hidden logo mark reliably. Try better lighting or scan the QR code instead.", 422, details);
}
function invalidQrFormat(details) {
    return new AppError('INVALID_QR_FORMAT', 'Invalid QR code format', 422, details);
}
function imageServiceUnavailable(msg) {
    return new AppError('IMAGE_SERVICE_UNAVAILABLE', msg ?? 'Image service unavailable', 503);
}
