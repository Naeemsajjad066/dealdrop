export const QUEUE_NAME = 'maintenance';
export const DEALS_QUEUE_NAME = 'deals';

export { AppError, ErrorCodes } from './errors.js';
export { BCRYPT_ROUNDS, SESSION_TOKEN_BYTES, RATE_LIMIT } from './constants/index.js';
export { DealJobName, ReservationJobName } from './jobs.js';
export type { DealJobData } from './jobs.js';
export { dealChannel, reservationChannel } from './sse-events.js';
export type {
  SSEEvent,
  SSEEventType,
  DealStockUpdatedEvent,
  DealStatusChangedEvent,
  DealGoLiveEvent,
  ReservationStatusChangedEvent,
  ReservationExpiringSoonEvent,
  SSEConnectedEvent,
} from './sse-events.js';
