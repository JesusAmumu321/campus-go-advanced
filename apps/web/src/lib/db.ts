import type {
  Announcement,
  CreateReportInput,
  LocalIncidentReport,
  SyncState,
} from '@campusgo/shared';

const DATABASE_NAME = 'campusgo';
const DATABASE_VERSION = 1;
const ANNOUNCEMENTS = 'announcements';
const REPORTS = 'reports';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(ANNOUNCEMENTS)) {
        database.createObjectStore(ANNOUNCEMENTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(REPORTS)) {
        const store = database.createObjectStore(REPORTS, { keyPath: 'id' });
        store.createIndex('syncState', 'syncState');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
    request.onblocked = () => reject(new Error('La base local está bloqueada por otra pestaña.'));
  });
}

async function withStore<T>(
  name: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(name, mode);
    const request = operation(transaction.objectStore(name));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falló la operación local.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error('Falló la transacción local.'));
    };
    transaction.onabort = () => {
      database.close();
      reject(transaction.error ?? new Error('La operación local fue cancelada.'));
    };
  });
}

export async function saveAnnouncements(items: Announcement[]): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(ANNOUNCEMENTS, 'readwrite');
    const store = transaction.objectStore(ANNOUNCEMENTS);
    for (const item of items) store.put(item);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('No se pudieron guardar los avisos.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('No se pudieron guardar los avisos.'));
  }).finally(() => database.close());
}

export function getAnnouncementsFromCache(): Promise<Announcement[]> {
  return withStore(ANNOUNCEMENTS, 'readonly', (store) => store.getAll());
}

export function getAnnouncementFromCache(id: string): Promise<Announcement | undefined> {
  return withStore(ANNOUNCEMENTS, 'readonly', (store) => store.get(id));
}

export function saveLocalReport(
  input: CreateReportInput,
  syncState: SyncState = 'pending',
): Promise<IDBValidKey> {
  return withStore(REPORTS, 'readwrite', (store) =>
    store.put({ ...input, syncState } satisfies LocalIncidentReport),
  );
}

export function updateReportState(
  id: string,
  syncState: SyncState,
  syncError?: string,
): Promise<IDBValidKey> {
  return new Promise(async (resolve, reject) => {
    let database: IDBDatabase | undefined;
    try {
      database = await openDatabase();
      const transaction = database.transaction(REPORTS, 'readwrite');
      const store = transaction.objectStore(REPORTS);
      const get = store.get(id);
      get.onsuccess = () => {
        const existing = get.result as LocalIncidentReport | undefined;
        if (!existing) {
          transaction.abort();
          return;
        }
        store.put({
          ...existing,
          syncState,
          ...(syncError ? { syncError } : { syncError: undefined }),
        });
      };
      transaction.oncomplete = () => {
        database?.close();
        resolve(id);
      };
      transaction.onerror = () => {
        database?.close();
        reject(transaction.error ?? new Error('No se pudo actualizar el reporte.'));
      };
      transaction.onabort = () => {
        database?.close();
        reject(transaction.error ?? new Error(`No se encontró el reporte local ${id}.`));
      };
    } catch (error) {
      database?.close();
      reject(error);
    }
  });
}

export function getLocalReports(): Promise<LocalIncidentReport[]> {
  return withStore(REPORTS, 'readonly', (store) => store.getAll());
}

export async function getPendingReports(): Promise<LocalIncidentReport[]> {
  return (await getLocalReports()).filter(
    (report) =>
      report.syncState === 'pending' ||
      report.syncState === 'syncing' ||
      report.syncState === 'error',
  );
}

export function resetDatabaseForTests(): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DATABASE_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('No se pudo reiniciar IndexedDB.'));
  });
}
