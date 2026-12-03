import { Queue, Worker } from 'bullmq';
import { QUEUE_NAME } from '@dealdrop/shared';

const connection = { url: process.env.REDIS_URL! };
const queue = new Queue(QUEUE_NAME, { connection });

await queue.upsertJobScheduler('heartbeat', { every: 10000 }, { name: 'heartbeat' });

new Worker(QUEUE_NAME, async (job) => console.log('ran', job.name), { connection });
