/**
 * Repeating scan: finds SCHEDULED deals whose goLiveAt has passed and
 * transitions them to LIVE.
 *
 * Safety net for delayed deal.go-live jobs — catches any missed by a worker
 * restart. Idempotent via the status filter on the update.
 * Publishes deal.go_live + deal.status_changed after each transition.
 */
import { prisma } from '@dealdrop/db';
import { publishDealEvent } from '../lib/publish.js';

export async function processScanGoLive() {
  const overdue = await prisma.deal.findMany({
    where: {
      status: 'SCHEDULED',
      goLiveAt: { lte: new Date() },
    },
    select: { id: true, title: true, availableStock: true },
  });

  if (overdue.length === 0) return;

  for (const deal of overdue) {
    await prisma.deal.update({
      where: { id: deal.id, status: 'SCHEDULED' },
      data: { status: 'LIVE' },
    });
    console.log(`[scan-go-live] Deal "${deal.title}" (${deal.id}) → LIVE`);

    void publishDealEvent(deal.id, {
      type: 'deal.go_live',
      dealId: deal.id,
      data: { availableStock: deal.availableStock },
    });
    void publishDealEvent(deal.id, {
      type: 'deal.status_changed',
      dealId: deal.id,
      data: { status: 'LIVE', previousStatus: 'SCHEDULED' },
    });
  }
}
