import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useIdempotentAction } from '@/hooks/useIdempotentAction';
import { ApiError } from '@/api/http';

describe('useIdempotentAction', () => {
  it('provides a stable key across renders', () => {
    const { result, rerender } = renderHook(() => useIdempotentAction());
    const key1 = result.current.key;
    rerender();
    expect(result.current.key).toBe(key1);
  });

  it('reuses the same key on successful execution', async () => {
    const { result } = renderHook(() => useIdempotentAction());
    const key1 = result.current.key;

    await act(async () => {
      await result.current.execute(async (k) => k);
    });

    expect(result.current.key).toBe(key1);
  });

  it('reuses the same key on network error (non-402)', async () => {
    const { result } = renderHook(() => useIdempotentAction());
    const key1 = result.current.key;

    await act(async () => {
      try {
        await result.current.execute(async () => {
          throw new ApiError(0, 'NETWORK_ERROR', 'network');
        });
      } catch { /* expected */ }
    });

    expect(result.current.key).toBe(key1);
  });

  it('rotates the key after a 402 response', async () => {
    const { result } = renderHook(() => useIdempotentAction());
    const key1 = result.current.key;

    await act(async () => {
      try {
        await result.current.execute(async () => {
          throw new ApiError(402, 'PAYMENT_FAILED', 'declined');
        });
      } catch { /* expected */ }
    });

    expect(result.current.key).not.toBe(key1);
  });

  it('reset() generates a new key', () => {
    const { result } = renderHook(() => useIdempotentAction());
    const key1 = result.current.key;

    act(() => result.current.reset());

    expect(result.current.key).not.toBe(key1);
  });

  it('execute() passes the current key to the action', async () => {
    const { result } = renderHook(() => useIdempotentAction());
    const capturedKey = vi.fn();

    await act(async () => {
      await result.current.execute(async (k) => { capturedKey(k); });
    });

    expect(capturedKey).toHaveBeenCalledWith(result.current.key);
  });
});
