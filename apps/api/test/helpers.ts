import { generateVAPIDKeys } from 'web-push';
import type { AppConfig } from '../src/config.js';
import { createApp } from '../src/app.js';

const vapidKeys = generateVAPIDKeys();

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    env: 'test',
    port: 0,
    mongoUri: 'memory',
    corsOrigins: ['http://localhost:5173'],
    vapid: {
      publicKey: vapidKeys.publicKey,
      privateKey: vapidKeys.privateKey,
      subject: 'mailto:test@example.com',
    },
    rateLimit: { enabled: false, windowMs: 60_000, max: 100, reportMax: 100, pushMax: 100 },
    ...overrides,
  };
}

export function testApp(overrides: Partial<AppConfig> = {}) {
  return createApp(testConfig(overrides));
}

export const sampleReportBody = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  category: 'facilities',
  title: 'Broken door handle in building C',
  description: 'The door handle of room C-204 came off and the door cannot be locked.',
  clientCreatedAt: new Date().toISOString(),
};

export const sampleSubscription = {
  endpoint: 'https://push.example.test/sub/abc123',
  keys: {
    p256dh: 'BEl62i91xEUhVb2Jh3L0a8p2h1c9Gq0pYQ3B0Nk2Q1I8pF2sVf8k3H0d0aQ0d9zQ5tGq2H1pRkQ5lQ0mNzI1o',
    auth: 'kF8hZ2Qp9G0a1b2C3d4E5f',
  },
};
