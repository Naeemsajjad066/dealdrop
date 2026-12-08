import type { Reservation } from './api';

/**
 * Format an ISO timestamp as "7 Dec 2026, 3:42 PM" in the user's local timezone.
 */
export function formatReservationDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';

  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);

  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${datePart}, ${timePart}`;
}

/**
 * Month group key in local time, e.g. "2026-12".
 */
export function getMonthKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Month heading in local time, e.g. "December 2026".
 */
export function formatMonthHeading(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Other';
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Short 8-character reference code derived from the reservation UUID.
 */
export function getReferenceCode(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/**
 * Primary labelled timestamp for a reservation row based on its real status.
 */
export function getStatusTimestamp(reservation: Reservation): {
  label: string;
  iso: string;
} {
  switch (reservation.status) {
    case 'CONFIRMED':
      return { label: 'Confirmed', iso: reservation.updatedAt };
    case 'CANCELLED':
      return { label: 'Cancelled', iso: reservation.updatedAt };
    case 'EXPIRED':
      return {
        label: 'Expired',
        iso: reservation.expiresAt || reservation.updatedAt,
      };
    case 'PAYMENT_PENDING':
      return { label: 'Submitted', iso: reservation.updatedAt };
    case 'HELD':
    default:
      return { label: 'Reserved', iso: reservation.createdAt };
  }
}

/**
 * Whether the deal page is available for customer navigation.
 */
export function canViewDeal(deal?: Reservation['deal']): deal is NonNullable<Reservation['deal']> {
  return Boolean(deal?.id && deal.status !== 'DRAFT');
}

export interface MonthGroup {
  key: string;
  label: string;
  items: Reservation[];
}

/**
 * Group an already-sorted list of reservations by month of `createdAt`.
 */
export function groupReservationsByMonth(reservations: Reservation[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  const byKey = new Map<string, MonthGroup>();

  for (const r of reservations) {
    const key = getMonthKey(r.createdAt);
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        label: formatMonthHeading(r.createdAt),
        items: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.items.push(r);
  }

  return groups;
}
