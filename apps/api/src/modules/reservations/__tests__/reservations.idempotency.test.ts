/**
 * Idempotency tests for reservation creation.
 *
 * Brief requirement: "Reserve and pay requests accept an idempotency key.
 * Sending the same request twice returns the original result instead of
 * creating a duplicate."
 *
 * These tests verify:
 * 1. First call with a key → creates reservation, returns 201.
 * 2. Same key + same body → replays stored 201 response, no second INSERT.
 * 3. Same key + different body → rejects with 422 DUPLICATE_REQUEST.
 * 4. Different key → creates a second reservation normally.
 * 5. In-flight key (no stored response yet) → returns 202 CONFLICT.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { prisma } from '@dealdrop/db';
import { ReservationsService } from '../reservations.service.js';

// ─── Mock the entire db module ────────────────────────────────────────────────
// lockDeal / lockReservation are $queryRaw calls; we need to mock $queryRaw
// and all the Prisma model methods used by createReservation.

const mockNow = new Date('2026-12-10T12:00:00.000Z');

vi.mock('@dealdrop/db', () => {
  const $queryRaw = vi.fn();
  const $transaction = vi.fn();

  return {
    prisma: {
      $transaction,
      $queryRaw,
      idempotencyKey: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      deal: {
        update: vi.fn(),
      },
      reservation: {
        create: vi.fn(),
        findUnique: vi.fn(),
      },
      reservationEvent: {
        create: vi.fn(),
      },
      stockLedger: {
        create: vi.fn(),
      },
    },
    // Also export lock helpers — real implementations call tx.$queryRaw
    // which is part of the transaction client, handled by the $transaction mock.
    lockDeal: vi.fn(),
    lockReservation: vi.fn(),
  };
});

// ─── Shared fixtures ──────────────────────────────────────────────────────────

const USER_ID   = 'user-aaa';
const DEAL_ID   = 'deal-bbb';
const IDEM_KEY  = 'key-123';
const REQ_HASH  = 'hash-abc';
const INPUT     = { quantity: 2 };

const STORED_RESERVATION = {
  id: 'res-xyz',
  dealId: DEAL_ID,
  userId: USER_ID,
  quantity: 2,
  unitPrice: 1000,
  status: 'HELD',
  expiresAt: new Date(mockNow.getTime() + 10 * 60 * 1000).toISOString(),
  createdAt: mockNow.toISOString(),
  updatedAt: mockNow.toISOString(),
  deal: { id: DEAL_ID, title: 'Test', imageUrl: '', dealPrice: 1000, status: 'LIVE' },
  user: { id: USER_ID, name: 'Alice', email: 'alice@test.com' },
};

/** Builds the stored idempotency row that represents a completed first call. */
function completedIdempotency() {
  return {
    requestHash: REQ_HASH,
    responseStatus: 201,
    responseBody: { reservation: STORED_RESERVATION },
  };
}

/**
 * Wire prisma.$transaction to execute its callback synchronously with the
 * mocked transaction client (tx = prisma itself for simplicity).
 */
