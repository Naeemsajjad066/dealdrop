import express from 'express';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { prisma } from '@dealdrop/db';
import { getEnv } from './env.js';
import { 
  requestIdMiddleware, 
  morganMiddleware,
  sessionMiddleware,
  checkOrigin,
  errorHandler, 
  notFoundHandler 
} from './middleware/index.js';
import { redis } from './lib/redis.js';
import { swaggerSpec } from './lib/swagger.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import dealsRoutes from './modules/deals/deals.routes.js';
import { dealsReservationRouter, reservationsRouter } from './modules/reservations/reservations.routes.js';
import paymentsRouter from './modules/payments/payments.routes.js';
import uploadsRouter from './modules/uploads/uploads.routes.js';
import eventsRouter from './modules/events/events.routes.js';

const app = express();

// ── CORS ─────────────────────────────────────────────────────────────────────
// Must be first so preflight OPTIONS requests get headers before hitting any
// other middleware. Credentials=true is required for the HttpOnly session cookie.
app.use((req, res, next) => {
  const env = getEnv();
  const allowed = [env.APP_ORIGIN, env.SWAGGER_ORIGIN].filter(Boolean);
  const origin = req.get('origin');

  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }

  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type,Authorization,Idempotency-Key,Accept'
  );

  // Respond to preflight immediately
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }

  next();
});

// Global middleware
app.use(requestIdMiddleware);
app.use(morganMiddleware);
app.use(express.json());
app.use(cookieParser());
app.use(sessionMiddleware);

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Service health check
 *     description: >
 *       Pings PostgreSQL (SELECT 1) and Redis (PING).
 *       Returns 503 if either dependency is unavailable.
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: All dependencies healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *       503:
 *         description: One or more dependencies unavailable
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: unavailable
 */
app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

/**
 * @swagger
 * /time:
 *   get:
 *     summary: Server time
 *     description: Returns the current server UTC timestamp. Used by the frontend to compute a clock offset for accurate countdowns.
 *     tags: [Health]
 *     security: []
 *     responses:
 *       200:
 *         description: Current server time
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 now:
 *                   type: string
 *                   format: date-time
 *                   example: "2026-12-06T16:00:00.000Z"
 */
app.get('/time', (_req, res) => {
  res.json({ now: new Date().toISOString() });
});

// ── OpenAPI spec + Swagger UI ────────────────────────────────────────────────
// GET /openapi.json  — raw spec file (importable into Postman, Insomnia, etc.)
app.get('/openapi.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

// GET /docs          — Swagger UI (interactive browser)
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'DealDrop API Docs',
  swaggerOptions: {
    // Persist auth cookie across page refreshes in the UI
    persistAuthorization: true,
    // Show request duration
    displayRequestDuration: true,
    // Expand operations by tag on load
    docExpansion: 'list',
    // Show schemas section expanded
    defaultModelsExpandDepth: 2,
  },
}));

// Routes
app.use('/auth', authRoutes);
app.use('/users', usersRoutes);
app.use('/deals', dealsRoutes);
app.use('/deals/:dealId/reservations', dealsReservationRouter);
app.use('/reservations', reservationsRouter);
app.use('/reservations', paymentsRouter);
app.use('/uploads', uploadsRouter);
app.use('/events', eventsRouter);

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

export default app;
