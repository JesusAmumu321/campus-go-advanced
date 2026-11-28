import { rateLimit } from 'express-rate-limit';
import type { Request, Response } from 'express';
import type { AppConfig } from '../config.js';
import { fail } from '../utils/http.js';

function limitedHandler(_req: Request, res: Response): void {
  fail(res, 429, 'RATE_LIMITED', 'Too many requests, please try again later.');
}

export function createRateLimiters(config: AppConfig) {
  const base = {
    standardHeaders: true as const,
    legacyHeaders: false,
    skip: () => !config.rateLimit.enabled,
    handler: limitedHandler,
    // We sit behind a proxy in production; the header check is not meaningful here.
    validate: { xForwardedForHeader: false, trustProxy: false },
  };

  return {
    api: rateLimit({ ...base, windowMs: config.rateLimit.windowMs, max: config.rateLimit.max }),
    reports: rateLimit({ ...base, windowMs: config.rateLimit.windowMs, max: config.rateLimit.reportMax }),
    push: rateLimit({ ...base, windowMs: config.rateLimit.windowMs, max: config.rateLimit.pushMax }),
  };
}
