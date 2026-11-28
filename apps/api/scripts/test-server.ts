/**
 * Self-contained API server for end-to-end tests:
 * starts an in-memory MongoDB, seeds [DEMO] announcements and serves the real API.
 * No external services or secrets required.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const port = process.env.E2E_API_PORT ?? '4100';
const webOrigin = process.env.E2E_WEB_ORIGIN ?? 'http://localhost:4173';

const mongod = await MongoMemoryServer.create();
process.env.MONGO_URI = mongod.getUri();
process.env.PORT = port;
process.env.CORS_ORIGINS = webOrigin;
process.env.RATE_LIMIT_ENABLED = 'false';

const { loadConfig } = await import('../src/config.js');
const { createApp } = await import('../src/app.js');
const { seedDemoAnnouncements } = await import('./demo-data.js');

const config = loadConfig();
const app = createApp(config);

await mongoose.connect(config.mongoUri);
await seedDemoAnnouncements();

const server = app.listen(config.port, () => {
  console.log(`[test-server] API ready on http://localhost:${config.port}`);
});

async function shutdown(): Promise<void> {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
