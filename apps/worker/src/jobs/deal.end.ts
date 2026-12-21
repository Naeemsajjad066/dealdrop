import { Job } from 'bullmq';
import { prisma } from '@dealdrop/db';
import type { DealJobData } from '@dealdrop/shared';
import { publishDealEvent } from '../lib/publish.js';

/**
 * Job: deal.end
 * Transitions a LIVE or SOLD_OUT deal to ENDED at endAt time.
 * Idempotent — status check prevents double transition.
 * Publishes deal.status_changed after the update commits.
 *
 * TODO: Cancel all HELD reservations and release their stock.
 * TODO: Leave PAYMENT_PENDING reservations to complete naturally.
 */
export async function processEndDeal(job: Job<DealJobData>) {
  const { dealId } = job.data;

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { id: true, status: true, title: true },
  });

  if (!deal) {
    console.warn(`[deal.end] Deal ${dealId} not found, skipping`);
    return;
  }

  if (deal.status !== 'LIVE' && deal.status !== 'SOLD_OUT') {
    console.info(`[deal.end] Deal ${dealId} is ${deal.status}, skipping`);
    return;
  }

  const previousStatus = deal.status;

  await prisma.deal.update({
    where: { id: dealId },
    data: { status: 'ENDED' },
  });

  console.info(`[deal.end] Deal ${dealId} "${deal.title}" is now ENDED`);

  void publishDealEvent(dealId, {
    type: 'deal.status_changed',
    dealId,
    data: { status: 'ENDED', previousStatus },
  });
}
