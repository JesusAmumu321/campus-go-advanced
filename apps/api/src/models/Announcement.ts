import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import type { Announcement } from '@campusgo/shared';

const announcementSchema = new Schema({
  // UUID string id (doubles as the seed idempotency key).
  _id: { type: String, required: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  body: { type: String, required: true, maxlength: 10_000 },
  category: {
    type: String,
    required: true,
    enum: ['campus', 'academic', 'events', 'emergency', 'maintenance'],
  },
  author: { type: String, required: true, trim: true, maxlength: 120 },
  publishedAt: { type: Date, required: true, index: true },
  tags: { type: [String], default: [] },
  /** `true` marks sample data that must never look like official communication. */
  demo: { type: Boolean, default: true },
  createdAt: { type: Date, required: true, default: () => new Date() },
});

export type AnnouncementDoc = InferSchemaType<typeof announcementSchema>;

export function toAnnouncementDTO(
  doc: HydratedDocument<AnnouncementDoc>,
): Announcement {
  return {
    id: String(doc._id),
    title: doc.title,
    body: doc.body,
    category: doc.category as Announcement['category'],
    author: doc.author,
    publishedAt: doc.publishedAt.toISOString(),
    tags: doc.tags ?? [],
    demo: doc.demo ?? true,
  };
}

export const AnnouncementModel = model('Announcement', announcementSchema);
