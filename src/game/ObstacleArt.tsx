import React from 'react';
import { Snowflake } from 'lucide-react';
import { CRATE_COINS, VINE_GROW_EVERY, type ObstacleKind } from '../GameEngine';

/**
 * Campaign obstacles, drawn the same way everywhere: on the board, in the top bar goal line,
 * on the Campaign map picture and on the one-time card for a new type. Colours come from
 * index.css (.nx-stone, .nx-ice, .nx-crate, .nx-bomb, .nx-vine), which mixes palette tokens.
 */

export const OBSTACLE_NAMES: Record<ObstacleKind, string> = {
  stone: 'Stone',
  ice: 'Ice',
  crate: 'Crate',
  bomb: 'Bomb',
  vine: 'Vine',
};

/** Tile classes for a square holding an obstacle (bomb: `hot` when it has 3 moves or fewer). */
export function obstacleTileClass(kind: ObstacleKind, hot = false): string {
  switch (kind) {
    case 'stone': return 'nx-stone nx-light-scope border-ink';
    case 'ice': return 'nx-ice nx-light-scope border-sky-ink';
    case 'crate': return 'nx-crate nx-light-scope border-tangerine-ink';
    case 'vine': return 'nx-vine nx-light-scope border-mint-ink';
    case 'bomb': return hot ? 'nx-bomb nx-bomb-hot nx-light-scope border-danger' : 'nx-bomb nx-light-scope border-ink';
  }
}

/** The drawing on a crate, a vine or a bomb (stone and ice keep their own in GameBoard). */
export const ObstacleGlyph = ({ kind, timer = 0 }: { kind: 'crate' | 'vine' | 'bomb'; timer?: number }) => {
  if (kind === 'crate') {
    return (
      // Planks and a diagonal brace
      <svg viewBox="0 0 24 24" className="w-full h-full text-tangerine-ink" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="1.5" />
        <path d="M3 9.5h18M3 14.5h18" strokeWidth={1.4} />
        <path d="M5.5 18.5 18.5 5.5" />
      </svg>
    );
  }
  if (kind === 'vine') {
    return (
      // A curling stem with two leaves
      <svg viewBox="0 0 24 24" className="w-full h-full text-mint-ink" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 21c4-3 4-8 8-9.5s5-5 8-8" />
        <path d="M10.5 12.5c-3.5.5-5.5-1.5-5.5-4.5 3 0 5.5 1.5 5.5 4.5Z" fill="currentColor" />
        <path d="M15 8c.5-3.2 2.8-4.8 5.5-4.8 0 2.8-2 5-5.5 4.8Z" fill="currentColor" />
      </svg>
    );
  }
  // Bomb: its moves left in the middle and a lit fuse in the corner
  return (
    <span className="relative w-full h-full flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="absolute -top-[18%] -right-[18%] w-[55%] h-[55%] text-accent" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
        <path d="M6 18c1-6 5-9 10-10" className="text-on-ink" stroke="currentColor" />
        <path d="M19 3v4M17 5h4" />
      </svg>
      {timer > 0 && <span className="font-display font-black text-[13px] sm:text-[17px] leading-none text-on-ink tabular-nums" data-bomb-timer>{timer}</span>}
    </span>
  );
};

/** A small obstacle square with its drawing, for the goal line, the map and the new-type card. */
export const ObstacleSwatch = ({ kind, size = 'sm', timer }: { kind: ObstacleKind; size?: 'sm' | 'lg'; timer?: number }) => {
  const lg = size === 'lg';
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center border ${lg ? 'w-16 h-16 rounded-nx-sm block-tactile nx-tile p-2.5' : 'w-3.5 h-3.5 rounded-cell ring-1 ring-line-strong'} ${obstacleTileClass(kind)}`}
    >
      {lg && kind === 'ice' && <Snowflake className="w-1/2 h-1/2 text-sky-ink relative z-10" strokeWidth={2.5} />}
      {lg && (kind === 'crate' || kind === 'vine' || kind === 'bomb') && (
        <span className="relative z-10 w-full h-full flex items-center justify-center"><ObstacleGlyph kind={kind} timer={timer} /></span>
      )}
    </span>
  );
};

/** What each new obstacle does, for the one-time card the first time it shows up. */
export const NEW_OBSTACLE_INTRO: Record<'crate' | 'bomb' | 'vine', { title: string; body: string }> = {
  crate: {
    title: 'New: crates',
    body: `Break them for coins. One clear opens a crate and drops ${CRATE_COINS} coins.`,
  },
  bomb: {
    title: 'New: bombs',
    body: 'The number goes down by 1 with each move. Clear the bomb’s row or column before it reaches 0, or the 8 squares around it turn to stone.',
  },
  vine: {
    title: 'New: vines',
    body: `After ${VINE_GROW_EVERY} moves in a row without clearing a vine, one grows into an empty square next to it. Clear them early.`,
  },
};

const seenKey = (kind: string) => `nx_seen_obstacle_${kind}`;

export function hasSeenObstacle(kind: 'crate' | 'bomb' | 'vine', storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): boolean {
  try {
    return storage ? storage.getItem(seenKey(kind)) === '1' : true;
  } catch {
    return true; // storage blocked: don't show the card on every game
  }
}

export function markObstacleSeen(kind: 'crate' | 'bomb' | 'vine', storage: Storage | undefined = typeof localStorage !== 'undefined' ? localStorage : undefined): void {
  try {
    storage?.setItem(seenKey(kind), '1');
  } catch {
    /* storage blocked: nothing to keep */
  }
}

/** The first new obstacle on this board the player has not had the card for, or null. */
export function nextObstacleIntro(grid: number[][], kindOf: (v: number) => ObstacleKind | null, storage?: Storage): 'crate' | 'bomb' | 'vine' | null {
  const present = new Set<ObstacleKind>();
  for (const row of grid) for (const v of row) { const k = kindOf(v); if (k) present.add(k); }
  for (const kind of ['crate', 'bomb', 'vine'] as const) {
    if (present.has(kind) && !hasSeenObstacle(kind, storage)) return kind;
  }
  return null;
}
