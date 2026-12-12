/**
 * Persistent charge store.
 *
 * Production (PAYMENT_MOCK_DATABASE_URL set): uses a dedicated Neon PostgreSQL
 * database — charges survive restarts and are isolated from the main app DB.
 *
 * Local dev (no env var): falls back to in-memory SQLite so no second database
 * is needed to run locally.
 *
 * Uses raw `pg` — no Prisma, no @dealdrop/db — per AGENTS.md:
 * "The mock never uses @dealdrop/db".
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

// ── Storage backend ───────────────────────────────────────────────────────────

type Store = {
  createCharge(charge: Omit<Charge, 'resolvedAt'>): Promise<void>;
  getCharge(idempotencyKey: string): Promise<Charge | undefined>;
  resolveCharge(idempotencyKey: string, status: ChargeStatus): Promise<void>;
};

async function makePostgresStore(connectionString: string): Promise<Store> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    ssl: connectionString.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
  });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS mock_charges (
      idempotency_key TEXT PRIMARY KEY,
      reservation_id  TEXT        NOT NULL,
      amount          INTEGER     NOT NULL,
      card_last4      CHAR(4),
      status          TEXT        NOT NULL,
      requested_at    TIMESTAMPTZ NOT NULL,
      resolved_at     TIMESTAMPTZ
    )
  `);
  console.log('[payment-mock] Postgres store ready (mock_charges table ensured)');

  return {
    async createCharge(charge) {
      await pool.query(
        `INSERT INTO mock_charges
           (idempotency_key, reservation_id, amount, card_last4, status, requested_at, resolved_at)
         VALUES ($1, $2, $3, $4, $5, $6, NULL)
         ON CONFLICT (idempotency_key) DO NOTHING`,
        [charge.idempotencyKey, charge.reservationId, charge.amount,
         charge.cardLast4, charge.status, charge.requestedAt],
      );
    },

    async getCharge(idempotencyKey) {
      const { rows } = await pool.query(
        `SELECT * FROM mock_charges WHERE idempotency_key = $1`,
        [idempotencyKey],
      );
      const row = rows[0];
      if (!row) return undefined;
      return {
        idempotencyKey: row.idempotency_key,
        reservationId:  row.reservation_id,
        amount:         row.amount,
        cardLast4:      row.card_last4 ?? null,
        status:         row.status as ChargeStatus,
        requestedAt:    row.requested_at,
        resolvedAt:     row.resolved_at ?? null,
      };
    },

    async resolveCharge(idempotencyKey, status) {
      await pool.query(
        `UPDATE mock_charges SET status = $1, resolved_at = NOW() WHERE idempotency_key = $2`,
        [status, idempotencyKey],
      );
    },
  };
}

async function makeAsyncSqliteStore(): Promise<Store> {
  const { DatabaseSync } = (await import('node:sqlite')) as typeof import('node:sqlite');
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE IF NOT EXISTS charges (
      idempotency_key TEXT PRIMARY KEY,
      reservation_id  TEXT NOT NULL,
      amount          INTEGER NOT NULL,
      card_last4      TEXT,
      status          TEXT NOT NULL,
      requested_at    TEXT NOT NULL,
      resolved_at     TEXT
    )
  `);
  console.log('[payment-mock] SQLite in-memory store ready (local dev)');

  const insert     = db.prepare(`INSERT OR IGNORE INTO charges (idempotency_key,reservation_id,amount,card_last4,status,requested_at,resolved_at) VALUES (?,?,?,?,?,?,NULL)`);
  const findByKey  = db.prepare(`SELECT * FROM charges WHERE idempotency_key = ?`);
  const updateStat = db.prepare(`UPDATE charges SET status = ?, resolved_at = ? WHERE idempotency_key = ?`);

  return {
    async createCharge(charge) {
      insert.run(charge.idempotencyKey, charge.reservationId, charge.amount, charge.cardLast4, charge.status, charge.requestedAt);
    },
    async getCharge(idempotencyKey) {
      const row = findByKey.get(idempotencyKey) as Record<string, unknown> | undefined;
      if (!row) return undefined;
      return {
        idempotencyKey: row.idempotency_key as string,
        reservationId:  row.reservation_id as string,
        amount:         row.amount as number,
        cardLast4:      row.card_last4 as string | null,
        status:         row.status as ChargeStatus,
        requestedAt:    row.requested_at as string,
        resolvedAt:     row.resolved_at as string | null,
      };
    },
    async resolveCharge(idempotencyKey, status) {
      updateStat.run(status, new Date().toISOString(), idempotencyKey);
    },
  };
}

// ── Initialise the right backend ──────────────────────────────────────────────

const dbUrl = process.env.PAYMENT_MOCK_DATABASE_URL;

export const storeReady: Promise<Store> = dbUrl
  ? makePostgresStore(dbUrl).catch((err) => {
      console.error('[payment-mock] Postgres connection failed, falling back to SQLite:', err.message);
      return makeAsyncSqliteStore();
    })
  : makeAsyncSqliteStore();
