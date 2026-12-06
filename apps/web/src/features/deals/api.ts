import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { DealListFilters } from './keys';

export type Deal = components['schemas']['Deal'];

// ─── Read ─────────────────────────────────────────────────────────────────────

export function listDeals(filters: DealListFilters = {}): Promise<{ deals: Deal[] }> {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  const qs = params.toString();
  return http.get<{ deals: Deal[] }>(`/deals${qs ? `?${qs}` : ''}`);
}

export function getDeal(id: string): Promise<{ deal: Deal }> {
  return http.get<{ deal: Deal }>(`/deals/${id}`);
}

// ─── Create / Update / Delete ─────────────────────────────────────────────────

export interface DealFormInput {
  title: string;
  description: string;
  imageUrl: string;
  originalPrice: number;
  dealPrice: number;
  initialStock: number;
  perCustomerLimit: number;
  /** Stored as seconds; form collects minutes and converts before submitting. */
  holdSeconds: number;
}

export function createDeal(input: DealFormInput): Promise<{ deal: Deal }> {
  return http.post<{ deal: Deal }>('/deals', input);
}

export function updateDeal(id: string, input: Partial<DealFormInput>): Promise<{ deal: Deal }> {
  return http.patch<{ deal: Deal }>(`/deals/${id}`, input);
}

export function deleteDeal(id: string): Promise<void> {
  return http.delete<void>(`/deals/${id}`);
}

// ─── Lifecycle ────────────────────────────────────────────────────────────────

export interface ScheduleDealInput {
  goLiveAt: string; // ISO UTC
  endAt: string;    // ISO UTC
}

export function scheduleDeal(id: string, input: ScheduleDealInput): Promise<{ deal: Deal }> {
  return http.post<{ deal: Deal }>(`/deals/${id}/schedule`, input);
}

export function unscheduleDeal(id: string): Promise<{ deal: Deal }> {
  return http.post<{ deal: Deal }>(`/deals/${id}/unschedule`);
}

export function endDeal(id: string): Promise<{ deal: Deal }> {
  return http.post<{ deal: Deal }>(`/deals/${id}/end`);
}

// ─── Admin stock adjustment ───────────────────────────────────────────────────

export interface AdjustStockInput {
  delta: number;
  reason: string;
}

export function adjustStock(id: string, input: AdjustStockInput): Promise<{ deal: Deal }> {
  return http.post<{ deal: Deal }>(`/deals/${id}/adjust-stock`, input);
}
