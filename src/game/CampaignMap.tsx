import React from 'react';
import { Check, Lock, Crown, Star } from 'lucide-react';
import { isCampaignStageCompleted, getCampaignStars } from '../EconomyManager';
import {
  createCampaignStageConfig,
  describeCampaignGoal,
  CAMPAIGN_STAGE_COUNT,
  CAMPAIGN_WORLD_SIZE,
  CAMPAIGN_WORLDS,
  ICE_CELL_VALUE,
  STONE_CELL_VALUE,
} from '../GameEngine';

const WORLD_COUNT = CAMPAIGN_STAGE_COUNT / CAMPAIGN_WORLD_SIZE;
const GOAL_TAG: Record<string, string> = { score: 'Score', lines: 'Lines', obstacles: 'Break', combo: 'Streak' };

/** Tiny picture of a stage's starting board: stone brown, ice pale blue, as on the board. */
const StagePreview = ({ grid }: { grid: number[][] }) => (
  <div
    className="grid gap-[2px] p-1 rounded-nx-sm bg-surface-soft border border-line shrink-0"
    style={{ gridTemplateColumns: `repeat(${grid.length}, minmax(0, 1fr))`, width: 76, height: 76 }}
    aria-hidden="true"
  >
    {grid.flatMap((row, r) =>
      row.map((v, c) => (
        <span
          key={`${r}-${c}`}
          className={
            v === STONE_CELL_VALUE ? 'rounded-cell nx-stone nx-light-scope border border-ink'
            : v === ICE_CELL_VALUE ? 'rounded-cell nx-ice nx-light-scope border border-sky-ink'
            : 'rounded-cell bg-line'
          }
        />
      ))
    )}
  </div>
);

const Stars = ({ n, className = 'w-3 h-3' }: { n: number; className?: string }) => (
  <span className="inline-flex gap-[1px]" aria-hidden="true">
    {[1, 2, 3].map(i => (
      <Star key={i} className={`${className} ${i <= n ? 'fill-accent text-ink' : 'text-line-strong'}`} strokeWidth={2} />
    ))}
  </span>
);

/**
 * Campaign map: 200 stages in 20 worlds of 10, the 10th a boss. A stage is playable when it's
 * cleared or it's the first uncleared stage. Shows each stage's goal, best stars, and its board.
 */
