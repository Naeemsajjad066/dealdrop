/**
 * Repeating scan: finds LIVE or SOLD_OUT deals whose endAt has passed and
 * transitions them to ENDED.
 *
 * Safety net for delayed deal.end jobs. Idempotent via the status filter.
 * Publishes deal.status_changed after each transition.
 */
import { prisma } from '@dealdrop/db';
import { publishDealEvent } from '../lib/publish.js';

export async function processScanEnd() {
  const overdue = await prisma.deal.findMany({
    where: {
      status: { in: ['LIVE', 'SOLD_OUT'] },
      endAt: { lte: new Date() },
    },
    select: { id: true, title: true, status: true },
  });

  if (overdue.length === 0) return;

  for (const deal of overdue) {
    await prisma.deal.update({
      where: { id: deal.id, status: { in: ['LIVE', 'SOLD_OUT'] } },
      data: { status: 'ENDED' },
    });
    console.log(`[scan-end] Deal "${deal.title}" (${deal.id}) ${deal.status} → ENDED`);

    void publishDealEvent(deal.id, {
      type: 'deal.status_changed',
      dealId: deal.id,
      data: { status: 'ENDED', previousStatus: deal.status },
    });
  }
}
