/**
 * Checkout state machine — pure reducer, no side effects.
 * modules.md 8.3 step 3 · requirements.md 7.5, 7.5.1
 *
 * States
 * ──────
 *   idle        → waiting for user to click Pay
 *   submitting  → Pay request in flight (button disabled)
 *   pending     → 202 received; polling reservation every 2 s
 *   confirmed   → reservation CONFIRMED — success view
 *   declined    → 402 PAYMENT_FAILED — inline error, retry allowed with new key
 *   invalidCard → 402 INVALID_CARD   — inline field error, retry allowed
 *   expired     → 400 HOLD_EXPIRED or reservation EXPIRED — expired view
 *
 * Events
 * ──────
 *   SUBMIT          user clicks Pay
 *   PAY_200         server responds 200 (confirmed)
 *   PAY_202         server responds 202 (pending)
 *   PAY_DECLINED    server responds 402 PAYMENT_FAILED
 *   PAY_INVALID_CARD server responds 402 INVALID_CARD
 *   PAY_EXPIRED     server responds 400 HOLD_EXPIRED
 *   PAY_ERROR       any other pay error (network, 500, etc.)
 *   POLL_CONFIRMED  poll returns CONFIRMED
 *   POLL_HELD       poll returns HELD (payment bounced back)
 *   POLL_EXPIRED    poll returns EXPIRED
 *   RESET           start a new attempt (after decline/error)
 */

export type CheckoutState =
  | 'idle'
  | 'submitting'
  | 'pending'
  | 'confirmed'
  | 'declined'
  | 'invalidCard'
  | 'expired';

export type CheckoutEvent =
  | { type: 'SUBMIT' }
  | { type: 'PAY_200' }
  | { type: 'PAY_202' }
  | { type: 'PAY_DECLINED'; message: string }
  | { type: 'PAY_INVALID_CARD' }
  | { type: 'PAY_EXPIRED' }
  | { type: 'PAY_ERROR'; message: string }
  | { type: 'POLL_CONFIRMED' }
  | { type: 'POLL_HELD'; message: string }
  | { type: 'POLL_EXPIRED' }
  | { type: 'RESET' };

export interface CheckoutContext {
  state: CheckoutState;
  /** Inline error shown beneath the card input or as a banner. */
  errorMessage: string | null;
  /** Set to true after ~60 s in pending to show the reassurance note. */
  showReassurance: boolean;
}

export const INITIAL_CONTEXT: CheckoutContext = {
  state: 'idle',
  errorMessage: null,
  showReassurance: false,
};

export function checkoutReducer(
  ctx: CheckoutContext,
  event: CheckoutEvent,
): CheckoutContext {
  switch (event.type) {
    case 'SUBMIT':
      if (ctx.state !== 'idle' && ctx.state !== 'declined' && ctx.state !== 'invalidCard') {
        return ctx; // Guard: ignore if not in a retryable state
      }
      return { ...ctx, state: 'submitting', errorMessage: null };

    case 'PAY_200':
      return { ...ctx, state: 'confirmed', errorMessage: null };

    case 'PAY_202':
      return { ...ctx, state: 'pending', errorMessage: null };

    case 'PAY_DECLINED':
      return { ...ctx, state: 'declined', errorMessage: event.message };

    case 'PAY_INVALID_CARD':
      return { ...ctx, state: 'invalidCard', errorMessage: 'That card number isn\'t valid.' };

    case 'PAY_EXPIRED':
      return { ...ctx, state: 'expired', errorMessage: null };

    case 'PAY_ERROR':
      // Generic error — return to idle so the user can retry
      return { ...ctx, state: 'idle', errorMessage: event.message };

    // ── Poll resolution ──────────────────────────────────────────────────────
    case 'POLL_CONFIRMED':
      // CONFIRMED always wins — even from expired state (payment/expiry race)
      return { ...ctx, state: 'confirmed', errorMessage: null };

    case 'POLL_HELD':
      // Payment bounced back — reset to idle with a message
      return { ...ctx, state: 'idle', errorMessage: event.message };

    case 'POLL_EXPIRED':
      return { ...ctx, state: 'expired', errorMessage: null };

    case 'RESET':
      return { ...INITIAL_CONTEXT };

    default:
      return ctx;
  }
}
