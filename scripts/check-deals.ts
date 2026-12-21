import { prisma } from '@dealdrop/db';

const deals = await prisma.deal.findMany({
  select: { id: true, title: true, status: true, endAt: true },
});
console.log(JSON.stringify(deals, null, 2));
