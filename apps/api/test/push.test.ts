import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { sampleSubscription, testApp } from './helpers.js';

const mocks = vi.hoisted(() => ({
  setVapidDetails: vi.fn(),
  sendNotification: vi.fn(),
  generateVAPIDKeys: vi.fn(() => ({
    publicKey: 'TEST_PUBLIC_KEY',
    privateKey: 'TEST_PRIVATE_KEY',
  })),
}));

vi.mock('web-push', () => ({
  setVapidDetails: mocks.setVapidDetails,
  sendNotification: mocks.sendNotification,
  generateVAPIDKeys: mocks.generateVAPIDKeys,
}));

describe('push endpoints', () => {
  beforeEach(() => {
    mocks.sendNotification.mockReset();
    mocks.sendNotification.mockResolvedValue({ statusCode: 201 });
  });

  it('serves the public VAPID key', async () => {
    const res = await request(testApp()).get('/api/push/public-key');

    expect(res.status).toBe(200);
    expect(res.body.data.publicKey).toBe('TEST_PUBLIC_KEY');
    expect(mocks.setVapidDetails).toHaveBeenCalledWith(
      expect.stringContaining('mailto:'),
      'TEST_PUBLIC_KEY',
      'TEST_PRIVATE_KEY',
    );
  });

  it('stores a subscription and is upserted on repeat', async () => {
    const app = testApp();
    const first = await request(app).post('/api/push/subscribe').send(sampleSubscription);
    expect(first.status).toBe(200);
    expect(first.body.data).toEqual({ subscribed: true, endpoint: sampleSubscription.endpoint });

    const again = await request(app)
      .post('/api/push/subscribe')
      .send({ ...sampleSubscription, keys: { ...sampleSubscription.keys, auth: 'newAuthKey123456' } });
    expect(again.status).toBe(200);
  });

  it('rejects malformed subscriptions', async () => {
    const res = await request(testApp())
      .post('/api/push/subscribe')
      .send({ endpoint: 'not-a-url', keys: { p256dh: 'x', auth: 'y' } });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('passes a notification to the sender for only the explicitly selected subscription', async () => {
    const app = testApp();
    await request(app).post('/api/push/subscribe').send(sampleSubscription);
    await request(app).post('/api/push/subscribe').send({
      ...sampleSubscription,
      endpoint: 'https://push.example.test/sub/another-subscription',
    });

    const res = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });

    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(1);
    expect(res.body.data.failed).toBe(0);
    expect(mocks.sendNotification).toHaveBeenCalledTimes(1);
    const call = mocks.sendNotification.mock.calls[0];
    if (!call) throw new Error('Expected Web Push to be called with a subscription');
    const [sub, payload] = call;
    expect(sub.endpoint).toBe(sampleSubscription.endpoint);
    expect(JSON.parse(payload)).toMatchObject({ title: expect.any(String) });
  });

  it('reports failures honestly and prunes stale subscriptions (410)', async () => {
    const app = testApp();
    await request(app).post('/api/push/subscribe').send(sampleSubscription);
    mocks.sendNotification.mockRejectedValue(
      Object.assign(new Error('Subscription has expired'), { statusCode: 410 }),
    );

    const res = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });

    expect(res.status).toBe(200);
    expect(res.body.data.sent).toBe(0);
    expect(res.body.data.failed).toBe(1);
    expect(res.body.data.results[0].statusCode).toBe(410);

    // Stale subscription must be removed after a 410.
    const again = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });
    expect(again.status).toBe(404);
    expect(again.body.error.code).toBe('NO_SUBSCRIPTIONS');
  });

  it('returns 404 when there is nothing to notify', async () => {
    const res = await request(testApp())
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NO_SUBSCRIPTIONS');
    expect(mocks.sendNotification).not.toHaveBeenCalled();
  });

  it('requires an explicit HTTPS endpoint and never broadcasts', async () => {
    const app = testApp();
    await request(app).post('/api/push/subscribe').send(sampleSubscription);

    const missing = await request(app).post('/api/push/test').send({});
    const insecure = await request(app)
      .post('/api/push/test')
      .send({ endpoint: 'http://push.example.test/sub/abc123' });

    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('VALIDATION_ERROR');
    expect(insecure.status).toBe(400);
    expect(insecure.body.error.code).toBe('VALIDATION_ERROR');
    expect(mocks.sendNotification).not.toHaveBeenCalled();
  });

  it('disables test notifications in production', async () => {
    const app = testApp({ env: 'production' });
    await request(app).post('/api/push/subscribe').send(sampleSubscription);

    const res = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('PUSH_TEST_DISABLED');
    expect(mocks.sendNotification).not.toHaveBeenCalled();
  });

  it('removes a subscription on unsubscribe', async () => {
    const app = testApp();
    await request(app).post('/api/push/subscribe').send(sampleSubscription);
    const res = await request(app).post('/api/push/unsubscribe').send({ endpoint: sampleSubscription.endpoint });

    expect(res.status).toBe(200);
    expect(res.body.data.subscribed).toBe(false);

    const test = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });
    expect(test.status).toBe(404);
  });

  it('responds 503 PUSH_NOT_CONFIGURED when VAPID keys are missing', async () => {
    const app = testApp({ vapid: null });

    const key = await request(app).get('/api/push/public-key');
    expect(key.status).toBe(503);
    expect(key.body.error.code).toBe('PUSH_NOT_CONFIGURED');

    const sub = await request(app).post('/api/push/subscribe').send(sampleSubscription);
    expect(sub.status).toBe(503);

    const test = await request(app)
      .post('/api/push/test')
      .send({ endpoint: sampleSubscription.endpoint });
    expect(test.status).toBe(503);
  });
});
