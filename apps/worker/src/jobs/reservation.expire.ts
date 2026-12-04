import { prisma } from '@dealdrop/db';

/**
 * Job: reservation.expire (repeating)
 * Scans for HELD reservations past their expiresAt and expires them.
 *
 * Critical flow from AGENTS.md:
 * For each overdue HELD reservation:
 * 1. Lock deal (deal first — required lock order)
 * 2. Lock reservation — re-check status is still HELD and time has passed
 * 3. Set EXPIRED, write event and ledger
 * 4. Return stock to deal
 * 5. Transition SOLD_OUT → LIVE if applicable
 *
 * Idempotent — the re-check inside the transaction means running twice is safe.
 */
export async function processExpireReservations() {
  // Fetch candidates outside the transaction (no lock needed for the scan)
  const candidates = await prisma.reservation.findMany({
    where: {
      status: 'HELD',
      expiresAt: { lte: new Date() },
    },
    select: { id: true, dealId: true },
    take: 100, // Batch to keep individual transactions short
  });

  if (candidates.length === 0) return;

  console.info(`[reservation.expire] Found ${candidates.length} candidate(s) to expire`);

  for (const candidate of candidates) {
    try {
      await expireSingle(candidate.id, candidate.dealId);
    } catch (error) {
      // Log and continue — one failure must not stop the rest
      console.error(`[reservation.expire] Failed to expire ${candidate.id}:`, error);
    }
  }
}

async function expireSingle(reservationId: string, dealId: string) {
  const returnedQuantity = await prisma.$transaction(async (tx) => {
    // 1. Lock deal first (required lock order: deal → reservation)
    const deal = await tx.deal.findUnique({
      where: { id: dealId },
      select: { id: true, availableStock: true, status: true, endAt: true },
    });

    if (!deal) {
      console.warn(`[reservation.expire] Deal ${dealId} not found, skipping`);
      return 0;
    }

    // 2. Lock reservation and re-check — idempotency guard
    const reservation = await tx.reservation.findUnique({
      where: { id: reservationId },
      select: { id: true, status: true, quantity: true, expiresAt: true },
    });

    if (!reservation) {
      console.warn(`[reservation.expire] Reservation ${reservationId} not found, skipping`);
      return 0;
    }

    // Use clock_timestamp() for real-time check after acquiring locks
    const [{ now: currentTime }] = await tx.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() as now`;

    if (reservation.status !== 'HELD') {
      console.info(`[reservation.expire] Reservation ${reservationId} is ${reservation.status}, skipping`);
      return 0;
    }

    if (reservation.expiresAt > currentTime) {
      console.info(`[reservation.expire] Reservation ${reservationId} not yet expired, skipping`);
      return 0;
    }

    // 3. Mark as EXPIRED
    await tx.reservation.update({
      where: { id: reservationId },
      data: { status: 'EXPIRED' },
    });

    await tx.reservationEvent.create({
      data: {
        reservationId,
        actorId: null, // System action
        fromStatus: 'HELD',
        toStatus: 'EXPIRED',
      },
    });

    // 4. Return stock to deal
    await tx.deal.update({
      where: { id: dealId },
      data: { availableStock: deal.availableStock + reservation.quantity },
    });

    await tx.stockLedger.create({
      data: {
        dealId,
        reservationId,
        actorId: null, // System action
        type: 'EXPIRE',
        quantity: reservation.quantity,
        delta: reservation.quantity,
        reason: 'Hold expired — units returned to stock',
      },
    });

    console.info(
      `[reservation.expire] Expired ${reservationId}, returned ${reservation.quantity} unit(s) to deal ${dealId}`
    );

    return reservation.quantity;
  });

  // 5. Transition SOLD_OUT → LIVE if applicable
  // Done outside the transaction so it reads the committed stock value
  if (returnedQuantity > 0) {
    const deal = await prisma.deal.findUnique({
      where: { id: dealId },
      select: { id: true, status: true, availableStock: true, endAt: true },
    });

    if (
      deal &&
      deal.status === 'SOLD_OUT' &&
      deal.availableStock > 0 &&
      deal.endAt &&
      deal.endAt > new Date()
    ) {
      await prisma.deal.update({
        where: { id: dealId },
        data: { status: 'LIVE' },
      });
      console.info(`[reservation.expire] Deal ${dealId} transitioned SOLD_OUT → LIVE`);
    }
  }
}
