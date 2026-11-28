import type {
  Announcement,
  ApiResponse,
  CreateReportInput,
  IncidentReport,
  Paginated,
  PushSubscriptionData,
} from '@campusgo/shared';

const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
    });
  } catch (error) {
    throw new ApiClientError(
      error instanceof Error ? error.message : 'No fue posible conectar con el servidor.',
      0,
      'NETWORK_ERROR',
    );
  }

  let body: ApiResponse<T>;
  try {
    body = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiClientError('El servidor devolvió una respuesta no válida.', response.status);
  }

  if (!response.ok || !body.success) {
    if ('error' in body) {
      throw new ApiClientError(body.error.message, response.status, body.error.code);
    }
    throw new ApiClientError('No fue posible completar la solicitud.', response.status);
  }
  return body.data;
}

export interface AnnouncementQuery {
  search?: string;
  category?: string;
  page?: number;
  limit?: number;
}

export function getAnnouncements(
  query: AnnouncementQuery = {},
): Promise<Paginated<Announcement>> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : '';
  return request<Paginated<Announcement>>(`/announcements${suffix}`);
}

export function getAnnouncement(id: string): Promise<Announcement> {
  return request<Announcement>(`/announcements/${encodeURIComponent(id)}`);
}

export function createReport(input: CreateReportInput): Promise<{
  report: IncidentReport;
  idempotent: boolean;
}> {
  return request<{ report: IncidentReport; idempotent: boolean }>('/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function getPublicVapidKey(): Promise<{ publicKey: string }> {
  return request<{ publicKey: string }>('/push/public-key');
}

export function subscribePush(subscription: PushSubscriptionData): Promise<{
  subscribed: boolean;
  endpoint: string;
}> {
  return request<{ subscribed: boolean; endpoint: string }>('/push/subscribe', {
    method: 'POST',
    body: JSON.stringify(subscription),
  });
}

export function unsubscribePush(endpoint: string): Promise<{
  subscribed: boolean;
  endpoint: string;
}> {
  return request<{ subscribed: boolean; endpoint: string }>('/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify({ endpoint }),
  });
}

export function sendTestPush(endpoint: string): Promise<{
  sent: number;
  failed: number;
  results: Array<{
    endpoint: string;
    ok: boolean;
    statusCode?: number;
    error?: string;
  }>;
}> {
  return request<{
    sent: number;
    failed: number;
    results: Array<{
      endpoint: string;
      ok: boolean;
      statusCode?: number;
      error?: string;
    }>;
  }>('/push/test', {
    method: 'POST',
    body: JSON.stringify({ endpoint }),
  });
}
