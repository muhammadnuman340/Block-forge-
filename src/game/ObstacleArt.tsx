import React, { useId } from 'react';
import { CRATE_COINS, VINE_GROW_EVERY, CRACKED_ICE_CELL_VALUE, obstacleKind, type ObstacleKind } from '../GameEngine';

/**
 * Campaign obstacles, drawn the same way everywhere: on the board, in the top bar goal line,
 * on the Campaign map picture and on the one-time card for a new type (ObstacleObject). Colours
 * come from the --color-ob-* tokens in index.css.
 */

export const OBSTACLE_NAMES: Record<ObstacleKind, string> = {
  stone: 'Stone',
  ice: 'Ice',
  crate: 'Crate',
  bomb: 'Bomb',
  vine: 'Vine',
};

/** What a square holds: the five obstacles, plus ice once it has cracked. */
export type ObstacleLook = ObstacleKind | 'cracked-ice';

/** The object a board value shows, or null for anything that is not an obstacle. */
export function obstacleLookOf(value: number): ObstacleLook | null {
  if (value === CRACKED_ICE_CELL_VALUE) return 'cracked-ice';
  return obstacleKind(value);
}
export const isObstacleSquare = (value: number): boolean => obstacleLookOf(value) !== null;

const V = (name: string) => `var(--color-${name})`;
const OUT = V('accent-ink'); // dark outline by day and night

/**
 * Obstacles as real objects (Polish 3, design A in docs/PLAN-POLISH.md): a boulder, a glassy ice
 * cube, a nailed crate, a round bomb with a lit fuse and its count, a curling vine. They sit on an
 * empty square, so the shape alone says "not a block". Drawn on a 100 x 100 square; used on the
 * board, in the goal line, on the map and on the new-type card. Colours: --color-ob-* tokens.
 */
