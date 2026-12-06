/**
 * User management API functions.
 * modules.md 11.2 · requirements.md 7.12
 */
import { http } from '@/api/http';
import type { components } from '@/api/schema';

export type User = components['schemas']['User'];

export function listUsers(): Promise<{ users: User[] }> {
  return http.get<{ users: User[] }>('/users');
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
