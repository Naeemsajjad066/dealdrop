/**
 * Core HTTP wrapper.
 *
 * Rules:
 * - All requests go to VITE_API_BASE (default /api).
 * - Credentials are always included (HttpOnly session cookie).
 * - JSON in/out.
 * - Optional Idempotency-Key header.
 * - Server errors are parsed into ApiError; network failures into ApiError with status 0.
 * - Reads Retry-After on 429 responses.
 * - A registry of onUnauthorized callbacks is fired on 401 — except when the caller
 *   opts out (used by the login call itself, where 401 means wrong credentials).
 */

const API_BASE = import.meta.env.VITE_API_BASE ?? '/api';

// ─── Error type ──────────────────────────────────────────────────────────────

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfter?: number;

  constructor(status: number, code: string, message: string, retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

// ─── Global 401 registry ─────────────────────────────────────────────────────

type UnauthorizedHandler = () => void;
const unauthorizedHandlers: Set<UnauthorizedHandler> = new Set();

export function onUnauthorized(handler: UnauthorizedHandler): () => void {
  unauthorizedHandlers.add(handler);
  return () => unauthorizedHandlers.delete(handler);
}

function fireUnauthorized() {
  unauthorizedHandlers.forEach((h) => h());
}

// ─── Request options ─────────────────────────────────────────────────────────

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** When true, a 401 does NOT fire the global unauthorizedHandlers (use on login). */
  skipUnauthorizedHandler?: boolean;
  /** Sent as the Idempotency-Key header. */
  idempotencyKey?: string;
  /** Request body — will be JSON-stringified. */
  body?: unknown;
}

// ─── Core fetch ──────────────────────────────────────────────────────────────

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { skipUnauthorizedHandler, idempotencyKey, body, headers: extraHeaders, ...rest } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(extraHeaders as Record<string, string>),
  };

  if (idempotencyKey) {
    headers['Idempotency-Key'] = idempotencyKey;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: 'include',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', "Can't reach the server. Check your connection.");
  }

  // Capture the Date header for server-time offset (stored globally for useServerTime)
  const dateHeader = response.headers.get('Date');
  if (dateHeader) {
    lastServerDate = { serverMs: new Date(dateHeader).getTime(), clientMs: Date.now() };
  }

  if (response.status === 401 && !skipUnauthorizedHandler) {
    fireUnauthorized();
  }

  if (!response.ok) {
    const retryAfterRaw = response.headers.get('Retry-After');
    const retryAfter = retryAfterRaw ? parseInt(retryAfterRaw, 10) : undefined;

    let code = 'INTERNAL_ERROR';
    let message = 'Something went wrong on our side. Please try again.';

    try {
      const data = (await response.json()) as { error?: { code?: string; message?: string } };
      code = data.error?.code ?? code;
      message = data.error?.message ?? message;
    } catch {
      // non-JSON body — keep defaults
    }

    throw new ApiError(response.status, code, message, retryAfter);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  // 202 and other success statuses return the JSON body when present
  try {
    return (await response.json()) as T;
  } catch {
    return undefined as T;
  }
}

// ─── Convenience methods ──────────────────────────────────────────────────────

export const http = {
  get<T>(path: string, options?: RequestOptions) {
    return request<T>(path, { ...options, method: 'GET' });
  },
  post<T>(path: string, body?: unknown, options?: RequestOptions) {
    return request<T>(path, { ...options, method: 'POST', body });
  },
  patch<T>(path: string, body?: unknown, options?: RequestOptions) {
    return request<T>(path, { ...options, method: 'PATCH', body });
  },
  delete<T>(path: string, options?: RequestOptions) {
    return request<T>(path, { ...options, method: 'DELETE' });
  },
  /** Upload FormData (multipart/form-data) - doesn't JSON-stringify the body */
  async upload<T>(path: string, formData: FormData, options?: RequestOptions): Promise<T> {
    const { skipUnauthorizedHandler, idempotencyKey, headers: extraHeaders, ...rest } = options ?? {};

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(extraHeaders as Record<string, string>),
    };
    // Don't set Content-Type - browser will set it with boundary

    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        ...rest,
        method: 'POST',
        credentials: 'include',
        headers,
        body: formData,
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', "Can't reach the server. Check your connection.");
    }

    const dateHeader = response.headers.get('Date');
    if (dateHeader) {
      lastServerDate = { serverMs: new Date(dateHeader).getTime(), clientMs: Date.now() };
    }

    if (response.status === 401 && !skipUnauthorizedHandler) {
      fireUnauthorized();
    }

    if (!response.ok) {
      const retryAfterRaw = response.headers.get('Retry-After');
      const retryAfter = retryAfterRaw ? parseInt(retryAfterRaw, 10) : undefined;

      let code = 'INTERNAL_ERROR';
      let message = 'Something went wrong on our side. Please try again.';

      try {
        const data = (await response.json()) as { error?: { code?: string; message?: string } };
        code = data.error?.code ?? code;
        message = data.error?.message ?? message;
      } catch {
        // non-JSON body — keep defaults
      }

      throw new ApiError(response.status, code, message, retryAfter);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    try {
      return (await response.json()) as T;
    } catch {
      return undefined as T;
    }
  },
};

// ─── Server date cache (read by useServerTime) ───────────────────────────────

interface ServerDateSample {
  serverMs: number;
  clientMs: number;
}

let lastServerDate: ServerDateSample | null = null;

export function getLastServerDate(): ServerDateSample | null {
  return lastServerDate;
}
