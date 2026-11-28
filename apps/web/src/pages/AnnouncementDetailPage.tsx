import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Announcement } from '@campusgo/shared';
import { ApiClientError, getAnnouncement } from '../lib/api';
import { getAnnouncementFromCache, saveAnnouncements } from '../lib/db';
import { useConnectivity } from '../hooks/useConnectivity';

export default function AnnouncementDetailPage() {
  const { id = '' } = useParams();
  const online = useConnectivity();
  const [announcement, setAnnouncement] = useState<Announcement>();
  const [error, setError] = useState('');
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    let active = true;
    setAnnouncement(undefined);
    setError('');
    void (async () => {
      try {
        const item = await getAnnouncement(id);
        if (active) {
          setAnnouncement(item);
          setFromCache(false);
        }
        try {
          await saveAnnouncements([item]);
        } catch (reason) {
          if (active) {
            setError(`Aviso cargado, pero no se pudo guardar para uso offline: ${reason instanceof Error ? reason.message : 'error de almacenamiento'}`);
          }
        }
      } catch (reason: unknown) {
        let cached: Announcement | undefined;
        try {
          cached = await getAnnouncementFromCache(id);
        } catch (cacheError) {
          if (active) {
            setError(`No se pudo cargar el aviso ni acceder al almacenamiento local: ${cacheError instanceof Error ? cacheError.message : 'error local'}`);
          }
          return;
        }
        if (active && cached) {
          setAnnouncement(cached);
          setFromCache(true);
        } else if (active) {
          setError(reason instanceof ApiClientError ? reason.message : 'No se pudo cargar el aviso.');
        }
      }
    })();
    return () => { active = false; };
  }, [id, online]);

  if (error) return <section className="container section-block"><p className="notice notice-error" role="alert">{error}</p><Link className="text-link" to="/announcements">Volver a avisos</Link></section>;
  if (!announcement) return <section className="container section-block"><p role="status">Cargando aviso…</p></section>;
  return (
    <article className="container detail-page">
      <Link className="back-link" to="/announcements">← Volver a avisos</Link>
      {fromCache && <p className="notice notice-info">Aviso consultado desde el almacenamiento local.</p>}
      {announcement.demo && <p className="demo-banner">Aviso de demostración — no es una comunicación oficial.</p>}
      <p className="eyebrow">{announcement.category} · {announcement.author}</p>
      <h1>{announcement.title}</h1>
      <time dateTime={announcement.publishedAt}>{new Intl.DateTimeFormat('es-MX', { dateStyle: 'full' }).format(new Date(announcement.publishedAt))}</time>
      <div className="detail-body">{announcement.body}</div>
      {announcement.tags.length > 0 && <ul className="tag-list" aria-label="Etiquetas">{announcement.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>}
    </article>
  );
}
