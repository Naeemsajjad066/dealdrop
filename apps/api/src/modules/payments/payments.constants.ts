/**
 * Payment module constants
 */

/**
 * Standard payment projection
 * cardLast4 is included — full card number is never stored
 */
export const paymentSelect = {
  id: true,
  reservationId: true,
  chargeKey: true,
  amount: true,
  status: true,
  cardLast4: true,
  needsReview: true,
  createdAt: true,
  updatedAt: true,
} as const;
