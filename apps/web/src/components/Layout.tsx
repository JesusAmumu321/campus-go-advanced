import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useConnectivity } from '../hooks/useConnectivity';
import { syncPendingReports } from '../lib/sync';

export default function Layout() {
  const online = useConnectivity();

  useEffect(() => {
    if (!navigator.onLine) return;
    void syncPendingReports().catch((error: unknown) => {
      console.error('No se pudo recuperar la cola de reportes al iniciar:', error);
    });
  }, []);

  return (
    <>
      <a className="skip-link" href="#main-content">Saltar al contenido</a>
      <header className="site-header">
        <div className="header-inner">
          <NavLink className="brand" to="/" aria-label="CampusGo, inicio">
            <span className="brand-mark" aria-hidden="true">C</span>
            <span>CampusGo <small>ADVANCED</small></span>
          </NavLink>
          <nav className="main-nav" aria-label="Navegación principal">
            <NavLink to="/" end>Inicio</NavLink>
            <NavLink to="/announcements">Avisos</NavLink>
            <NavLink to="/report">Reportar</NavLink>
            <NavLink to="/settings">Configuración</NavLink>
          </nav>
          <span className={`connection ${online ? 'is-online' : 'is-offline'}`} role="status">
            <span aria-hidden="true" />{online ? 'En línea' : 'Sin conexión'}
          </span>
        </div>
      </header>
      <main id="main-content"><Outlet /></main>
      <footer className="site-footer">
        <div className="container">
          <span>CampusGo Advanced</span>
          <span>Los avisos de demostración se identifican claramente.</span>
        </div>
      </footer>
    </>
  );
}
