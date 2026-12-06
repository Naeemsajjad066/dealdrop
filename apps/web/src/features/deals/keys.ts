import type { DealStatus } from '@/lib/status';

export interface DealListFilters {
  status?: DealStatus | 'all';
}

export const dealKeys = {
  all: ['deals'] as const,
  list: (filters: DealListFilters = {}) => ['deals', 'list', filters] as const,
  detail: (id: string) => ['deals', 'detail', id] as const,
};
