/**
 * BullMQ job names for the deals queue
 */
export const DealJobName = {
  GO_LIVE: 'deal.go-live',
  END: 'deal.end',
} as const;

export type DealJobName = (typeof DealJobName)[keyof typeof DealJobName];

/**
 * Job payload for deal state transitions
 */
export interface DealJobData {
  dealId: string;
}

/**
 * BullMQ job names for the reservations queue
 */
export const ReservationJobName = {
  EXPIRE: 'reservation.expire',
  PAYMENT_CHECK: 'payment.check',
} as const;

export type ReservationJobName = (typeof ReservationJobName)[keyof typeof ReservationJobName];
