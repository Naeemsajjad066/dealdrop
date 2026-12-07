import { describe, it, expect } from 'vitest';
import { getErrorMessage, isErrorCode } from '@/lib/errors';
import { ApiError } from '@/api/http';

// ─── getErrorMessage ──────────────────────────────────────────────────────────

describe('getErrorMessage', () => {
  it('returns the mapped message for a known API error code', () => {
    const err = new ApiError(401, 'INVALID_CREDENTIALS', 'raw message');
    expect(getErrorMessage(err)).toBe('Email or password is incorrect.');
  });

  it('returns the mapped message for FORBIDDEN', () => {
    const err = new ApiError(403, 'FORBIDDEN', '');
    expect(getErrorMessage(err)).toBe("You don't have permission to do that.");
  });

  it('returns the mapped message for SOLD_OUT', () => {
    const err = new ApiError(400, 'SOLD_OUT', '');
    expect(getErrorMessage(err)).toBe('This deal is sold out.');
  });

  it('returns the mapped message for LIMIT_REACHED', () => {
    const err = new ApiError(400, 'LIMIT_REACHED', '');
    expect(getErrorMessage(err)).toMatch(/per-customer limit/i);
  });

  it('returns the mapped message for PAYMENT_FAILED', () => {
    const err = new ApiError(402, 'PAYMENT_FAILED', '');
    expect(getErrorMessage(err)).toMatch(/declined/i);
  });

  it('returns the mapped message for INVALID_CARD', () => {
    const err = new ApiError(402, 'INVALID_CARD', '');
    expect(getErrorMessage(err)).toMatch(/card/i);
  });

  it('returns the mapped message for HOLD_EXPIRED', () => {
    const err = new ApiError(400, 'HOLD_EXPIRED', '');
    expect(getErrorMessage(err)).toMatch(/hold expired/i);
  });

  it('returns the mapped message for RATE_LIMITED', () => {
    const err = new ApiError(429, 'RATE_LIMITED', '');
    expect(getErrorMessage(err)).toMatch(/too many/i);
  });

  it('falls back to err.message for an unknown API error code', () => {
    // ApiError with an unknown code that has no mapped message
    const err = new ApiError(400, 'UNKNOWN_CODE_XYZ', 'custom message from server');
    expect(getErrorMessage(err)).toBe('custom message from server');
  });

  it('returns INTERNAL_ERROR message for a plain Error', () => {
    expect(getErrorMessage(new Error('boom'))).toBe(
      'Something went wrong on our side. Please try again.',
    );
  });

  it('returns INTERNAL_ERROR message for a non-Error value', () => {
    expect(getErrorMessage('some string')).toBe(
      'Something went wrong on our side. Please try again.',
    );
    expect(getErrorMessage(null)).toBe(
      'Something went wrong on our side. Please try again.',
    );
  });
});

// ─── isErrorCode ─────────────────────────────────────────────────────────────

describe('isErrorCode', () => {
  it('returns true when code matches', () => {
    const err = new ApiError(402, 'PAYMENT_FAILED', '');
    expect(isErrorCode(err, 'PAYMENT_FAILED')).toBe(true);
  });

  it('returns false when code does not match', () => {
    const err = new ApiError(402, 'PAYMENT_FAILED', '');
    expect(isErrorCode(err, 'INVALID_CARD')).toBe(false);
  });

  it('returns false for a plain Error (not an ApiError)', () => {
    expect(isErrorCode(new Error('oops'), 'PAYMENT_FAILED')).toBe(false);
  });

  it('returns false for null', () => {
    expect(isErrorCode(null, 'NOT_FOUND')).toBe(false);
  });

  it('is case-sensitive', () => {
    const err = new ApiError(400, 'NOT_FOUND', '');
    expect(isErrorCode(err, 'not_found')).toBe(false);
  });
});
