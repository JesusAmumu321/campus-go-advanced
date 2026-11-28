import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Announcement } from '@campusgo/shared';
import { ApiClientError, getAnnouncements } from '../lib/api';
import { getAnnouncementsFromCache, saveAnnouncements } from '../lib/db';
import { AnnouncementCard } from '../components/AnnouncementCard';
import { useConnectivity } from '../hooks/useConnectivity';

const categories = [
  ['', 'Todas las categorías'],
  ['campus', 'Campus'],
  ['academic', 'Académico'],
  ['events', 'Eventos'],
  ['emergency', 'Emergencia'],
  ['maintenance', 'Mantenimiento'],
] as const;

export default function AnnouncementsPage({ recentOnly = false }: { recentOnly?: boolean }) {
  const online = useConnectivity();
  const [items, setItems] = useState<Announcement[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    void (async () => {
      try {
        const result = await getAnnouncements({
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category ? { category } : {}),
          page: 1,
          limit: recentOnly ? 5 : 20,
        });
        if (!active) return;
        setItems(result.items);
        setFromCache(false);
        try {
          await saveAnnouncements(result.items);
        } catch (reason) {
          if (active) {
            setError(`Avisos cargados, pero no se pudieron guardar para uso offline: ${reason instanceof Error ? reason.message : 'error de almacenamiento'}`);
          }
        }
      } catch (reason: unknown) {
        let cached: Announcement[];
        try {
          cached = await getAnnouncementsFromCache();
        } catch (cacheError) {
          if (active) {
            setError(`No se pudieron cargar avisos ni acceder al almacenamiento local: ${cacheError instanceof Error ? cacheError.message : 'error local'}`);
          }
          return;
        }
        if (active && cached.length > 0) {
          const normalizedSearch = search.trim().toLocaleLowerCase();
          setItems(cached.filter((item) =>
            (!category || item.category === category) &&
            (!normalizedSearch || `${item.title} ${item.body} ${item.tags.join(' ')}`.toLocaleLowerCase().includes(normalizedSearch)),
          ).slice(0, recentOnly ? 5 : 20));
          setFromCache(true);
        } else if (active) {
          setError(reason instanceof ApiClientError ? reason.message : 'No se pudieron cargar los avisos.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [search, category, recentOnly, online]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setSearch(String(data.get('search') ?? ''));
    setCategory(String(data.get('category') ?? ''));
  }

  return (
    <>
      <section className="hero">
        <div className="container hero-content">
          <div className="hero-copy">
            <span className="eyebrow">Tu campus, siempre conectado</span>
            <h1>Todo lo que pasa en tu campus.</h1>
            <p>Consulta avisos importantes y ayúdanos a mejorar los espacios universitarios.</p>
            <div className="hero-actions">
              <Link className="button button-light" to="/announcements">Explorar avisos</Link>
              <Link className="button button-outline" to="/report">Reportar incidencia</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-sun" />
            <div className="hero-building"><i /><i /><i /><i /><i /><i /></div>
            <div className="hero-ground" />
          </div>
        </div>
      </section>
      <section className="container section-block">
        <div className="section-heading">
          <div><span className="eyebrow">Mantente al día</span><h2>{recentOnly ? 'Avisos recientes' : 'Avisos del campus'}</h2></div>
          {recentOnly && <Link className="text-link" to="/announcements">Ver todos <span aria-hidden="true">→</span></Link>}
        </div>
        {!recentOnly && (
          <form className="filter-bar" onSubmit={submitSearch}>
            <label className="search-field">
              <span className="sr-only">Buscar avisos</span>
              <input name="search" type="search" placeholder="Buscar avisos..." defaultValue={search} />
            </label>
            <label>
              <span className="sr-only">Filtrar por categoría</span>
              <select name="category" defaultValue={category}>
                {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <button className="button button-primary" type="submit">Buscar</button>
          </form>
        )}
        {fromCache && <p className="notice notice-info" role="status">Mostrando avisos guardados en este dispositivo. Se actualizarán al recuperar conexión.</p>}
        {loading && <p className="state-message" role="status">Cargando avisos…</p>}
        {!loading && error && <div className="notice notice-error" role="alert">{error} <button className="text-button" onClick={() => setSearch((value) => `${value} `)}>Reintentar</button></div>}
        {!loading && !error && items.length === 0 && <p className="state-message">No hay avisos que coincidan con tu búsqueda.</p>}
        {!loading && items.length > 0 && (
          <div className="announcement-grid">
            {items.map((item) => <AnnouncementCard key={item.id} announcement={item} />)}
          </div>
        )}
      </section>
      <section className="report-cta">
        <div className="container cta-inner">
          <div><span className="eyebrow">Tu voz mejora el campus</span><h2>¿Detectaste algo que necesita atención?</h2><p>Envía un reporte. Puedes guardarlo ahora y sincronizarlo cuando vuelvas a estar en línea.</p></div>
          <Link className="button button-light" to="/report">Crear un reporte <span aria-hidden="true">→</span></Link>
        </div>
      </section>
    </>
  );
}
