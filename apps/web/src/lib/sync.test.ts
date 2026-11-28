import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateReportInput } from '@campusgo/shared';
import { getLocalReports, resetDatabaseForTests, updateReportState } from './db';

vi.mock('./api', () => ({
  createReport: vi.fn(),
}));

import { createReport } from './api';
import { queueReport, retryFailedReports, submitReport, syncPendingReports } from './sync';

const input: CreateReportInput = {
  id: '0b8f1f6e-1c2a-4a4a-9a1a-0000000000aa',
  category: 'facilities',
  title: 'Luz fundida',
  description: 'La lámpara del pasillo no enciende.',
  clientCreatedAt: '2026-01-02T10:00:00.000Z',
};

beforeEach(async () => {
  await resetDatabaseForTests();
  vi.mocked(createReport).mockReset();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
});

afterEach(async () => {
  await resetDatabaseForTests();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
});

describe('offline report queue', () => {
  it('persists offline and does not contact the server until requested', async () => {
    const saved = await submitReport(input);
    expect(saved.syncState).toBe('pending');
    expect(saved.id).toBe(input.id);
    expect(createReport).not.toHaveBeenCalled();
  });

  it('reuses the existing id for retries and only marks synced after server confirmation', async () => {
    await queueReport(input);
    vi.mocked(createReport)
      .mockRejectedValueOnce(new Error('temporarily unavailable'))
      .mockResolvedValueOnce({ report: { ...input, createdAt: input.clientCreatedAt }, idempotent: true });

    await syncPendingReports();
    expect(await getLocalReports()).toMatchObject([{ id: input.id, syncState: 'error' }]);

    await retryFailedReports();
    const [report] = await getLocalReports();
    expect(report?.syncState).toBe('synced');
    expect(vi.mocked(createReport).mock.calls.map(([payload]) => payload.id)).toEqual([input.id, input.id]);
  });

  it('retries a report left syncing after the page was interrupted', async () => {
    await queueReport(input);
    await updateReportState(input.id, 'syncing');
    vi.mocked(createReport).mockResolvedValue({
      report: { ...input, createdAt: input.clientCreatedAt },
      idempotent: true,
    });

    await syncPendingReports();

    expect(await getLocalReports()).toMatchObject([{ id: input.id, syncState: 'synced' }]);
    expect(vi.mocked(createReport).mock.calls.map(([payload]) => payload.id)).toEqual([input.id]);
  });

  it('keeps the queued report retryable if the server confirms a different UUID', async () => {
    await queueReport(input);
    vi.mocked(createReport).mockResolvedValue({
      report: { ...input, id: '7c9e6679-7425-40de-944b-e07fc1f90ae7', createdAt: input.clientCreatedAt },
      idempotent: false,
    });

    await syncPendingReports();

    expect(await getLocalReports()).toMatchObject([
      { id: input.id, syncState: 'error', syncError: expect.stringContaining('UUID distinto') },
    ]);
  });

  it('does not replace a queued report when the same UUID is submitted again', async () => {
    await queueReport(input);
    await queueReport({ ...input, title: 'Different content' });
    expect(await getLocalReports()).toMatchObject([{ id: input.id, title: input.title }]);
  });
});