export const CampaignMap = ({
  selected,
  onSelect,
  gridSize = 8,
}: {
  selected: number;
  onSelect: (stage: number) => void;
  gridSize?: number;
}) => {
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const bump = () => setTick(t => t + 1);
    window.addEventListener('nx_economy_updated', bump);
    return () => window.removeEventListener('nx_economy_updated', bump);
  }, []);
  const completed = React.useMemo(
    () => Array.from({ length: CAMPAIGN_STAGE_COUNT }, (_, i) => isCampaignStageCompleted(i + 1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, tick]
  );
  const stars = React.useMemo(
    () => Array.from({ length: CAMPAIGN_STAGE_COUNT }, (_, i) => getCampaignStars(i + 1)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected, tick]
  );
  const firstOpen = Math.min(CAMPAIGN_STAGE_COUNT, (completed.findIndex(c => !c) + 1) || CAMPAIGN_STAGE_COUNT);
  const doneCount = completed.filter(Boolean).length;
  const starTotal = stars.reduce((a, b) => a + b, 0);
  const [world, setWorld] = React.useState(() => Math.ceil(selected / CAMPAIGN_WORLD_SIZE));
  React.useEffect(() => setWorld(Math.ceil(selected / CAMPAIGN_WORLD_SIZE)), [selected]);
  const start = (world - 1) * CAMPAIGN_WORLD_SIZE + 1;
  const worldStars = stars.slice(start - 1, start - 1 + CAMPAIGN_WORLD_SIZE).reduce((a, b) => a + b, 0);
  const worldLocked = start > firstOpen;
  const cfg = createCampaignStageConfig(selected, gridSize);

  return (
    <div className="bg-surface border border-line rounded-card p-3.5" data-campaign-map>
      <div className="flex items-baseline justify-between gap-2 mb-2">
        <span className="text-[13px] text-ink-muted tabular-nums">{doneCount} of {CAMPAIGN_STAGE_COUNT} cleared</span>
        <span className="text-[13px] text-ink tabular-nums inline-flex items-center gap-1 font-semibold">
          <Star className="w-3.5 h-3.5 fill-accent text-ink" aria-hidden="true" /> {starTotal} / {CAMPAIGN_STAGE_COUNT * 3}
        </span>
      </div>

      {/* Selected stage: what to do, and how the board starts */}
      <div className="flex gap-3 items-start mb-3">
        <StagePreview grid={cfg.initialGrid} />
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-[17px] font-bold text-ink leading-tight flex items-center gap-1.5">
            Stage {selected}
            {cfg.isBoss && <span className="px-1.5 rounded-full bg-coral-soft text-coral-ink text-[12px] font-bold inline-flex items-center gap-0.5"><Crown className="w-3 h-3" aria-hidden="true" />Boss</span>}
          </h4>
          <p className="text-[14px] text-ink font-semibold leading-snug mt-0.5" data-campaign-goal>{describeCampaignGoal(cfg)}.</p>
          <p className="text-[13px] text-ink-muted leading-snug mt-0.5">
            3★ in {cfg.starMoves[0]} moves, 2★ in {cfg.starMoves[1]}.{' '}
            {completed[selected - 1]
              ? <>Best <Stars n={stars[selected - 1]} /></>
              : <>First clear: <span className="font-semibold text-ink tabular-nums">{cfg.rewardCoins}</span> coins.</>}
          </p>
        </div>
      </div>

      {/* World switcher */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <button
          type="button"
          onClick={() => setWorld(w => Math.max(1, w - 1))}
          disabled={world === 1}
          aria-label="Previous world"
          className="min-h-[44px] min-w-[44px] rounded-btn border border-line text-ink font-bold disabled:text-ink-muted disabled:cursor-not-allowed hover:bg-accent-soft"
        >
          ‹
        </button>
        <div className="text-center min-w-0">
          <div className="text-[12px] text-ink-muted tabular-nums">World {world} of {WORLD_COUNT} · {worldLocked ? 'locked' : `${worldStars}/30 ★`}</div>
          <div className="font-display text-[17px] font-extrabold text-ink truncate">{CAMPAIGN_WORLDS[world - 1]}</div>
        </div>
        <button
          type="button"
          onClick={() => setWorld(w => Math.min(WORLD_COUNT, w + 1))}
          disabled={world === WORLD_COUNT}
          aria-label="Next world"
          className="min-h-[44px] min-w-[44px] rounded-btn border border-line text-ink font-bold disabled:text-ink-muted disabled:cursor-not-allowed hover:bg-accent-soft"
        >
          ›
        </button>
      </div>

      <ol className="grid grid-cols-5 gap-2" aria-label={`World ${world}, stages ${start} to ${start + CAMPAIGN_WORLD_SIZE - 1}`}>
        {Array.from({ length: CAMPAIGN_WORLD_SIZE }, (_, i) => start + i).map(stage => {
          const done = completed[stage - 1];
          const playable = done || stage === firstOpen;
          const isSelected = stage === selected;
          const st = createCampaignStageConfig(stage, gridSize);
          return (
            <li key={stage}>
              <button
                type="button"
                disabled={!playable}
                aria-pressed={isSelected}
                aria-label={`Stage ${stage}${st.isBoss ? ', boss' : ''}, ${describeCampaignGoal(st)}${done ? `, cleared, ${stars[stage - 1]} stars` : playable ? ', next' : ', locked'}`}
                onClick={() => onSelect(stage)}
                className={[
                  'relative w-full min-h-[58px] rounded-btn border flex flex-col items-center justify-center gap-0.5 font-display font-extrabold text-base tabular-nums transition-colors',
                  isSelected ? 'bg-accent border-ink border-2 text-ink'
                    : done ? 'bg-ink border-ink text-on-ink hover:bg-ink/85'
                    : playable ? 'bg-surface border-ink border-2 text-ink hover:bg-accent-soft nx-stage-next'
                    : 'bg-surface-soft border-line text-ink-muted cursor-not-allowed',
                ].join(' ')}
              >
                {st.isBoss && playable && <Crown className="absolute -top-1.5 -right-1 w-3.5 h-3.5 text-coral-ink fill-coral-soft" aria-hidden="true" />}
                {!playable ? <Lock className="w-4 h-4" aria-hidden="true" /> : <span className="leading-none">{stage}</span>}
                {playable && (done
                  ? <Stars n={stars[stage - 1]} className="w-2.5 h-2.5" />
                  : <span className="text-[10px] font-bold font-sans leading-none">{GOAL_TAG[st.goal.kind]}</span>)}
                {done && !isSelected && stars[stage - 1] === 0 && <Check className="w-3.5 h-3.5 -mt-0.5" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
