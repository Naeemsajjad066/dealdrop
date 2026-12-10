 import { DatabaseSync } from 'node:sqlite';

/**
 * Charge status values returned by the mock
 */
export type ChargeStatus = 'PROCESSING' | 'APPROVED' | 'DECLINED' | 'INVALID_CARD' | 'FAILED';

export interface Charge {
  idempotencyKey: string;
  reservationId: string;
  amount: number;
  cardLast4: string | null;
  status: ChargeStatus;
  requestedAt: string;
  resolvedAt: string | null;
}

// In-memory SQLite — no file needed for the mock
const db = new DatabaseSync(':memory:');

db.exec(`
  CREATE TABLE charges (
    idempotency_key TEXT PRIMARY KEY,
    reservation_id  TEXT NOT NULL,
    amount          INTEGER NOT NULL,
    card_last4      TEXT,
    status          TEXT NOT NULL,
    requested_at    TEXT NOT NULL,
    resolved_at     TEXT
  );
`);

const insert = db.prepare(`
  INSERT INTO charges
    (idempotency_key, reservation_id, amount, card_last4, status, requested_at, resolved_at)
  VALUES
    (?, ?, ?, ?, ?, ?, ?)
`);

const findByKey = db.prepare(`
  SELECT * FROM charges WHERE idempotency_key = ?
`);

const updateStatus = db.prepare(`
  UPDATE charges SET status = ?, resolved_at = ? WHERE idempotency_key = ?
`);

export function createCharge(charge: Omit<Charge, 'resolvedAt'>): void {
  insert.run(
    charge.idempotencyKey,
    charge.reservationId,
    charge.amount,
    charge.cardLast4,
    charge.status,
    charge.requestedAt,
    null
  );
}

export function getCharge(idempotencyKey: string): Charge | undefined {
  const row = findByKey.get(idempotencyKey) as Record<string, unknown> | undefined;
  if (!row) return undefined;

  return {
    idempotencyKey: row.idempotency_key as string,
    reservationId: row.reservation_id as string,
    amount: row.amount as number,
    cardLast4: row.card_last4 as string | null,
    status: row.status as ChargeStatus,
    requestedAt: row.requested_at as string,
    resolvedAt: row.resolved_at as string | null,
  };
}

export function resolveCharge(idempotencyKey: string, status: ChargeStatus): void {
  updateStatus.run(status, new Date().toISOString(), idempotencyKey);
}
