import { useEffect, useState } from 'react';

/**
 * Tracks whether the viewport matches a CSS media query (defaults to Tailwind `md` >= 768px).
 */
export function useIsDesktop(query = '(min-width: 768px)'): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : true,
  );

  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);

  return matches;
}
