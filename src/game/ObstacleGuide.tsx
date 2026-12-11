import React from 'react';
import { X, ArrowRight } from 'lucide-react';
import {
  CRATE_COINS, VINE_GROW_EVERY, STEEL_HITS,
  CRATE_FIRST_WORLD, BOMB_FIRST_WORLD, VINE_FIRST_WORLD, BALLOON_FIRST_WORLD, STEEL_FIRST_WORLD,
  HOURGLASS_FIRST_WORLD, DYNAMITE_FIRST_WORLD, LOCK_FIRST_WORLD, HOURGLASS_MOVES,
  type ObstacleKind,
} from '../GameEngine';
import { ObstacleObject, OBSTACLE_NAMES, type ObstacleLook } from './ObstacleArt';

/**
 * The obstacle guide (Ten 3): all seven Campaign obstacles with their 3D pictures, how each one
 * breaks and the world it first comes in. Opened from the Campaign map; How to play shows the
 * pictures during a Campaign game. The steps show what a square turns into as it breaks.
 */
export const OBSTACLE_GUIDE: { kind: ObstacleKind; world: number; breaks: string; steps: ObstacleLook[]; timer?: number }[] = [
  { kind: 'stone', world: 1, breaks: 'One line clear through it breaks it.', steps: ['stone'] },
  { kind: 'ice', world: 1, breaks: 'Takes 2 clears. The first one cracks it.', steps: ['ice', 'cracked-ice'] },
  { kind: 'crate', world: CRATE_FIRST_WORLD, breaks: `One clear opens it and drops ${CRATE_COINS} coins.`, steps: ['crate'] },
  { kind: 'bomb', world: BOMB_FIRST_WORLD, breaks: 'Clear it before its number reaches 0, or the 8 squares around it turn to stone.', steps: ['bomb', 'stone'], timer: 5 },
  { kind: 'vine', world: VINE_FIRST_WORLD, breaks: `One clear removes it. After ${VINE_GROW_EVERY} moves without clearing a vine, one grows.`, steps: ['vine'] },
  { kind: 'balloon', world: BALLOON_FIRST_WORLD, breaks: 'Place a piece next to it, or clear its line, and it pops.', steps: ['balloon'] },
  { kind: 'steel', world: STEEL_FIRST_WORLD, breaks: `Takes ${STEEL_HITS} clears. Each one dents it more.`, steps: ['steel', 'steel-dented', 'steel-cracked'] },
  { kind: 'hourglass', world: HOURGLASS_FIRST_WORLD, breaks: `One clear breaks it and gives you ${HOURGLASS_MOVES} extra moves.`, steps: ['hourglass'] },
  { kind: 'dynamite', world: DYNAMITE_FIRST_WORLD, breaks: 'One clear sets it off: it blasts the 8 squares around it.', steps: ['dynamite'] },
  { kind: 'lock', world: LOCK_FIRST_WORLD, breaks: 'Clears can\u2019t break it. Clear the key and every lock opens.', steps: ['key', 'lock'] },
];

/** Every picture the guide shows, to load before it opens. */
export const OBSTACLE_GUIDE_LOOKS: ObstacleLook[] = [...new Set(OBSTACLE_GUIDE.flatMap(o => o.steps))];

/** The seven obstacles as rows. `reached` is the player's furthest world: later ones say when they open. */
export function ObstacleGuideList({ reached = 0 }: { reached?: number }) {
  return (
    <ul className="flex flex-col divide-y divide-line" aria-label="Obstacles" data-obstacle-guide>
      {OBSTACLE_GUIDE.map(o => (
        <li key={o.kind} className="flex items-start gap-3 py-2.5" data-guide-obstacle={o.kind}>
          <span className="flex items-center gap-0.5 shrink-0 w-[96px]" aria-hidden="true">
            <ObstacleObject kind={o.steps[0]} timer={o.timer ?? 0} className="w-12 h-12" />
            {o.steps.slice(1).map((s, i) => (
              <React.Fragment key={s}>
                {i === 0 && <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />}
                <ObstacleObject kind={s} className={o.steps.length > 2 ? 'w-5 h-5' : 'w-8 h-8'} />
              </React.Fragment>
            ))}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[16px] font-extrabold text-ink">{o.kind === 'lock' ? 'Lock and key' : OBSTACLE_NAMES[o.kind]}</span>
              <span className="text-[13px] text-ink-muted tabular-nums whitespace-nowrap">
                {reached > 0 && o.world > reached ? `Opens in world ${o.world}` : `World ${o.world}`}
              </span>
            </span>
            <span className="block text-[14px] text-ink leading-snug mt-0.5">{o.breaks}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The guide as a bottom sheet over the Campaign map. */
export function ObstacleGuideSheet({ reached, onClose }: { reached: number; onClose: () => void }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center" data-obstacle-guide-sheet>
      <div className="absolute inset-0 bg-scrim/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="obstacle-guide-title"
        className="relative w-full max-w-lg max-h-[92%] flex flex-col bg-surface border border-line rounded-t-panel pt-4 px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] focus:outline-none"
      >
        <div className="flex items-start justify-between gap-2 mb-1 shrink-0">
          <div className="min-w-0">
            <h2 id="obstacle-guide-title" className="font-display text-[22px] font-black text-ink leading-tight">Obstacles</h2>
            <p className="text-[13px] text-ink-muted leading-snug mt-0.5">Line clears break them. New ones come every 4 worlds, from world 3 to world 31.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto -mx-1 px-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink rounded-btn" tabIndex={0} role="region" aria-label="Obstacle list">
          <ObstacleGuideList reached={reached} />
        </div>
      </div>
    </div>
  );
}
