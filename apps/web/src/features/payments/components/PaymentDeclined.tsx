/**
 * Declined banner — rendered inside the payment panel when state is
 * 'declined' or 'invalidCard'. Not a full-page view; the form stays visible
 * beneath it so the customer can retry immediately.
 * requirements.md 7.5.1 (0002 and other-number outcomes)
 *
 * This component is intentionally thin — the error message is already
 * displayed inline by PaymentPanel via ctx.errorMessage / INVALID_CARD state.
 * It exists as a named export so CheckoutPage can guard "is state declined?"
 * without reaching into the machine directly.
 */
export type DeclinedReason = 'declined' | 'invalidCard';

interface PaymentDeclinedProps {
  reason: DeclinedReason;
}

/** Returns the user-facing copy for a declined / invalid-card state. */
export function declinedMessage(reason: DeclinedReason): string {
  if (reason === 'invalidCard') return "That card number isn't valid.";
  return 'Payment was declined. You can try again while your hold lasts.';
}

/**
 * Minimal banner used above the payment form on retry.
 * PaymentPanel already renders the per-field error; this adds no duplicate UI.
 * Kept as a named export for future extension (e.g. adding a "try different card" tip).
 */
export function PaymentDeclined(_props: PaymentDeclinedProps) {
  // All inline messaging is handled by PaymentPanel.
  // This component is intentionally empty — it exists as a type/import anchor.
  return null;
}
