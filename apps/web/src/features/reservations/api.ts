/**
 * Reservation API functions.
 * modules.md 7.2 · requirements.md 7.4, 7.6
 *
 * All endpoints use the shared HTTP wrapper — no direct fetch calls.
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { ReservationListFilters } from './keys';

export type Reservation = components['schemas']['Reservation'];

// ─── List ─────────────────────────────────────────────────────────────────────

export function listReservations(
  filters: ReservationListFilters = {},
): Promise<{ reservations: Reservation[] }> {
  const params = new URLSearchParams();
  if (filters.dealId) params.set('dealId', filters.dealId);
  if (filters.status) params.set('status', filters.status);
  const qs = params.toString();
  return http.get<{ reservations: Reservation[] }>(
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
