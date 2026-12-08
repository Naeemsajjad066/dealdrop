import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@dealdrop/db';
import { DealsService } from '../deals.service.js';

vi.mock('@dealdrop/db', () => ({
  prisma: {
    deal: {
      findUnique: vi.fn(),
    },
    stockLedger: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
  },
}));

describe('DealsService ledger & reconciliation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes running stock across RESERVE, CONFIRM, RELEASE, EXPIRE, ADMIN_ADJUSTMENT and preserves it across pagination', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue({
      id: 'deal-1',
      title: 'Test Deal',
      initialStock: 10,
    } as never);

    const sameTime = new Date('2026-12-08T11:23:10.000Z');
    const entries = [
      {
        id: 1,
        reservationId: 'res-1',
        type: 'RESERVE',
        quantity: 2,
        delta: -2,
        reason: 'Customer reserved units',
        createdAt: sameTime,
        actor: { id: 'u1', name: 'Customer A', email: 'a@example.com' },
        reservation: { id: 'res-1', status: 'CONFIRMED' },
      },
      {
        id: 2,
        reservationId: 'res-2',
        type: 'RESERVE',
        quantity: 3,
        delta: -3,
        reason: 'Customer reserved units',
        createdAt: sameTime,
        actor: { id: 'u2', name: 'Customer B', email: 'b@example.com' },
        reservation: { id: 'res-2', status: 'EXPIRED' },
      },
      {
        id: 3,
        reservationId: 'res-1',
        type: 'CONFIRM',
        quantity: 2,
        delta: 0,
        reason: 'Payment confirmed',
        createdAt: new Date('2026-12-08T11:24:00.000Z'),
        actor: null,
        reservation: { id: 'res-1', status: 'CONFIRMED' },
      },
      {
        id: 4,
        reservationId: 'res-2',
        type: 'EXPIRE',
        quantity: 3,
        delta: 3,
        reason: 'Hold expired',
        createdAt: new Date('2026-12-08T11:25:00.000Z'),
        actor: null,
        reservation: { id: 'res-2', status: 'EXPIRED' },
      },
      {
        id: 5,
        reservationId: null,
        type: 'ADMIN_ADJUSTMENT',
        quantity: 4,
        delta: 4,
        reason: 'Restocked',
        createdAt: new Date('2026-12-08T11:26:00.000Z'),
        actor: { id: 'admin-1', name: 'Admin', email: 'admin@dealdrop.com' },
        reservation: null,
      },
    ];
    vi.mocked(prisma.stockLedger.findMany).mockResolvedValue(entries as never);

    // Page 2 (2 per page -> entries 3 and 4)
    const page2 = await service.getLedger('deal-1', { page: 2, limit: 2 });

    expect(prisma.stockLedger.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    );

    expect(page2.pagination).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(page2.ledger[0]).toMatchObject({
      id: 3,
      type: 'CONFIRM',
      reservationId: 'res-1',
      stockBefore: 5,
      stockAfter: 5,
    });
    expect(page2.ledger[1]).toMatchObject({
      id: 4,
      type: 'EXPIRE',
      reservationId: 'res-2',
      stockBefore: 5,
      stockAfter: 8,
    });

    // Page 3 -> ADMIN_ADJUSTMENT has null reservationId
    const page3 = await service.getLedger('deal-1', { page: 3, limit: 2 });
    expect(page3.ledger[0]).toMatchObject({
      id: 5,
      type: 'ADMIN_ADJUSTMENT',
      reservationId: null,
      stockBefore: 8,
      stockAfter: 12,
    });
  });

  it('reconciles balanced stock independently from ledger totals', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue({
      id: 'deal-1',
      title: 'Test Deal',
      initialStock: 10,
      availableStock: 7,
      status: 'LIVE',
    } as never);

    vi.mocked(prisma.stockLedger.groupBy).mockResolvedValue([
      { type: 'RESERVE', _sum: { delta: -5, quantity: 5 }, _count: { id: 2 } },
      { type: 'CONFIRM', _sum: { delta: 0, quantity: 2 }, _count: { id: 1 } },
      { type: 'RELEASE', _sum: { delta: 2, quantity: 2 }, _count: { id: 1 } },
    ] as never);

    const report = await service.getReconciliation('deal-1');
    expect(report).toMatchObject({
      initialStock: 10,
      availableStock: 7,
      heldFromLedger: 1,
      soldFromLedger: 2,
      adjustmentsNet: 0,
      totalDelta: -3,
      expectedStock: 7,
      balanced: true,
    });
  });

  it('detects a forced mismatch between ledger-derived expectedStock and stored availableStock', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue({
      id: 'deal-1',
      title: 'Test Deal',
      initialStock: 10,
      availableStock: 6, // Forced mismatch (expected is 8)
      status: 'LIVE',
    } as never);

    vi.mocked(prisma.stockLedger.groupBy).mockResolvedValue([
      { type: 'RESERVE', _sum: { delta: -2, quantity: 2 }, _count: { id: 1 } },
      { type: 'CONFIRM', _sum: { delta: 0, quantity: 2 }, _count: { id: 1 } },
    ] as never);

    const report = await service.getReconciliation('deal-1');
    expect(report.expectedStock).toBe(8);
    expect(report.availableStock).toBe(6);
    expect(report.balanced).toBe(false);
    expect(report.availableStock - report.expectedStock).toBe(-2);
  });
});
