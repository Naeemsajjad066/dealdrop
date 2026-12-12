/**
 * Repeating scan: finds SCHEDULED deals whose goLiveAt has passed and
 * transitions them to LIVE.
 *
 * This is a safety net for the delayed deal.go-live jobs — if the worker
 * was down when goLiveAt arrived, this scan catches them on the next tick.
 * Idempotent: each deal is only transitioned once due to the status check.
 */
import { prisma } from '@dealdrop/db';

export async function processScanGoLive() {
  const overdue = await prisma.deal.findMany({
    where: {
      status: 'SCHEDULED',
      goLiveAt: { lte: new Date() },
    },
    select: { id: true, title: true },
  });

  if (overdue.length === 0) return;

  for (const deal of overdue) {
    await prisma.deal.update({
      where: { id: deal.id, status: 'SCHEDULED' }, // double-check status to stay idempotent
      data: { status: 'LIVE' },
    });
    console.log(`[scan-go-live] Deal "${deal.title}" (${deal.id}) → LIVE`);
  }
}
