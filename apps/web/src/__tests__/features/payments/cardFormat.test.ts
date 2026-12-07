import { describe, it, expect } from 'vitest';
import { digitsOnly, formatCardNumber, last4 } from '@/features/payments/cardFormat';

// ─── digitsOnly ───────────────────────────────────────────────────────────────

describe('digitsOnly', () => {
  it('returns only digit characters', () => {
    expect(digitsOnly('4242 4242 4242 4242')).toBe('4242424242424242');
  });

  it('strips letters', () => {
    expect(digitsOnly('abc123')).toBe('123');
  });

  it('strips hyphens and slashes', () => {
    expect(digitsOnly('1234-5678/9012')).toBe('123456789012');
  });

  it('returns empty string for no digits', () => {
    expect(digitsOnly('abcdef')).toBe('');
  });

  it('returns unchanged string that is already digits-only', () => {
    expect(digitsOnly('1234567890123456')).toBe('1234567890123456');
  });

  it('handles empty input', () => {
    expect(digitsOnly('')).toBe('');
  });
});

// ─── formatCardNumber ─────────────────────────────────────────────────────────

describe('formatCardNumber', () => {
  it('formats 16 digits as four groups of four separated by spaces', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
  });

  it('strips existing spaces before formatting', () => {
    expect(formatCardNumber('4242 4242 4242 4242')).toBe('4242 4242 4242 4242');
  });

  it('caps at 16 digits — ignores any extra', () => {
    expect(formatCardNumber('42424242424242421234')).toBe('4242 4242 4242 4242');
  });

  it('formats fewer than 16 digits without trailing space', () => {
    expect(formatCardNumber('1234')).toBe('1234');
    expect(formatCardNumber('12345678')).toBe('1234 5678');
    expect(formatCardNumber('123456789012')).toBe('1234 5678 9012');
  });

  it('formats 13-digit card correctly (Visa short)', () => {
    expect(formatCardNumber('4111111111111')).toBe('4111 1111 1111 1');
  });

  it('returns empty string for empty input', () => {
    expect(formatCardNumber('')).toBe('');
  });

  it('strips non-digit characters then formats', () => {
    expect(formatCardNumber('4242-4242-4242-4242')).toBe('4242 4242 4242 4242');
  });
});

// ─── last4 ────────────────────────────────────────────────────────────────────

describe('last4', () => {
  it('returns the last 4 digits of a 16-digit string', () => {
    expect(last4('4242424242424242')).toBe('4242');
  });

  it('works when the input contains spaces', () => {
    expect(last4('4242 4242 4242 1234')).toBe('1234');
  });

  it('works when the input contains hyphens', () => {
    expect(last4('4242-4242-4242-5678')).toBe('5678');
  });

  it('returns all digits for a string shorter than 4 digits', () => {
    expect(last4('12')).toBe('12');
    expect(last4('1')).toBe('1');
  });

  it('returns empty string for empty input', () => {
    expect(last4('')).toBe('');
  });
});
