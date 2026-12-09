import type { UserRole } from '@/lib/status';

/**
 * Application-wide role, pagination, and timing constants.
 */
export const ROLES = {
  ADMIN: 'ADMIN',
  DEAL_MANAGER: 'DEAL_MANAGER',
  CUSTOMER: 'CUSTOMER',
} as const satisfies Record<string, UserRole>;

export const STAFF_ROLES: readonly UserRole[] = [ROLES.ADMIN, ROLES.DEAL_MANAGER];

export const PAGINATION = {
  STAFF_PAGE_SIZE: 20,
  CUSTOMER_DEALS_PAGE_SIZE: 12,
  MY_RESERVATIONS_PAGE_SIZE: 15,
  LEDGER_PAGE_SIZE: 25,
} as const;

export const TIMING = {
  SEARCH_DEBOUNCE_MS: 300,
  COPY_FEEDBACK_MS: 1500,
  URGENT_HOLD_MS: 60_000,
  ELAPSED_TICK_MS: 1000,
} as const;
