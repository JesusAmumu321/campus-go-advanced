import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AnnouncementCard } from './AnnouncementCard';

describe('announcement card', () => {
  it('labels demo notices and links to their detail page', () => {
    render(
      <MemoryRouter>
        <AnnouncementCard announcement={{
          id: 'notice-1',
          title: 'Aviso de prueba',
          body: 'Contenido del aviso.',
          category: 'campus',
          author: 'Administración',
          publishedAt: '2026-01-02T10:00:00.000Z',
          tags: [],
          demo: true,
        }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Demostración')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aviso de prueba' })).toHaveAttribute('href', '/announcements/notice-1');
  });
});
