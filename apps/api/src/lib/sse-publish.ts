/**
 * SSE publish helpers.
 * Publishes events to Redis pub/sub channels so the SSE route handler
 * can fan them out to connected browser clients.
 *
 * Uses the shared `redis` singleton (a regular ioredis client, never in
 * subscribe mode). Publishes are best-effort: a failure is logged but never
 * thrown, so a Redis blip never fails the HTTP request that triggered it.
 *
 * Step 2 of the SSE build order: publish calls log to console so you can
 * verify they fire at the right moments before the SSE route exists.
 * Step 5 replaces the console.log with real redis.publish().
 */
import { redis } from './redis.js';
import { getEnv } from '../env.js';
import { dealChannel, reservationChannel } from '@dealdrop/shared';
import type { SSEEvent } from '@dealdrop/shared';
import { logger } from '../middleware/logger.js';

/**
 * Unit tests run without validateEnv() having been called; publishing is
 * meaningless there (no Redis, no connected clients). Detect that state and
 * return silently so test output stays clean instead of logging warnings.
 */
function envReady(): boolean {
  try {
    getEnv();
    return true;
  } catch {
    return false;
  }
}

/**
 * Publish a deal-level event (stock updates, status changes, go-live).
 * Channel: `dd:deal:<dealId>`
 */
export async function publishDealEvent(dealId: string, event: SSEEvent): Promise<void> {
  if (!envReady()) return;
  try {
    const channel = dealChannel(dealId);
    const payload = JSON.stringify(event);
    await redis.publish(channel, payload);
    logger.debug(`[sse-publish] deal event published`, { channel, type: event.type, dealId });
  } catch (err) {
    // Best-effort — never propagate publish errors to callers
    logger.warn(`[sse-publish] failed to publish deal event`, {
      dealId,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Publish a reservation-level event (status changes, expiring-soon warnings).
 * Channel: `dd:reservation:<userId>` — scoped to the reservation owner so
 * one subscription covers all of a user's reservations.
 */
export async function publishReservationEvent(userId: string, event: SSEEvent): Promise<void> {
  if (!envReady()) return;
  try {
    const channel = reservationChannel(userId);
    const payload = JSON.stringify(event);
    await redis.publish(channel, payload);
    logger.debug(`[sse-publish] reservation event published`, { channel, type: event.type, userId });
  } catch (err) {
    logger.warn(`[sse-publish] failed to publish reservation event`, {
      userId,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
