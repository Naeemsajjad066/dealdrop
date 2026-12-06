import { describe, it, expect } from 'vitest';
import { formatMoney, discountPercent, lineTotal } from '@/lib/money';

describe('formatMoney', () => {
  it('formats a whole rupee amount', () => {
    const result = formatMoney(39900);
    expect(result).toMatch(/39[,.]?900/);
  });

  it('formats zero', () => {
    expect(formatMoney(0)).toMatch(/0/);
  });
});

describe('discountPercent', () => {
  it('computes correct discount', () => {
    expect(discountPercent(39900, 24900)).toBe(38);
  });

  it('rounds correctly', () => {
    expect(discountPercent(10000, 7500)).toBe(25);
  });

  it('returns 0 when dealPrice >= originalPrice', () => {
    expect(discountPercent(1000, 1000)).toBe(0);
    expect(discountPercent(1000, 1500)).toBe(0);
  });

  it('returns 0 when originalPrice is zero', () => {
    expect(discountPercent(0, 0)).toBe(0);
  });
});

describe('lineTotal', () => {
  it('multiplies unit price by quantity', () => {
    expect(lineTotal(24900, 3)).toBe(74700);
  });

  it('returns 0 for zero quantity', () => {
    expect(lineTotal(24900, 0)).toBe(0);
  });
});
