import { z } from 'zod';
import { ANNOUNCEMENT_CATEGORIES, REPORT_CATEGORIES } from './types.js';

/** Query params are strings; treat empty values as absent. */
const emptyToUndefined = (value: unknown): unknown =>
  value === '' || value === null ? undefined : value;

export const announcementCategorySchema = z.enum(ANNOUNCEMENT_CATEGORIES);

export const idParamSchema = z.object({
  id: z.uuid(),
});
export const reportCategorySchema = z.enum(REPORT_CATEGORIES);

export const announcementQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(200).optional()),
  category: z.preprocess(emptyToUndefined, announcementCategorySchema.optional()),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type AnnouncementQuery = z.infer<typeof announcementQuerySchema>;

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().positive().max(100_000).optional(),
});

export const createReportSchema = z.object({
  /** Client-generated UUID — used as the idempotency key. */
  id: z.uuid(),
  category: reportCategorySchema,
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(4000),
  location: geoPointSchema.optional(),
  clientCreatedAt: z.iso.datetime(),
});
export type CreateReportInput = z.infer<typeof createReportSchema>;

export const pushSubscribeSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }),
  keys: z.object({
    p256dh: z.string().min(20).max(500),
    auth: z.string().min(10).max(500),
  }),
  expirationTime: z.number().nullable().optional(),
});
export type PushSubscribeInput = z.infer<typeof pushSubscribeSchema>;

export const pushUnsubscribeSchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }),
});

export const pushTestSchema = z.object({
  title: z.string().trim().min(1).max(80).default('CampusGo demo notification'),
  body: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .default('This is a test push notification from CampusGo Advanced.'),
  endpoint: z.url({ protocol: /^https$/ }),
});
export type PushTestInput = z.infer<typeof pushTestSchema>;
