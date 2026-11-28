import {
  sendNotification,
  setVapidDetails,
  type PushSubscription,
} from 'web-push';
import type { PushSubscriptionData } from '@campusgo/shared';
import type { VapidConfig } from '../config.js';

/** Configure VAPID details once at startup (no-op when push is not configured). */
export function configureWebPush(vapid: VapidConfig | null): void {
  if (!vapid) return;
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

export interface PushSendResult {
  ok: boolean;
  statusCode?: number;
  error?: string;
  /** `true` when the push service reports the subscription is gone (404/410). */
  stale: boolean;
}

/**
 * Send a real push notification through the Web Push service.
 * Never fakes delivery: success is only reported when the push service accepts it.
 */
export async function sendToSubscription(
  subscription: PushSubscriptionData,
  payload: PushPayload,
): Promise<PushSendResult> {
  try {
    const result = await sendNotification(
      subscription as unknown as PushSubscription,
      JSON.stringify(payload),
    );
    return { ok: true, statusCode: result.statusCode, stale: false };
  } catch (err) {
    const statusCode = (err as { statusCode?: number }).statusCode;
    return {
      ok: false,
      statusCode,
      error: err instanceof Error ? err.message : String(err),
      stale: statusCode === 404 || statusCode === 410,
    };
  }
}
