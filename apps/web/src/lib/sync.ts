import type { CreateReportInput, LocalIncidentReport } from '@campusgo/shared';
import { createReport } from './api';
import { getLocalReports, saveLocalReport, updateReportState } from './db';

let activeSync: Promise<void> | undefined;

export async function queueReport(input: CreateReportInput): Promise<LocalIncidentReport> {
  const existing = (await getLocalReports()).find((report) => report.id === input.id);
  if (existing) return existing;
  await saveLocalReport(input);
  const [saved] = (await getLocalReports()).filter((report) => report.id === input.id);
  if (!saved) throw new Error('No se pudo confirmar el guardado local del reporte.');
  return saved;
}

export function syncPendingReports(): Promise<void> {
  if (activeSync) return activeSync;
  activeSync = performSync().finally(() => {
    activeSync = undefined;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('campusgo:reports-updated'));
    }
  });
  return activeSync;
}

async function performSync(): Promise<void> {
  const reports = await getLocalReports();
  const candidates = reports.filter(
    (report) =>
      report.syncState === 'pending' ||
      report.syncState === 'syncing' ||
      report.syncState === 'error',
  );
  for (const report of candidates) {
    await synchronizeReport(report);
  }
}

async function synchronizeReport(report: LocalIncidentReport): Promise<void> {
  await updateReportState(report.id, 'syncing');
  const { syncState: _syncState, syncError: _syncError, ...payload } = report;
  try {
    const response = await createReport(payload);
    if (response.report.id !== report.id) {
      throw new Error('El servidor confirmó un UUID distinto al del reporte enviado.');
    }
    await updateReportState(report.id, 'synced');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error desconocido al sincronizar.';
    await updateReportState(report.id, 'error', message);
  }
}

export async function submitReport(input: CreateReportInput): Promise<LocalIncidentReport> {
  const saved = await queueReport(input);
  if (navigator.onLine) await syncPendingReports();
  const latest = (await getLocalReports()).find((report) => report.id === saved.id);
  if (!latest) throw new Error('El reporte local desapareció durante la sincronización.');
  return latest;
}

export async function retryFailedReports(): Promise<void> {
  const reports = await getLocalReports();
  for (const report of reports) {
    if (report.syncState === 'error') await updateReportState(report.id, 'pending');
  }
  await syncPendingReports();
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void syncPendingReports().catch((error: unknown) => {
      console.error('No se pudo leer o sincronizar la cola de reportes:', error);
    });
  });
}
