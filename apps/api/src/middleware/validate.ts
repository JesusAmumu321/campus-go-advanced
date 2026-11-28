import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/http.js';

declare module 'express-serve-static-core' {
  interface Request {
    validatedBody: unknown;
    validatedQuery: unknown;
    validatedParams: unknown;
  }
}

function parseOrThrow(
  schema: ZodType,
  value: unknown,
  label: string,
): unknown {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Invalid ${label}`, result.error.issues);
  }
  return result.data;
}

export function validateBody(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.validatedBody = parseOrThrow(schema, req.body, 'request body');
    next();
  };
}

export function validateQuery(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.validatedQuery = parseOrThrow(schema, req.query, 'query parameters');
    next();
  };
}

export function validateParams(schema: ZodType) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.validatedParams = parseOrThrow(schema, req.params, 'path parameters');
    next();
  };
}
