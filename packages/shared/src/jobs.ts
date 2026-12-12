/**
 * BullMQ job names for the deals queue
 */
export const DealJobName = {
  GO_LIVE:      'deal.go-live',
  END:          'deal.end',
  SCAN_GO_LIVE: 'deal.scan-go-live',  // repeating scan for missed go-live transitions
  SCAN_END:     'deal.scan-end',       // repeating scan for missed end transitions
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
