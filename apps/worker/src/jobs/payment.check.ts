import { prisma } from '@dealdrop/db';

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
 */
async function applyResult(
  reservationId: string,
  userId: string,
  chargeKey: string,
  dealId: string,
  mockStatus: string
) {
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
    }
    // Treat as DECLINED so the reservation is unblocked below
    mockStatus = 'DECLINED';
  }

  await prisma.$transaction(async (tx) => {
    // Idempotency guard — only proceed if payment is still PENDING
    // (FAILED was already updated above; anything else is already resolved)
    const payment = await tx.payment.findUnique({
      where: { chargeKey },
      select: { id: true, status: true },
    });

    if (!payment || payment.status !== 'PENDING') {
      console.info(`[payment.check] Payment ${chargeKey} is ${payment?.status ?? 'missing'}, skipping`);
      return;
    }

    // Lock deal → lock reservation (required lock order)
    await tx.deal.findUnique({ where: { id: dealId }, select: { id: true } });

    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
      select: { id: true, status: true, expiresAt: true, quantity: true, dealId: true },
    });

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
        console.info(`[payment.check] Reservation ${reservationId} returned to HELD`);
      } else {
        // Hold expired — EXPIRED + release stock
        await tx.reservation.update({ where: { id: reservationId }, data: { status: 'EXPIRED' } });
        await tx.reservationEvent.create({
          data: { reservationId, actorId: null, fromStatus: 'PAYMENT_PENDING', toStatus: 'EXPIRED' },
        });
        const deal = await tx.deal.findUnique({ where: { id: dealId }, select: { availableStock: true } });
        if (deal) {
          await tx.deal.update({
            where: { id: dealId },
            data: { availableStock: deal.availableStock + reservation.quantity },
          });
        }
        await tx.stockLedger.create({
          data: {
            dealId, reservationId, actorId: null,
            type: 'EXPIRE', quantity: reservation.quantity, delta: reservation.quantity,
            reason: 'Hold expired — payment resolved by worker',
          },
        });
        console.info(`[payment.check] Reservation ${reservationId} EXPIRED, stock returned`);
      }
    }
  });

  // Transition SOLD_OUT → LIVE outside transaction (reads committed stock)
  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { status: true, availableStock: true, endAt: true },
  });

  if (deal?.status === 'SOLD_OUT' && deal.availableStock > 0 && deal.endAt && deal.endAt > new Date()) {
    await prisma.deal.update({ where: { id: dealId }, data: { status: 'LIVE' } });
    console.info(`[payment.check] Deal ${dealId} transitioned SOLD_OUT → LIVE`);
  }
}
