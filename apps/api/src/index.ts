import express from 'express';
import { Redis } from 'ioredis';
import { prisma } from '@dealdrop/db';

const app = express();
const redis = new Redis(process.env.REDIS_URL!);
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.listen(Number(process.env.API_PORT ?? 3000), () => 
  console.log(`API started on port ${process.env.API_PORT ?? 3000}`)
);
