import { Queue, Worker } from 'bullmq';
import { QUEUE_NAME, DEALS_QUEUE_NAME, DealJobName, ReservationJobName } from '@dealdrop/shared';
import { processGoLive } from './jobs/deal.go-live.js';
import { processEndDeal } from './jobs/deal.end.js';
import { processExpireReservations } from './jobs/reservation.expire.js';
import { processPaymentCheck } from './jobs/payment.check.js';

const connection = { url: process.env.REDIS_URL! };

// Maintenance queue (heartbeat, etc.)
const maintenanceQueue = new Queue(QUEUE_NAME, { connection });
await maintenanceQueue.upsertJobScheduler('heartbeat', { every: 10000 }, { name: 'heartbeat' });

new Worker(
  QUEUE_NAME,
  async (job) => {
    console.log('[maintenance] ran', job.name);
  },
  { connection }
);

// Deals queue (go-live, end, reservation expiry, payment check)
const dealsQueue = new Queue(DEALS_QUEUE_NAME, { connection });

// Expire overdue HELD reservations every 5 seconds
await dealsQueue.upsertJobScheduler(
  ReservationJobName.EXPIRE,
  { every: 2000 },
  { name: ReservationJobName.EXPIRE }
);

// Poll PAYMENT_PENDING reservations every 5 seconds
await dealsQueue.upsertJobScheduler(
  ReservationJobName.PAYMENT_CHECK,
  { every: 2000 },
  { name: ReservationJobName.PAYMENT_CHECK }
);

new Worker(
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
  // Concurrency > 1 so a slow payment.check (HTTP calls to the mock service)
  // doesn't block the 2s expiry scan behind it.
  { connection, concurrency: 10 }
);

console.log('[worker] Started maintenance and deals workers');

