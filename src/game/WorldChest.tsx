import React from 'react';
import { Coins, Gem, Star, X } from 'lucide-react';
import { worldChestReward, openWorldChest, getCoins, chestStarsFor, type ChestKind } from '../EconomyManager';
import { CountUp } from '../ui/CountUp';
import { prefersLessMotion } from '../ui/motionPrefs';
import { CHEST_KINDS, chestPictures, chestName, chestStateOf, type ChestState } from './chestState';
import { POWER_UPS } from '../PowerUpsSystem';
import { audio } from '../AudioEngine';

export { CHEST_PICTURES, GOLD_CHEST_PICTURES, readyChestWorlds, chestStateOf, type ChestState } from './chestState';

const toolName = (id: string) => POWER_UPS.find(p => p.id === id)?.title ?? id;

/** "420 coins and 1 Hammer" or "900 coins and 5 gems": what a world's chest holds. */
export function chestRewardText(world: number, kind: ChestKind = 'star'): string {
  const r = worldChestReward(world, kind);
  return r.gems ? `${r.coins} coins and ${r.gems} gems` : `${r.coins} coins and 1 ${toolName(r.tool ?? '')}`;
}

/** One chest at the end of a world's road: open once the world has the chest's stars. */
export const WorldChestStop = ({ world, worldStars, kind = 'star', x, y, onOpenCard }: {
  world: number;
  worldStars: number;
  kind?: ChestKind;
  /** Where it stands: x as a share of the width, y in px. */
  x: number;
  y: number;
  onOpenCard: () => void;
}) => {
  const state = chestStateOf(world, worldStars, kind);
  const need = chestStarsFor(kind);
  const size = kind === 'gold' ? 70 : 76;
  const name = chestName(kind);
  const label = state === 'opened'
    ? `${name} of world ${world}, opened`
    : state === 'ready'
      ? `${name} of world ${world}, ready to open`
      : `${name} of world ${world}, ${worldStars} of ${need} stars to open it`;
  return (
    <div className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: `${x * 100}%`, top: y }} data-world-chest={state} data-chest-kind={kind}>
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
        <img src={chestPictures(kind)[state === 'opened' ? 1 : 0]} alt="" width={size} height={size} draggable={false} decoding="async" className="w-full h-full object-contain select-none" />
      </button>
      <span
        className={`-mt-1 px-2 rounded-pill text-[13px] font-bold leading-[20px] tabular-nums inline-flex items-center gap-0.5 border ${state === 'ready' ? 'bg-accent text-ink border-ink' : 'bg-surface text-ink border-line'}`}
        aria-hidden="true"
      >
        {state === 'opened' ? 'Opened' : state === 'ready' ? 'Open' : <>{Math.min(worldStars, need)}/{need}<Star className="w-3 h-3 fill-accent text-ink" /></>}
      </span>
    </div>
  );
};

/** A few coins and bits of confetti, placed the same way every time (no randomness while drawing). */
const COIN_COUNT = 10;
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  x: Math.round(Math.cos(i * 2.4) * (60 + (i % 4) * 22)),
  y: Math.round(-70 - ((i * 37) % 90)),
  turn: (i % 2 ? 1 : -1) * (180 + (i * 47) % 360),
  tone: ['bg-accent', 'bg-coral', 'bg-mint', 'bg-sky', 'bg-violet', 'bg-tangerine'][i % 6],
  delay: (i % 6) * 30,
}));

/**
 * The moment a chest opens: confetti out of the chest, and coins that fly from it into the coin
 * counter at the top of the card. Hidden for reduced motion and battery saver (the CSS says so).
 */
