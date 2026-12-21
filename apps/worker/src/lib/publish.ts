/**
 * Worker-side SSE publish helper.
 * The worker is a separate Node.js process from the API, so it cannot import
 * the API's redis singleton. This module creates its own dedicated ioredis
 * client purely for publishing to Redis pub/sub channels.
 *
 * The client is initialised lazily on first use and reused for all subsequent
 * publishes. It is closed on graceful shutdown via `closePublishClient()`.
 */
import { Redis } from 'ioredis';
import { dealChannel, reservationChannel } from '@dealdrop/shared';
import type { SSEEvent } from '@dealdrop/shared';

let publishClient: Redis | null = null;

function getPublishClient(): Redis {
  if (!publishClient) {
    if (!process.env.REDIS_URL) {
      throw new Error('[worker/publish] REDIS_URL is not set');
    }
    publishClient = new Redis(process.env.REDIS_URL, {
      // Identify this connection in Redis CLIENT LIST output
      connectionName: 'worker-sse-publish',
      // Don't retry forever if Redis is temporarily unavailable —
      // publish is best-effort; a failed publish is only a missed SSE push.
      maxRetriesPerRequest: 2,
      enableReadyCheck: false,
      lazyConnect: false,
    });

    publishClient.on('error', (err) => {
      console.error('[worker/publish] Redis publish client error:', err.message);
    });
  }
  return publishClient;
}

/** Closes the publish client on graceful shutdown. */
export async function closePublishClient(): Promise<void> {
  if (publishClient) {
    await publishClient.quit();
    publishClient = null;
  }
}

/**
 * Publish a deal-level SSE event. Best-effort — errors are logged, never thrown.
 */
export async function publishDealEvent(dealId: string, event: SSEEvent): Promise<void> {
  try {
    const channel = dealChannel(dealId);
    await getPublishClient().publish(channel, JSON.stringify(event));
    console.info(`[worker/publish] deal event`, { channel, type: event.type });
  } catch (err) {
    console.warn(`[worker/publish] failed to publish deal event`, {
      dealId,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/**
 * Publish a reservation-level SSE event scoped to the reservation owner.
 * Best-effort — errors are logged, never thrown.
 */
export async function publishReservationEvent(userId: string, event: SSEEvent): Promise<void> {
  try {
    const channel = reservationChannel(userId);
    await getPublishClient().publish(channel, JSON.stringify(event));
    console.info(`[worker/publish] reservation event`, { channel, type: event.type });
  } catch (err) {
    console.warn(`[worker/publish] failed to publish reservation event`, {
      userId,
      type: event.type,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
