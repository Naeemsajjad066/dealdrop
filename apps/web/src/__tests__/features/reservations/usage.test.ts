import { describe, it, expect } from 'vitest';
import { computeUsage, maxQuantity } from '@/features/reservations/usage';
import type { Reservation } from '@/features/reservations/api';
import type { components } from '@/api/schema';

type Deal = components['schemas']['Deal'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeReservation(
  overrides: Partial<Reservation> & { status: Reservation['status'] },
): Reservation {
  return {
    id: crypto.randomUUID(),
    dealId: 'deal-1',
    userId: 'user-1',
    quantity: 1,
    unitPrice: 1000,
    status: overrides.status,
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deal: null as unknown as Reservation['deal'],
    ...overrides,
  };
}

function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: 'deal-1',
    ownerId: 'owner-1',
    title: 'Test deal',
    description: '',
    imageUrl: '',
    originalPrice: 10000,
    dealPrice: 8000,
    initialStock: 10,
    availableStock: 10,
    perCustomerLimit: 3,
    holdSeconds: 600,
    status: 'LIVE',
    goLiveAt: null,
    endAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

// ─── computeUsage ─────────────────────────────────────────────────────────────

describe('computeUsage', () => {
  it('sums quantity of HELD, PAYMENT_PENDING, and CONFIRMED reservations for the deal', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-1', status: 'HELD', quantity: 1 }),
      makeReservation({ dealId: 'deal-1', status: 'PAYMENT_PENDING', quantity: 1 }),
      makeReservation({ dealId: 'deal-1', status: 'CONFIRMED', quantity: 1 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(3);
  });

  it('excludes CANCELLED reservations', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-1', status: 'CONFIRMED', quantity: 2 }),
      makeReservation({ dealId: 'deal-1', status: 'CANCELLED', quantity: 5 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(2);
  });

  it('excludes EXPIRED reservations', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-1', status: 'HELD', quantity: 1 }),
      makeReservation({ dealId: 'deal-1', status: 'EXPIRED', quantity: 10 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(1);
  });

  it('filters by dealId — ignores reservations for other deals', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-1', status: 'CONFIRMED', quantity: 2 }),
      makeReservation({ dealId: 'deal-2', status: 'CONFIRMED', quantity: 99 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(2);
  });

  it('returns 0 for no matching reservations', () => {
    expect(computeUsage([], 'deal-1')).toBe(0);
  });

  it('returns 0 when all reservations are for other deals', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-other', status: 'CONFIRMED', quantity: 5 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(0);
  });

  it('accumulates quantity correctly when multiple HELD reservations exist', () => {
    const reservations: Reservation[] = [
      makeReservation({ dealId: 'deal-1', status: 'HELD', quantity: 2 }),
      makeReservation({ dealId: 'deal-1', status: 'HELD', quantity: 1 }),
    ];
    expect(computeUsage(reservations, 'deal-1')).toBe(3);
  });
});

// ─── maxQuantity ─────────────────────────────────────────────────────────────

describe('maxQuantity', () => {
  it('returns perCustomerLimit minus usage when stock is not the constraint', () => {
    const deal = makeDeal({ perCustomerLimit: 3, availableStock: 10 });
    expect(maxQuantity(deal, 1)).toBe(2); // 3 - 1 = 2
  });

  it('returns availableStock when stock is the binding constraint', () => {
    const deal = makeDeal({ perCustomerLimit: 10, availableStock: 2 });
    expect(maxQuantity(deal, 0)).toBe(2);
  });

  it('returns 0 when usage meets the per-customer limit', () => {
    const deal = makeDeal({ perCustomerLimit: 3, availableStock: 10 });
    expect(maxQuantity(deal, 3)).toBe(0);
  });

  it('returns 0 when usage exceeds the per-customer limit', () => {
    const deal = makeDeal({ perCustomerLimit: 2, availableStock: 10 });
    expect(maxQuantity(deal, 5)).toBe(0);
  });

  it('returns 0 when stock is 0 (sold out)', () => {
    const deal = makeDeal({ perCustomerLimit: 3, availableStock: 0 });
    expect(maxQuantity(deal, 0)).toBe(0);
  });

  it('is bounded by the smaller of (limit - usage) and stock', () => {
    const deal = makeDeal({ perCustomerLimit: 5, availableStock: 1 });
    expect(maxQuantity(deal, 2)).toBe(1); // min(5-2=3, 1) = 1
  });

  it('never returns a negative number', () => {
    const deal = makeDeal({ perCustomerLimit: 1, availableStock: 0 });
    expect(maxQuantity(deal, 1)).toBe(0);
  });
});
