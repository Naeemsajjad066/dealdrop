/**
 * User management API functions.
 * modules.md 11.2 · requirements.md 7.12
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';
import type { UsersListFilters } from './keys';

export type User = components['schemas']['User'];

export interface UsersPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UsersCounts {
  staff: number;
  customers: number;
  all: number;
}

export interface ListUsersResponse {
  users: User[];
  pagination?: UsersPagination;
  counts?: UsersCounts;
}

export function listUsers(filters: UsersListFilters = {}): Promise<ListUsersResponse> {
  const params = new URLSearchParams();
  if (filters.tab) params.set('tab', filters.tab);
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.role) params.set('role', filters.role);
  if (filters.status) params.set('status', filters.status);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortDir) params.set('sortDir', filters.sortDir);
  if (filters.page !== undefined) params.set('page', String(filters.page));
  if (filters.limit !== undefined) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return http.get<ListUsersResponse>(`/users${qs ? `?${qs}` : ''}`);
}

export interface CreateUserInput {
  name:     string;
  email:    string;
  password: string;
  role:     'ADMIN' | 'DEAL_MANAGER';
}

export function createUser(input: CreateUserInput): Promise<{ user: User }> {
  return http.post<{ user: User }>('/users', input);
}

export interface UpdateUserInput {
  name?:     string;
  role?:     'ADMIN' | 'DEAL_MANAGER' | 'CUSTOMER';
  isActive?: boolean;
}

export function updateUser(id: string, input: UpdateUserInput): Promise<{ user: User }> {
  return http.patch<{ user: User }>(`/users/${id}`, input);
}
