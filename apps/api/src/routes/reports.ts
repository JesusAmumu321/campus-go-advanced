import { Router } from 'express';
import { z } from 'zod';
import {
  createReportSchema,
  idParamSchema,
  type CreateReportInput,
} from '@campusgo/shared';
import { ReportModel, toReportDTO } from '../models/Report.js';
import { validateBody, validateParams } from '../middleware/validate.js';
import { createRateLimiters } from '../middleware/rateLimit.js';
import type { AppConfig } from '../config.js';
import { ApiError, ok } from '../utils/http.js';

export function createReportsRouter(config: AppConfig): Router {
  const router = Router();
  const limits = createRateLimiters(config);

  // Idempotent creation: a replayed client UUID returns the original report.
  router.post('/', limits.reports, validateBody(createReportSchema), async (req, res) => {
    const input = req.validatedBody as CreateReportInput;
    try {
      const doc = await ReportModel.create({
        _id: input.id,
        category: input.category,
        title: input.title,
        description: input.description,
        ...(input.location ? { location: input.location } : {}),
        clientCreatedAt: new Date(input.clientCreatedAt),
      });
      ok(res, { report: toReportDTO(doc), idempotent: false }, 201);
    } catch (err) {
      const isDuplicate = (err as { code?: number }).code === 11000;
      if (!isDuplicate) throw err;
      const existing = await ReportModel.findById(input.id).exec();
      if (!existing) throw err;
      ok(res, { report: toReportDTO(existing), idempotent: true }, 200);
    }
  });

  router.get('/:id', validateParams(idParamSchema), async (req, res) => {
    const { id } = req.validatedParams as z.infer<typeof idParamSchema>;
    const doc = await ReportModel.findById(id).exec();
    if (!doc) {
      throw new ApiError(404, 'NOT_FOUND', `Report "${id}" not found`);
    }
    ok(res, toReportDTO(doc));
  });

  return router;
}
