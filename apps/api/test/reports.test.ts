import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { sampleReportBody, testApp } from './helpers.js';

describe('POST /api/reports', () => {
  it('creates a report and echoes the client UUID', async () => {
    const res = await request(testApp()).post('/api/reports').send(sampleReportBody);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.idempotent).toBe(false);
    expect(res.body.data.report.id).toBe(sampleReportBody.id);
    expect(res.body.data.report.title).toBe(sampleReportBody.title);
  });

  it('is idempotent: replaying the same UUID returns the original report', async () => {
    const app = testApp();
    const first = await request(app).post('/api/reports').send(sampleReportBody);
    const replay = await request(app).post('/api/reports').send(sampleReportBody);

    expect(replay.status).toBe(200);
    expect(replay.body.data.idempotent).toBe(true);
    expect(replay.body.data.report.id).toBe(first.body.data.report.id);
    expect(replay.body.data.report.createdAt).toBe(first.body.data.report.createdAt);
  });

  it('stores geolocation when provided', async () => {
    const res = await request(testApp())
      .post('/api/reports')
      .send({
        ...sampleReportBody,
        id: '0b8f1f6e-1c2a-4a4a-9a1a-0000000000aa',
        location: { lat: 48.1374, lng: 11.5755, accuracy: 12.5 },
      });

    expect(res.status).toBe(201);
    expect(res.body.data.report.location).toEqual({
      lat: 48.1374,
      lng: 11.5755,
      accuracy: 12.5,
    });
  });

  it('rejects invalid payloads with a consistent error envelope', async () => {
    const res = await request(testApp())
      .post('/api/reports')
      .send({ ...sampleReportBody, id: 'not-a-uuid', title: 'x' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('rejects out-of-range coordinates', async () => {
    const res = await request(testApp())
      .post('/api/reports')
      .send({
        ...sampleReportBody,
        id: '0b8f1f6e-1c2a-4a4a-9a1a-0000000000bb',
        location: { lat: 91, lng: 200 },
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('reads a stored report back by id', async () => {
    const app = testApp();
    const created = await request(app).post('/api/reports').send(sampleReportBody);

    const res = await request(app).get(`/api/reports/${created.body.data.report.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(sampleReportBody.id);
    expect(res.body.data.description).toBe(sampleReportBody.description);
  });

  it('returns 404 envelope for an unknown report', async () => {
    const res = await request(testApp()).get(
      '/api/reports/0b8f1f6e-1c2a-4a4a-9a1a-0000000000cc',
    );
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
