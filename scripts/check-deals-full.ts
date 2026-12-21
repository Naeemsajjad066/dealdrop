import { prisma } from '@dealdrop/db';
const deals = await prisma.deal.findMany({
  select: { id: true, title: true, status: true, goLiveAt: true, endAt: true }
});
const now = new Date();
console.log('Current time (UTC):', now.toISOString());
for (const d of deals) {
  const goLivePassed = d.goLiveAt ? d.goLiveAt < now : false;
  const endPassed = d.endAt ? d.endAt < now : false;
  console.log(`\n${d.title}`);
  console.log(`  status:    ${d.status}`);
  console.log(`  goLiveAt:  ${d.goLiveAt?.toISOString() ?? 'null'} ${goLivePassed ? '← PASSED' : '← future'}`);
  console.log(`  endAt:     ${d.endAt?.toISOString() ?? 'null'} ${endPassed ? '← PASSED' : '← future'}`);
}
