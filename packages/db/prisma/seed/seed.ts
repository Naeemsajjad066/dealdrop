import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  const password = await bcrypt.hash('password123', 12);

  // ─── Core role users ──────────────────────────────────────────────────────

  const admin = await prisma.user.upsert({
    where: { email: 'admin@dealdrop.com' },
    update: {},
    create: { email: 'admin@dealdrop.com', passwordHash: password, name: 'Admin User', role: 'ADMIN', isActive: true },
  });
  console.log('✓ Admin:', admin.email);

  const manager = await prisma.user.upsert({
    where: { email: 'manager@dealdrop.com' },
    update: {},
    create: { email: 'manager@dealdrop.com', passwordHash: password, name: 'Deal Manager', role: 'DEAL_MANAGER', isActive: true },
  });
  console.log('✓ Deal Manager:', manager.email);

  const customer = await prisma.user.upsert({
    where: { email: 'customer@dealdrop.com' },
    update: {},
    create: { email: 'customer@dealdrop.com', passwordHash: password, name: 'Customer User', role: 'CUSTOMER', isActive: true },
  });
  console.log('✓ Customer:', customer.email);

  // ─── 50 bulk customers ────────────────────────────────────────────────────

  const customerIds: string[] = [customer.id];

  for (let i = 1; i <= 49; i++) {
    const email = `customer${i}@dealdrop.com`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        passwordHash: password,
        name: `Customer ${i}`,
        role: 'CUSTOMER',
        isActive: true,
      },
    });
    customerIds.push(user.id);
  }
  console.log(`✓ 50 customers seeded`);

  // ─── 3 scenario deals ─────────────────────────────────────────────────────

  // Deal 1: SCHEDULED — goes live in 24 hours
  const scheduledDeal = await prisma.deal.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      ownerId: manager.id,
      title: 'Samsung 65" QLED TV',
      description: '65-inch 4K QLED Smart TV with Quantum HDR.',
      imageUrl: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?w=800&q=80',
      originalPrice: 150000,
      dealPrice: 99900,
      initialStock: 50,
      availableStock: 50,
      perCustomerLimit: 2,
      holdSeconds: 900,
      status: 'SCHEDULED',
      goLiveAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      endAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    },
  });
  console.log('✓ Scheduled deal:', scheduledDeal.title);

  // Deal 2: LIVE — currently available
  const liveDeal = await prisma.deal.upsert({
    where: { id: '00000000-0000-0000-0000-000000000002' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000002',
      ownerId: manager.id,
      title: 'Sony WH-1000XM5 Headphones',
      description: 'Industry-leading noise cancelling wireless headphones.',
      imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800&q=80',
      originalPrice: 39900,
      dealPrice: 24900,
      initialStock: 30,
      availableStock: 30,
      perCustomerLimit: 1,
      holdSeconds: 600,
      status: 'LIVE',
      goLiveAt: new Date(Date.now() - 60 * 60 * 1000),
      endAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });
  console.log('✓ Live deal:', liveDeal.title);

  // Deal 3: SOLD_OUT — all units reserved
  const soldOutDeal = await prisma.deal.upsert({
    where: { id: '00000000-0000-0000-0000-000000000003' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000003',
      ownerId: manager.id,
      title: 'Nike Air Max 2024 Limited Edition',
      description: 'Exclusive limited release — only 10 pairs available.',
      imageUrl: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
      originalPrice: 25000,
      dealPrice: 17500,
      initialStock: 10,
      availableStock: 0,
      perCustomerLimit: 1,
      holdSeconds: 300,
      status: 'SOLD_OUT',
      goLiveAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      endAt: new Date(Date.now() + 22 * 60 * 60 * 1000),
    },
  });
  console.log('✓ Sold out deal:', soldOutDeal.title);

  // Add ledger entries for the sold-out deal (10 reserves)
  const existingLedger = await prisma.stockLedger.count({ where: { dealId: soldOutDeal.id } });
  if (existingLedger === 0) {
    for (let i = 0; i < 10; i++) {
      const userId = customerIds[i] ?? customer.id;

      const reservation = await prisma.reservation.create({
        data: {
          dealId: soldOutDeal.id,
          userId,
          quantity: 1,
          unitPrice: soldOutDeal.dealPrice,
          status: 'HELD',
          expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        },
      });

      await prisma.stockLedger.create({
        data: {
          dealId: soldOutDeal.id,
          reservationId: reservation.id,
          actorId: userId,
          type: 'RESERVE',
          quantity: 1,
          delta: -1,
          reason: 'Customer reserved units',
        },
      });
    }
    console.log('✓ 10 reservations + ledger entries for sold-out deal');
  }

  console.log('\nSeed completed!');
  console.log('Password for all users: password123');
  console.log('\nSeeded deals:');
  console.log('  - SCHEDULED: Samsung 65" QLED TV (goes live in 24h)');
  console.log('  - LIVE:      Sony WH-1000XM5 Headphones');
  console.log('  - SOLD_OUT:  Nike Air Max 2024 Limited Edition');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
