import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  const reqId = (req as Request & { id?: string }).id;

  if (err instanceof AppError) {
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
