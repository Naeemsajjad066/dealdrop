import type { DealStatus } from '@/lib/status';

export type DealSortBy = 'schedule' | 'price' | 'stock' | 'createdAt';
export type DealSortDir = 'asc' | 'desc';

export interface DealListFilters {
  status?: DealStatus | 'all';
  q?: string;
  owner?: 'all' | 'mine';
  sortBy?: DealSortBy;
  sortDir?: DealSortDir;
  page?: number;
  limit?: number;
}

export const dealKeys = {
  all: ['deals'] as const,
  list: (filters: DealListFilters = {}) => ['deals', 'list', filters] as const,
  detail: (id: string) => ['deals', 'detail', id] as const,
};
