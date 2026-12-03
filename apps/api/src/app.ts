import express from 'express';
import { Redis } from 'ioredis';
import { prisma } from '@dealdrop/db';
import { 
  requestIdMiddleware, 
  morganMiddleware, 
  errorHandler, 
  notFoundHandler 
} from './middleware/index.js';
import { getEnv } from './env.js';

const app = express();
const env = getEnv();

// Initialize Redis
export const redis = new Redis(env.REDIS_URL);

// Middleware
app.use(requestIdMiddleware);
app.use(morganMiddleware);
app.use(express.json());

// Health check endpoint
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

export default app;
