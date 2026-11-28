import { Router } from 'express';
import { z } from 'zod';
import {
  announcementQuerySchema,
  idParamSchema,
  type AnnouncementQuery,
} from '@campusgo/shared';
import { AnnouncementModel, toAnnouncementDTO } from '../models/Announcement.js';
import { validateParams, validateQuery } from '../middleware/validate.js';
import { ApiError, ok } from '../utils/http.js';

export const announcementsRouter = Router();

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

announcementsRouter.get('/', validateQuery(announcementQuerySchema), async (req, res) => {
  const { search, category, page, limit } = req.validatedQuery as AnnouncementQuery;

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: regex }, { body: regex }, { tags: regex }];
  }

  const [docs, total] = await Promise.all([
    AnnouncementModel.find(filter)
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec(),
    AnnouncementModel.countDocuments(filter).exec(),
  ]);

  ok(res, {
    items: docs.map(toAnnouncementDTO),
    total,
    page,
    limit,
  });
});

announcementsRouter.get('/:id', validateParams(idParamSchema), async (req, res) => {
  const { id } = req.validatedParams as z.infer<typeof idParamSchema>;
  const doc = await AnnouncementModel.findById(id).exec();
  if (!doc) {
    throw new ApiError(404, 'NOT_FOUND', `Announcement "${id}" not found`);
  }
  ok(res, toAnnouncementDTO(doc));
});
