import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@dealdrop/db';
import { DealsService } from '../deals.service.js';

vi.mock('@dealdrop/db', () => ({
  prisma: {
    deal: {
      findUnique: vi.fn(),
    },
    reservation: {
      findMany: vi.fn(),
    },
    stockLedger: {
      aggregate: vi.fn().mockResolvedValue({ _sum: { delta: 0 } }),
    },
  },
}));

const BASE_DEAL = {
  id: 'deal-1',
  ownerId: 'manager-1',
  title: 'Test Deal',
  description: 'Desc',
  imageUrl: 'https://example.com/img.jpg',
  originalPrice: 3000,
  dealPrice: 2000,
  initialStock: 100,
  availableStock: 90,
  perCustomerLimit: 5,
  holdSeconds: 300,
  status: 'LIVE',
  goLiveAt: new Date('2026-12-07T10:00:00.000Z'),
  endAt: new Date('2026-12-07T12:00:00.000Z'),
  createdAt: new Date('2026-12-07T09:00:00.000Z'),
  updatedAt: new Date('2026-12-07T10:00:00.000Z'),
  owner: { id: 'manager-1', name: 'Deal Manager', email: 'manager@dealdrop.com' },
};

describe('DealsService.getDealById metrics & permissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('computes unitsSold, heldUnits, confirmedValue, and outcomes for ADMIN', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue(BASE_DEAL as never);
    vi.mocked(prisma.reservation.findMany).mockResolvedValue([
      { status: 'CONFIRMED', quantity: 2, unitPrice: 2000 },
      { status: 'CONFIRMED', quantity: 1, unitPrice: 1800 },
      { status: 'HELD', quantity: 3, unitPrice: 2000 },
      { status: 'PAYMENT_PENDING', quantity: 1, unitPrice: 2000 },
      { status: 'CANCELLED', quantity: 2, unitPrice: 2000 },
      { status: 'EXPIRED', quantity: 4, unitPrice: 2000 },
    ] as never);

    const res = await service.getDealById('deal-1', {
      userId: 'admin-1',
      userRole: 'ADMIN',
    });

    expect('metrics' in res && res.metrics).toEqual({
      unitsSold: 3,
      heldUnits: 4,
      confirmedValue: 5800,
      outcomes: {
        confirmed: 2,
        held: 1,
        processing: 1,
        cancelled: 1,
        expired: 1,
        totalReservations: 6,
      },
    });
  });

  it('computes metrics for the owning DEAL_MANAGER', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue(BASE_DEAL as never);
    vi.mocked(prisma.reservation.findMany).mockResolvedValue([] as never);

    const res = await service.getDealById('deal-1', {
      userId: 'manager-1',
      userRole: 'DEAL_MANAGER',
    });

    expect('metrics' in res && res.metrics).toBeDefined();
    expect(prisma.reservation.findMany).toHaveBeenCalledTimes(1);
  });

  it('omits private reservation metrics for customers and non-owning managers', async () => {
    const service = new DealsService();
    vi.mocked(prisma.deal.findUnique).mockResolvedValue(BASE_DEAL as never);

    const customerRes = await service.getDealById('deal-1', {
      userId: 'cust-1',
      userRole: 'CUSTOMER',
    });
    expect('metrics' in customerRes).toBe(false);

    const otherManagerRes = await service.getDealById('deal-1', {
      userId: 'manager-2',
      userRole: 'DEAL_MANAGER',
    });
    expect('metrics' in otherManagerRes).toBe(false);
    expect(prisma.reservation.findMany).not.toHaveBeenCalled();
  });
});
