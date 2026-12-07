import { describe, it, expect } from 'vitest';
import { cardSchema } from '@/features/payments/schemas';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parse(value: string) {
  return cardSchema.safeParse({ cardNumber: value });
}

function digits(result: ReturnType<typeof parse>): string {
  if (!result.success) throw new Error('Expected success');
  return result.data.cardNumber;
}

function errorMessage(result: ReturnType<typeof parse>): string {
  if (result.success) throw new Error('Expected failure');
  return result.error.issues[0].message;
}

// ─── Valid cards ──────────────────────────────────────────────────────────────

describe('cardSchema — valid inputs', () => {
  it('accepts a 16-digit formatted card and strips spaces', () => {
    const result = parse('4242 4242 4242 4242');
    expect(result.success).toBe(true);
    expect(digits(result)).toBe('4242424242424242');
  });

  it('accepts a 16-digit unformatted card', () => {
    const result = parse('4242424242424242');
    expect(result.success).toBe(true);
    expect(digits(result)).toBe('4242424242424242');
  });

  it('accepts a 13-digit card (minimum valid length)', () => {
    const result = parse('4111111111111');
    expect(result.success).toBe(true);
    expect(digits(result)).toBe('4111111111111');
  });

  it('accepts the declined test card', () => {
    expect(parse('4000 0000 0000 0002').success).toBe(true);
  });

  it('accepts the timeout test card', () => {
    expect(parse('4000 0000 0000 0119').success).toBe(true);
  });
});

// ─── Invalid cards ────────────────────────────────────────────────────────────

describe('cardSchema — invalid inputs', () => {
  it('rejects empty string', () => {
    const result = parse('');
    expect(result.success).toBe(false);
    expect(errorMessage(result)).toMatch(/required/i);
  });

  it('rejects fewer than 13 digits', () => {
    const result = parse('123456789012'); // 12 digits
    expect(result.success).toBe(false);
    expect(errorMessage(result)).toMatch(/13/);
  });

  it('rejects more than 16 digits', () => {
    const result = parse('12345678901234567'); // 17 digits
    expect(result.success).toBe(false);
    expect(errorMessage(result)).toMatch(/16/);
  });

  it('rejects a card with only letters', () => {
    const result = parse('abcdefghijklmnop');
    expect(result.success).toBe(false);
  });

  it('rejects a card with 12 digits and spaces (looks long but is short)', () => {
    const result = parse('1234 5678 9012');   // 12 digits
    expect(result.success).toBe(false);
    expect(errorMessage(result)).toMatch(/13/);
  });
});
