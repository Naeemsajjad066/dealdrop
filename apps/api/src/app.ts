import express from 'express';
import cookieParser from 'cookie-parser';
import { prisma } from '@dealdrop/db';
import { 
  requestIdMiddleware, 
  morganMiddleware,
  sessionMiddleware,
  checkOrigin,
  errorHandler, 
  notFoundHandler 
} from './middleware/index.js';
import { redis } from './lib/redis.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import dealsRoutes from './modules/deals/deals.routes.js';
import { dealsReservationRouter, reservationsRouter } from './modules/reservations/reservations.routes.js';
import paymentsRouter from './modules/payments/payments.routes.js';

const app = express();

// Global middleware
app.use(requestIdMiddleware);
app.use(morganMiddleware);
app.use(express.json());
app.use(cookieParser());
app.use(sessionMiddleware);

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

// Routes
app.use('/auth', authRoutes);
app.use('/users', usersRoutes);
app.use('/deals', dealsRoutes);
app.use('/deals/:dealId/reservations', dealsReservationRouter);
app.use('/reservations', reservationsRouter);
app.use('/reservations', paymentsRouter);

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

export default app;
