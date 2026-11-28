import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, getAnnouncements, getPublicVapidKey } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('HTTP client', () => {
  it('uses the real announcement query contract and unwraps the API envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        success: true,
        data: { items: [], total: 0, page: 1, limit: 5 },
      }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getAnnouncements({ search: 'biblioteca', category: 'campus', page: 1, limit: 5 }))
      .resolves.toEqual({ items: [], total: 0, page: 1, limit: 5 });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/announcements?search=biblioteca&category=campus&page=1&limit=5',
      expect.objectContaining({ headers: {} }),
    );
  });

  it('surfaces backend errors instead of returning success-shaped fallbacks', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        success: false,
        error: { code: 'PUSH_NOT_CONFIGURED', message: 'Push is disabled' },
      }), { status: 503 }),
    ));

    await expect(getPublicVapidKey()).rejects.toMatchObject({
      name: 'ApiClientError',
      message: 'Push is disabled',
      status: 503,
      code: 'PUSH_NOT_CONFIGURED',
    } satisfies Partial<ApiClientError>);
  });

  it('converts network rejection into an explicit client error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(getAnnouncements()).rejects.toMatchObject({
      message: 'offline',
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });
});
