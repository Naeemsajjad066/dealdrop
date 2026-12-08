/**
 * Reservation API functions.
 * modules.md 7.2 · requirements.md 7.4, 7.6
 *
 * All endpoints use the shared HTTP wrapper — no direct fetch calls.
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { ReservationListFilters } from './keys';

export type Reservation = components['schemas']['Reservation'] & {
  activityAt?: string | null;
};

export interface ReservationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ReservationStatusCounts = Record<'all' | Reservation['status'], number>;

export interface ListReservationsResponse {
  reservations: Reservation[];
  pagination?: ReservationPagination;
  counts?: ReservationStatusCounts;
}

// ─── List ─────────────────────────────────────────────────────────────────────

export function listReservations(
  filters: ReservationListFilters = {},
): Promise<ListReservationsResponse> {
  const params = new URLSearchParams();
  if (filters.dealId) params.set('dealId', filters.dealId);
  if (filters.status) params.set('status', filters.status);
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortDir) params.set('sortDir', filters.sortDir);
  if (filters.page !== undefined) params.set('page', String(filters.page));
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return http.get<ListReservationsResponse>(
    `/reservations${qs ? `?${qs}` : ''}`,
  );
}

// ─── Detail ───────────────────────────────────────────────────────────────────

export function getReservation(id: string): Promise<{ reservation: Reservation }> {
  return http.get<{ reservation: Reservation }>(`/reservations/${id}`);
}

// ─── Create (reserve) ─────────────────────────────────────────────────────────

export interface CreateReservationInput {
  quantity: number;
}

export function createReservation(
  dealId: string,
  input: CreateReservationInput,
  idempotencyKey: string,
): Promise<{ reservation: Reservation }> {
  return http.post<{ reservation: Reservation }>(
    `/deals/${dealId}/reservations`,
    input,
    { idempotencyKey },
  );
}

// ─── Cancel ───────────────────────────────────────────────────────────────────

export function cancelReservation(id: string): Promise<{ reservation: Reservation }> {
  return http.post<{ reservation: Reservation }>(`/reservations/${id}/cancel`);
}

// ─── History ──────────────────────────────────────────────────────────────────

export interface ReservationHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  actorId: string | null;
  createdAt: string;
  actor?: components['schemas']['User'] | null;
}

export function getReservationHistory(
  id: string,
): Promise<{ history: ReservationHistoryEntry[] }> {
  return http.get<{ history: ReservationHistoryEntry[] }>(
    `/reservations/${id}/history`,
  );
}
