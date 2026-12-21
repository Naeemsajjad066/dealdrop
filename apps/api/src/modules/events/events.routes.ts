/**
 * GET /events — Server-Sent Events endpoint.
 *
 * Establishes a long-lived SSE connection for the authenticated user.
 * The client subscribes to deal and/or reservation channels via query params:
 *
 *   GET /events?deals=<uuid>,<uuid>&reservations=<uuid>
 *
 * The handler:
 *   1. Validates the session (requireAuth already applied by app.ts via sessionMiddleware)
 *   2. Parses + validates query params (UUIDs only; silently drops unknowns)
 *   3. Sets SSE response headers
 *   4. Sends an immediate "connected" event
 *   5. Creates a dedicated ioredis subscriber client (cannot reuse the command singleton)
 *   6. Subscribes to dd:deal:<id> for each requested deal
 *   7. Always subscribes to dd:reservation:<userId> for the authenticated user
 *   8. Forwards every incoming Redis message as an SSE data frame
 *   9. Sends a heartbeat comment every 25 s to keep the connection alive through Render's proxy
 *  10. Cleans up on client disconnect (unsubscribe, quit ioredis, clear interval)
 *
 * Security:
 *   - 401 before any SSE headers if the user is not authenticated
 *   - Deal IDs are UUID-validated; non-UUIDs return 400 before SSE begins
 *   - Reservation channel is always scoped to req.user.id — clients cannot
 *     subscribe to another user's reservation channel regardless of query params
 *   - Payload contains only IDs, statuses, and stock counts — no sensitive data
 */
import { Router, Request, Response } from 'express';
import { Redis } from 'ioredis';
import { requireAuth } from '../../middleware/index.js';
import { getEnv } from '../../env.js';
import { dealChannel, reservationChannel } from '@dealdrop/shared';
import type { SSEEvent, SSEConnectedEvent } from '@dealdrop/shared';
import { logger } from '../../middleware/logger.js';

const router = Router();

// UUID v4 regex — used to validate deal and reservation IDs from query params
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(s: string): boolean {
  return UUID_RE.test(s);
}

/** Parse a comma-separated query param into validated UUID strings. */
function parseUuids(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  return raw.split(',').map((s) => s.trim()).filter(isUuid);
}

/**
 * Write a single SSE event frame to the response.
 * Format: `data: <json>\n\n`
 */
function sendEvent(res: Response, event: SSEEvent): void {
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

/**
 * @swagger
 * /events:
 *   get:
 *     summary: Server-Sent Events stream
 *     description: >
 *       Opens a long-lived SSE connection. The server pushes deal stock/status
 *       updates and reservation status changes in real time. The client subscribes
 *       to specific deals via `?deals=<uuid>,<uuid>` and receives all reservation
 *       events for the authenticated user automatically.
 *     tags: [Events]
 *     parameters:
 *       - in: query
 *         name: deals
 *         schema:
 *           type: string
 *         description: Comma-separated deal UUIDs to subscribe to
 *       - in: query
 *         name: reservations
 *         schema:
 *           type: string
 *         description: >
 *           Comma-separated reservation UUIDs (informational; actual channel is
 *           scoped to the authenticated user automatically)
 *     security:
 *       - cookieAuth: []
 *     responses:
 *       200:
 *         description: SSE stream established
 *         content:
 *           text/event-stream:
 *             schema:
 *               type: string
 *       400:
 *         description: Invalid UUID in query params
 *       401:
 *         description: Not authenticated
 */
router.get('/', requireAuth, (req: Request, res: Response) => {
  const env = getEnv();

  // ── SSE disabled via env flag ─────────────────────────────────────────────
  if (!env.SSE_ENABLED) {
    res.status(503).json({ error: { code: 'SSE_DISABLED', message: 'SSE is disabled' } });
    return;
  }

  // ── Validate query params ─────────────────────────────────────────────────
  const rawDeals = req.query.deals;
  const rawReservations = req.query.reservations;

  // Reject any non-UUID values in ?deals= outright (bad input, not a silent drop)
  if (typeof rawDeals === 'string' && rawDeals.trim()) {
    const parts = rawDeals.split(',').map((s) => s.trim());
    const invalid = parts.filter((p) => p && !isUuid(p));
    if (invalid.length > 0) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: `Invalid deal UUID(s): ${invalid.join(', ')}` },
      });
      return;
    }
  }

  const dealIds = parseUuids(rawDeals);
  // reservations param is informational — channel is always dd:reservation:<userId>
  parseUuids(rawReservations); // validate format but we don't use the values

  const userId = req.user!.id;
  const startedAt = Date.now();

  // ── SSE response headers ──────────────────────────────────────────────────
  // Must be set before any write; once headers are sent we cannot send HTTP errors.
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  // Disable nginx/Render proxy response buffering so frames reach the client immediately
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  // ── Send initial "connected" event ────────────────────────────────────────
  const connectedEvent: SSEConnectedEvent = { type: 'connected', data: {} };
  sendEvent(res, connectedEvent);

  logger.info('[events] client connected', {
    userId,
    deals: dealIds,
    remoteAddr: req.ip,
  });

  // ── Create a dedicated ioredis subscriber client ──────────────────────────
  // An ioredis client in subscribe mode cannot issue regular commands.
  // We must NOT reuse the shared `redis` singleton here.
  const subscriber = new Redis(env.REDIS_URL, {
    connectionName: `sse-subscriber-${userId.slice(0, 8)}`,
    maxRetriesPerRequest: null, // ioredis default for subscribe mode
    enableReadyCheck: false,
    lazyConnect: false,
  });

  subscriber.on('error', (err) => {
    logger.warn('[events] subscriber Redis error', { userId, error: err.message });
    // Don't crash — the heartbeat will keep the connection alive until the client disconnects
  });

  // ── Subscribe to channels ─────────────────────────────────────────────────
  const channels: string[] = [
    // Reservation channel for this user (always subscribed regardless of query params)
    reservationChannel(userId),
    // One deal channel per requested deal
    ...dealIds.map((id) => dealChannel(id)),
  ];

  if (channels.length > 0) {
    void subscriber.subscribe(...channels);
  }

  // ── Forward Redis messages to the SSE stream ──────────────────────────────
  subscriber.on('message', (_channel: string, message: string) => {
    try {
      const event = JSON.parse(message) as SSEEvent;
      sendEvent(res, event);
    } catch {
      logger.warn('[events] failed to parse Redis message', { userId, message });
    }
  });

  // ── Heartbeat — prevents Render's proxy from dropping idle connections ────
  // Render's load balancer closes connections idle for > 55 s.
  // SSE comment lines (`: ...`) are ignored by EventSource but keep TCP alive.
  const heartbeatInterval = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 25_000);

  // ── Cleanup on client disconnect ──────────────────────────────────────────
  req.on('close', () => {
    clearInterval(heartbeatInterval);

    const durationMs = Date.now() - startedAt;
    logger.info('[events] client disconnected', { userId, durationMs });

    // Unsubscribe and close the subscriber client gracefully
    void subscriber.unsubscribe().then(() => subscriber.quit()).catch(() => subscriber.disconnect());
  });
});

export default router;
