import { Router } from 'express';
import mongoose from 'mongoose';
import { ok } from '../utils/http.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const mongoConnected = mongoose.connection.readyState === 1;
  ok(res, {
    status: 'ok',
    service: 'campusgo-api',
    uptimeSeconds: Math.round(process.uptime()),
    mongo: mongoConnected ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});
