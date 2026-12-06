/**
 * Error code → user-facing message map.
 * Covers every code in frontend-requirements.md section 11.
 */

import { isApiError } from '@/api/http';

export const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Email or password is incorrect.',
  UNAUTHORIZED: 'Please sign in again.',
  FORBIDDEN: "You don't have permission to do that.",
  NOT_FOUND: "We couldn't find that.",
  RATE_LIMITED: 'Too many attempts. Try again in a few minutes.',
  VALIDATION_ERROR: 'Please check the highlighted fields.',
  INVALID_STATE: "That action isn't available for the current status.",
  SOLD_OUT: 'This deal is sold out.',
  DEAL_NOT_LIVE: "This deal isn't live right now.",
  INSUFFICIENT_STOCK: 'Not enough units left. Try a smaller quantity.',
  LIMIT_REACHED: "You've reached the per-customer limit for this deal.",
  HOLD_EXPIRED: 'Your hold expired and the units were released.',
  PAYMENT_FAILED: 'Payment was declined. You can try again while your hold lasts.',
  INVALID_CARD: "That card number isn't valid.",
  DUPLICATE_REQUEST: 'That request conflicts with an earlier one. Please try again.',
  CONFLICT: 'That already exists.',
  INTERNAL_ERROR: 'Something went wrong on our side. Please try again.',
  NETWORK_ERROR: "Can't reach the server. Check your connection.",
};

/** Returns a user-facing message for any error. Never exposes codes or stack traces. */
export function getErrorMessage(err: unknown): string {
  if (isApiError(err)) {
    return ERROR_MESSAGES[err.code] ?? err.message ?? ERROR_MESSAGES.INTERNAL_ERROR;
  }
  if (err instanceof Error) {
    return ERROR_MESSAGES.INTERNAL_ERROR;
  }
  return ERROR_MESSAGES.INTERNAL_ERROR;
}

/** Returns true if the error is a specific API error code. */
export function isErrorCode(err: unknown, code: string): boolean {
  return isApiError(err) && err.code === code;
}

export { isApiError };
