import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
const deals = await p.deal.findMany({ select: { id: true, title: true, status: true, endAt: true } });
console.log(JSON.stringify(deals, null, 2));
await p.$disconnect();
