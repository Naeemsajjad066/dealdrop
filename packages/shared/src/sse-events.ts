/**
 * Server-Sent Events payload contracts.
 * Used by both the API (publisher) and the web app (consumer).
 */

// ── Individual event shapes ───────────────────────────────────────────────────

export interface DealStockUpdatedEvent {
  type: 'deal.stock_updated';
  dealId: string;
  data: {
    availableStock: number;
    status: string; // DealStatus — string so web app does not need @prisma/client
  };
}

export interface DealStatusChangedEvent {
  type: 'deal.status_changed';
  dealId: string;
  data: {
    status: string;
    previousStatus: string;
  };
}

export interface DealGoLiveEvent {
  type: 'deal.go_live';
  dealId: string;
  data: {
    availableStock: number;
  };
}

export interface ReservationStatusChangedEvent {
  type: 'reservation.status_changed';
  reservationId: string;
  dealId: string;
  data: {
    status: string;        // ReservationStatus
    previousStatus: string;
  };
}

export interface ReservationExpiringSoonEvent {
  type: 'reservation.expiring_soon';
  reservationId: string;
  dealId: string;
  data: {
    expiresAt: string;   // ISO 8601
    secondsLeft: number;
  };
}

/** Sent immediately after the SSE connection is established. */
export interface SSEConnectedEvent {
  type: 'connected';
  data: Record<string, never>;
}

// ── Discriminated union ───────────────────────────────────────────────────────

export type SSEEvent =
  | DealStockUpdatedEvent
  | DealStatusChangedEvent
  | DealGoLiveEvent
  | ReservationStatusChangedEvent
  | ReservationExpiringSoonEvent
  | SSEConnectedEvent;

export type SSEEventType = SSEEvent['type'];

// ── Redis channel helpers ─────────────────────────────────────────────────────

/** Channel for deal-level events (stock updates, status changes). */
export const dealChannel = (dealId: string) => `dd:deal:${dealId}`;

/** Channel for reservation events scoped to one user. */
export const reservationChannel = (userId: string) => `dd:reservation:${userId}`;
