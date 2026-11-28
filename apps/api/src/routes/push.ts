import { Router } from 'express';
import {
  pushSubscribeSchema,
  pushTestSchema,
  pushUnsubscribeSchema,
  type PushSubscribeInput,
  type PushTestInput,
} from '@campusgo/shared';
import {
  PushSubscriptionModel,
  toSubscriptionData,
} from '../models/PushSubscription.js';
import { validateBody } from '../middleware/validate.js';
import { createRateLimiters } from '../middleware/rateLimit.js';
import { sendToSubscription } from '../services/pushService.js';
import type { AppConfig } from '../config.js';
import { ApiError, ok } from '../utils/http.js';

export function createPushRouter(config: AppConfig): Router {
  const router = Router();
  const limits = createRateLimiters(config);

  function requireVapid(): NonNullable<AppConfig['vapid']> {
    if (!config.vapid) {
      throw new ApiError(
        503,
        'PUSH_NOT_CONFIGURED',
        'Web Push is disabled on this server (VAPID keys are not configured)',
      );
    }
    return config.vapid;
  }

  /** Public VAPID key used by the client to create a push subscription. */
  router.get('/public-key', (_req, res) => {
    const vapid = requireVapid();
    ok(res, { publicKey: vapid.publicKey });
  });

  router.post('/subscribe', limits.push, validateBody(pushSubscribeSchema), async (req, res) => {
    requireVapid();
    const input = req.validatedBody as PushSubscribeInput;
    await PushSubscriptionModel.updateOne(
      { endpoint: input.endpoint },
      {
        $set: {
          keys: input.keys,
          expirationTime: input.expirationTime ?? null,
        },
        $setOnInsert: { endpoint: input.endpoint, createdAt: new Date() },
      },
      { upsert: true },
    ).exec();
    ok(res, { subscribed: true, endpoint: input.endpoint });
  });

  router.post('/unsubscribe', limits.push, validateBody(pushUnsubscribeSchema), async (req, res) => {
    const { endpoint } = req.validatedBody as { endpoint: string };
    await PushSubscriptionModel.deleteOne({ endpoint }).exec();
    ok(res, { subscribed: false, endpoint });
  });

  /** Send a real test notification to one explicitly selected subscription. */
  router.post('/test', limits.push, validateBody(pushTestSchema), async (req, res) => {
    // if (config.env === 'production') {
    //   throw new ApiError(403, 'PUSH_TEST_DISABLED', 'Test notifications are disabled in production.');
    // }
    requireVapid();
    const input = req.validatedBody as PushTestInput;
    const docs = await PushSubscriptionModel.find({ endpoint: input.endpoint }).exec();

    if (docs.length === 0) {
      throw new ApiError(
        404,
        'NO_SUBSCRIPTIONS',
        'No push subscriptions are stored yet — subscribe from the web app first.',
      );
    }

    const results = [] as Array<{
      endpoint: string;
      ok: boolean;
      statusCode?: number;
      error?: string;
    }>;
    let sent = 0;
    let failed = 0;

    for (const doc of docs) {
      const outcome = await sendToSubscription(toSubscriptionData(doc), {
        title: input.title,
        body: input.body,
        url: '/',
      });
      if (outcome.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (outcome.stale) {
          // Push service says this subscription is gone — clean it up.
          await PushSubscriptionModel.deleteOne({ _id: doc._id }).exec();
        }
      }
      results.push({
        endpoint: doc.endpoint,
        ok: outcome.ok,
        ...(outcome.statusCode !== undefined ? { statusCode: outcome.statusCode } : {}),
        ...(outcome.error !== undefined ? { error: outcome.error } : {}),
      });
    }

    ok(res, { sent, failed, results });
  });

  return router;
}
