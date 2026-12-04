import { Queue, Worker } from 'bullmq';
import { QUEUE_NAME, DEALS_QUEUE_NAME, DealJobName } from '@dealdrop/shared';
import { processGoLive } from './jobs/deal.go-live.js';
import { processEndDeal } from './jobs/deal.end.js';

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

// Deals queue (go-live, end)
new Worker(
  DEALS_QUEUE_NAME,
  async (job) => {
    switch (job.name) {
      case DealJobName.GO_LIVE:
        return processGoLive(job);
      case DealJobName.END:
        return processEndDeal(job);
      default:
        console.warn(`[deals] Unknown job: ${job.name}`);
    }
  },
  { connection }
);

console.log('[worker] Started maintenance and deals workers');

