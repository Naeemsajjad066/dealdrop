import { describe, it, expect } from 'vitest';
import { AppError, ErrorCodes } from '../errors.js';

// ─── AppError ─────────────────────────────────────────────────────────────────

describe('AppError', () => {
  it('extends Error', () => {
    const err = new AppError('NOT_FOUND', 'Resource not found', 404);
    expect(err).toBeInstanceOf(Error);
  });

  it('sets name to "AppError"', () => {
    expect(new AppError('X', 'msg').name).toBe('AppError');
  });

  it('stores code on the instance', () => {
    const err = new AppError('FORBIDDEN', 'No access', 403);
    expect(err.code).toBe('FORBIDDEN');
  });

  it('stores message on the instance', () => {
    const err = new AppError('NOT_FOUND', 'Deal not found', 404);
    expect(err.message).toBe('Deal not found');
  });

  it('stores statusCode on the instance', () => {
    const err = new AppError('NOT_FOUND', 'Deal not found', 404);
    expect(err.statusCode).toBe(404);
  });

  it('defaults statusCode to 400 when omitted', () => {
    const err = new AppError('VALIDATION_ERROR', 'Bad input');
    expect(err.statusCode).toBe(400);
  });

  it('has a stack trace', () => {
    const err = new AppError('INTERNAL_ERROR', 'boom', 500);
    expect(err.stack).toBeTruthy();
  });

  it('code is defined directly on the instance', () => {
    const err = new AppError('NOT_FOUND', 'msg', 404);
    // TypeScript readonly is compile-time only; at runtime the property is writable.
    // We verify the property exists on the instance (not on the prototype).
    expect(Object.prototype.hasOwnProperty.call(err, 'code')).toBe(true);
  });

  it('statusCode is defined directly on the instance', () => {
    const err = new AppError('NOT_FOUND', 'msg', 404);
    expect(Object.prototype.hasOwnProperty.call(err, 'statusCode')).toBe(true);
  });
});

// ─── ErrorCodes ───────────────────────────────────────────────────────────────

describe('ErrorCodes', () => {
  it('each code value equals its key (string identity)', () => {
    for (const [key, value] of Object.entries(ErrorCodes)) {
      expect(value).toBe(key);
    }
  });

  it('contains all required auth codes', () => {
    expect(ErrorCodes.INVALID_CREDENTIALS).toBe('INVALID_CREDENTIALS');
    expect(ErrorCodes.UNAUTHORIZED).toBe('UNAUTHORIZED');
    expect(ErrorCodes.FORBIDDEN).toBe('FORBIDDEN');
    expect(ErrorCodes.RATE_LIMITED).toBe('RATE_LIMITED');
  });

  it('contains all required deal codes', () => {
    expect(ErrorCodes.SOLD_OUT).toBe('SOLD_OUT');
    expect(ErrorCodes.DEAL_NOT_LIVE).toBe('DEAL_NOT_LIVE');
    expect(ErrorCodes.INVALID_STATE).toBe('INVALID_STATE');
  });

  it('contains all required reservation codes', () => {
    expect(ErrorCodes.LIMIT_REACHED).toBe('LIMIT_REACHED');
    expect(ErrorCodes.HOLD_EXPIRED).toBe('HOLD_EXPIRED');
    expect(ErrorCodes.INSUFFICIENT_STOCK).toBe('INSUFFICIENT_STOCK');
  });

  it('contains all required payment codes', () => {
    expect(ErrorCodes.PAYMENT_FAILED).toBe('PAYMENT_FAILED');
    expect(ErrorCodes.INVALID_CARD).toBe('INVALID_CARD');
    expect(ErrorCodes.PAYMENT_TIMEOUT).toBe('PAYMENT_TIMEOUT');
  });

  it('contains all required general codes', () => {
    expect(ErrorCodes.NOT_FOUND).toBe('NOT_FOUND');
    expect(ErrorCodes.VALIDATION_ERROR).toBe('VALIDATION_ERROR');
    expect(ErrorCodes.DUPLICATE_REQUEST).toBe('DUPLICATE_REQUEST');
    expect(ErrorCodes.CONFLICT).toBe('CONFLICT');
    expect(ErrorCodes.INTERNAL_ERROR).toBe('INTERNAL_ERROR');
  });

  it('is a plain object — all entries are string literals', () => {
    // "as const" gives TypeScript readonly types but does not freeze the JS object.
    // We verify the values are all non-empty strings (the actual constraint that matters).
    for (const value of Object.values(ErrorCodes)) {
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    }
  });
});
