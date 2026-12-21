import { Job } from 'bullmq';
import { prisma } from '@dealdrop/db';
import type { DealJobData } from '@dealdrop/shared';
import { publishDealEvent } from '../lib/publish.js';

/**
 * Job: deal.go-live
 * Transitions a SCHEDULED deal to LIVE at goLiveAt time.
 * Idempotent — status check prevents double transition.
 * Publishes deal.go_live + deal.status_changed after the update commits.
 */
export async function processGoLive(job: Job<DealJobData>) {
  const { dealId } = job.data;

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { id: true, status: true, title: true, availableStock: true },
  });

  if (!deal) {
    console.warn(`[deal.go-live] Deal ${dealId} not found, skipping`);
    return;
  }

  if (deal.status !== 'SCHEDULED') {
    console.info(`[deal.go-live] Deal ${dealId} is ${deal.status}, skipping`);
    return;
  }

  await prisma.deal.update({
    where: { id: dealId },
    data: { status: 'LIVE' },
  });

  console.info(`[deal.go-live] Deal ${dealId} "${deal.title}" is now LIVE`);

  // Publish after the DB write commits — best-effort
  void publishDealEvent(dealId, {
    type: 'deal.go_live',
    dealId,
    data: { availableStock: deal.availableStock },
  });
  void publishDealEvent(dealId, {
    type: 'deal.status_changed',
    dealId,
    data: { status: 'LIVE', previousStatus: 'SCHEDULED' },
  });
}
