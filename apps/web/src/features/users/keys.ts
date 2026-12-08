/**
 * User query key factory.
 * modules.md 11.1
 */
import type { components } from '@/api/schema';

export type UsersTab = 'staff' | 'customers' | 'all';
export type UserSortBy = 'name' | 'createdAt';
export type UserSortDir = 'asc' | 'desc';

export interface UsersListFilters {
  tab?: UsersTab;
  q?: string;
  role?: components['schemas']['User']['role'];
  status?: 'active' | 'inactive';
  sortBy?: UserSortBy;
  sortDir?: UserSortDir;
  page?: number;
  limit?: number;
}

export const userKeys = {
  all:  ['users'] as const,
  list: (filters: UsersListFilters = {}) => ['users', 'list', filters] as const,
};
