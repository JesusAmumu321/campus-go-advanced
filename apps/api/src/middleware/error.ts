import type { NextFunction, Request, Response } from 'express';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
}

interface MongoLikeError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
  details?: unknown;
  code?: string | number;
  errors?: Record<string, { message: string }>;
}

/** Centralized error handler — every error leaves as a consistent JSON envelope. */
export function errorHandler(
  err: MongoLikeError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Body parser errors (malformed/oversized JSON).
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_BODY',
        message: 'Request body is malformed or too large',
      },
    });
    return;
  }

  // Mongoose validation errors.
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => e.message);
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid data', details },
    });
    return;
  }

  // Mongoose cast errors (bad identifier etc.).
  if (err.name === 'CastError') {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid identifier' },
    });
    return;
  }

  // Errors raised explicitly by the application (ApiError).
  if (err.name === 'ApiError' && typeof err.status === 'number') {
    res.status(err.status).json({
      success: false,
      error: {
        code: err.code || 'ERROR',
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  const status = err.status ?? err.statusCode ?? 500;
  if (status >= 400 && status < 500) {
    res.status(status).json({
      success: false,
      error: { code: 'BAD_REQUEST', message: 'Bad request' },
    });
    return;
  }

  console.error('[api] unhandled error:', err);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
  });
}
