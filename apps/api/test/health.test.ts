import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { testApp } from './helpers.js';
import { errorHandler } from '../src/middleware/error.js';

describe('GET /api/health', () => {
  it('reports service and database status in the standard envelope', async () => {
    const app = testApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('campusgo-api');
    expect(res.body.data.mongo).toBe('connected');
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(typeof res.body.data.time).toBe('string');
  });

  it('returns a JSON envelope for unknown routes', async () => {
    const app = testApp();
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: expect.objectContaining({ code: 'NOT_FOUND' }),
    });
  });

  it('does not expose internal messages on unclassified client errors', async () => {
    const app = express();
    app.get('/failure', (_req, _res, next) => {
      next(Object.assign(new Error('private database diagnostic'), { status: 400 }));
    });
    app.use(errorHandler);

    const res = await request(app).get('/failure');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Bad request');
    expect(JSON.stringify(res.body)).not.toContain('private database diagnostic');
  });
});
