import { useCallback, useEffect, useState } from 'react';
import type { LocalIncidentReport } from '@campusgo/shared';
import { getLocalReports } from '../lib/db';
import { retryFailedReports, syncPendingReports } from '../lib/sync';
import {
  getPublicVapidKey,
  sendTestPush,
  subscribePush,
  unsubscribePush,
} from '../lib/api';
import { urlBase64ToUint8Array } from '../lib/geolocation';

function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) {
    return Promise.reject(new Error('Este navegador no admite Service Worker.'));
  }
  return navigator.serviceWorker.register('/sw.js');
}

function getPushManager(registration: ServiceWorkerRegistration): PushManager {
  if (!('PushManager' in window)) throw new Error('Este navegador no admite Web Push.');
  return registration.pushManager;
}

const statusNames: Record<LocalIncidentReport['syncState'], string> = {
  pending: 'Pendiente',
  syncing: 'Sincronizando',
  synced: 'Sincronizado',
  error: 'Error',
};

export default function SettingsPage() {
  const [reports, setReports] = useState<LocalIncidentReport[]>([]);
  const [pushState, setPushState] = useState('Consultando estado…');
  const [pushError, setPushError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [pushBusy, setPushBusy] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);

  const refreshReports = useCallback(async () => {
    try {
      setReports(await getLocalReports());
      setSyncError('');
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'No se pudo consultar la cola local.');
    }
  }, []);

  const refreshPush = useCallback(async () => {
    const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    setPushSupported(supported);
    if (!supported) {
      setPushState('No disponible en este navegador.');
      return;
    }
    try {
      const registration = await serviceWorkerRegistration();
      const current = await getPushManager(registration).getSubscription();
      setSubscription(current);
      setPushState(current ? `Suscripción activa (${Notification.permission}).` : `Sin suscripción (${Notification.permission}).`);
    } catch (error) {
      setPushState(error instanceof Error ? error.message : 'No se pudo consultar Push.');
    }
  }, []);

  useEffect(() => {
    void refreshReports();
    void refreshPush();
    const refresh = () => { void refreshReports(); };
    window.addEventListener('online', refresh);
    window.addEventListener('campusgo:reports-updated', refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('campusgo:reports-updated', refresh);
    };
  }, [refreshReports, refreshPush]);

  async function enablePush() {
    setPushError('');
    setPushBusy(true);
    try {
      if (!('Notification' in window)) throw new Error('Las notificaciones no están disponibles.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error(permission === 'denied' ? 'El permiso fue denegado en el navegador.' : 'No se concedió permiso para notificaciones.');
      const registration = await serviceWorkerRegistration();
      const manager = getPushManager(registration);
      const existing = await manager.getSubscription();
      const { publicKey } = await getPublicVapidKey();
      const current = existing ?? await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const data = current.toJSON();
      if (!data.endpoint || !data.keys?.p256dh || !data.keys.auth) {
        throw new Error('El navegador devolvió una suscripción incompleta.');
      }
      await subscribePush({
        endpoint: data.endpoint,
        keys: { p256dh: data.keys.p256dh, auth: data.keys.auth },
        ...(current.expirationTime !== null ? { expirationTime: current.expirationTime } : {}),
      });
      setSubscription(current);
      setPushState('Suscripción activa; registrada en el servidor.');
    } catch (error) {
      setPushError(error instanceof Error ? error.message : 'No se pudo activar Web Push.');
      await refreshPush();
    } finally {
      setPushBusy(false);
    }
  }

  async function disablePush() {
    if (!subscription) return;
    setPushError('');
    setPushBusy(true);
    try {
      await unsubscribePush(subscription.endpoint);
      const removed = await subscription.unsubscribe();
      if (!removed) throw new Error('El navegador no pudo cancelar la suscripción local.');
      setSubscription(null);
      setPushState('Notificaciones desactivadas.');
    } catch (error) {
      setPushError(error instanceof Error ? error.message : 'No se pudo cancelar la suscripción.');
    } finally {
      setPushBusy(false);
    }
  }

  async function testPush() {
    setPushError('');
    setPushBusy(true);
    try {
      if (!subscription) throw new Error('Activa una suscripción antes de enviar una prueba.');
      const result = await sendTestPush(subscription.endpoint);
      if (result.failed > 0) {
        const failure = result.results.find((item) => !item.ok);
        if (failure?.statusCode === 404 || failure?.statusCode === 410) {
          await subscription.unsubscribe();
          setSubscription(null);
          setPushState('La suscripción expiró y el servidor la eliminó. Actívala de nuevo.');
        }
        throw new Error(failure?.error ?? `${result.failed} notificación(es) no fueron aceptadas.`);
      }
      setPushState('El servidor aceptó la notificación de prueba para entrega.');
    } catch (error) {
      setPushError(error instanceof Error ? error.message : 'Falló la notificación de prueba.');
    } finally {
      setPushBusy(false);
    }
  }

  async function syncNow() {
    setSyncError('');
    try {
      await syncPendingReports();
      await refreshReports();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'No se pudo sincronizar la cola.');
    }
  }

  async function retrySync() {
    setSyncError('');
    try {
      await retryFailedReports();
      await refreshReports();
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'No se pudo reintentar la sincronización.');
    }
  }

  const pendingCount = reports.filter((report) => report.syncState !== 'synced').length;
  return (
    <section className="container section-block settings-page">
      <div className="page-intro"><span className="eyebrow">Preferencias</span><h1>Configuración</h1><p>Administra notificaciones y revisa el estado de tus reportes guardados.</p></div>
      <section className="settings-card" aria-labelledby="push-heading">
        <div className="settings-heading"><div><span className="settings-icon" aria-hidden="true">◉</span><div><h2 id="push-heading">Notificaciones push</h2><p>{pushState}</p></div></div></div>
        {pushError && <p className="notice notice-error" role="alert">{pushError}</p>}
        <p>La activación solicita permiso únicamente después de pulsar el botón. Las pruebas usan el servicio Web Push del servidor y están desactivadas en producción.</p>
        <div className="button-row">
          {!subscription ? <button className="button button-primary" onClick={() => void enablePush()} disabled={pushBusy || !pushSupported}>Activar notificaciones</button> : <><button className="button button-secondary" onClick={() => void testPush()} disabled={pushBusy}>Enviar notificación de prueba</button><button className="button button-quiet" onClick={() => void disablePush()} disabled={pushBusy}>Desactivar</button></>}
        </div>
        {!pushSupported && <p className="muted">Se necesita un navegador compatible y un contexto seguro (HTTPS o localhost).</p>}
      </section>
      <section className="settings-card" aria-labelledby="sync-heading">
        <div className="settings-heading"><div><span className="settings-icon" aria-hidden="true">↻</span><div><h2 id="sync-heading">Sincronización de reportes</h2><p>{pendingCount} pendiente(s) o con error · {reports.filter((report) => report.syncState === 'synced').length} sincronizado(s)</p></div></div></div>
        {syncError && <p className="notice notice-error" role="alert">{syncError}</p>}
        <div className="button-row">
          <button className="button button-primary" onClick={() => void syncNow()} disabled={!navigator.onLine || pendingCount === 0}>Sincronizar ahora</button>
          <button className="button button-secondary" onClick={() => void retrySync()} disabled={!navigator.onLine || !reports.some((report) => report.syncState === 'error')}>Reintentar errores</button>
        </div>
        {reports.length === 0 ? <p className="muted">Aún no hay reportes guardados en este dispositivo.</p> : (
          <ul className="report-status-list">
            {[...reports].reverse().map((report) => <li key={report.id}><div><strong>{report.title}</strong><span>{new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(report.clientCreatedAt))}</span>{report.syncError && <span className="sync-error">{report.syncError}</span>}</div><span className={`sync-pill sync-${report.syncState}`}>{statusNames[report.syncState]}</span></li>)}
          </ul>
        )}
      </section>
    </section>
  );
}
