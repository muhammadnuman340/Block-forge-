import React from 'react';
import { Star, X } from 'lucide-react';
import { CHEST_STARS, worldChestReward, isWorldChestOpened, openWorldChest } from '../EconomyManager';
import { POWER_UPS } from '../PowerUpsSystem';
import { audio } from '../AudioEngine';

/** The 3D chest pictures (Blender, scripts/blender/props.py). */
export const CHEST_PICTURES = ['3d/prop-chest.webp', '3d/prop-chest-open.webp'] as const;

const toolName = (id: string) => POWER_UPS.find(p => p.id === id)?.title ?? id;

/** "420 coins and 1 Hammer": what a world's chest holds. */
export function chestRewardText(world: number): string {
  const r = worldChestReward(world);
  return `${r.coins} coins and 1 ${toolName(r.tool)}`;
}

export type ChestState = 'opened' | 'ready' | 'closed';

export function chestStateOf(world: number, worldStars: number): ChestState {
  if (isWorldChestOpened(world)) return 'opened';
  return worldStars >= CHEST_STARS ? 'ready' : 'closed';
}

/** The chest at the end of a world's road: open once the world has CHEST_STARS stars. */
export const WorldChestStop = ({ world, worldStars, x, y, onOpenCard }: {
  world: number;
  worldStars: number;
  /** Where it stands: x as a share of the width, y in px (the end of the road). */
  x: number;
  y: number;
  onOpenCard: () => void;
}) => {
  const state = chestStateOf(world, worldStars);
  const size = 76;
  const label = state === 'opened'
    ? `Chest of world ${world}, opened`
    : state === 'ready'
      ? `Chest of world ${world}, ready to open`
      : `Chest of world ${world}, ${worldStars} of ${CHEST_STARS} stars to open it`;
  return (
    <div className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: `${x * 100}%`, top: y }} data-world-chest={state}>
      {state === 'ready' && (
        // a warm glow on the ground under a chest that can be opened
        <span className="absolute rounded-full pointer-events-none nx-chest-glow" style={{ width: size * 1.25, height: size * 0.5, top: size * 0.62, backgroundColor: 'color-mix(in srgb, var(--color-accent) 55%, transparent)', filter: 'blur(8px)' }} aria-hidden="true" />
      )}
      <button
        type="button"
        onClick={onOpenCard}
        aria-label={label}
        className={`relative rounded-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink ${state === 'ready' ? 'nx-chest-ready' : ''}`}
        style={{ width: size, height: size }}
      >
        <img src={state === 'opened' ? CHEST_PICTURES[1] : CHEST_PICTURES[0]} alt="" width={size} height={size} draggable={false} className="w-full h-full object-contain select-none" />
      </button>
      <span
        className={`-mt-1 px-2 rounded-pill text-[13px] font-bold leading-[20px] tabular-nums inline-flex items-center gap-0.5 border ${state === 'ready' ? 'bg-accent text-ink border-ink' : 'bg-surface text-ink border-line'}`}
        aria-hidden="true"
      >
        {state === 'opened' ? 'Opened' : state === 'ready' ? 'Open' : <>{Math.min(worldStars, CHEST_STARS)}/{CHEST_STARS}<Star className="w-3 h-3 fill-accent text-ink" /></>}
      </span>
    </div>
  );
};

/** The chest's card: what it holds and how to open it; opens it when it is ready. */
export const ChestCard = ({ world, worldStars, onClose }: { world: number; worldStars: number; onClose: () => void }) => {
  const [state, setState] = React.useState<ChestState>(() => chestStateOf(world, worldStars));
  const [justOpened, setJustOpened] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const open = () => {
    if (openWorldChest(world)) {
      audio.playChestOpen();
      setJustOpened(true);
      setState('opened');
    }
  };
  const reward = chestRewardText(world);
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center" data-chest-card={world}>
      <div className="absolute inset-0 bg-scrim/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chest-card-title"
        className="relative w-full max-w-lg bg-surface border border-line rounded-t-panel p-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] focus:outline-none"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-muted">World {world}</p>
            <h2 id="chest-card-title" className="font-display text-[22px] font-black text-ink leading-tight">
              {justOpened ? 'Chest opened' : 'Star chest'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex gap-3 items-center mt-1">
          <div className="relative shrink-0 w-[112px] h-[112px]">
            {justOpened && <span className="absolute inset-0 rounded-full nx-chest-burst pointer-events-none" aria-hidden="true" />}
            <img src={state === 'opened' ? CHEST_PICTURES[1] : CHEST_PICTURES[0]} alt="" width={112} height={112} className={`relative w-full h-full object-contain ${justOpened ? 'nx-chest-pop' : ''}`} />
          </div>
          <div className="min-w-0 flex-1" aria-live="polite">
            {state === 'opened' ? (
              <p className="text-[15px] text-ink font-semibold leading-snug" data-chest-text>
                {justOpened ? `You got ${reward}.` : `You opened this chest. It gave ${reward}.`}
              </p>
            ) : (
              <>
                <p className="text-[15px] text-ink font-semibold leading-snug" data-chest-text>Inside: {reward}.</p>
                <p className="text-[13px] text-ink-muted leading-snug mt-1 inline-flex items-center gap-1 flex-wrap">
                  {state === 'ready'
                    ? <>This world has {worldStars} stars, enough to open it.</>
                    : <>Get {CHEST_STARS} stars in this world to open it. You have {worldStars}.</>}
                </p>
                <div className="mt-2 h-1.5 rounded-pill bg-line overflow-hidden" role="progressbar" aria-label={`Stars for the chest: ${Math.min(worldStars, CHEST_STARS)} of ${CHEST_STARS}`} aria-valuemin={0} aria-valuemax={CHEST_STARS} aria-valuenow={Math.min(worldStars, CHEST_STARS)}>
                  <div className="h-full bg-ink rounded-pill" style={{ width: `${(Math.min(worldStars, CHEST_STARS) / CHEST_STARS) * 100}%` }} />
                </div>
              </>
            )}
          </div>
        </div>
        {state === 'ready' ? (
          <button type="button" onClick={open} data-open-chest className="mt-4 w-full min-h-[48px] rounded-btn bg-accent text-ink border-2 border-ink font-display font-bold text-[16px]">
            Open chest
          </button>
        ) : state === 'closed' ? (
          <p className="mt-3 text-[13px] text-ink-muted">Each stage gives up to 3 stars. Play a cleared stage again from its card for more.</p>
        ) : (
          <button type="button" onClick={onClose} className="mt-4 w-full min-h-[48px] rounded-btn bg-ink text-on-ink font-display font-bold text-[16px]">
            Done
          </button>
        )}
      </div>
    </div>
  );
};
