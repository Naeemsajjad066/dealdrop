/**
 * Card number formatting helpers.
 * modules.md 8.3 step 2 · requirements.md 7.5
 *
 * Card value lives only in the form and is cleared after submit.
 * Nothing here logs, stores, or leaks card data.
 */

/** Strip everything that isn't a digit. */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Format a raw digit string as "#### #### #### ####".
 * Caps at 16 digits; trims spaces before formatting.
 */
export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 16);
  return digits
    .match(/.{1,4}/g)
    ?.join(' ') ?? digits;
}

/**
 * Returns the last 4 digits of a card number string (digits only).
 * Used only for display — never stored after submit.
 */
export function last4(value: string): string {
  const digits = digitsOnly(value);
  return digits.slice(-4);
}
