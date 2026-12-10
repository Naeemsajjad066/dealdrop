/**
 * Concurrency tests — no overselling, no per-customer limit breaches.
 *
 * Assignment brief (Must): "Stock never goes below zero, and no customer
 * exceeds the limit, even under heavy concurrent load."
 *
 * These are INTEGRATION tests: they hit the real Postgres database.
 * Run with DATABASE_URL set (matches the project .env).
 *
 * Strategy:
 *   1. Insert isolated test fixtures (deal + users) directly via Prisma.
 *   2. Fire N concurrent createReservation() calls.
 *   3. Assert:
 *      - availableStock >= 0  (never oversold)
 *      - SUM of HELD quantities == initialStock - availableStock
 *      - No single customer holds more than perCustomerLimit units
 *   4. Clean up all inserted rows.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '@dealdrop/db';
import { ReservationsService } from '../reservations.service.js';
import { randomUUID } from 'crypto';

// ─── Skip if no real DB available ────────────────────────────────────────────
// If DATABASE_URL is not set or points to a mock, the test is skipped gracefully.
const HAS_DB = Boolean(process.env.DATABASE_URL);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uuid() {
  return randomUUID();
}

/** Create a minimal LIVE deal directly in the DB for test isolation. */
async function seedDeal(opts: {
  initialStock: number;
  perCustomerLimit: number;
  ownerId: string;
}): Promise<string> {
  const deal = await prisma.deal.create({
    data: {
      id: uuid(),
      ownerId: opts.ownerId,
      title: `Concurrency test deal ${Date.now()}`,
      description: 'concurrency test',
      imageUrl: 'https://example.com/img.jpg',
      originalPrice: 2000,
      dealPrice: 1000,
      initialStock: opts.initialStock,
      availableStock: opts.initialStock,
      perCustomerLimit: opts.perCustomerLimit,
      holdSeconds: 600,
      status: 'LIVE',
      goLiveAt: new Date(Date.now() - 60_000),         // already live
      endAt: new Date(Date.now() + 24 * 60 * 60_000),  // ends tomorrow
    },
    select: { id: true },
  });
  return deal.id;
}

/** Create a minimal CUSTOMER user directly in the DB. */
async function seedUser(): Promise<string> {
  const user = await prisma.user.create({
    data: {
      id: uuid(),
      name: `Test User ${Date.now()}`,
      email: `test-${uuid()}@concurrency.test`,
      passwordHash: '$2b$10$placeholder',
      role: 'CUSTOMER',
      isActive: true,
    },
    select: { id: true },
  });
  return user.id;
}

/** Seed an owner (DEAL_MANAGER) for deals. */
async function seedOwner(): Promise<string> {
  const owner = await prisma.user.create({
    data: {
      id: uuid(),
      name: `Owner ${Date.now()}`,
      email: `owner-${uuid()}@concurrency.test`,
      passwordHash: '$2b$10$placeholder',
      role: 'DEAL_MANAGER',
      isActive: true,
    },
    select: { id: true },
  });
  return owner.id;
}

