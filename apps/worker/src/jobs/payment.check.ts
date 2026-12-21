import { prisma, lockDeal, lockReservation } from '@dealdrop/db';
import { publishDealEvent, publishReservationEvent } from '../lib/publish.js';

const PAYMENT_URL      = process.env.PAYMENT_URL      ?? 'http://localhost:4000';
const PAYMENT_GRACE_MS = Number(process.env.PAYMENT_GRACE_MS ?? 60000);

/**
 * Job: payment.check (repeating)
 * Polls the payment mock for PAYMENT_PENDING reservations whose
 * API call timed out or crashed before a result was received.
 *
 * For each candidate:
 * 1. Fetch charge status from mock GET /charges/:chargeKey
 * 2. If resolved → apply result (same logic as pay endpoint Transaction 2)
 * 3. If PROCESSING beyond grace period → mark FAILED, treat as decline
 * 4. If 404 on mock beyond grace period → mark FAILED
 *
 * Idempotent — re-checks payment.status === PENDING before acting.
 */
export async function processPaymentCheck() {
  const candidates = await prisma.payment.findMany({
    where: { status: 'PENDING' },
    select: {
      id: true,
      chargeKey: true,
      createdAt: true,
      reservation: {
        select: { id: true, userId: true, dealId: true, status: true },
      },
    },
    take: 50,
  });

  if (candidates.length === 0) return;

  console.info(`[payment.check] Found ${candidates.length} pending payment(s)`);

  for (const candidate of candidates) {
    try {
      await checkSingle(candidate);
    } catch (error) {
      console.error(`[payment.check] Failed to check payment ${candidate.id}:`, error);
    }
  }
}

async function checkSingle(candidate: {
  id: string;
  chargeKey: string;
  createdAt: Date;
  reservation: { id: string; userId: string; dealId: string; status: string };
}) {
  const { chargeKey, createdAt, reservation } = candidate;
  const ageMs = Date.now() - createdAt.getTime();
  const beyondGrace = ageMs > PAYMENT_GRACE_MS;

  // Poll the mock
  let mockStatus: string | null = null;
  try {
    const response = await fetch(`${PAYMENT_URL}/charges/${chargeKey}`);
    if (response.ok) {
      const data = await response.json() as { status: string };
      mockStatus = data.status;
    }
    // 404 → mockStatus stays null
  } catch {
    console.warn(`[payment.check] Could not reach mock for charge ${chargeKey}`);
    return; // Network down — try again next run
  }

  // Still processing within grace period — wait
  if ((mockStatus === 'PROCESSING' || mockStatus === null) && !beyondGrace) return;

  // Determine effective outcome
  let effectiveStatus: string;
  if (mockStatus === 'APPROVED') {
    effectiveStatus = 'APPROVED';
  } else if (mockStatus === 'DECLINED') {
    effectiveStatus = 'DECLINED';
  } else if (mockStatus === 'INVALID_CARD') {
    effectiveStatus = 'INVALID_CARD';
  } else {
    // null (404) or PROCESSING beyond grace → FAILED
    effectiveStatus = 'FAILED';
  }

  await applyResult(reservation.id, reservation.userId, chargeKey, reservation.dealId, effectiveStatus);
}

/**
 * Apply a payment result — mirrors payments.service.ts applyPaymentResult()
 * but uses prisma directly (worker has no dependency on the API module).
 * Publishes SSE events after each outcome.
 */
