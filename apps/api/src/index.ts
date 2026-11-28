import 'dotenv/config';
import mongoose from 'mongoose';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

const config = loadConfig();

if (!config.vapid) {
  console.warn(
    '[api] VAPID keys are not configured — push endpoints will respond 503 (PUSH_NOT_CONFIGURED).',
  );
}

const app = createApp(config);

async function main(): Promise<void> {
  await mongoose.connect(config.mongoUri);
  console.log('[api] connected to MongoDB');

  const server = app.listen(config.port, () => {
    console.log(`[api] listening on http://localhost:${config.port} (${config.env})`);
  });

  const shutdown = (signal: string): void => {
    console.log(`[api] ${signal} received, shutting down`);
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[api] failed to start:', err);
  process.exit(1);
});
