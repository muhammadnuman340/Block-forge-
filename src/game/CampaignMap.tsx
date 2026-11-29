import React from 'react';
import { Check, Lock } from 'lucide-react';
import { isCampaignStageCompleted } from '../EconomyManager';
import { createCampaignStageConfig } from '../GameEngine';

const TOTAL_STAGES = 50;
const PER_PAGE = 10;
// Same formula as the engine's campaign config (GameEngine: 800 + (stage - 1) * 450)
export const campaignTargetScore = (stage: number) => 800 + (stage - 1) * 450;

/**
 * Stage map for Campaign: finished stages, the selected stage, the next playable stage, and locked stages.
 * A stage is playable when it's finished or it's the first unfinished stage.
 */
export const CampaignMap = ({ selected, onSelect }: { selected: number; onSelect: (stage: number) => void }) => {
  const completed = React.useMemo(
    () => Array.from({ length: TOTAL_STAGES }, (_, i) => isCampaignStageCompleted(i + 1)),
    [selected]
  );
  const firstOpen = Math.min(TOTAL_STAGES, (completed.findIndex(c => !c) + 1) || TOTAL_STAGES);
  const doneCount = completed.filter(Boolean).length;
  const [page, setPage] = React.useState(() => Math.floor((selected - 1) / PER_PAGE));
  const pages = Math.ceil(TOTAL_STAGES / PER_PAGE);
  const start = page * PER_PAGE + 1;

  return (
    <div className="bg-surface border border-line rounded-2xl p-3.5">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <h4 className="font-display text-[17px] font-bold text-ink">Stage {selected}</h4>
        <span className="text-[13px] text-ink-muted tabular-nums">{doneCount} of {TOTAL_STAGES} cleared</span>
      </div>
      <p className="text-[14px] text-ink mb-3">
        Reach <span className="font-semibold tabular-nums">{campaignTargetScore(selected).toLocaleString()}</span> points. Stone goes with one clear, ice needs two.{' '}
        {completed[selected - 1]
          ? 'Already cleared: no coins this time.'
          : <>First clear: <span className="font-semibold tabular-nums">{createCampaignStageConfig(selected).rewardCoins}</span> coins.</>}
      </p>

      <ol className="grid grid-cols-5 gap-2" aria-label={`Stages ${start} to ${start + PER_PAGE - 1}`}>
        {Array.from({ length: PER_PAGE }, (_, i) => start + i).map(stage => {
          const done = completed[stage - 1];
          const playable = done || stage === firstOpen;
          const isSelected = stage === selected;
          return (
            <li key={stage}>
              <button
                type="button"
                disabled={!playable}
                aria-pressed={isSelected}
                aria-label={`Stage ${stage}${done ? ', cleared' : playable ? ', next' : ', locked'}`}
                onClick={() => onSelect(stage)}
                className={[
                  'w-full aspect-square min-h-[44px] rounded-xl border flex flex-col items-center justify-center font-display font-extrabold text-base tabular-nums transition-colors duration-150',
                  isSelected ? 'bg-accent border-ink border-2 text-ink'
                    : done ? 'bg-ink border-ink text-white hover:bg-ink/85'
                    : playable ? 'bg-surface border-ink border-2 text-ink hover:bg-accent-soft'
                    : 'bg-surface-soft border-line text-ink-muted cursor-not-allowed',
                ].join(' ')}
              >
                {!playable ? <Lock className="w-4 h-4" aria-hidden="true" /> : stage}
                {done && !isSelected && <Check className="w-3.5 h-3.5 -mt-0.5" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex items-center justify-between mt-3">
        <button
          type="button"
          onClick={() => setPage(p => Math.max(0, p - 1))}
          disabled={page === 0}
          className="min-h-[44px] px-3 rounded-xl text-[14px] font-semibold text-ink disabled:text-ink-muted disabled:cursor-not-allowed hover:underline"
        >
          Previous
        </button>
        <span className="text-[13px] text-ink-muted tabular-nums">Stages {start}–{start + PER_PAGE - 1}</span>
        <button
          type="button"
          onClick={() => setPage(p => Math.min(pages - 1, p + 1))}
          disabled={page === pages - 1}
          className="min-h-[44px] px-3 rounded-xl text-[14px] font-semibold text-ink disabled:text-ink-muted disabled:cursor-not-allowed hover:underline"
        >
          Next
        </button>
      </div>
    </div>
  );
};
