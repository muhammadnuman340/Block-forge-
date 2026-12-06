import { useEffect, useState } from 'react';

const seen = new Set<string>();

/**
 * Returns true the first time a screen opens in this session, so lists can stagger in once
 * (the design repo's `.reveal`: NX_DURATION.ui + nxStagger, max 6) and appear instantly after that.
 */
export function useFirstOpen(key: string): boolean {
  // Pure initializer (StrictMode may call it twice); the key is recorded after mount.
  const [first] = useState(() => !seen.has(key));
  useEffect(() => {
    seen.add(key);
  }, [key]);
  return first;
}

