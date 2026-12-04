import { Queue } from 'bullmq';
import { DEALS_QUEUE_NAME } from '@dealdrop/shared';
import { getEnv } from '../env.js';

let dealsQueue: Queue;

/**
 * Get or create the deals queue client
 * Used by the API to enqueue go-live and end-deal jobs
 */
export function getDealsQueue(): Queue {
  if (!dealsQueue) {
    const env = getEnv();
    dealsQueue = new Queue(DEALS_QUEUE_NAME, {
      connection: { url: env.REDIS_URL },
    });
  }
  return dealsQueue;
}
