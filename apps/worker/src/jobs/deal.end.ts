import { Job } from 'bullmq';
import { prisma } from '@dealdrop/db';
import type { DealJobData } from '@dealdrop/shared';

/**
 * Job: deal.end
 * Transitions a LIVE or SOLD_OUT deal to ENDED at endAt time.
 * Idempotent - safe to run twice (status check prevents double transition).
 * 
 * TODO (Module 6: Payments):
 * When a deal ends, handle in-flight reservations correctly:
 * 
 * 1. HELD reservations → Cancel and release stock (deal over, no payment initiated)
 * 2. PAYMENT_PENDING → Let payment complete (customer acted in good faith before cutoff)
 *    - Use payment.grace_ms to allow in-flight charges to finish
 *    - Worker should check "was reservation created before endAt?" not "is deal LIVE?"
 * 3. CONFIRMED → Leave untouched (already completed)
 * 
 * Market standard: Charges initiated before deal end are honored.
 * This prevents charging customers and then cancelling their order mid-flight.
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

  // Only transition if LIVE or SOLD_OUT — idempotent guard
  if (deal.status !== 'LIVE' && deal.status !== 'SOLD_OUT') {
    console.info(`[deal.end] Deal ${dealId} is ${deal.status}, skipping`);
    return;
  }

  await prisma.deal.update({
    where: { id: dealId },
    data: { status: 'ENDED' },
  });

  // TODO: Cancel all HELD reservations and release their stock
  // TODO: Leave PAYMENT_PENDING reservations to complete naturally

  console.info(`[deal.end] Deal ${dealId} "${deal.title}" is now ENDED`);
}
