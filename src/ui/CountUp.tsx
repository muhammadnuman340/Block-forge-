import React, { useEffect, useRef, useState } from 'react';
import { cubicBezier } from 'motion/react';
import { NX_DURATION, NX_EASE } from '../designTokens';
import { prefersLessMotion } from './motionPrefs';

// A plain frame loop with the NumanX curve: motion's imperative animate() would add ~2 KB gzip.
const nxEase = cubicBezier(...NX_EASE);

/**
 * A stat that counts up to its value when it first appears (the design repo's `.count`).
 * Stats only, never prices or timers. Screen readers get the final number straight away;
 * reduced motion and battery saver show the final number with no animation.
 */
export function CountUp({
  value,
  from = 0,
  duration = NX_DURATION.mask,
  format = (n: number) => n.toLocaleString(),
  className,
}: {
  value: number;
  from?: number;
  duration?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [shown, setShown] = useState(() => (prefersLessMotion() ? value : from));
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    if (prefersLessMotion() || shownRef.current === value) {
      setShown(value);
      return;
    }
    const start = shownRef.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min((now - t0) / (duration * 1000), 1);
      setShown(Math.round(start + (value - start) * nxEase(p)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <span className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden="true" className="tabular-nums">{format(shown)}</span>
    </span>
  );
}
