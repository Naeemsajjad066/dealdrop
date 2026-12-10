import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@dealdrop/db';
import { ReservationsService } from '../reservations.service.js';
import { requireReservationOwnership } from '../reservations.policy.js';
import type { Request, Response, NextFunction } from 'express';

vi.mock('@dealdrop/db', () => ({
  prisma: {
    reservation: {
      groupBy: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    reservationEvent: {
      findMany: vi.fn(),
    },
    $queryRaw: vi.fn(),
  },
}));

describe('Reservations manager security scoping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('scopes listReservations search, counts, and rows to manager-owned deals', async () => {
    const service = new ReservationsService();
    vi.mocked(prisma.reservation.groupBy).mockResolvedValue([] as never);
    vi.mocked(prisma.reservation.findMany).mockResolvedValue([] as never);
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ id: 'other-managers-res-id' }] as never);

    await service.listReservations('manager-1', 'DEAL_MANAGER', {
      q: '9baaa091',
      status: 'CONFIRMED',
      page: 1,
      limit: 20,
    });

    expect(prisma.reservation.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deal: { ownerId: 'manager-1' },
        }),
      }),
    );

    expect(prisma.reservation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deal: { ownerId: 'manager-1' },
          status: 'CONFIRMED',
        }),
      }),
    );
  });

  it('allows DEAL_MANAGER on requireReservationOwnership for their own deal', async () => {
    vi.mocked(prisma.reservation.findUnique).mockResolvedValue({
      id: 'res-1',
      userId: 'cust-1',
      deal: { id: 'deal-1', ownerId: 'manager-1' },
    } as never);

    const middleware = requireReservationOwnership();
    const req = {
      params: { id: 'res-1' },
      user: { id: 'manager-1', role: 'DEAL_MANAGER' },
    } as unknown as Request<{ id: string }>;
    const next = vi.fn() as unknown as NextFunction;

    await middleware(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('blocks DEAL_MANAGER from accessing another manager reservation details', async () => {
    vi.mocked(prisma.reservation.findUnique).mockResolvedValue({
      id: 'res-2',
      userId: 'cust-1',
      deal: { id: 'deal-2', ownerId: 'manager-2' },
    } as never);

    const middleware = requireReservationOwnership();
    const req = {
      params: { id: 'res-2' },
      user: { id: 'manager-1', role: 'DEAL_MANAGER' },
    } as unknown as Request<{ id: string }>;
    const next = vi.fn();

    await middleware(req, {} as Response, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0] as { statusCode?: number; code?: string };
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
  });

  it('allows ADMIN to access any reservation details', async () => {
    vi.mocked(prisma.reservation.findUnique).mockResolvedValue({
      id: 'res-2',
      userId: 'cust-1',
      deal: { id: 'deal-2', ownerId: 'manager-2' },
    } as never);

    const middleware = requireReservationOwnership();
    const req = {
      params: { id: 'res-2' },
      user: { id: 'admin-1', role: 'ADMIN' },
    } as unknown as Request<{ id: string }>;
    const next = vi.fn() as unknown as NextFunction;

    await middleware(req, {} as Response, next);
    expect(next).toHaveBeenCalledWith();
  });
});
