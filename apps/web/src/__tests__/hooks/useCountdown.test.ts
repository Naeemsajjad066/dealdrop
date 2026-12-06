import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCountdown } from '@/hooks/useCountdown';
import { setServerOffset } from '@/lib/time';

beforeEach(() => {
  vi.useFakeTimers();
  setServerOffset(0);
});

afterEach(() => {
  vi.useRealTimers();
  setServerOffset(0);
});

describe('useCountdown', () => {
  it('returns done state for null target', () => {
    const { result } = renderHook(() => useCountdown(null));
    expect(result.current.isDone).toBe(true);
    expect(result.current.remainingMs).toBe(0);
  });

  it('ticks down each second', () => {
    const target = new Date(Date.now() + 10_000).toISOString();
    const { result } = renderHook(() => useCountdown(target));

    expect(result.current.isDone).toBe(false);

    act(() => vi.advanceTimersByTime(5_000));

    expect(result.current.seconds).toBeLessThanOrEqual(5);
  });

  it('marks isDone when time expires', () => {
    const target = new Date(Date.now() + 2_000).toISOString();
    const { result } = renderHook(() => useCountdown(target));

    expect(result.current.isDone).toBe(false);

    act(() => vi.advanceTimersByTime(3_000));

    expect(result.current.isDone).toBe(true);
    expect(result.current.remainingMs).toBe(0);
  });

  it('applies server offset', () => {
    setServerOffset(10_000); // server 10 s ahead → less time remains
    const target = new Date(Date.now() + 15_000).toISOString();
    const { result } = renderHook(() => useCountdown(target));

    expect(result.current.remainingMs).toBeLessThan(10_000);
    expect(result.current.isDone).toBe(false);
  });

  it('breaks down days/hours/minutes/seconds correctly', () => {
    const target = new Date(
      Date.now() +
        1 * 24 * 60 * 60 * 1000 +
        2 * 60 * 60 * 1000 +
        3 * 60 * 1000 +
        4 * 1000,
    ).toISOString();
    const { result } = renderHook(() => useCountdown(target));

    expect(result.current.days).toBe(1);
    expect(result.current.hours).toBe(2);
    expect(result.current.minutes).toBe(3);
    expect(result.current.seconds).toBe(4);
  });
});
