import { Queue, Worker } from 'bullmq';
import { createServer } from 'node:http';
import { QUEUE_NAME, DEALS_QUEUE_NAME, DealJobName, ReservationJobName } from '@dealdrop/shared';
import { processGoLive } from './jobs/deal.go-live.js';
import { processEndDeal } from './jobs/deal.end.js';
import { processScanGoLive } from './jobs/deal.scan-go-live.js';
import { processScanEnd } from './jobs/deal.scan-end.js';
import { processExpireReservations } from './jobs/reservation.expire.js';
import { processPaymentCheck } from './jobs/payment.check.js';
import { closePublishClient } from './lib/publish.js';

// ── Validate Redis URL immediately so we fail fast with a clear message ───────
if (!process.env.REDIS_URL) {
  console.error('[worker] FATAL: REDIS_URL env var is not set');
  process.exit(1);
}

const connection = { url: process.env.REDIS_URL };
const isProd = process.env.NODE_ENV === 'production';

const EXPIRE_INTERVAL_MS        = isProd ? 15_000 :  2_000;
const PAYMENT_CHECK_INTERVAL_MS = isProd ? 20_000 :  2_000;
const HEARTBEAT_INTERVAL_MS     = isProd ? 60_000 : 10_000;
// Deal scans run every 30s prod / 5s local — cheap DB queries, catch missed transitions
const SCAN_DEAL_INTERVAL_MS     = isProd ? 30_000 :  5_000;
const WORKER_CONCURRENCY        = isProd ? 3 : 10;

// ── Health server — start FIRST so Render's port scan passes immediately ─────
// Render times out if no port is open within ~3 minutes of start.
// BullMQ connects to Redis after this, so even a slow/failing Redis won't
// block the health check from responding.
const WORKER_PORT = Number(process.env.PORT ?? process.env.WORKER_PORT ?? 10000);
let bullmqReady = false;

const healthServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', bullmqReady }));
  } else {
    res.writeHead(404);
    res.end();
  }
});

// Self-ping every 10 minutes to prevent Render free tier from spinning down.
// Render shuts down free web services after ~15 min of no inbound HTTP traffic.
// Pinging our own health endpoint counts as traffic and keeps the process alive.
function startSelfPing(port: number) {
  setInterval(() => {
    fetch(`http://localhost:${port}/health`)
      .then(() => console.info('[worker] self-ping ok'))
      .catch((err: Error) => console.warn('[worker] self-ping failed:', err.message));
  }, 10 * 60 * 1000); // every 10 minutes
}

await new Promise<void>((resolve) => {
  healthServer.listen(WORKER_PORT, () => {
    console.log(`[worker] Health server listening on port ${WORKER_PORT}`);
    startSelfPing(WORKER_PORT);
    resolve();
  });
});

// ── BullMQ queues and workers ─────────────────────────────────────────────────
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

maintenanceWorker.on('error', (err) => {
  console.error('[maintenance] Worker error:', err);
});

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

// Repeating safety-net scans — catch deals missed by delayed jobs after restarts
await dealsQueue.upsertJobScheduler(
  DealJobName.SCAN_GO_LIVE,
  { every: SCAN_DEAL_INTERVAL_MS },
  { name: DealJobName.SCAN_GO_LIVE }
);

await dealsQueue.upsertJobScheduler(
  DealJobName.SCAN_END,
  { every: SCAN_DEAL_INTERVAL_MS },
  { name: DealJobName.SCAN_END }
);

const dealsWorker = new Worker(
  DEALS_QUEUE_NAME,
  async (job) => {
    switch (job.name) {
      case DealJobName.GO_LIVE:              return processGoLive(job);
      case DealJobName.END:                  return processEndDeal(job);
      case DealJobName.SCAN_GO_LIVE:         return processScanGoLive();
      case DealJobName.SCAN_END:             return processScanEnd();
      case ReservationJobName.EXPIRE:        return processExpireReservations();
      case ReservationJobName.PAYMENT_CHECK: return processPaymentCheck();
      default: console.warn(`[deals] Unknown job: ${job.name}`);
    }
  },
  { connection, concurrency: WORKER_CONCURRENCY }
);

dealsWorker.on('error', (err) => {
  console.error('[deals] Worker error:', err);
});

dealsWorker.on('failed', (job, err) => {
  console.error(`[deals] Job failed: ${job?.name}`, err);
});

dealsWorker.on('active', (job) => {
  console.info(`[deals] Job started: ${job.name}`);
});

dealsWorker.on('completed', (job) => {
  console.info(`[deals] Job completed: ${job.name}`);
});

bullmqReady = true;
console.log(
  `[worker] BullMQ ready (env=${process.env.NODE_ENV ?? 'development'}, ` +
  `expire=${EXPIRE_INTERVAL_MS}ms, paymentCheck=${PAYMENT_CHECK_INTERVAL_MS}ms, ` +
  `concurrency=${WORKER_CONCURRENCY})`
);

// ── Graceful shutdown ─────────────────────────────────────────────────────────
async function shutdown(signal: string) {
  console.log(`[worker] ${signal} received — shutting down gracefully`);
  try {
    await Promise.all([dealsWorker.close(), maintenanceWorker.close()]);
    await Promise.all([dealsQueue.close(), maintenanceQueue.close()]);
    await closePublishClient();
    healthServer.close();
    console.log('[worker] Clean shutdown complete');
    process.exit(0);
  } catch (err) {
    console.error('[worker] Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
