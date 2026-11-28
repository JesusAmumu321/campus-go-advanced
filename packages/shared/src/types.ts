/** Shared domain types for CampusGo Advanced. */

export const ANNOUNCEMENT_CATEGORIES = [
  'campus',
  'academic',
  'events',
  'emergency',
  'maintenance',
] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const REPORT_CATEGORIES = [
  'safety',
  'facilities',
  'it',
  'health',
  'other',
] as const;
export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

/** An announcement served by the API. `demo: true` marks non-official sample data. */
export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  author: string;
  publishedAt: string;
  tags: string[];
  demo: boolean;
}

/** Approximate geographical coordinates attached to an incident report. */
export interface GeoPoint {
  lat: number;
  lng: number;
  /** Accuracy of the position fix in metres (optional). */
  accuracy?: number;
}

/** An incident report as stored on the server. */
export interface IncidentReport {
  /** Client-generated UUID; doubles as the idempotency key. */
  id: string;
  category: ReportCategory;
  title: string;
  description: string;
  location?: GeoPoint;
  clientCreatedAt: string;
  createdAt: string;
}

/** Client-side view of a report, including its sync state. */
export interface LocalIncidentReport extends Omit<IncidentReport, 'createdAt'> {
  /** Present after server confirmation; absent while a report is only local. */
  createdAt?: string;
  syncState: SyncState;
  syncError?: string;
}

export type SyncState = 'pending' | 'syncing' | 'synced' | 'error';

/** Push subscription payload (format used by the Web Push API). */
export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  expirationTime?: number | null;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

/** Consistent JSON envelope: `{ success: true, data }` on success. */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;
