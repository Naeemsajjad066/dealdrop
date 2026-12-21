import { prisma, lockDeal, lockReservation } from '@dealdrop/db';
import { AppError, ErrorCodes } from '@dealdrop/shared';
import { getEnv } from '../../env.js';
import { reservationSelect } from '../reservations/reservations.constants.js';
import { publishDealEvent, publishReservationEvent } from '../../lib/sse-publish.js';
import type { PayReservationInput } from './payments.schemas.js';

/**
 * Call the payment mock with a timeout.
 * Returns the mock response status or throws on network/timeout error.
 */
async function callMock(
  chargeKey: string,
  reservationId: string,
  amount: number,
  cardNumber: string | undefined
): Promise<string> {
  const env = getEnv();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.PAYMENT_TIMEOUT_MS);

  try {
    const response = await fetch(`${env.PAYMENT_URL}/charges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idempotencyKey: chargeKey,
        reservationId,
        amount,
        cardNumber,          // Never logged or stored beyond last 4 in mock
        requestedAt: new Date().toISOString(),
      }),
      signal: controller.signal,
    });

    const data = await response.json() as { status: string };
    return data.status;
  } catch {
    // Network error or AbortController timeout — treat as timeout
    throw new Error('TIMEOUT');
  } finally {
    clearTimeout(timer);
  }
}

export class PaymentsService {
  /**
   * Pay a reservation — 3-step flow from AGENTS.md section 10
   *
   * Step 1 (Transaction 1):
   *   - Claim idempotency key
   *   - Lock deal → lock reservation (required lock order)
   *   - Check: owner, HELD, not expired
   *   - Insert PENDING payment
   *   - Set reservation → PAYMENT_PENDING
   *   - Store idempotency response as 202 (in progress)
   *
   * Step 2 (outside any transaction):
   *   - POST /charges to mock with PAYMENT_TIMEOUT_MS timeout
   *
   * Step 3 (Transaction 2):
   *   - Re-fetch payment — only apply result if still PENDING
   *   - APPROVED       → CONFIRMED, ledger delta 0
   *   - DECLINED/INVALID_CARD, hold valid   → back to HELD, retry allowed
   *   - DECLINED/INVALID_CARD, hold expired → EXPIRED, release stock
   *   - Timeout/error  → stay PAYMENT_PENDING, worker will check later
   */
  async payReservation(
    reservationId: string,
    userId: string,
    data: PayReservationInput,
    idempotencyKey: string,
    requestHash: string
  ) {
    const endpoint = `/reservations/${reservationId}/pay`;
    const idempotencyWhere = { userId_endpoint_key: { userId, endpoint, key: idempotencyKey } };

    // ── Step 1: Transaction 1 ──────────────────────────────────────────────────
    const { chargeKey, amount, reservationDealId } = await prisma.$transaction(async (tx) => {
      // Claim idempotency key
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
          // Return stored response — payment already processed or in progress
          throw Object.assign(
            new AppError(ErrorCodes.CONFLICT, 'replay', idempotency.responseStatus),
            { replayBody: idempotency.responseBody }
          );
        }
        // Still processing — return 202
        throw new AppError(ErrorCodes.CONFLICT, 'Request is still being processed', 202);
      }

      await tx.idempotencyKey.create({
        data: { userId, endpoint, key: idempotencyKey, requestHash },
      });

      // Required lock order: deal first, then reservation.
      // We need dealId to lock the deal — read it without a lock first (this
      // non-locked read is safe: dealId on a reservation never changes).
      const preview = await tx.reservation.findUnique({
        where: { id: reservationId },
        select: { dealId: true, userId: true },
      });

      if (!preview || preview.userId !== userId) {
        await tx.idempotencyKey.update({
          where: idempotencyWhere,
          data: {
            responseStatus: 404,
            responseBody: { error: { code: ErrorCodes.NOT_FOUND, message: 'Reservation not found' } },
          },
        });
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      // 1. Lock deal row (FOR UPDATE) — establishes lock order
      await lockDeal(tx, preview.dealId);

      // 2. Lock reservation row (FOR UPDATE) — re-check ownership and status
      const reservation = await lockReservation(tx, reservationId);

      if (!reservation || reservation.userId !== userId) {
        await tx.idempotencyKey.update({
          where: idempotencyWhere,
          data: {
            responseStatus: 404,
            responseBody: { error: { code: ErrorCodes.NOT_FOUND, message: 'Reservation not found' } },
          },
        });
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      if (reservation.status !== 'HELD') {
        await tx.idempotencyKey.update({
          where: idempotencyWhere,
          data: {
            responseStatus: 400,
            responseBody: { error: { code: ErrorCodes.INVALID_STATE, message: `Cannot pay reservation in ${reservation.status} state` } },
          },
        });
        throw new AppError(ErrorCodes.INVALID_STATE, `Cannot pay reservation in ${reservation.status} state`, 400);
      }

      // Check expiry using clock_timestamp() (real-time, not transaction start)
      const [{ now: currentTime }] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() as now`;

      if (reservation.expiresAt <= currentTime) {
        await tx.idempotencyKey.update({
          where: idempotencyWhere,
          data: {
            responseStatus: 400,
            responseBody: { error: { code: ErrorCodes.HOLD_EXPIRED, message: 'Hold has expired' } },
          },
        });
        throw new AppError(ErrorCodes.HOLD_EXPIRED, 'Hold has expired', 400);
      }

      // Insert PENDING payment — chargeKey = idempotencyKey prevents duplicate charges
      const chargeKey = idempotencyKey;
      const amount = reservation.quantity * reservation.unitPrice;

      await tx.payment.create({
        data: {
          reservationId,
          chargeKey,
          amount,
          status: 'PENDING',
        },
      });

      // Set reservation to PAYMENT_PENDING
      await tx.reservation.update({
        where: { id: reservationId },
        data: { status: 'PAYMENT_PENDING' },
      });

      await tx.reservationEvent.create({
        data: { reservationId, actorId: userId, fromStatus: 'HELD', toStatus: 'PAYMENT_PENDING' },
      });

      // Store 202 — in progress, worker will update if we crash
      await tx.idempotencyKey.update({
        where: idempotencyWhere,
        data: {
          responseStatus: 202,
          responseBody: { message: 'Payment in progress' },
        },
      });

      return { chargeKey, amount, reservationDealId: reservation.dealId };
    });

    // ── Step 2: Call mock outside any transaction ──────────────────────────────
    let mockStatus: string;
    try {
      mockStatus = await callMock(chargeKey, reservationId, amount, data.cardNumber);
    } catch {
      // Timeout or network error — stay PAYMENT_PENDING, worker will poll later
      const reservation = await prisma.reservation.findUnique({
        where: { id: reservationId },
        select: reservationSelect,
      });
      return { statusCode: 202, body: { message: 'Payment in progress', reservation } };
    }

    // ── Step 3: Transaction 2 — apply result ───────────────────────────────────
    return await this.applyPaymentResult(
      reservationId,
      userId,
      chargeKey,
      reservationDealId,
      mockStatus,
      idempotencyWhere
    );
  }

  /**
   * Apply a payment result from the mock (used by both the pay endpoint and the worker).
   * Only proceeds if the payment is still PENDING — idempotent if run twice.
   * Publishes reservation + deal SSE events after each outcome.
   */
  async applyPaymentResult(
    reservationId: string,
    userId: string | null,
    chargeKey: string,
    dealId: string,
    mockStatus: string,
    idempotencyWhere?: { userId_endpoint_key: { userId: string; endpoint: string; key: string } }
  ) {
    const result = await prisma.$transaction(async (tx) => {
      // Re-fetch payment — only apply if still PENDING
      const payment = await tx.payment.findUnique({
        where: { chargeKey },
        select: { id: true, status: true, amount: true },
      });

      if (!payment || (payment.status !== 'PENDING' && payment.status !== 'FAILED')) {
        // Already handled (idempotency guard) — payment is in a terminal state
        // that is not FAILED, so the reservation is already resolved.
        const reservation = await tx.reservation.findUnique({
          where: { id: reservationId },
          select: reservationSelect,
        });
        return { statusCode: 200, body: { reservation }, _sseStatus: null as string | null };
      }

      // Lock deal → lock reservation (FOR UPDATE, required lock order)
      const lockedDeal = await lockDeal(tx, dealId);

      const reservation = await lockReservation(tx, reservationId);

      if (!reservation) {
        throw new AppError(ErrorCodes.NOT_FOUND, 'Reservation not found', 404);
      }

      const [{ now: currentTime }] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() as now`;
      const holdExpired = reservation.expiresAt <= currentTime;

      if (mockStatus === 'APPROVED') {
        await tx.payment.update({ where: { chargeKey }, data: { status: 'APPROVED' } });
        await tx.reservation.update({ where: { id: reservationId }, data: { status: 'CONFIRMED' } });
        await tx.reservationEvent.create({
          data: { reservationId, actorId: userId, fromStatus: 'PAYMENT_PENDING', toStatus: 'CONFIRMED' },
        });
        await tx.stockLedger.create({
          data: {
            dealId, reservationId, actorId: userId,
            type: 'CONFIRM', quantity: reservation.quantity, delta: 0,
            reason: 'Payment confirmed',
          },
        });

        const confirmed = await tx.reservation.findUnique({
          where: { id: reservationId },
          select: reservationSelect,
        });

        if (idempotencyWhere) {
          await tx.idempotencyKey.update({
            where: idempotencyWhere,
            data: { responseStatus: 200, responseBody: { reservation: confirmed } },
          });
        }

        return {
          statusCode: 200,
          body: { reservation: confirmed },
          _sseStatus: 'CONFIRMED' as string | null,
          _ssePreviousStatus: 'PAYMENT_PENDING',
        };

      } else if (mockStatus === 'DECLINED' || mockStatus === 'INVALID_CARD') {
        const paymentStatus = mockStatus === 'DECLINED' ? 'DECLINED' : 'INVALID_CARD';
        await tx.payment.update({ where: { chargeKey }, data: { status: paymentStatus } });

        if (!holdExpired) {
          await tx.reservation.update({ where: { id: reservationId }, data: { status: 'HELD' } });
          await tx.reservationEvent.create({
            data: { reservationId, actorId: userId, fromStatus: 'PAYMENT_PENDING', toStatus: 'HELD' },
          });

          const errorCode = mockStatus === 'DECLINED' ? ErrorCodes.PAYMENT_FAILED : ErrorCodes.INVALID_CARD;
          const message = mockStatus === 'DECLINED'
            ? 'Payment declined — retry with a new Idempotency-Key'
            : 'Invalid card — retry with a new Idempotency-Key';

          if (idempotencyWhere) {
            await tx.idempotencyKey.update({
              where: idempotencyWhere,
              data: { responseStatus: 402, responseBody: { error: { code: errorCode, message } } },
            });
          }

          // Will throw after publish — flag status so publish fires before throw
          return {
            statusCode: 402,
            body: { error: { code: errorCode, message } },
            _sseStatus: 'HELD' as string | null,
            _ssePreviousStatus: 'PAYMENT_PENDING',
            _throwCode: errorCode,
            _throwMessage: message,
          };
        } else {
          await tx.reservation.update({ where: { id: reservationId }, data: { status: 'EXPIRED' } });
          await tx.reservationEvent.create({
            data: { reservationId, actorId: userId, fromStatus: 'PAYMENT_PENDING', toStatus: 'EXPIRED' },
          });

          if (lockedDeal) {
            await tx.deal.update({
              where: { id: dealId },
              data: { availableStock: lockedDeal.availableStock + reservation.quantity },
            });
          }

          await tx.stockLedger.create({
            data: {
              dealId, reservationId, actorId: userId,
              type: 'EXPIRE', quantity: reservation.quantity, delta: reservation.quantity,
              reason: 'Hold expired during payment processing',
            },
          });

          return {
            statusCode: 400,
            body: { error: { code: ErrorCodes.HOLD_EXPIRED, message: 'Hold expired during payment processing' } },
            _sseStatus: 'EXPIRED' as string | null,
            _ssePreviousStatus: 'PAYMENT_PENDING',
            _stockRestored: reservation.quantity,
            _throwCode: ErrorCodes.HOLD_EXPIRED,
            _throwMessage: 'Hold expired during payment processing',
          };
        }
      } else {
        // TIMEOUT / PROCESSING / unknown — stay PAYMENT_PENDING
        const pending = await tx.reservation.findUnique({
          where: { id: reservationId },
          select: reservationSelect,
        });
        return {
          statusCode: 202,
          body: { message: 'Payment in progress', reservation: pending },
          _sseStatus: null as string | null,
        };
      }
    });

    // ── Publish SSE events after the transaction commits ──────────────────────
    const published = result as {
      statusCode?: number;
      _sseStatus?: string | null;
      _ssePreviousStatus?: string;
      _stockRestored?: number;
    };
    if (published._sseStatus && userId) {
      void publishReservationEvent(userId, {
        type: 'reservation.status_changed',
        reservationId,
        dealId,
        data: {
          status: published._sseStatus,
          previousStatus: published._ssePreviousStatus ?? 'PAYMENT_PENDING',
        },
      });
    }

    // If stock was restored (declined + hold expired), publish deal stock update
    if (published._stockRestored) {
      const freshDeal = await prisma.deal.findUnique({
        where: { id: dealId },
        select: { availableStock: true, status: true },
      });
      if (freshDeal) {
        void publishDealEvent(dealId, {
          type: 'deal.stock_updated',
          dealId,
          data: { availableStock: freshDeal.availableStock, status: freshDeal.status },
        });
      }
    }

    // Throw after publishing so the client gets the right HTTP status
    const throwCode = (result as { _throwCode?: string })._throwCode;
    if (throwCode) {
      throw new AppError(
        throwCode,
        (result as { _throwMessage?: string })._throwMessage ?? throwCode,
        result.statusCode,
      );
    }

    return result;
  }
}

export const paymentsService = new PaymentsService();
