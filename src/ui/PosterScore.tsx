import React from 'react';
import { CountUp } from './CountUp';

/**
 * The signboard moment: one big number on a white card with an ink edge and the yellow offset
 * shadow (the design repo's `.card.top` + `--fs-poster`). One per screen, for wins only:
 * new best, stage cleared, puzzle solved, daily done.
 */
export function PosterScore({ label, value, className = '' }: { label: string; value: number; className?: string }) {
  return (
    <div
      className={`nx-poster-card w-[calc(100%-8px)] mr-2 mb-2 bg-surface border-2 border-ink rounded-card shadow-sign px-4 pt-3 pb-4 [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:pb-2 flex flex-col items-center ${className}`}
    >
      <span className="text-[13px] font-bold text-ink">{label}</span>
      <CountUp value={value} className="nx-poster-number font-display font-black text-ink leading-none mt-1" />
    </div>
  );
}
