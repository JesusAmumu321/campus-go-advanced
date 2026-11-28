import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { testApp } from './helpers.js';
import { seedDemoAnnouncements } from '../scripts/demo-data.js';

describe('GET /api/announcements', () => {
  // Fresh demo data per test (the global setup clears the DB after each test).
  beforeEach(async () => {
    await seedDemoAnnouncements();
  });

  it('lists paginated demo announcements, newest first', async () => {
    const res = await request(testApp()).get('/api/announcements');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { items, total, page, limit } = res.body.data;
    expect(total).toBe(8);
    expect(page).toBe(1);
    expect(limit).toBe(20);
    expect(items).toHaveLength(8);
    const dates = items.map((a: { publishedAt: string }) => a.publishedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('marks every seeded item as demo data', async () => {
    const res = await request(testApp()).get('/api/announcements');
    for (const item of res.body.data.items) {
      expect(item.demo).toBe(true);
      expect(item.title).toContain('[DEMO]');
      expect(item.author).toBe('CampusGo Demo Data');
    }
  });

  it('filters by category', async () => {
    const res = await request(testApp()).get('/api/announcements?category=academic');

    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(2);
    for (const item of res.body.data.items) {
      expect(item.category).toBe('academic');
    }
  });

  it('searches title, body and tags case-insensitively', async () => {
    const byTitle = await request(testApp()).get('/api/announcements?search=LIBRARY');
    expect(byTitle.body.data.total).toBe(1);
    expect(byTitle.body.data.items[0].title).toMatch(/library/i);

    const byTag = await request(testApp()).get('/api/announcements?search=wifi');
    expect(byTag.body.data.total).toBe(1);
    expect(byTag.body.data.items[0].tags).toContain('wifi');
  });

  it('treats regex metacharacters in search as literal text', async () => {
    const res = await request(testApp()).get('/api/announcements?search=.*');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(0);
  });

  it('paginates results', async () => {
    const res = await request(testApp()).get('/api/announcements?limit=3&page=2');

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(3);
    expect(res.body.data.page).toBe(2);
    expect(res.body.data.total).toBe(8);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request(testApp()).get('/api/announcements?category=bogus');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns a single announcement by id', async () => {
    const list = await request(testApp()).get('/api/announcements?limit=1');
    const id = list.body.data.items[0].id;

    const res = await request(testApp()).get(`/api/announcements/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(id);
    expect(res.body.data.title).toContain('[DEMO]');
  });

  it('returns 404 envelope for an unknown id', async () => {
    const res = await request(testApp()).get(
      '/api/announcements/0b8f1f6e-1c2a-4a4a-9a1a-0000000000ff',
    );
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      error: expect.objectContaining({ code: 'NOT_FOUND' }),
    });
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(testApp()).get('/api/announcements/not-a-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
