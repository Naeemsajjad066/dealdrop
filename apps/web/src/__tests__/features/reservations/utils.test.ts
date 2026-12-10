import { describe, it, expect } from 'vitest';
import {
  canViewDeal,
  formatReservationDateTime,
  getReferenceCode,
  getStatusTimestamp,
  groupReservationsByMonth,
} from '@/features/reservations/utils';
import type { Reservation } from '@/features/reservations/api';

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    id: '468fed04-1234-4567-89ab-cdef01234567',
    dealId: 'deal-1',
    userId: 'user-1',
    quantity: 1,
    unitPrice: 2000,
    status: 'CONFIRMED',
    expiresAt: '2026-12-07T11:00:00.000Z',
    createdAt: '2026-12-07T10:42:00.000Z',
    updatedAt: '2026-12-07T10:45:00.000Z',
    ...overrides,
  };
}

describe('reservations utils', () => {
  it('formats reference code as uppercase 8-char prefix', () => {
    expect(getReferenceCode('468fed04-1234-4567-89ab-cdef01234567')).toBe('468FED04');
  });

  it('formats reservation date/time as "D Mon YYYY, H:MM AM/PM"', () => {
    const formatted = formatReservationDateTime('2026-12-07T10:42:00.000Z');
    expect(formatted).toMatch(/^\d{1,2} [A-Z][a-z]{2} 2026, \d{1,2}:\d{2} (AM|PM)$/);
  });

  it('returns status-specific timestamp labels', () => {
    expect(getStatusTimestamp(makeReservation({ status: 'CONFIRMED' })).label).toBe('Confirmed');
    expect(getStatusTimestamp(makeReservation({ status: 'CANCELLED' })).label).toBe('Cancelled');
    expect(getStatusTimestamp(makeReservation({ status: 'EXPIRED' })).label).toBe('Expired');
    expect(getStatusTimestamp(makeReservation({ status: 'HELD' })).label).toBe('Reserved');
  });

  it('checks deal availability for navigation', () => {
    expect(canViewDeal(undefined)).toBe(false);
    expect(canViewDeal({ id: 'd1', status: 'DRAFT' } as Reservation['deal'])).toBe(false);
    expect(canViewDeal({ id: 'd1', status: 'LIVE' } as Reservation['deal'])).toBe(true);
    expect(canViewDeal({ id: 'd1', status: 'ENDED' } as Reservation['deal'])).toBe(true);
  });

  it('groups reservations by month while preserving order', () => {
    const list = [
      makeReservation({ id: '1', createdAt: '2026-12-07T10:00:00.000Z' }),
      makeReservation({ id: '2', createdAt: '2026-12-01T10:00:00.000Z' }),
      makeReservation({ id: '3', createdAt: '2026-11-15T10:00:00.000Z' }),
    ];
    const groups = groupReservationsByMonth(list);
    expect(groups).toHaveLength(2);
    expect(groups[0].items.map((r) => r.id)).toEqual(['1', '2']);
    expect(groups[1].items.map((r) => r.id)).toEqual(['3']);
  });
});
