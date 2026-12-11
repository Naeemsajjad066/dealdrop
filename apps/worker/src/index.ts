import { Queue, Worker } from 'bullmq';
import { QUEUE_NAME, DEALS_QUEUE_NAME, DealJobName, ReservationJobName } from '@dealdrop/shared';
import { processGoLive } from './jobs/deal.go-live.js';
import { processEndDeal } from './jobs/deal.end.js';
import { processExpireReservations } from './jobs/reservation.expire.js';
import { processPaymentCheck } from './jobs/payment.check.js';

const connection = { url: process.env.REDIS_URL! };
const isProd = process.env.NODE_ENV === 'production';

// In production (Render free tier) use longer intervals to stay within
// Upstash's 10K commands/day limit and avoid hammering Neon on every tick.
//   EXPIRE:        2 s local  → 15 s prod
//   PAYMENT_CHECK: 2 s local  → 20 s prod
//   heartbeat:    10 s local  → 60 s prod  (pure Redis noise, not business-critical)
const EXPIRE_INTERVAL_MS        = isProd ? 15_000 :  2_000;
const PAYMENT_CHECK_INTERVAL_MS = isProd ? 20_000 :  2_000;
const HEARTBEAT_INTERVAL_MS     = isProd ? 60_000 : 10_000;
// Lower concurrency in prod: Render free tier has 512 MB RAM
const WORKER_CONCURRENCY = isProd ? 3 : 10;

// Maintenance queue (heartbeat, etc.)
const maintenanceQueue = new Queue(QUEUE_NAME, { connection });
await maintenanceQueue.upsertJobScheduler(
  'heartbeat',
  { every: HEARTBEAT_INTERVAL_MS },
  { name: 'heartbeat' }
);

const maintenanceWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    console.log('[maintenance] ran', job.name);
  },
  { connection }
);

// Deals queue (go-live, end, reservation expiry, payment check)
const dealsQueue = new Queue(DEALS_QUEUE_NAME, { connection });

await dealsQueue.upsertJobScheduler(
  ReservationJobName.EXPIRE,
  { every: EXPIRE_INTERVAL_MS },
  { name: ReservationJobName.EXPIRE }
);

await dealsQueue.upsertJobScheduler(
  ReservationJobName.PAYMENT_CHECK,
  { every: PAYMENT_CHECK_INTERVAL_MS },
  { name: ReservationJobName.PAYMENT_CHECK }
);

const dealsWorker = new Worker(
  DEALS_QUEUE_NAME,
  async (job) => {
    switch (job.name) {
      case DealJobName.GO_LIVE:
        return processGoLive(job);
      case DealJobName.END:
        return processEndDeal(job);
      case ReservationJobName.EXPIRE:
        return processExpireReservations();
      case ReservationJobName.PAYMENT_CHECK:
        return processPaymentCheck();
      default:
        console.warn(`[deals] Unknown job: ${job.name}`);
    }
  },
  { connection, concurrency: WORKER_CONCURRENCY }
);

console.log(
  `[worker] Started (env=${process.env.NODE_ENV ?? 'development'}, ` +
  `expire=${EXPIRE_INTERVAL_MS}ms, paymentCheck=${PAYMENT_CHECK_INTERVAL_MS}ms, ` +
  `concurrency=${WORKER_CONCURRENCY})`
);

// ── Graceful shutdown (Fix 5) ─────────────────────────────────────────────────
// Render sends SIGTERM before killing the container. We close workers first so
// in-flight jobs finish (or are re-queued by BullMQ), then drain the queues.
async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received — shutting down gracefully`);
  try {
    // Stop accepting new jobs; wait up to 30 s for in-flight jobs to finish.
    await Promise.all([
      dealsWorker.close(),
      maintenanceWorker.close(),
    ]);
    // Close queue connections (flushes scheduler state to Redis).
    await Promise.all([
      dealsQueue.close(),
      maintenanceQueue.close(),
    ]);
    console.log('[worker] Clean shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error('[worker] Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

