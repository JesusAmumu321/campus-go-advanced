import type { Announcement } from '@campusgo/shared';
import { Link } from 'react-router-dom';

const categoryLabels: Record<Announcement['category'], string> = {
  campus: 'Campus',
  academic: 'Académico',
  events: 'Eventos',
  emergency: 'Emergencia',
  maintenance: 'Mantenimiento',
};

export function AnnouncementCard({ announcement }: { announcement: Announcement }) {
  return (
    <article className="announcement-card">
      <div className="card-meta">
        <span className="category-tag">{categoryLabels[announcement.category]}</span>
        {announcement.demo && <span className="demo-tag">Demostración</span>}
        <time dateTime={announcement.publishedAt}>
          {new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium' }).format(new Date(announcement.publishedAt))}
        </time>
      </div>
      <h3><Link to={`/announcements/${encodeURIComponent(announcement.id)}`}>{announcement.title}</Link></h3>
      <p>{announcement.body}</p>
      <div className="card-bottom">
        <span>{announcement.author}</span>
        <Link className="text-link" to={`/announcements/${encodeURIComponent(announcement.id)}`}>Leer aviso <span aria-hidden="true">→</span></Link>
      </div>
    </article>
  );
}
