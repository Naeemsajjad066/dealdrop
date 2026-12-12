import express from 'express';
import { storeReady } from './store.js';

// Resolve the store once at startup — either Postgres (prod) or SQLite (dev).
const store = await storeReady;

const app = express();
app.use(express.json());

const MOCK_DELAY_MS     = Number(process.env.MOCK_DELAY_MS    ?? 500);
const MOCK_DECLINE_RATE = Number(process.env.MOCK_DECLINE_RATE ?? 0.1);
const MOCK_TIMEOUT_RATE = Number(process.env.MOCK_TIMEOUT_RATE ?? 0.05);
const PAYMENT_GRACE_MS  = Number(process.env.PAYMENT_GRACE_MS  ?? 60_000);
const LOAD_TEST_MODE    = process.env.LOAD_TEST_MODE === 'true';

/**
 * Card rules (AGENTS.md §12):
 *   4242 4242 4242 4242 → APPROVED
 *   4000 0000 0000 0002 → DECLINED
 *   4000 0000 0000 0119 → TIMEOUT (no response 15 s, then APPROVED)
 *   anything else       → INVALID_CARD
 *   no card (load test) → random outcome
 */
function determineOutcome(
  cardNumber: string | undefined,
): 'APPROVED' | 'DECLINED' | 'INVALID_CARD' | 'TIMEOUT' {
  if (LOAD_TEST_MODE || !cardNumber) {
    const r = Math.random();
    if (r < MOCK_DECLINE_RATE) return 'DECLINED';
    if (r < MOCK_DECLINE_RATE + MOCK_TIMEOUT_RATE) return 'TIMEOUT';
    return 'APPROVED';
  }
  const stripped = cardNumber.replace(/\s/g, '');
  if (stripped === '4242424242424242') return 'APPROVED';
  if (stripped === '4000000000000002') return 'DECLINED';
  if (stripped === '4000000000000119') return 'TIMEOUT';
  return 'INVALID_CARD';
}

function last4(cardNumber: string | undefined): string | null {
  if (!cardNumber) return null;
  return cardNumber.replace(/\s/g, '').slice(-4) || null;
}

// ─── Health ───────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ─── POST /charges ────────────────────────────────────────────────────────────

app.post('/charges', async (req, res) => {
  const { idempotencyKey, reservationId, amount, cardNumber, requestedAt } = req.body as {
    idempotencyKey?: string;
    reservationId?: string;
    amount?: number;
    cardNumber?: string;
    requestedAt?: string;
  };

  if (!idempotencyKey || !reservationId || !amount || !requestedAt) {
    res.status(400).json({ error: 'Missing required fields' });
    return;
  }

  const ageMs = Date.now() - new Date(requestedAt).getTime();
  if (ageMs > PAYMENT_GRACE_MS) {
    res.status(422).json({ error: 'Request too old — beyond grace period' });
    return;
  }

  // Idempotency — same key always returns the same result
  const existing = await store.getCharge(idempotencyKey);
  if (existing) {
    res.status(200).json({ status: existing.status });
    return;
  }

  const outcome   = determineOutcome(cardNumber);
  const cardLast4 = last4(cardNumber);

  if (outcome === 'TIMEOUT') {
    await store.createCharge({ idempotencyKey, reservationId, amount, cardLast4, status: 'PROCESSING', requestedAt });
    // Resolve in the store after 15 s
    setTimeout(() => void store.resolveCharge(idempotencyKey, 'APPROVED'), 15_000);
    // Hold the HTTP connection — API caller will time out first (PAYMENT_TIMEOUT_MS=5s)
    setTimeout(() => res.status(200).json({ status: 'PROCESSING' }), 15_000);
    return;
  }

  await store.createCharge({ idempotencyKey, reservationId, amount, cardLast4, status: outcome, requestedAt });
  setTimeout(() => res.status(200).json({ status: outcome }), MOCK_DELAY_MS);
});

// ─── GET /charges/:idempotencyKey ─────────────────────────────────────────────

app.get('/charges/:idempotencyKey', async (req, res) => {
  const charge = await store.getCharge(req.params.idempotencyKey);
  if (!charge) {
    res.status(404).json({ error: 'Charge not found' });
    return;
  }
  res.json({ status: charge.status });
});

// ─── Start ────────────────────────────────────────────────────────────────────

const port = Number(process.env.PAYMENT_MOCK_PORT ?? process.env.PORT ?? 4000);
app.listen(port, () => {
  const backend = process.env.PAYMENT_MOCK_DATABASE_URL ? 'Postgres (Neon)' : 'SQLite (in-memory)';
  console.log(`[payment-mock] Listening on port ${port} — store: ${backend}`);
});
