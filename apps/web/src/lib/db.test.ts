import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Announcement, CreateReportInput } from '@campusgo/shared';
import {
  getAnnouncementFromCache,
  getAnnouncementsFromCache,
  getLocalReports,
  resetDatabaseForTests,
  saveAnnouncements,
  saveLocalReport,
  updateReportState,
} from './db';

const announcement: Announcement = {
  id: 'notice-1',
  title: 'Biblioteca',
  body: 'Horario actualizado',
  category: 'campus',
  author: 'Administración',
  publishedAt: '2026-01-02T10:00:00.000Z',
  tags: [],
  demo: true,
};

const report: CreateReportInput = {
  id: '0b8f1f6e-1c2a-4a4a-9a1a-0000000000aa',
  category: 'facilities',
  title: 'Luz fundida',
  description: 'La lámpara del pasillo no enciende.',
  clientCreatedAt: '2026-01-02T10:00:00.000Z',
};

beforeEach(async () => resetDatabaseForTests());
afterEach(async () => resetDatabaseForTests());

describe('IndexedDB persistence', () => {
  it('stores and reads announcements for offline display', async () => {
    await saveAnnouncements([announcement]);
    await expect(getAnnouncementsFromCache()).resolves.toEqual([announcement]);
    await expect(getAnnouncementFromCache(announcement.id)).resolves.toEqual(announcement);
  });

  it('retains report data and updates its synchronization status', async () => {
    await saveLocalReport(report);
    await updateReportState(report.id, 'error', 'network unavailable');
    const [saved] = await getLocalReports();
    expect(saved).toMatchObject({
      ...report,
      syncState: 'error',
      syncError: 'network unavailable',
    });
  });

  it('rejects a status update for a report that was never persisted', async () => {
    await expect(updateReportState(report.id, 'synced')).rejects.toThrow('No se encontró el reporte local');
  });
});
