import { Job } from 'bullmq';
import { prisma } from '@dealdrop/db';
import type { DealJobData } from '@dealdrop/shared';

/**
 * Job: deal.go-live
 * Transitions a SCHEDULED deal to LIVE at goLiveAt time.
 * Idempotent - safe to run twice (findUnique + status check prevents double transition).
 */
export async function processGoLive(job: Job<DealJobData>) {
  const { dealId } = job.data;

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { id: true, status: true, title: true },
  });

  if (!deal) {
    console.warn(`[deal.go-live] Deal ${dealId} not found, skipping`);
    return;
  }

  // Only transition if still SCHEDULED — idempotent guard
  if (deal.status !== 'SCHEDULED') {
    console.info(`[deal.go-live] Deal ${dealId} is ${deal.status}, skipping`);
    return;
  }

  await prisma.deal.update({
    where: { id: dealId },
    data: { status: 'LIVE' },
  });

  console.info(`[deal.go-live] Deal ${dealId} "${deal.title}" is now LIVE`);
}
