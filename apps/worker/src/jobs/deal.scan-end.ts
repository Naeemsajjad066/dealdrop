/**
 * Repeating scan: finds LIVE or SOLD_OUT deals whose endAt has passed and
 * transitions them to ENDED.
 *
 * This is a safety net for the delayed deal.end jobs — if the worker was
 * restarted or the job was lost from Redis, this scan catches them.
 * Idempotent: status check prevents double transitions.
 */
import { prisma } from '@dealdrop/db';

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
  }
}
