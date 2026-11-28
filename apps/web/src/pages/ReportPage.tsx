import { useState, type FormEvent } from 'react';
import { createReportSchema, type GeoPoint, type ReportCategory } from '@campusgo/shared';
import { Link } from 'react-router-dom';
import { useConnectivity } from '../hooks/useConnectivity';
import { getCurrentLocation } from '../lib/geolocation';
import { submitReport } from '../lib/sync';

const categoryOptions: Array<{ label: string; value: ReportCategory }> = [
  { label: 'Iluminación', value: 'facilities' },
  { label: 'Mobiliario', value: 'facilities' },
  { label: 'Instalaciones', value: 'facilities' },
  { label: 'Limpieza', value: 'facilities' },
  { label: 'Seguridad', value: 'safety' },
  { label: 'Otros', value: 'other' },
];

export default function ReportPage() {
  const online = useConnectivity();
  const [location, setLocation] = useState<GeoPoint>();
  const [locationMessage, setLocationMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  async function attachLocation() {
    setLocationMessage('Solicitando ubicación…');
    setLocation(undefined);
    try {
      const result = await getCurrentLocation();
      setLocation(result);
      setLocationMessage(`Ubicación adjunta: ${result.lat.toFixed(5)}, ${result.lng.toFixed(5)} (precisión aproximada ${Math.round(result.accuracy ?? 0)} m).`);
    } catch (reason) {
      setLocationMessage(reason instanceof Error ? reason.message : 'No se pudo obtener la ubicación.');
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reportForm = event.currentTarget;
    setError('');
    setStatus('');
    const form = new FormData(reportForm);
    const parsed = createReportSchema.safeParse({
      id: crypto.randomUUID(),
      category: form.get('category'),
      title: form.get('title'),
      description: form.get('description'),
      ...(location ? { location } : {}),
      clientCreatedAt: new Date().toISOString(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del reporte.');
      return;
    }

    setBusy(true);
    try {
      const report = await submitReport(parsed.data);
      setStatus(
        report.syncState === 'synced'
          ? 'Reporte enviado y confirmado por el servidor.'
          : report.syncState === 'error'
            ? `Reporte guardado en este dispositivo, pero no se sincronizó: ${report.syncError ?? 'error del servidor'}. Puedes reintentarlo en Configuración.`
            : 'Reporte guardado en este dispositivo y pendiente de sincronización.',
      );
      reportForm.reset();
      setLocation(undefined);
      setLocationMessage('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo guardar el reporte.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container section-block form-page">
      <div className="page-intro"><span className="eyebrow">Reportes del campus</span><h1>Cuéntanos qué necesita atención.</h1><p>Tu reporte se guarda primero en este dispositivo. Si no hay conexión, se enviará cuando vuelva Internet.</p></div>
      {!online && <p className="notice notice-info" role="status">Sin conexión: el reporte se guardará localmente para sincronizarlo después.</p>}
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      {status && <p className="notice notice-success" role="status">{status} <Link to="/settings">Ver estado de sincronización</Link></p>}
      <form className="report-form" onSubmit={handleSubmit}>
        <label>Título del reporte<input name="title" required minLength={3} maxLength={120} placeholder="Ej. Lámpara sin funcionar" /></label>
        <label>Categoría<select name="category" required defaultValue=""><option value="" disabled>Selecciona una categoría</option>{categoryOptions.map((option, index) => <option key={`${option.label}-${index}`} value={option.value}>{option.label}</option>)}</select></label>
        <label>Descripción<textarea name="description" required minLength={3} maxLength={4000} rows={6} placeholder="Describe dónde ocurre y qué observaste." /></label>
        <fieldset className="location-fieldset">
          <legend>Ubicación (opcional)</legend>
          <p>La ubicación solo se solicita cuando tú lo indicas. No hacemos seguimiento.</p>
          <button className="button button-secondary" type="button" onClick={() => void attachLocation()}>Adjuntar mi ubicación</button>
          {locationMessage && <p className="location-message" role="status">{locationMessage}</p>}
        </fieldset>
        <button className="button button-primary button-wide" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Enviar reporte'}</button>
      </form>
    </section>
  );
}
