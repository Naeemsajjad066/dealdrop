import { useCallback, useRef } from 'react';
import { isApiError } from '@/api/http';

/**
 * Manages an idempotency key for a single user intent.
 *
 * Rules (FE-IDEM-1 to 5):
 * - One key per intent (call `reset()` to start a new intent).
 * - The same key is reused for network retries and double-clicks.
 * - After any 402 response the key is automatically regenerated (old key consumed).
 * - `execute()` wraps the caller's async action and handles key rotation.
 */
export interface UseIdempotentActionReturn {
  /** The current idempotency key. Regenerated after a 402. */
  key: string;
  /**
   * Executes the action with the current key.
   * Regenerates the key after any 402 so the next attempt uses a fresh one.
   * Re-throws all other errors unchanged.
   */
  execute: <T>(action: (key: string) => Promise<T>) => Promise<T>;
  /** Explicitly start a new intent (new key). */
  reset: () => void;
}

function newKey(): string {
  return crypto.randomUUID();
}

export function useIdempotentAction(): UseIdempotentActionReturn {
  const keyRef = useRef<string>(newKey());

  const execute = useCallback(async <T>(action: (key: string) => Promise<T>): Promise<T> => {
    try {
      return await action(keyRef.current);
    } catch (err) {
      // 402 means the key was consumed — rotate before re-throwing so the
      // next attempt uses a fresh key.
      if (isApiError(err) && err.status === 402) {
        keyRef.current = newKey();
      }
      throw err;
    }
  }, []);

  const reset = useCallback(() => {
    keyRef.current = newKey();
  }, []);

  // Expose key as a plain property (not reactive — the action receives it via execute())
  return {
    get key() {
      return keyRef.current;
    },
    execute,
    reset,
  };
}