function setupTransaction() {
  vi.mocked(prisma.$transaction).mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) => {
    return fn(prisma as unknown as typeof prisma);
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('createReservation — idempotency', () => {
  let service: ReservationsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ReservationsService();
    setupTransaction();
  });

  // ── 1. First call creates the reservation ──────────────────────────────────
  it('creates a reservation on first call and stores the idempotency response', async () => {
    // No existing idempotency key
    vi.mocked(prisma.idempotencyKey.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.idempotencyKey.create).mockResolvedValue({} as never);

    // lockDeal returns a live deal with enough stock
    const { lockDeal } = await import('@dealdrop/db');
    vi.mocked(lockDeal).mockResolvedValue({
      id: DEAL_ID,
      status: 'LIVE',
      availableStock: 10,
      initialStock: 10,
      perCustomerLimit: 5,
      holdSeconds: 600,
      dealPrice: 1000,
      endAt: null,
    });

    // Per-customer limit check — no existing reservations
    vi.mocked(prisma.reservation.findUnique).mockResolvedValue(null);
    // aggregate isn't directly mockable in this mock shape, but createReservation
    // calls tx.reservation.aggregate — we stub it via the transaction mock
    (prisma as unknown as Record<string, unknown>).reservation = {
      ...(prisma.reservation as object),
      aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: 0 } }),
      create: vi.fn().mockResolvedValue(STORED_RESERVATION),
      findUnique: vi.fn().mockResolvedValue(null),
    };

    // $queryRaw for clock_timestamp
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ now: mockNow }]);

    vi.mocked(prisma.deal.update).mockResolvedValue({} as never);
    vi.mocked(prisma.reservationEvent.create).mockResolvedValue({} as never);
    vi.mocked(prisma.stockLedger.create).mockResolvedValue({} as never);
    vi.mocked(prisma.idempotencyKey.update).mockResolvedValue({} as never);

    const result = await service.createReservation(USER_ID, DEAL_ID, INPUT, IDEM_KEY, REQ_HASH);

    expect(result?.statusCode).toBe(201);
    // Idempotency key was created (claimed) exactly once
    expect(prisma.idempotencyKey.create).toHaveBeenCalledTimes(1);
    // Reservation was inserted exactly once
    const { create } = prisma.reservation as unknown as { create: ReturnType<typeof vi.fn> };
    expect(create).toHaveBeenCalledTimes(1);
  });

  // ── 2. Same key + same body → replay, NO second INSERT ────────────────────
  it('replays the stored response on the second call with the same key and body — no second reservation created', async () => {
    // Idempotency key already exists and has a stored response
    vi.mocked(prisma.idempotencyKey.findUnique).mockResolvedValue(
      completedIdempotency() as never,
    );

    const result = await service.createReservation(USER_ID, DEAL_ID, INPUT, IDEM_KEY, REQ_HASH);

    // Returns the stored 201
    expect(result?.statusCode).toBe(201);
    expect(result?.body).toEqual({ reservation: STORED_RESERVATION });

    // No new reservation was inserted
    expect(prisma.idempotencyKey.create).not.toHaveBeenCalled();
    const { create } = prisma.reservation as unknown as { create: ReturnType<typeof vi.fn> };
    expect(create).not.toHaveBeenCalled();

    // No deal stock was touched
    expect(prisma.deal.update).not.toHaveBeenCalled();
  });

  // ── 3. Same key + different body → 422 DUPLICATE_REQUEST ──────────────────
  it('rejects with 422 DUPLICATE_REQUEST when the same key is reused with a different request hash', async () => {
    // Key exists but was used for a different body (different hash)
    vi.mocked(prisma.idempotencyKey.findUnique).mockResolvedValue({
      requestHash: 'different-hash',
      responseStatus: null,
      responseBody: null,
    } as never);

    await expect(
      service.createReservation(USER_ID, DEAL_ID, INPUT, IDEM_KEY, REQ_HASH),
    ).rejects.toMatchObject({
      code: 'DUPLICATE_REQUEST',
      statusCode: 422,
    });

    // No reservation was created
    const { create } = prisma.reservation as unknown as { create: ReturnType<typeof vi.fn> };
    expect(create).not.toHaveBeenCalled();
  });

  // ── 4. Different key → creates a second reservation ───────────────────────
  it('creates a new reservation when a different idempotency key is used', async () => {
    const SECOND_KEY  = 'key-456';
    const SECOND_HASH = 'hash-def';

    vi.mocked(prisma.idempotencyKey.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.idempotencyKey.create).mockResolvedValue({} as never);

    const { lockDeal } = await import('@dealdrop/db');
    vi.mocked(lockDeal).mockResolvedValue({
      id: DEAL_ID,
      status: 'LIVE',
      availableStock: 8,
      initialStock: 10,
      perCustomerLimit: 5,
      holdSeconds: 600,
      dealPrice: 1000,
      endAt: null,
    });

    (prisma as unknown as Record<string, unknown>).reservation = {
      ...(prisma.reservation as object),
      aggregate: vi.fn().mockResolvedValue({ _sum: { quantity: 2 } }),
      create: vi.fn().mockResolvedValue({ ...STORED_RESERVATION, id: 'res-yyy' }),
      findUnique: vi.fn().mockResolvedValue(null),
    };

    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ now: mockNow }]);
    vi.mocked(prisma.deal.update).mockResolvedValue({} as never);
    vi.mocked(prisma.reservationEvent.create).mockResolvedValue({} as never);
    vi.mocked(prisma.stockLedger.create).mockResolvedValue({} as never);
    vi.mocked(prisma.idempotencyKey.update).mockResolvedValue({} as never);

    const result = await service.createReservation(
      USER_ID, DEAL_ID, INPUT, SECOND_KEY, SECOND_HASH,
    );

    expect(result?.statusCode).toBe(201);
    // A new idempotency key was claimed
    expect(prisma.idempotencyKey.create).toHaveBeenCalledTimes(1);
    // A new reservation was inserted
    const { create } = prisma.reservation as unknown as { create: ReturnType<typeof vi.fn> };
    expect(create).toHaveBeenCalledTimes(1);
  });

  // ── 5. In-flight key (no stored response) → 202 ───────────────────────────
  it('returns 202 CONFLICT when the key exists but processing has not completed yet', async () => {
    // Key exists but no responseStatus/responseBody yet (still in-flight)
    vi.mocked(prisma.idempotencyKey.findUnique).mockResolvedValue({
      requestHash: REQ_HASH,
      responseStatus: null,
      responseBody: null,
    } as never);

    await expect(
      service.createReservation(USER_ID, DEAL_ID, INPUT, IDEM_KEY, REQ_HASH),
    ).rejects.toMatchObject({
      statusCode: 202,
    });

    const { create } = prisma.reservation as unknown as { create: ReturnType<typeof vi.fn> };
    expect(create).not.toHaveBeenCalled();
  });
});
