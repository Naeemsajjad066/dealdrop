/**
 * Row-level locking helpers for critical transactions.
 *
 * Prisma's findUnique / findFirst inside a $transaction does NOT issue
 * SELECT ... FOR UPDATE — it runs a plain SELECT, which means two concurrent
 * transactions can both read the same stock value and both succeed, causing
 * overselling or limit breaches.
 *
 * These helpers issue the actual FOR UPDATE SQL so Postgres blocks the second
 * reader until the first transaction commits or rolls back.
 *
 * Usage — always inside prisma.$transaction:
 *
 *   const deal = await lockDeal(tx, dealId);
 *   if (!deal) throw new AppError(...);
 *   // deal.availableStock is now the definitive, locked value
 *
 * Lock order: ALWAYS lock deal before reservation to prevent deadlocks.
 * Every transaction in this codebase that touches both rows must follow:
 *   1. lockDeal(tx, dealId)
 *   2. lockReservation(tx, reservationId)   ← only if needed
 */

import type { Prisma } from '@prisma/client';

// ─── Types returned by the lock queries ──────────────────────────────────────

export interface LockedDeal {
  id: string;
  status: string;
  availableStock: number;
  initialStock: number;
  perCustomerLimit: number;
  holdSeconds: number;
  dealPrice: number;
  endAt: Date | null;
}

export interface LockedReservation {
  id: string;
  dealId: string;
  userId: string;
  status: string;
  quantity: number;
  unitPrice: number;
  expiresAt: Date;
}

// ─── Type alias for a Prisma interactive transaction client ──────────────────

type TxClient = Omit<
  Prisma.TransactionClient,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
>;

// ─── Lock helpers ─────────────────────────────────────────────────────────────

/**
 * Lock a deal row for the duration of the current transaction.
 * Returns null when the deal does not exist (caller must handle).
 * Must be called BEFORE lockReservation inside the same transaction.
 */
export async function lockDeal(
  tx: TxClient,
  dealId: string,
): Promise<LockedDeal | null> {
  const rows = await tx.$queryRaw<LockedDeal[]>`
    SELECT
      id::text,
      status::text,
      available_stock   AS "availableStock",
      initial_stock     AS "initialStock",
      per_customer_limit AS "perCustomerLimit",
      hold_seconds      AS "holdSeconds",
      deal_price        AS "dealPrice",
      end_at            AS "endAt"
    FROM deals
    WHERE id = ${dealId}::uuid
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

/**
 * Lock a reservation row for the duration of the current transaction.
 * Returns null when the reservation does not exist (caller must handle).
 * Must be called AFTER lockDeal inside the same transaction.
 */
export async function lockReservation(
  tx: TxClient,
  reservationId: string,
): Promise<LockedReservation | null> {
  const rows = await tx.$queryRaw<LockedReservation[]>`
    SELECT
      id::text,
      deal_id::text   AS "dealId",
      user_id::text   AS "userId",
      status::text,
      quantity,
      unit_price      AS "unitPrice",
      expires_at      AS "expiresAt"
    FROM reservations
    WHERE id = ${reservationId}::uuid
    FOR UPDATE
  `;
  return rows[0] ?? null;
}
