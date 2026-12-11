import { PrismaClient } from '@prisma/client';
import { config } from '../db.config';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const isProd = process.env.NODE_ENV === 'production';

// In production (Neon serverless, free tier = 100 compute-hours/month):
//   - Cap the connection pool at 2 so idle connections don't keep the
//     Neon compute endpoint awake between requests.
//   - Neon auto-pauses after ~5 min of zero connections; the first query
//     after a pause takes ~1 s to wake up — acceptable for a demo.
// In development the pool is uncapped (Prisma default: num_cpus * 2 + 1).
const datasourceUrl = isProd
  ? `${config.url}?connection_limit=2&pool_timeout=10`
  : config.url;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: {
      db: { url: datasourceUrl },
    },
    log: isProd ? ['error'] : ['error', 'warn'],
  });

if (!isProd) {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
export { lockDeal, lockReservation } from './lock.js';
export type { LockedDeal, LockedReservation } from './lock.js';
