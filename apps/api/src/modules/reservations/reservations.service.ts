import { prisma, lockDeal, lockReservation } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { dealsService } from '../deals/deals.service.js';
import { reservationSelect } from './reservations.constants.js';
import { publishDealEvent, publishReservationEvent } from '../../lib/sse-publish.js';
import type { CreateReservationInput, ListReservationsQuery } from './reservations.schemas.js';
import type { Prisma } from '@prisma/client';

export class ReservationsService {
  /**
   * Create a reservation (reserve units of a deal)
   * 
   * Critical flow from AGENTS.md:
   * 1. Claim idempotency key
   * 2. Lock deal (SELECT ... FOR UPDATE)
   * 3. Check: LIVE, before endAt, enough stock
   * 4. Check per-customer limit (HELD + PAYMENT_PENDING + CONFIRMED + request quantity)
   * 5. Decrement stock
   * 6. Insert reservation (HELD, expiresAt), event, ledger
   * 7. Set SOLD_OUT if stock reaches 0
   * 8. Store idempotency response
   * 9. Commit
   */
  async createReservation(
    userId: string,
    dealId: string,
    data: CreateReservationInput,
    idempotencyKey: string,
    requestHash: string
  ) {
    const { quantity } = data;
    const endpoint = `/deals/${dealId}/reservations`;
    const idempotencyWhere = { userId_endpoint_key: { userId, endpoint, key: idempotencyKey } };

    const result = await prisma.$transaction(async (tx) => {
      // 1. Claim idempotency key
      const idempotency = await tx.idempotencyKey.findUnique({ where: idempotencyWhere });

      if (idempotency) {
        if (idempotency.requestHash !== requestHash) {
          throw new AppError(
            ErrorCodes.DUPLICATE_REQUEST,
            'Idempotency key already used for a different request',
            422
          );
        }
        if (idempotency.responseStatus && idempotency.responseBody) {
          return { statusCode: idempotency.responseStatus, body: idempotency.responseBody };
        }
        throw new AppError(ErrorCodes.CONFLICT, 'Request is still being processed', 202);
      }

      await tx.idempotencyKey.create({
        data: { userId, endpoint, key: idempotencyKey, requestHash },
      });

      // Helper: store a business rejection then throw — keeps idempotency consistent
      const rejectWith = async (statusCode: number, code: string, message: string) => {
        await tx.idempotencyKey.update({
          where: idempotencyWhere,
          data: { responseStatus: statusCode, responseBody: { error: { code, message } } },
        });
        throw new AppError(code, message, statusCode);
      };

      // 2. Lock deal row with FOR UPDATE — blocks concurrent reservations on the
      // same deal until this transaction commits, preventing overselling.
      const deal = await lockDeal(tx, dealId);

      if (!deal) {
        await rejectWith(404, ErrorCodes.NOT_FOUND, 'Deal not found');
        return;
      }

      // 3. Check deal status — give specific error per status
      if (deal.status === 'SOLD_OUT') {
        await rejectWith(400, ErrorCodes.SOLD_OUT, 'Deal is sold out');
        return;
      }

      if (deal.status === 'ENDED') {
        await rejectWith(400, ErrorCodes.DEAL_NOT_LIVE, 'Deal has ended');
        return;
      }

      if (deal.status !== 'LIVE') {
        await rejectWith(400, ErrorCodes.DEAL_NOT_LIVE, 'Deal is not currently live');
        return;
      }

      // Check deal hasn't ended (use clock_timestamp() for real-time check after lock)
      const [{ now: currentTime }] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() as now`;

      if (deal.endAt && deal.endAt <= currentTime) {
        await rejectWith(400, ErrorCodes.DEAL_NOT_LIVE, 'Deal has ended');
        return;
      }

      // Check enough stock
      if (deal.availableStock < quantity) {
        await rejectWith(400, ErrorCodes.INSUFFICIENT_STOCK, `Only ${deal.availableStock} units available`);
        return;
      }

      // 4. Check per-customer limit
      const { _sum } = await tx.reservation.aggregate({
        where: { userId, dealId, status: { in: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED'] } },
        _sum: { quantity: true },
      });

      const currentQuantity = _sum.quantity ?? 0;

      if (currentQuantity + quantity > deal.perCustomerLimit) {
        await rejectWith(
          400,
          ErrorCodes.LIMIT_REACHED,
          `Limit is ${deal.perCustomerLimit} units per customer. You have ${currentQuantity}, requesting ${quantity} more.`
        );
        return;
      }

      // 5. Decrement stock
      const newStock = deal.availableStock - quantity;
      await tx.deal.update({ where: { id: dealId }, data: { availableStock: newStock } });

      // 6. Insert reservation, event, ledger
      const expiresAt = new Date(currentTime.getTime() + deal.holdSeconds * 1000);

      const reservation = await tx.reservation.create({
        data: { dealId, userId, quantity, unitPrice: deal.dealPrice, status: 'HELD', expiresAt },
        select: reservationSelect,
      });

      await tx.reservationEvent.create({
        data: { reservationId: reservation.id, actorId: userId, fromStatus: null, toStatus: 'HELD' },
      });

      await tx.stockLedger.create({
        data: {
          dealId,
          reservationId: reservation.id,
          actorId: userId,
          type: 'RESERVE',
          quantity,
          delta: -quantity,
          reason: 'Customer reserved units',
        },
      });

      // 7. Set SOLD_OUT if stock reaches 0
      if (newStock === 0) {
        await tx.deal.update({ where: { id: dealId }, data: { status: 'SOLD_OUT' } });
      }

      // 8. Store success response
      await tx.idempotencyKey.update({
        where: idempotencyWhere,
        data: { responseStatus: 201, responseBody: { reservation } },
      });

      // Internal publish payload — stock/status derived here so no second
      // database read is needed after commit (keeps unit-test prisma mocks small).
      return {
        statusCode: 201,
        body: { reservation },
        _sseDealStock: newStock,
        _sseDealStatus: newStock === 0 ? 'SOLD_OUT' : deal.status,
        _sseReservationId: reservation.id,
      };
    });

    // Publish deal stock update after the transaction commits.
    // Best-effort — void so a Redis blip never fails the HTTP response.
    const published = result as {
      statusCode?: number;
      _sseDealStock?: number;
      _sseDealStatus?: string;
      _sseReservationId?: string;
    };
    if (published.statusCode === 201) {
      void publishDealEvent(dealId, {
        type: 'deal.stock_updated',
        dealId,
        data: {
          availableStock: published._sseDealStock as number,
          status: published._sseDealStatus as string,
        },
      });
      // Notify the reserving user their reservation is now HELD
      void publishReservationEvent(userId, {
        type: 'reservation.status_changed',
        reservationId: published._sseReservationId as string,
        dealId,
        data: { status: 'HELD', previousStatus: '' },
      });
    }

    return result;
  }

  /**
   * Cancel a reservation (customer cancels their HELD reservation)
   * 
   * Critical flow from AGENTS.md:
   * 1. Lock deal first (required lock order: deal → reservation)
   * 2. Lock reservation
   * 3. Check status is HELD
   * 4. Update status to CANCELLED, event, ledger
   * 5. Return stock to deal
   * 6. Commit
   * 7. Transition SOLD_OUT → LIVE outside transaction (reads committed stock)
   */
  async cancelReservation(reservationId: string, userId: string) {
    // Fetch dealId without locking — needed to establish lock order (deal first)
    // Ownership is re-verified inside the transaction on the locked row
    const preview = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { dealId: true, userId: true },
    });

    if (!preview) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
    }

    // Early ownership check — avoids entering a transaction for a clear 404
    if (preview.userId !== userId) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
    }

    const dealId = preview.dealId;

    const cancelResult = await prisma.$transaction(async (tx) => {
      // 1. Lock deal first (required lock order: deal → reservation)
      const deal = await lockDeal(tx, dealId);

      if (!deal) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
      }

      // 2. Lock reservation — re-check ownership and status after lock
      const reservation = await lockReservation(tx, reservationId);

      if (!reservation || reservation.userId !== userId) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      if (reservation.status !== 'HELD') {
        throw new AppError(
          ErrorCodes.INVALID_STATE,
          `Cannot cancel reservation in ${reservation.status} state`,
          400
        );
      }

      // 3. Update reservation status, event, ledger
      await tx.reservation.update({ where: { id: reservationId }, data: { status: 'CANCELLED' } });

      await tx.reservationEvent.create({
        data: { reservationId, actorId: userId, fromStatus: 'HELD', toStatus: 'CANCELLED' },
      });

      // 4. Return stock
      await tx.deal.update({
        where: { id: dealId },
        data: { availableStock: deal.availableStock + reservation.quantity },
      });

      await tx.stockLedger.create({
        data: {
          dealId,
          reservationId,
          actorId: userId,
          type: 'RELEASE',
          quantity: reservation.quantity,
          delta: reservation.quantity,
          reason: 'Customer cancelled reservation',
        },
      });

      // Internal publish payload — derived inside the transaction so no
      // post-commit deal re-read is needed.
      return {
        _sseDealStock: deal.availableStock + reservation.quantity,
        _sseDealStatus: deal.status,
      };
    });

    // 5. Transition SOLD_OUT → LIVE outside transaction — reads committed stock.
    //    transitionBackToLiveIfNeeded publishes its own status_changed +
    //    stock_updated events with the reopened status when it flips the deal.
    await dealsService.transitionBackToLiveIfNeeded(dealId);

    if (cancelResult) {
      const published = cancelResult as { _sseDealStock?: number; _sseDealStatus?: string };
      void publishDealEvent(dealId, {
        type: 'deal.stock_updated',
        dealId,
        data: {
          availableStock: published._sseDealStock as number,
          status: published._sseDealStatus as string,
        },
      });
    }

    void publishReservationEvent(userId, {
      type: 'reservation.status_changed',
      reservationId,
      dealId,
      data: { status: 'CANCELLED', previousStatus: 'HELD' },
    });

    return prisma.reservation.findUnique({
      where: { id: reservationId },
      select: reservationSelect,
    });
  }

  /**
   * List reservations — scoped by role
   * Customer: own only | Deal Manager: own deals | Admin: all
   * Supports search (q), dealId, date range (from/to), status, sorting, pagination, counts,
   * and exact status-transition timestamp (`activityAt`) from ReservationEvent.
   */
  async listReservations(userId: string, userRole: string, filters?: ListReservationsQuery) {
    const baseWhere: Prisma.ReservationWhereInput = {};

    if (userRole === 'CUSTOMER') {
      baseWhere.userId = userId;
    } else if (userRole === 'DEAL_MANAGER') {
      baseWhere.deal = { ownerId: userId };
    }

    if (filters?.dealId) {
      baseWhere.dealId = filters.dealId;
    }

    if (filters?.from || filters?.to) {
      const createdAtFilter: Prisma.DateTimeFilter = {};
      if (filters.from) {
        const fromDate = new Date(filters.from);
        if (!Number.isNaN(fromDate.getTime())) {
          createdAtFilter.gte = fromDate;
        }
      }
      if (filters.to) {
        const toDate = new Date(filters.to);
        if (!Number.isNaN(toDate.getTime())) {
          createdAtFilter.lte = toDate;
        }
      }
      if (createdAtFilter.gte || createdAtFilter.lte) {
        baseWhere.createdAt = createdAtFilter;
      }
    }

    const qTrimmed = filters?.q?.trim().replace(/^#/, '');
    if (qTrimmed) {
      const orConditions: Prisma.ReservationWhereInput[] = [
        { user: { name: { contains: qTrimmed, mode: 'insensitive' } } },
        { user: { email: { contains: qTrimmed, mode: 'insensitive' } } },
      ];
      if (/^[0-9a-f-]+$/i.test(qTrimmed)) {
        const idMatches = await prisma.$queryRaw<{ id: string }[]>`
          SELECT id::text AS id FROM reservations WHERE id::text ILIKE ${`${qTrimmed}%`}
        `;
        if (idMatches.length > 0) {
          orConditions.push({ id: { in: idMatches.map((m) => m.id) } });
        }
      }
      baseWhere.OR = orConditions;
    }

    const emptyCounts = {
      all: 0,
      HELD: 0,
      PAYMENT_PENDING: 0,
      CONFIRMED: 0,
      CANCELLED: 0,
      EXPIRED: 0,
    };

    const groupedCounts = await prisma.reservation.groupBy({
      by: ['status'],
      where: baseWhere,
      _count: { _all: true },
    });

    const counts = { ...emptyCounts };
    for (const row of groupedCounts) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    const where: Prisma.ReservationWhereInput = filters?.status
      ? { ...baseWhere, status: filters.status }
      : baseWhere;

    const sortBy = filters?.sortBy ?? 'createdAt';
    const sortDir = filters?.sortDir ?? 'desc';
    const isPaginated = filters?.page !== undefined || filters?.limit !== undefined;
    const effectiveLimit = isPaginated ? (filters?.limit ?? 20) : undefined;
    const effectivePage = isPaginated ? (filters?.page ?? 1) : 1;

    let rows;
    if (sortBy === 'total') {
      const allMatching = await prisma.reservation.findMany({
        where,
        select: reservationSelect,
        orderBy: { createdAt: 'desc' },
      });
      allMatching.sort((a, b) => {
        const diff = a.unitPrice * a.quantity - b.unitPrice * b.quantity;
        if (diff !== 0) return sortDir === 'asc' ? diff : -diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      if (isPaginated && effectiveLimit) {
        const start = (effectivePage - 1) * effectiveLimit;
        rows = allMatching.slice(start, start + effectiveLimit);
      } else {
        rows = allMatching;
      }
    } else {
      const skip = isPaginated && effectiveLimit ? (effectivePage - 1) * effectiveLimit : undefined;
      rows = await prisma.reservation.findMany({
        where,
        select: reservationSelect,
        orderBy: { createdAt: sortDir },
        ...(skip !== undefined ? { skip } : {}),
        ...(effectiveLimit !== undefined ? { take: effectiveLimit } : {}),
      });
    }

    const ids = rows.map((r) => r.id);
    const activityMap = new Map<string, string>();
    if (ids.length > 0) {
      const events = await prisma.reservationEvent.findMany({
        where: { reservationId: { in: ids } },
        orderBy: { createdAt: 'desc' },
        select: { reservationId: true, toStatus: true, createdAt: true },
      });

      const statusById = new Map(rows.map((r) => [r.id, r.status]));
      for (const ev of events) {
        if (activityMap.has(ev.reservationId)) continue;
        if (ev.toStatus === statusById.get(ev.reservationId)) {
          activityMap.set(ev.reservationId, ev.createdAt.toISOString());
        }
      }
    }

    const reservations = rows.map((r) => ({
      ...r,
      activityAt: activityMap.get(r.id) ?? null,
    }));

    const total = filters?.status ? counts[filters.status] : counts.all;
    const totalPages = effectiveLimit ? Math.max(1, Math.ceil(total / effectiveLimit)) : 1;

    return {
      reservations,
      pagination: {
        page: effectivePage,
        limit: effectiveLimit ?? total,
        total,
        totalPages,
      },
      counts,
    };
  }

  /**
   * Get reservation status history
   * Returns all ReservationEvent rows for a reservation in chronological order.
   * Access: same ownership rules as GET /reservations/:id
   */
  async getReservationHistory(reservationId: string) {
    const events = await prisma.reservationEvent.findMany({
      where: { reservationId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        fromStatus: true,
        toStatus: true,
        actorId: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return events;
  }

  /**
   * Get a single reservation by ID
   * Ownership check handled by policy middleware
   */
  async getReservationById(id: string) {
    const reservation = await prisma.reservation.findUnique({
      where: { id },
      select: reservationSelect,
    });

    if (!reservation) {
      throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
    }

    return reservation;
  }
}

export const reservationsService = new ReservationsService();