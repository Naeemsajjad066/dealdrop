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
