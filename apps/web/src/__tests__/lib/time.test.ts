import { describe, it, expect, beforeEach } from 'vitest';
import {
  setServerOffset,
  getServerOffset,
  serverNow,
  msUntil,
  msToParts,
  formatMMSS,
} from '@/lib/time';

// Reset server offset before each test to prevent cross-test contamination
beforeEach(() => setServerOffset(0));

// ─── setServerOffset / getServerOffset ───────────────────────────────────────

describe('setServerOffset / getServerOffset', () => {
  it('starts at 0', () => {
    expect(getServerOffset()).toBe(0);
  });

  it('stores and retrieves a positive offset', () => {
    setServerOffset(5000);
    expect(getServerOffset()).toBe(5000);
  });

  it('stores and retrieves a negative offset', () => {
    setServerOffset(-3000);
    expect(getServerOffset()).toBe(-3000);
  });
});

// ─── serverNow ────────────────────────────────────────────────────────────────

describe('serverNow', () => {
  it('returns approximately Date.now() when offset is 0', () => {
    const before = Date.now();
    const now = serverNow();
    const after = Date.now();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(after);
  });

  it('adds a positive offset', () => {
    setServerOffset(10_000);
    const result = serverNow();
    expect(result).toBeGreaterThan(Date.now() + 9_000);
  });

  it('subtracts a negative offset', () => {
    setServerOffset(-10_000);
    const result = serverNow();
    expect(result).toBeLessThan(Date.now() - 9_000);
  });
});

// ─── msUntil ─────────────────────────────────────────────────────────────────

describe('msUntil', () => {
  it('returns positive ms for a future time', () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    expect(msUntil(future)).toBeGreaterThan(0);
    expect(msUntil(future)).toBeLessThanOrEqual(60_000);
  });

  it('returns negative or zero ms for a past time', () => {
    const past = new Date(Date.now() - 1000).toISOString();
    expect(msUntil(past)).toBeLessThanOrEqual(0);
  });

  it('accounts for a positive server offset (server ahead — less time remains)', () => {
    setServerOffset(5_000);
    const future = new Date(Date.now() + 10_000).toISOString();
    // With offset, server thinks it's 5s later, so only ~5s remain
    expect(msUntil(future)).toBeLessThan(6_000);
    expect(msUntil(future)).toBeGreaterThan(0);
  });
});

// ─── msToParts ────────────────────────────────────────────────────────────────

describe('msToParts', () => {
  it('breaks exactly 1 hour into days=0, hours=1, minutes=0, seconds=0', () => {
    const parts = msToParts(3_600_000);
    expect(parts).toMatchObject({ days: 0, hours: 1, minutes: 0, seconds: 0, isDone: false });
  });

  it('breaks exactly 90 seconds into minutes=1, seconds=30', () => {
    const parts = msToParts(90_000);
    expect(parts).toMatchObject({ days: 0, hours: 0, minutes: 1, seconds: 30, isDone: false });
  });

  it('breaks 1 day + 2 hours + 3 minutes + 4 seconds', () => {
    const ms = (1 * 86400 + 2 * 3600 + 3 * 60 + 4) * 1000;
    const parts = msToParts(ms);
    expect(parts).toMatchObject({ days: 1, hours: 2, minutes: 3, seconds: 4, isDone: false });
  });

  it('marks isDone=true when ms is 0', () => {
    expect(msToParts(0).isDone).toBe(true);
  });

  it('marks isDone=true for negative input (clamps to 0)', () => {
    const parts = msToParts(-5000);
    expect(parts.isDone).toBe(true);
    expect(parts.remainingMs).toBe(0);
  });

  it('remainingMs is clamped to 0 for negative input', () => {
    expect(msToParts(-1).remainingMs).toBe(0);
  });

  it('all parts are non-negative', () => {
    const parts = msToParts(500);
    expect(parts.days).toBeGreaterThanOrEqual(0);
    expect(parts.hours).toBeGreaterThanOrEqual(0);
    expect(parts.minutes).toBeGreaterThanOrEqual(0);
    expect(parts.seconds).toBeGreaterThanOrEqual(0);
  });
});

// ─── formatMMSS ──────────────────────────────────────────────────────────────

describe('formatMMSS', () => {
  it('formats 0 seconds as "00:00"', () => {
    expect(formatMMSS(0)).toBe('00:00');
  });

  it('formats 65 seconds as "01:05"', () => {
    expect(formatMMSS(65)).toBe('01:05');
  });

  it('formats 59 seconds as "00:59"', () => {
    expect(formatMMSS(59)).toBe('00:59');
  });

  it('formats 600 seconds (10 min) as "10:00"', () => {
    expect(formatMMSS(600)).toBe('10:00');
  });

  it('zero-pads both minutes and seconds to two digits', () => {
    expect(formatMMSS(70)).toBe('01:10');
    expect(formatMMSS(9)).toBe('00:09');
  });

  it('handles large values without crashing', () => {
    // 100 minutes = 6000 seconds
    expect(formatMMSS(6000)).toBe('100:00');
  });
});
