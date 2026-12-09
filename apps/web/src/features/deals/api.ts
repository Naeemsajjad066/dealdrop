import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { DealListFilters } from './keys';

export interface DealMetrics {
  unitsSold: number;
  heldUnits: number;
  confirmedValue: number;
  outcomes: {
    confirmed: number;
    held: number;
    processing: number;
    cancelled: number;
    expired: number;
    totalReservations: number;
  };
}

export type Deal = components['schemas']['Deal'] & {
  confirmedUnits?: number;
  heldUnits?: number;
  metrics?: DealMetrics;
  /** Net sum of all admin stock adjustments since deal creation.
   *  Positive = units added, negative = units removed.
   *  Used to compute the correct total capacity for StockBar. */
  netAdjustments?: number;
};

export interface DealPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type DealStatusCounts = Record<'all' | Deal['status'], number>;

export interface ListDealsResponse {
  deals: Deal[];
  pagination?: DealPagination;
  counts?: DealStatusCounts;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export function listDeals(filters: DealListFilters = {}): Promise<ListDealsResponse> {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters.q && filters.q.trim()) {
    params.set('q', filters.q.trim());
  }
  if (filters.owner && filters.owner !== 'all') {
    params.set('owner', filters.owner);
  }
  if (filters.sortBy) {
    params.set('sortBy', filters.sortBy);
  }
  if (filters.sortDir) {
    params.set('sortDir', filters.sortDir);
  }
  if (filters.page !== undefined) {
    params.set('page', String(filters.page));
  }
  if (filters.limit !== undefined) {
    params.set('limit', String(filters.limit));
  }
  const qs = params.toString();
  return http.get<ListDealsResponse>(`/deals${qs ? `?${qs}` : ''}`);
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
