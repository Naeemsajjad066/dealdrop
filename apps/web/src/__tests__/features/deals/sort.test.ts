import { describe, it, expect } from 'vitest';
import { sortDeals } from '@/features/deals/sort';
import type { Deal } from '@/features/deals/api';

function makeDeal(overrides: Partial<Deal>): Deal {
  return {
    id: crypto.randomUUID(),
    ownerId: 'owner-1',
    title: 'Test deal',
    description: '',
    imageUrl: '',
    originalPrice: 10000,
    dealPrice: 8000,
    initialStock: 10,
    availableStock: 10,
    perCustomerLimit: 2,
    holdSeconds: 600,
    status: 'LIVE',
    goLiveAt: null,
    endAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('sortDeals', () => {
  it('sorts LIVE before SCHEDULED before SOLD_OUT before ENDED', () => {
    const deals = [
      makeDeal({ status: 'ENDED' }),
      makeDeal({ status: 'SOLD_OUT' }),
      makeDeal({ status: 'LIVE' }),
      makeDeal({ status: 'SCHEDULED', goLiveAt: new Date(Date.now() + 3600_000).toISOString() }),
    ];

    const sorted = sortDeals(deals);
    expect(sorted[0].status).toBe('LIVE');
    expect(sorted[1].status).toBe('SCHEDULED');
    expect(sorted[2].status).toBe('SOLD_OUT');
    expect(sorted[3].status).toBe('ENDED');
  });

  it('sorts SCHEDULED deals by soonest goLiveAt first', () => {
    const soon = makeDeal({ status: 'SCHEDULED', goLiveAt: new Date(Date.now() + 1_000).toISOString() });
    const later = makeDeal({ status: 'SCHEDULED', goLiveAt: new Date(Date.now() + 100_000).toISOString() });
    const much_later = makeDeal({ status: 'SCHEDULED', goLiveAt: new Date(Date.now() + 999_000).toISOString() });

    const sorted = sortDeals([much_later, soon, later]);
    expect(sorted[0].id).toBe(soon.id);
    expect(sorted[1].id).toBe(later.id);
    expect(sorted[2].id).toBe(much_later.id);
  });

  it('does not mutate the original array', () => {
    const deals = [
      makeDeal({ status: 'ENDED' }),
      makeDeal({ status: 'LIVE' }),
    ];
    const original = [...deals];
    sortDeals(deals);
    expect(deals[0].id).toBe(original[0].id);
  });

  it('handles an empty array', () => {
    expect(sortDeals([])).toEqual([]);
  });
});