export const ObstacleObject = ({ kind, timer = 0, mirror = false, className = 'w-full h-full' }: {
  kind: ObstacleLook;
  timer?: number;
  mirror?: boolean;
  className?: string;
}) => {
  const gid = useId().replace(/:/g, '');
  const flip = mirror ? 'translate(100 0) scale(-1 1)' : undefined;
  const hot = kind === 'bomb' && timer > 0 && timer <= 3;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-obstacle-object={kind}>
      {kind === 'stone' && (
        <g transform={flip} strokeLinejoin="round">
          <polygon points="19,68 23,40 41,24 67,22 89,36 95,64 85,90 55,98 29,92" fill={OUT} />
          <polygon points="14,62 18,34 36,18 62,16 84,30 90,58 80,84 50,92 24,86" fill={V('ob-stone')} stroke={OUT} strokeWidth={5} />
          <polygon points="18,34 36,18 62,16 56,40 30,46" fill={V('ob-stone-light')} />
          <polygon points="56,40 62,16 84,30 90,58 70,56" fill={V('ob-stone-mid')} />
          <polygon points="24,86 50,92 80,84 90,58 70,56 52,70 28,66 14,62" fill={V('ob-stone-dark')} />
          <polygon points="14,62 18,34 36,18 62,16 84,30 90,58 80,84 50,92 24,86" fill="none" stroke={OUT} strokeWidth={5} />
          <polyline points="40,48 48,60 44,72" fill="none" stroke={OUT} strokeWidth={3.5} strokeLinecap="round" />
          <circle cx="68" cy="72" r="3" fill={OUT} opacity={0.35} />
          <circle cx="32" cy="30" r="5" fill={V('ob-shine')} opacity={0.7} />
        </g>
      )}
      {(kind === 'ice' || kind === 'cracked-ice') && (
        <g transform={flip}>
          <defs>
            <linearGradient id={`ice${gid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={V('ob-ice-hi')} />
              <stop offset="1" stopColor={V('ob-ice-lo')} />
            </linearGradient>
          </defs>
          <rect x="12" y="12" width="76" height="76" rx="16" fill={`url(#ice${gid})`} fillOpacity={kind === 'cracked-ice' ? 0.55 : 0.92} stroke={V('ob-ice-edge')} strokeWidth={4} />
          <path d="M16 40 Q16 16 40 16" fill="none" stroke={V('ob-shine')} strokeWidth={7} strokeLinecap="round" opacity={0.95} />
          <path d="M30 78 L74 34" stroke={V('ob-shine')} strokeWidth={6} strokeLinecap="round" opacity={kind === 'cracked-ice' ? 0.35 : 0.7} />
          <path d="M46 80 L80 46" stroke={V('ob-shine')} strokeWidth={3} strokeLinecap="round" opacity={0.6} />
          <circle cx="70" cy="28" r="4" fill={V('ob-shine')} />
          {kind === 'cracked-ice' && (
            <g fill="none" stroke={V('ob-ice-crack')} strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22,30 44,48 38,62 60,70 78,86" strokeWidth={4} />
              <polyline points="44,48 66,40" strokeWidth={3} />
            </g>
          )}
        </g>
      )}
      {kind === 'crate' && (
        <g>
          <rect x="16" y="18" width="76" height="76" rx="6" fill={OUT} />
          <rect x="10" y="12" width="76" height="76" rx="6" fill={V('ob-wood')} />
          {[30, 48, 66].map(y => <line key={y} x1="20" y1={y} x2="76" y2={y} stroke={V('ob-plank')} strokeWidth={2.5} />)}
          <rect x="10" y="12" width="76" height="76" rx="6" fill="none" stroke={V('ob-frame')} strokeWidth={10} />
          <line x1="20" y1="78" x2="76" y2="22" stroke={V('ob-frame')} strokeWidth={10} strokeLinecap="round" />
          <rect x="10" y="12" width="76" height="76" rx="6" fill="none" stroke={OUT} strokeWidth={4} />
          {[[18, 20], [78, 20], [18, 80], [78, 80]].map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3} fill={V('ob-nail')} stroke={OUT} strokeWidth={1.5} />)}
        </g>
      )}
      {kind === 'bomb' && (
        <g>
          {hot && <circle cx="50" cy="54" r="45" fill={V('ob-bomb-glow')} opacity={0.3} className="nx-bomb-glow" />}
          <circle cx="54" cy="58" r="34" fill={OUT} />
          <circle cx="50" cy="54" r="34" fill={V(hot ? 'ob-bomb-hot' : 'ob-bomb')} stroke={OUT} strokeWidth={4} />
          <path d="M32 40 Q38 28 50 26" fill="none" stroke={V('ob-shine')} strokeWidth={6} strokeLinecap="round" opacity={0.55} />
          <rect x="62" y="16" width="14" height="12" rx="3" fill={V('ob-stone-dark')} stroke={OUT} strokeWidth={3} transform="rotate(35 69 22)" />
          <path d="M72 16 Q80 6 88 12" fill="none" stroke={V('ob-wood')} strokeWidth={4} strokeLinecap="round" />
          <polygon points="97.0,11.0 91.2,13.4 90.8,19.6 86.8,14.8 80.7,16.3 84.0,11.0 80.7,5.7 86.8,7.2 90.8,2.4 91.2,8.6" fill={V('accent')} stroke={OUT} strokeWidth={2} strokeLinejoin="round" className="nx-fuse-spark" />
          {timer > 0 && (
            <text x="50" y="67" textAnchor="middle" fontSize="36" fontWeight={900} className="font-display tabular-nums" fill={V(hot ? 'ob-bomb-count-hot' : 'ob-shine')} data-bomb-timer>{timer}</text>
          )}
        </g>
      )}
      {kind === 'vine' && (
        <g transform={flip}>
          <path d="M4 88 C30 80 24 50 50 50 S70 18 96 12" fill="none" stroke={V('ob-stem-dark')} strokeWidth={9} strokeLinecap="round" />
          <path d="M4 88 C30 80 24 50 50 50 S70 18 96 12" fill="none" stroke={V('ob-stem')} strokeWidth={4} strokeLinecap="round" />
          {[[30, 66, -40], [58, 40, 20], [78, 22, -30], [44, 82, 40]].map(([cx, cy, rot]) => (
            <path key={`${cx}-${cy}`} d={`M${cx} ${cy} c-14 -4 -20 -16 -16 -26 c12 2 18 12 16 26 Z`} fill={V('ob-leaf')} stroke={OUT} strokeWidth={3} strokeLinejoin="round" transform={`rotate(${rot} ${cx} ${cy})`} />
          ))}
          <circle cx="50" cy="50" r="5" fill={V('ob-berry')} stroke={OUT} strokeWidth={2.5} />
        </g>
      )}
    </svg>
  );
};

/** An obstacle on its own, for the goal line (small) and the new-type card (large, on an empty
 *  square as on the board). */
export const ObstacleSwatch = ({ kind, size = 'sm', timer }: { kind: ObstacleKind; size?: 'sm' | 'lg'; timer?: number }) => {
  if (size === 'lg') {
    return (
      <span aria-hidden="true" className="relative inline-flex shrink-0 w-16 h-16 rounded-nx-sm border cell-well border-line">
        <ObstacleObject kind={kind} timer={timer} />
      </span>
    );
  }
  return <ObstacleObject kind={kind} timer={0} className="inline-block shrink-0 w-[18px] h-[18px]" />;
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
