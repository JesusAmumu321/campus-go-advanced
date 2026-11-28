import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import type { IncidentReport } from '@campusgo/shared';

const geoPointSchema = new Schema(
  {
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    accuracy: { type: Number, required: false, min: 0 },
  },
  { _id: false },
);

const reportSchema = new Schema({
  // Client-generated UUID — the unique _id makes submissions idempotent.
  _id: { type: String, required: true },
  category: {
    type: String,
    required: true,
    enum: ['safety', 'facilities', 'it', 'health', 'other'],
  },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 4000 },
  location: { type: geoPointSchema, required: false },
  clientCreatedAt: { type: Date, required: true },
  createdAt: { type: Date, required: true, default: () => new Date() },
});

export type ReportDoc = InferSchemaType<typeof reportSchema>;

export function toReportDTO(doc: HydratedDocument<ReportDoc>): IncidentReport {
  const location = doc.location as
    | { lat: number; lng: number; accuracy?: number }
    | undefined;
  return {
    id: String(doc._id),
    category: doc.category as IncidentReport['category'],
    title: doc.title,
    description: doc.description,
    ...(location
      ? {
          location: {
            lat: location.lat,
            lng: location.lng,
            ...(location.accuracy !== undefined
              ? { accuracy: location.accuracy }
              : {}),
          },
        }
      : {}),
    clientCreatedAt: doc.clientCreatedAt.toISOString(),
    createdAt: doc.createdAt.toISOString(),
  };
}

export const ReportModel = model('Report', reportSchema);
