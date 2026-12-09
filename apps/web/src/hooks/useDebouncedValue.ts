import { useEffect, useState } from 'react';
import { TIMING } from '@/constants/app.constants';

/**
 * Returns a debounced copy of `value` after `delayMs` of inactivity.
 */
export function useDebouncedValue<T>(
  value: T,
  delayMs: number = TIMING.SEARCH_DEBOUNCE_MS,
): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
