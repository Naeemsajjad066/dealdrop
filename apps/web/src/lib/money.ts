/**
 * Money helpers.
 *
 * All prices from the API are whole Pakistani Rupees (PKR integers).
 * No division by 100 is ever needed.
 */

const currency = import.meta.env.VITE_CURRENCY ?? 'PKR';

const formatter = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Format a whole-rupee integer as a locale currency string.
 * e.g. 39900 → "Rs 39,900" (locale-dependent)
 */
export function formatMoney(amount: number): string {
  return formatter.format(amount);
}

/**
 * Discount percentage: round((original - deal) / original * 100).
 * Returns 0 if original is zero or deal >= original.
 */
export function discountPercent(originalPrice: number, dealPrice: number): number {
  if (originalPrice <= 0 || dealPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - dealPrice) / originalPrice) * 100);
}

/**
 * Line total for a reservation row.
 */
export function lineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}