const ChestCelebration = ({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) => (
  <div className="absolute inset-0 pointer-events-none overflow-visible z-10" aria-hidden="true" data-chest-celebration>
    {CONFETTI.map((c, i) => (
      <span
        key={`c${i}`}
        className={`absolute w-2 h-3 rounded-cell nx-confetti ${c.tone}`}
        style={{ left: from.x - 4, top: from.y - 6, '--cx': `${c.x}px`, '--cy': `${c.y}px`, '--turn': `${c.turn}deg`, animationDelay: `${c.delay}ms` } as React.CSSProperties}
      />
    ))}
    {Array.from({ length: COIN_COUNT }, (_, i) => (
      <span
        key={`m${i}`}
        className="absolute w-4 h-4 rounded-full bg-accent border-[1.5px] border-ink nx-coin-fly"
        style={{
          left: from.x - 8,
          top: from.y - 8,
          '--dx': `${to.x - from.x}px`,
          '--dy': `${to.y - from.y}px`,
          '--arc': `${((i % 5) - 2) * 18}px`,
          animationDelay: `${250 + i * 70}ms`,
        } as React.CSSProperties}
      />
    ))}
  </div>
);

/** One chest's row on the card: its picture, what it holds, its stars, and Open when it is ready. */
const ChestRow = ({ world, worldStars, kind, state, justOpened, pictureRef, onOpen }: {
  world: number;
  worldStars: number;
  kind: ChestKind;
  state: ChestState;
  justOpened: boolean;
  pictureRef: (el: HTMLDivElement | null) => void;
  onOpen: () => void;
}) => {
  const need = chestStarsFor(kind);
  const reward = chestRewardText(world, kind);
  const have = Math.min(worldStars, need);
  return (
    <div className="flex gap-3 items-center" data-chest-row={kind}>
      <div ref={pictureRef} className="relative shrink-0 w-[88px] h-[88px] [@media(max-height:700px)]:w-[72px] [@media(max-height:700px)]:h-[72px]">
        {justOpened && <span className="absolute inset-0 rounded-full nx-chest-burst pointer-events-none" aria-hidden="true" />}
        <img src={chestPictures(kind)[state === 'opened' ? 1 : 0]} alt="" width={88} height={88} decoding="async" className={`relative w-full h-full object-contain ${justOpened ? 'nx-chest-pop' : ''}`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display text-[16px] font-extrabold text-ink leading-tight">{chestName(kind)}</p>
        {state === 'opened' ? (
          <p className="text-[14px] text-ink leading-snug mt-0.5" data-chest-text={kind}>
            {justOpened ? `You got ${reward}.` : `Opened. It gave ${reward}.`}
          </p>
        ) : (
          <>
            <p className="text-[14px] text-ink leading-snug mt-0.5" data-chest-text={kind}>Inside: {reward}.</p>
            <p className="text-[13px] text-ink-muted leading-snug mt-0.5">
              {state === 'ready' ? `${worldStars} stars, enough to open it.` : `Opens at ${need} stars${kind === 'gold' ? ' (3 on every stage)' : ''}. You have ${worldStars}.`}
            </p>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-pill bg-line overflow-hidden" role="progressbar" aria-label={`Stars for the ${chestName(kind).toLowerCase()}: ${have} of ${need}`} aria-valuemin={0} aria-valuemax={need} aria-valuenow={have}>
                <div className="h-full bg-ink rounded-pill" style={{ width: `${(have / need) * 100}%` }} />
              </div>
              {state === 'ready' && (
                <button type="button" onClick={onOpen} data-open-chest={kind} className="shrink-0 min-h-[44px] px-4 rounded-btn bg-accent text-ink border-2 border-ink font-display font-bold text-[15px]">
                  Open
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/** The card for a world's two chests: what each holds and how to open it; opens one when it is ready. */
export const ChestCard = ({ world, worldStars, onClose }: { world: number; worldStars: number; onClose: () => void }) => {
  const [states, setStates] = React.useState<Record<ChestKind, ChestState>>(() => ({
    star: chestStateOf(world, worldStars, 'star'),
    gold: chestStateOf(world, worldStars, 'gold'),
  }));
  const [opened, setOpened] = React.useState<ChestKind | null>(null);
  const [lastGems, setLastGems] = React.useState(0);
  const [coins, setCoins] = React.useState(() => getCoins());
  const [coinsFrom, setCoinsFrom] = React.useState(coins);
  const [flight, setFlight] = React.useState<{ key: number; from: { x: number; y: number }; to: { x: number; y: number } } | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);
  const pictures = React.useRef<Partial<Record<ChestKind, HTMLDivElement | null>>>({});
  const coinRef = React.useRef<HTMLSpanElement>(null);
  const timers = React.useRef<number[]>([]);
  React.useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);
  React.useEffect(() => {
    ref.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  const open = (kind: ChestKind) => {
    const before = getCoins();
    const reward = openWorldChest(world, undefined, kind);
    if (!reward) return;
    audio.playChestOpen();
    audio.playCoinShower(COIN_COUNT);
    setOpened(kind);
    setLastGems(reward.gems ?? 0);
    setStates(s => ({ ...s, [kind]: 'opened' }));
    // coins fly from the chest to the counter, which counts up as they land
    const card = ref.current?.getBoundingClientRect();
    const chest = pictures.current[kind]?.getBoundingClientRect();
    const pill = coinRef.current?.getBoundingClientRect();
    if (card && chest && pill) {
      setFlight({
        key: Date.now(),
        from: { x: chest.left - card.left + chest.width / 2, y: chest.top - card.top + chest.height * 0.45 },
        to: { x: pill.left - card.left + 12, y: pill.top - card.top + pill.height / 2 },
      });
    }
    setCoinsFrom(before);
    const after = getCoins();
    timers.current.push(window.setTimeout(() => setCoins(after), prefersLessMotion() ? 0 : 650));
    timers.current.push(window.setTimeout(() => setFlight(null), 2200));
  };
  const anyClosed = CHEST_KINDS.some(k => states[k] === 'closed');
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
        {flight && <ChestCelebration key={flight.key} from={flight.from} to={flight.to} />}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[13px] text-ink-muted">World {world}</p>
            <h2 id="chest-card-title" className="font-display text-[22px] font-black text-ink leading-tight">
              {opened ? `${chestName(opened)} opened` : 'Chests'}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {/* Your coins: they count up as the chest's coins land */}
            <span ref={coinRef} className="inline-flex items-center gap-1 px-2.5 min-h-[32px] rounded-pill border border-line text-[14px] font-bold text-ink tabular-nums" data-chest-coins>
              <Coins className="w-4 h-4 text-tangerine-ink" aria-hidden="true" />
              <CountUp value={coins} from={coinsFrom} duration={1.1} />
              <span className="sr-only">coins</span>
            </span>
            <button type="button" onClick={onClose} aria-label="Close" className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink">
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="mt-2 flex flex-col gap-3 [@media(max-height:700px)]:gap-2" aria-live="polite">
          {CHEST_KINDS.map(kind => (
            <ChestRow
              key={kind}
              world={world}
              worldStars={worldStars}
              kind={kind}
              state={states[kind]}
              justOpened={opened === kind}
              pictureRef={el => { pictures.current[kind] = el; }}
              onOpen={() => open(kind)}
            />
          ))}
        </div>
        {opened && lastGems > 0 && (
          <p className="mt-2 text-[13px] text-ink-muted inline-flex items-center gap-1"><Gem className="w-3.5 h-3.5 text-violet-ink" aria-hidden="true" />The gems are in your gem balance on Home.</p>
        )}
        {anyClosed && <p className="mt-3 text-[13px] text-ink-muted">Each stage gives up to 3 stars. Play a cleared stage again from its card for more.</p>}
      </div>
    </div>
  );
};
