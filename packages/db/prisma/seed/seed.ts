import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Hash password once for all users
  const password = await bcrypt.hash('password123', 12);

  // Create Admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@dealdrop.com' },
    update: {},
    create: {
      email: 'admin@dealdrop.com',
      passwordHash: password,
      name: 'Admin User',
      role: 'ADMIN',
      isActive: true,
    },
  });
  console.log('✓ Created Admin:', admin.email);

  // Create Deal Manager user
  const manager = await prisma.user.upsert({
    where: { email: 'manager@dealdrop.com' },
    update: {},
    create: {
      email: 'manager@dealdrop.com',
      passwordHash: password,
      name: 'Deal Manager',
      role: 'DEAL_MANAGER',
      isActive: true,
    },
  });
  console.log('✓ Created Deal Manager:', manager.email);

  // Create Customer user
  const customer = await prisma.user.upsert({
    where: { email: 'customer@dealdrop.com' },
    update: {},
    create: {
      email: 'customer@dealdrop.com',
      passwordHash: password,
      name: 'Customer User',
      role: 'CUSTOMER',
      isActive: true,
    },
  });
  console.log('✓ Created Customer:', customer.email);

  console.log('\nSeed completed successfully!');
  console.log('All users have password: password123');
  console.log('\nUsers created:');
  console.log('  - admin@dealdrop.com (ADMIN)');
  console.log('  - manager@dealdrop.com (DEAL_MANAGER)');
  console.log('  - customer@dealdrop.com (CUSTOMER)');
}

main()
  .catch((e) => {
    console.error('Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