async function applyResult(
  reservationId: string,
  userId: string,
  chargeKey: string,
  dealId: string,
  mockStatus: string
) {
  // Track what happened so we can publish after the transaction
  let sseReservationStatus: string | null = null;
  let ssePreviousStatus = 'PAYMENT_PENDING';
  let stockRestored = false;

  // Handle FAILED: mark payment and treat as DECLINED to unblock the reservation
  if (mockStatus === 'FAILED') {
    const existing = await prisma.payment.findUnique({
      where: { chargeKey },
      select: { status: true },
    });

    if (existing?.status === 'PENDING') {
      await prisma.payment.update({
        where: { chargeKey },
        data: { status: 'FAILED', needsReview: true },
      });
      console.warn(`[payment.check] Charge ${chargeKey} marked FAILED and flagged for review`);
    } else if (existing?.status === 'FAILED') {
      // Payment already marked FAILED but reservation may still be PAYMENT_PENDING
      // (this happens when the worker crashed after marking FAILED but before
      // updating the reservation). Fall through with DECLINED to unblock it.
      console.warn(`[payment.check] Charge ${chargeKey} already FAILED — checking reservation status`);
    } else {
      // Already resolved (APPROVED, DECLINED, etc.) — nothing to do
      console.info(`[payment.check] Charge ${chargeKey} is ${existing?.status ?? 'missing'}, skipping`);
      return;
    }

    // Treat as DECLINED so the reservation is unblocked below
    mockStatus = 'DECLINED';
  }

  await prisma.$transaction(async (tx) => {
    // Idempotency guard — only proceed if payment is PENDING or FAILED
    // (FAILED payments may have an unresolved reservation that needs unblocking)
    const payment = await tx.payment.findUnique({
      where: { chargeKey },
      select: { id: true, status: true },
    });

    if (!payment) {
      console.info(`[payment.check] Payment ${chargeKey} not found, skipping`);
      return;
    }

    if (payment.status !== 'PENDING' && payment.status !== 'FAILED') {
      console.info(`[payment.check] Payment ${chargeKey} is ${payment.status}, skipping`);
      return;
    }

    // Lock deal → lock reservation (FOR UPDATE, required lock order)
    const lockedDeal = await lockDeal(tx, dealId);

    const reservation = await lockReservation(tx, reservationId);

    if (!reservation) return;

    const [{ now: currentTime }] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() as now`;
    const holdExpired = reservation.expiresAt <= currentTime;

    if (mockStatus === 'APPROVED') {
      await tx.payment.update({ where: { chargeKey }, data: { status: 'APPROVED' } });
      await tx.reservation.update({ where: { id: reservationId }, data: { status: 'CONFIRMED' } });
      await tx.reservationEvent.create({
        data: { reservationId, actorId: null, fromStatus: 'PAYMENT_PENDING', toStatus: 'CONFIRMED' },
      });
      await tx.stockLedger.create({
        data: {
          dealId, reservationId, actorId: null,
          type: 'CONFIRM', quantity: reservation.quantity, delta: 0,
          reason: 'Payment confirmed by worker',
        },
      });
      sseReservationStatus = 'CONFIRMED';
      console.info(`[payment.check] Reservation ${reservationId} CONFIRMED`);

    } else {
      // DECLINED or INVALID_CARD
      const paymentStatus = mockStatus === 'DECLINED' ? 'DECLINED' : 'INVALID_CARD';
      await tx.payment.update({ where: { chargeKey }, data: { status: paymentStatus } });

      if (!holdExpired) {
        // Back to HELD — customer can retry
        await tx.reservation.update({ where: { id: reservationId }, data: { status: 'HELD' } });
        await tx.reservationEvent.create({
          data: { reservationId, actorId: null, fromStatus: 'PAYMENT_PENDING', toStatus: 'HELD' },
        });
        sseReservationStatus = 'HELD';
        console.info(`[payment.check] Reservation ${reservationId} returned to HELD`);
      } else {
        // Hold expired — EXPIRED + release stock
        await tx.reservation.update({ where: { id: reservationId }, data: { status: 'EXPIRED' } });
        await tx.reservationEvent.create({
          data: { reservationId, actorId: null, fromStatus: 'PAYMENT_PENDING', toStatus: 'EXPIRED' },
        });
        if (lockedDeal) {
          await tx.deal.update({
            where: { id: dealId },
            data: { availableStock: lockedDeal.availableStock + reservation.quantity },
          });
        }
        await tx.stockLedger.create({
          data: {
            dealId, reservationId, actorId: null,
            type: 'EXPIRE', quantity: reservation.quantity, delta: reservation.quantity,
            reason: 'Hold expired — payment resolved by worker',
          },
        });
        sseReservationStatus = 'EXPIRED';
        stockRestored = true;
        console.info(`[payment.check] Reservation ${reservationId} EXPIRED, stock returned`);
      }
    }
  });

  // ── Publish SSE events after the transaction commits ──────────────────────
  if (sseReservationStatus) {
    void publishReservationEvent(userId, {
      type: 'reservation.status_changed',
      reservationId,
      dealId,
      data: { status: sseReservationStatus, previousStatus: ssePreviousStatus },
    });
  }

  // Transition SOLD_OUT → LIVE outside transaction (reads committed stock)
  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { status: true, availableStock: true, endAt: true },
  });

  let finalDealStatus = deal?.status ?? 'UNKNOWN';

  if (deal?.status === 'SOLD_OUT' && deal.availableStock > 0 && deal.endAt && deal.endAt > new Date()) {
    await prisma.deal.update({ where: { id: dealId }, data: { status: 'LIVE' } });
    finalDealStatus = 'LIVE';
    console.info(`[payment.check] Deal ${dealId} transitioned SOLD_OUT → LIVE`);

    void publishDealEvent(dealId, {
      type: 'deal.status_changed',
      dealId,
      data: { status: 'LIVE', previousStatus: 'SOLD_OUT' },
    });
  }

  if (stockRestored && deal) {
    void publishDealEvent(dealId, {
      type: 'deal.stock_updated',
      dealId,
      data: { availableStock: deal.availableStock, status: finalDealStatus },
    });
  }
}
