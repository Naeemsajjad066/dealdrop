/**
 * Shared date & time formatting utilities (user's local timezone).
 */

function parseValidDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Format an ISO timestamp as "7 Dec 2026" (or "7 Dec" when includeYear is false).
 */
export function formatShortDate(iso: string | null | undefined, includeYear = true): string {
  const date = parseValidDate(iso);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

/**
 * Format a Date instance as "7 Dec 2026" (or "7 Dec" when includeYear is false).
 */
export function formatDateOnly(date: Date, includeYear = true): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  }).format(date);
}

/**
 * Format a Date instance as "3:42 PM" (or "3:42:05 PM" when includeSeconds is true).
 */
export function formatTimeOnly(date: Date, includeSeconds = false): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: true,
  }).format(date);
}

/**
 * Format an ISO timestamp as "7 Dec 2026, 3:42 PM".
 */
export function formatDateTime(iso: string | null | undefined): string {
  const date = parseValidDate(iso);
  if (!date) return '—';
  return `${formatDateOnly(date, true)}, ${formatTimeOnly(date)}`;
}

/**
 * Format a date/timestamp as "7 Dec 2026, 3:42:05 PM".
 */
export function formatDateTimeWithSeconds(input: string | number | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatDateOnly(date, true)}, ${formatTimeOnly(date, true)}`;
}

/**
 * Format an ISO timestamp as "December 2026".
 */
export function formatMonthYear(iso: string | null | undefined, fallback = 'Other'): string {
  const date = parseValidDate(iso);
  if (!date) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(date);
}
