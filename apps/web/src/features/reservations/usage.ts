/**
 * Customer usage helpers.
 * modules.md 7.3 step 2 · requirements.md 7.4
 *
 * "usage" = sum of quantity across reservations in HELD, PAYMENT_PENDING, CONFIRMED.
 * These are the statuses that consume the per-customer limit.
 */
import type { Reservation } from './api';
import type { components } from '@/api/schema';

type Deal = components['schemas']['Deal'];

/** Statuses that count toward the per-customer limit. */
const USAGE_STATUSES = new Set(['HELD', 'PAYMENT_PENDING', 'CONFIRMED']);

/**
 * Computes how many units the customer has already consumed for a given deal.
 * Pass all of the customer's own reservations (optionally pre-filtered to `dealId`).
 */
export function computeUsage(reservations: Reservation[], dealId: string): number {
  return reservations
    .filter((r) => r.dealId === dealId && USAGE_STATUSES.has(r.status))
    .reduce((sum, r) => sum + r.quantity, 0);
}

/**
 * Maximum quantity the customer may add to the cart right now.
 *
 * = max(0, min(perCustomerLimit - used, availableStock))
 */
export function maxQuantity(deal: Deal, usage: number): number {
  return Math.max(0, Math.min(deal.perCustomerLimit - usage, deal.availableStock));
}
