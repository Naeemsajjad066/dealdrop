import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { DealListFilters } from './keys';

export type Deal = components['schemas']['Deal'];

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
