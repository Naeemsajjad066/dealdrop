import { http } from '@/api/http';
import type { components } from '@/api/schema';

export type User = components['schemas']['User'];

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export function getMe(): Promise<{ user: User }> {
  return http.get<{ user: User }>('/auth/me', {
    skipUnauthorizedHandler: true, // 401 = not logged in, not a session expiry
  });
}

export function login(payload: LoginPayload): Promise<{ user: User }> {
  return http.post<{ user: User }>('/auth/login', payload, {
    skipUnauthorizedHandler: true, // 401 on login = wrong credentials, not session expiry
  });
}

export function register(payload: RegisterPayload): Promise<{ user: User }> {
  return http.post<{ user: User }>('/auth/register', payload);
}

export function logout(): Promise<void> {
  return http.post<void>('/auth/logout');
}
