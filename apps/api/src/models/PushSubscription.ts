import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';
import type { PushSubscriptionData } from '@campusgo/shared';

const pushSubscriptionSchema = new Schema({
  endpoint: { type: String, required: true, unique: true, index: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  expirationTime: { type: Number, required: false, default: null },
  createdAt: { type: Date, required: true, default: () => new Date() },
});

export type PushSubscriptionDoc = InferSchemaType<typeof pushSubscriptionSchema>;

export function toSubscriptionData(
  doc: HydratedDocument<PushSubscriptionDoc>,
): PushSubscriptionData {
  const keys = doc.keys as unknown as { p256dh: string; auth: string };
  return {
    endpoint: doc.endpoint,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
    expirationTime: doc.expirationTime ?? null,
  };
}

export const PushSubscriptionModel = model(
  'PushSubscription',
  pushSubscriptionSchema,
);
