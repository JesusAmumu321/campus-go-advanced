import express, { type Express } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import type { AppConfig } from './config.js';
import { createRateLimiters } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { healthRouter } from './routes/health.js';
import { announcementsRouter } from './routes/announcements.js';
import { createReportsRouter } from './routes/reports.js';
import { createPushRouter } from './routes/push.js';
import { configureWebPush } from './services/pushService.js';

export function createApp(config: AppConfig): Express {
  configureWebPush(config.vapid);

  const app = express();
  app.disable('x-powered-by');
  // Behind a single reverse proxy in production (Render, Netlify, ...).
  app.set('trust proxy', config.env === 'production' ? 1 : false);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin / curl requests (no Origin header) and the configured list.
        if (!origin || config.corsOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  const limits = createRateLimiters(config);
  app.use('/api', limits.api);
  app.use('/api/health', healthRouter);
  app.use('/api/announcements', announcementsRouter);
  app.use('/api/reports', createReportsRouter(config));
  app.use('/api/push', createPushRouter(config));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
