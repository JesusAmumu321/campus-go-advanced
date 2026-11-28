import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ReportPage from './ReportPage';
import { getCurrentLocation } from '../lib/geolocation';
import { getLocalReports, resetDatabaseForTests } from '../lib/db';

vi.mock('../lib/geolocation', () => ({
  getCurrentLocation: vi.fn().mockResolvedValue({ lat: 28.63, lng: -106.07, accuracy: 18 }),
}));

beforeEach(async () => {
  await resetDatabaseForTests();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
  vi.mocked(getCurrentLocation).mockClear();
  vi.stubGlobal('crypto', { randomUUID: () => '0b8f1f6e-1c2a-4a4a-9a1a-0000000000aa' });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('incident report form', () => {
  it('does not request geolocation until the user presses the location button', () => {
    render(<MemoryRouter><ReportPage /></MemoryRouter>);
    expect(getCurrentLocation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Adjuntar mi ubicación' }));
    expect(getCurrentLocation).toHaveBeenCalledOnce();
  });

  it('validates required fields and saves a valid offline report', async () => {
    render(<MemoryRouter><ReportPage /></MemoryRouter>);
    const form = screen.getByRole('button', { name: 'Enviar reporte' }).closest('form');
    if (!form) throw new Error('Expected the report form to be rendered');
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Título del reporte'), { target: { value: 'Luz fundida' } });
    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: 'facilities' } });
    fireEvent.change(screen.getByLabelText('Descripción'), { target: { value: 'La lámpara no enciende.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByText(/Reporte guardado.*pendiente de sincronización/)).toBeTruthy();
    await waitFor(async () => {
      expect(await getLocalReports()).toMatchObject([{
        id: '0b8f1f6e-1c2a-4a4a-9a1a-0000000000aa',
        syncState: 'pending',
      }]);
    });
  });
});
