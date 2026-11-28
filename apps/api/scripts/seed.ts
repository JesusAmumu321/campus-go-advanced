import 'dotenv/config';
import mongoose from 'mongoose';
import { loadConfig } from '../src/config.js';
import { seedDemoAnnouncements } from './demo-data.js';

const config = loadConfig();

async function main(): Promise<void> {
  await mongoose.connect(config.mongoUri);
  const result = await seedDemoAnnouncements();
  console.log(
    `[seed] ${result.insertedOrUpdated} [DEMO] announcements upserted (demo data only — not official university communications)`,
  );
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});
