import express from 'express';
import { createCharge, getCharge, resolveCharge } from './store.js';

const app = express();
app.use(express.json());

const MOCK_DELAY_MS    = Number(process.env.MOCK_DELAY_MS    ?? 500);
const MOCK_DECLINE_RATE = Number(process.env.MOCK_DECLINE_RATE ?? 0.1);
const MOCK_TIMEOUT_RATE = Number(process.env.MOCK_TIMEOUT_RATE ?? 0.05);
const PAYMENT_GRACE_MS  = Number(process.env.PAYMENT_GRACE_MS  ?? 60000);
const LOAD_TEST_MODE    = process.env.LOAD_TEST_MODE === 'true';

/**
 * Card rules (AGENTS.md section 12):
 *   4242 4242 4242 4242 → APPROVED
 *   4000 0000 0000 0002 → DECLINED
 *   4000 0000 0000 0119 → no response for 15 s (timeout simulation)
 *   anything else       → INVALID_CARD
 *   no card (load test) → random outcome
 */
function determineOutcome(cardNumber: string | undefined): 'APPROVED' | 'DECLINED' | 'INVALID_CARD' | 'TIMEOUT' {
  if (LOAD_TEST_MODE || !cardNumber) {
    // Random outcome for load testing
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
  const stripped = cardNumber.replace(/\s/g, '');
  return stripped.slice(-4) || null;
}

// ─── Health ───────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// ─── POST /charges ────────────────────────────────────────────────────────────

app.post('/charges', (req, res) => {
  const { idempotencyKey, reservationId, amount, cardNumber, requestedAt } = req.body;

  if (!idempotencyKey || !reservationId || !amount || !requestedAt) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Reject requests older than the grace period
  const ageMs = Date.now() - new Date(requestedAt).getTime();
  if (ageMs > PAYMENT_GRACE_MS) {
    return res.status(422).json({ error: 'Request too old — beyond grace period' });
  }

  // Idempotency — same key returns the original result
  const existing = getCharge(idempotencyKey);
  if (existing) {
    return res.status(200).json({ status: existing.status });
  }

  // Never store or log the full card number
  const outcome = determineOutcome(cardNumber);
  const cardLast4 = last4(cardNumber);

  if (outcome === 'TIMEOUT') {
    createCharge({
      idempotencyKey,
      reservationId,
      amount,
      cardLast4,
      status: 'PROCESSING',
      requestedAt,
    });

    // Resolve to APPROVED in the mock store after 15 s
    setTimeout(() => {
      resolveCharge(idempotencyKey, 'APPROVED');
    }, 15000);

    // Hold the HTTP response for 15 s — caller will abort first (PAYMENT_TIMEOUT_MS=5s)
    setTimeout(() => {
      res.status(200).json({ status: 'PROCESSING' });
    }, 15000);
    return;
  }

  // Simulate normal processing delay
  createCharge({
    idempotencyKey,
    reservationId,
    amount,
    cardLast4,
    status: outcome,
    requestedAt,
  });

  setTimeout(() => {
    res.status(200).json({ status: outcome });
  }, MOCK_DELAY_MS);
});

// ─── GET /charges/:idempotencyKey ─────────────────────────────────────────────

app.get('/charges/:idempotencyKey', (req, res) => {
  const charge = getCharge(req.params.idempotencyKey);

  if (!charge) {
    return res.status(404).json({ error: 'Charge not found' });
  }

  res.json({ status: charge.status });
});

// ─── Start ────────────────────────────────────────────────────────────────────

const port = Number(process.env.PAYMENT_MOCK_PORT ?? 4000);
app.listen(port, () => console.log(`[payment-mock] Listening on port ${port}`));