/** Delete all rows created by a test run, in FK-safe order. */
async function cleanup(dealId: string, userIds: string[]) {
  // stock_ledger has an append-only trigger (BEFORE UPDATE OR DELETE).
  // Disable it for the duration of cleanup so test data can be removed.
  await prisma.$executeRaw`ALTER TABLE stock_ledger DISABLE TRIGGER stock_ledger_append_only`;

  try {
    // Ledger entries
    await prisma.stockLedger.deleteMany({ where: { dealId } });

    // Reservation events + idempotency keys + reservations
    const reservations = await prisma.reservation.findMany({
      where: { dealId },
      select: { id: true },
    });
    const resIds = reservations.map((r) => r.id);
    if (resIds.length) {
      await prisma.reservationEvent.deleteMany({ where: { reservationId: { in: resIds } } });
      await prisma.idempotencyKey.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.reservation.deleteMany({ where: { id: { in: resIds } } });
    }

    await prisma.deal.delete({ where: { id: dealId } });
    // Users last (FK)
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  } finally {
    // Always re-enable the trigger, even if cleanup partially fails
    await prisma.$executeRaw`ALTER TABLE stock_ledger ENABLE TRIGGER stock_ledger_append_only`;
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe.skipIf(!HAS_DB)('createReservation — concurrency (real DB required)', () => {
  const service = new ReservationsService();

  // ── Test 1: No overselling ─────────────────────────────────────────────────
  it(
    'never oversells — 50 concurrent requests for a 10-unit deal result in exactly 10 held, stock >= 0',
    async () => {
      const STOCK  = 10;
      const USERS  = 50;
      const QTY    = 1;

      const ownerId = await seedOwner();
      const dealId  = await seedDeal({ initialStock: STOCK, perCustomerLimit: 2, ownerId });
      const userIds = await Promise.all(Array.from({ length: USERS }, seedUser));

      try {
        // Fire all reservations concurrently
        const results = await Promise.allSettled(
          userIds.map((userId, i) =>
            service.createReservation(
              userId,
              dealId,
              { quantity: QTY },
              `idem-no-oversell-${i}`,
              `hash-${i}`,
            ),
          ),
        );

        const successes = results.filter(
          (r) => r.status === 'fulfilled' && r.value?.statusCode === 201,
        );
        const failures = results.filter((r) => r.status === 'rejected');

        // ── Core assertion: stock never goes negative ──────────────────────
        const deal = await prisma.deal.findUnique({
          where: { id: dealId },
          select: { availableStock: true },
        });
        expect(deal!.availableStock).toBeGreaterThanOrEqual(0);

        // Exactly STOCK reservations succeeded — no more, no less
        expect(successes.length).toBe(STOCK);

        // The rest were rejected (SOLD_OUT or INSUFFICIENT_STOCK)
        expect(failures.length + successes.length).toBe(USERS);

        // Verify via ledger: sum of RESERVE deltas == -STOCK
        const ledger = await prisma.stockLedger.aggregate({
          where: { dealId, type: 'RESERVE' },
          _sum: { delta: true },
        });
        expect(ledger._sum.delta).toBe(-STOCK);

        // Final stock = initialStock + totalDelta
        const allLedger = await prisma.stockLedger.aggregate({
          where: { dealId },
          _sum: { delta: true },
        });
        expect(STOCK + (allLedger._sum.delta ?? 0)).toBe(deal!.availableStock);

      } finally {
        await cleanup(dealId, [...userIds, ownerId]);
      }
    },
    30_000, // 30s timeout for concurrent DB ops
  );

  // ── Test 2: Per-customer limit never breached ──────────────────────────────
  it(
    'never breaches per-customer limit — 10 concurrent requests from one user for limit=3 results in exactly 3 held',
    async () => {
      const STOCK  = 20;
      const LIMIT  = 3;
      const WAVES  = 10; // 10 concurrent requests, each for 1 unit
      const QTY    = 1;

      const ownerId = await seedOwner();
      const dealId  = await seedDeal({ initialStock: STOCK, perCustomerLimit: LIMIT, ownerId });
      const userId  = await seedUser();

      try {
        const results = await Promise.allSettled(
          Array.from({ length: WAVES }, (_, i) =>
            service.createReservation(
              userId,
              dealId,
              { quantity: QTY },
              `idem-limit-${i}`,
              `hash-limit-${i}`,
            ),
          ),
        );

        const successes = results.filter(
          (r) => r.status === 'fulfilled' && r.value?.statusCode === 201,
        );

        // Exactly LIMIT reservations should have succeeded
        expect(successes.length).toBe(LIMIT);

        // Verify: total held by this user does not exceed limit
        const held = await prisma.reservation.aggregate({
          where: {
            userId,
            dealId,
            status: { in: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED'] },
          },
          _sum: { quantity: true },
        });
        expect(held._sum.quantity).toBeLessThanOrEqual(LIMIT);
        expect(held._sum.quantity).toBe(LIMIT);

        // Stock was decremented exactly LIMIT times — no phantom decrements
        const deal = await prisma.deal.findUnique({
          where: { id: dealId },
          select: { availableStock: true },
        });
        expect(deal!.availableStock).toBe(STOCK - LIMIT);

      } finally {
        await cleanup(dealId, [userId, ownerId]);
      }
    },
    30_000,
  );

  // ── Test 3: Mixed load — multiple users, per-customer limit enforced ────────
  it(
    'holds per-customer limit across concurrent requests from multiple users',
    async () => {
      const STOCK      = 100;
      const LIMIT      = 2;
      const USER_COUNT = 20;
      // Each user fires 5 concurrent requests of 1 unit.
      // Only 2 per user should succeed (the limit).
      const REQ_PER_USER = 5;

      const ownerId = await seedOwner();
      const dealId  = await seedDeal({ initialStock: STOCK, perCustomerLimit: LIMIT, ownerId });
      const userIds = await Promise.all(Array.from({ length: USER_COUNT }, seedUser));

      try {
        const allRequests = userIds.flatMap((userId, ui) =>
          Array.from({ length: REQ_PER_USER }, (_, ri) =>
            service.createReservation(
              userId,
              dealId,
              { quantity: 1 },
              `idem-mixed-u${ui}-r${ri}`,
              `hash-mixed-u${ui}-r${ri}`,
            ),
          ),
        );

        await Promise.allSettled(allRequests);

        // For every user: held quantity must not exceed LIMIT
        for (const userId of userIds) {
          const agg = await prisma.reservation.aggregate({
            where: {
              userId,
              dealId,
              status: { in: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED'] },
            },
            _sum: { quantity: true },
          });
          const heldQty = agg._sum.quantity ?? 0;
          expect(heldQty).toBeLessThanOrEqual(LIMIT);
        }

        // Total held across all users must not exceed STOCK
        const totalHeld = await prisma.reservation.aggregate({
          where: {
            dealId,
            status: { in: ['HELD', 'PAYMENT_PENDING', 'CONFIRMED'] },
          },
          _sum: { quantity: true },
        });
        expect(totalHeld._sum.quantity ?? 0).toBeLessThanOrEqual(STOCK);

        // Stock must not go negative
        const deal = await prisma.deal.findUnique({
          where: { id: dealId },
          select: { availableStock: true },
        });
        expect(deal!.availableStock).toBeGreaterThanOrEqual(0);

      } finally {
        await cleanup(dealId, [...userIds, ownerId]);
      }
    },
    60_000, // 60s — more requests
  );
});
