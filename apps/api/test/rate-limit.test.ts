import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { testApp } from './helpers.js';

describe('rate limiting', () => {
  it('returns 429 with a consistent envelope once the limit is exceeded', async () => {
    const app = testApp({
      rateLimit: { enabled: true, windowMs: 60_000, max: 3, reportMax: 2, pushMax: 2 },
    });

    const statuses: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      const res = await request(app).get('/api/health');
      statuses.push(res.status);
    }

    expect(statuses).toEqual([200, 200, 200, 429]);
  });

  it('enforces a stricter limit on report creation', async () => {
    const app = testApp({
      rateLimit: { enabled: true, windowMs: 60_000, max: 100, reportMax: 1, pushMax: 1 },
    });
    const body = {
      id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
      category: 'it',
      title: 'Rate limit probe',
      description: 'Checking the report creation rate limit.',
      clientCreatedAt: new Date().toISOString(),
    };

    const first = await request(app).post('/api/reports').send(body);
    const second = await request(app)
      .post('/api/reports')
      .send({ ...body, id: '7c9e6679-7425-40de-944b-e07fc1f90ae8' });

    expect(first.status).toBe(201);
    expect(second.status).toBe(429);
    expect(second.body.error.code).toBe('RATE_LIMITED');
  });
});
