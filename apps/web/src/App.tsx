import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import AnnouncementDetailPage from './pages/AnnouncementDetailPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import ReportPage from './pages/ReportPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<AnnouncementsPage recentOnly />} />
        <Route path="/announcements" element={<AnnouncementsPage />} />
        <Route path="/announcements/:id" element={<AnnouncementDetailPage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<main className="container"><h1>Página no encontrada</h1><a href="/">Volver al inicio</a></main>} />
      </Route>
    </Routes>
  );
}
