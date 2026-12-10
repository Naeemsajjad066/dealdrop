export const CHECKOUT_TIMING = {
  /** Buffer after hold expires so countdown finishes displaying 00:00:00 before flipping. */
  EXPIRY_DISPLAY_BUFFER_MS: 1100,
} as const;

export const CHECKOUT_MESSAGES = {
  POLL_HELD_RETRY: "Payment didn't go through. You can try again.",
} as const;
