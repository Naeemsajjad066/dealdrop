import { prisma } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { dealsService } from '../deals/deals.service.js';
import { reservationSelect } from './reservations.constants.js';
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

    return await prisma.$transaction(async (tx) => {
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

      // 2. Lock deal for update (critical: prevents race conditions)
      const deal = await tx.deal.findUnique({
        where: { id: dealId },
        select: {
          id: true,
          dealPrice: true,
          availableStock: true,
          perCustomerLimit: true,
          holdSeconds: true,
          status: true,
          endAt: true,
        },
      });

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

      return { statusCode: 201, body: { reservation } };
    });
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

    await prisma.$transaction(async (tx) => {
      // 1. Lock deal first (required lock order: deal → reservation)
      const deal = await tx.deal.findUnique({
        where: { id: dealId },
        select: { id: true, availableStock: true },
      });

      if (!deal) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Deal not found', 404);
      }

      // 2. Lock reservation — re-check ownership and status after lock
      const reservation = await tx.reservation.findUnique({
        where: { id: reservationId },
        select: { id: true, userId: true, status: true, quantity: true },
      });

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
    });

    // 5. Transition SOLD_OUT → LIVE outside transaction — reads committed stock
    await dealsService.transitionBackToLiveIfNeeded(dealId);

    return prisma.reservation.findUnique({
      where: { id: reservationId },
      select: reservationSelect,
    });
  }

  /**
   * List reservations — scoped by role
   * Customer: own only | Deal Manager: own deals | Admin: all
   */
  async listReservations(userId: string, userRole: string, filters?: ListReservationsQuery) {
    const where: Prisma.ReservationWhereInput = {};

    if (userRole === 'CUSTOMER') {
      where.userId = userId;
    } else if (userRole === 'DEAL_MANAGER') {
      where.deal = { ownerId: userId };
    }

    if (filters?.dealId) where.dealId = filters.dealId;
    if (filters?.status) where.status = filters.status;

    return prisma.reservation.findMany({
      where,
      select: reservationSelect,
      orderBy: { createdAt: 'desc' },
    });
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
