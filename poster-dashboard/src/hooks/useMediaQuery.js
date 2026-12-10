import { useEffect, useState } from 'react';

/** Below this width the app is single column / touch-first (matches Tailwind `xl`). */
export const COMPACT_QUERY = '(max-width: 1279px)';

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    // Safari < 14 only has addListener.
    if (mql.addEventListener) mql.addEventListener('change', onChange); else mql.addListener(onChange);
    return () => { if (mql.removeEventListener) mql.removeEventListener('change', onChange); else mql.removeListener(onChange); };
  }, [query]);
  return matches;
}
