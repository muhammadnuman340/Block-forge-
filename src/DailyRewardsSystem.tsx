import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Gift, Check, Gem, Coins, Info, Flame } from 'lucide-react';
import { audio } from './AudioEngine';
import { claimDailyLoginReward, getDailyStreakState } from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { NX_DURATION, NX_EASE } from './designTokens';
import { CountUp } from './ui/CountUp';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Each label says exactly what the claim adds. The week repeats after day 7.
const WEEKLY_REWARDS = [
  { day: 1, type: 'coins', amount: 500, label: '500 coins' },
  { day: 2, type: 'coins', amount: 800, label: '800 coins' },
  { day: 3, type: 'gems', amount: 10, label: '10 gems' },
  { day: 4, type: 'coins', amount: 1500, label: '1,500 coins' },
  { day: 5, type: 'gems', amount: 20, label: '20 gems' },
  { day: 6, type: 'coins', amount: 3000, label: '3,000 coins' },
  { day: 7, type: 'gems', amount: 50, label: '50 gems', isBig: true },
] as const;

const rewardFor = (streakDay: number) => WEEKLY_REWARDS[(Math.max(1, streakDay) - 1) % WEEKLY_REWARDS.length];
const RewardIcon = ({ type, className }: { type: string; className?: string }) =>
  type === 'gems' ? <Gem className={className} aria-hidden="true" /> : <Coins className={className} aria-hidden="true" />;

export default function DailyRewardsSystem() {
  const [state, setState] = useState(() => getDailyStreakState());
  const [justClaimed, setJustClaimed] = useState<string | null>(null);
  // "How streaks work" details (kept closed to keep the screen short)
  const [showCalendarPreview, setShowCalendarPreview] = useState(false);

  useEffect(() => {
    const sync = () => setState(getDailyStreakState());
    window.addEventListener('nx_economy_updated', sync);
    return () => window.removeEventListener('nx_economy_updated', sync);
  }, []);

  // The day the player is on: today's claim day, or (after claiming) the day just claimed
  const shownDay = state.claimedToday ? Math.max(1, state.day - 1) : state.day;
  const weekStart = Math.floor((shownDay - 1) / 7) * 7 + 1;
  const today = rewardFor(shownDay);
  const tomorrow = rewardFor(shownDay + 1);

  const handleClaim = () => {
    if (state.claimedToday) return;
    const reward = rewardFor(state.day);
    const result = claimDailyLoginReward(state.day, reward.type, reward.amount);
    if (!result.claimed) {
      setState(getDailyStreakState());
      return;
    }
    audio.playReward();
    setJustClaimed(reward.label);
    setState(getDailyStreakState());
    window.setTimeout(() => setJustClaimed(null), 2200);
  };

  return (
    <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-xl mx-auto w-full">
      {/* Streak + today's reward on the yellow stage */}
      <section className="nx-stage rounded-board p-4 sm:p-5" aria-labelledby="daily-title">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 bg-surface text-ink text-[14px] font-semibold px-3 min-h-[32px] rounded-full">
            <Flame className="w-4 h-4" aria-hidden="true" />
            {shownDay === 1 ? 'Day 1' : `${shownDay}-day streak`}
          </span>
          {state.lapsed && !state.claimedToday && (
            <span className="bg-surface text-ink text-[13px] px-3 min-h-[28px] inline-flex items-center rounded-full">Streak restarted</span>
          )}
        </div>

        <div className="bg-surface rounded-card p-4 sm:p-5 nx-float">
          <p className="text-[13px] font-semibold text-ink-muted">{state.claimedToday ? 'Claimed today' : "Today's reward"}</p>
          <h2 id="daily-title" className="font-display text-3xl font-black text-ink mt-1 flex items-center gap-2">
            <RewardIcon type={today.type} className={cn("w-7 h-7", today.type === "gems" ? "text-sky-ink" : "text-tangerine-ink")} />
            {justClaimed && /^[\d,]+ /.test(today.label) ? (
              // Just claimed: the amount counts up once (NumanX count-up; stats and rewards, never prices)
              <span>
                <CountUp value={today.amount} /> {today.label.replace(/^[\d,]+ /, '')}
              </span>
            ) : (
              today.label
            )}
          </h2>

          <button
            type="button"
            onClick={handleClaim}
            disabled={state.claimedToday}
            className={cn(
              'mt-4 w-full min-h-[52px] rounded-btn font-display font-bold text-lg flex items-center justify-center gap-2 transition-colors',
              state.claimedToday ? 'bg-surface-soft text-ink-muted border border-line cursor-default' : 'bg-ink text-on-ink hover:bg-ink/85'
            )}
          >
            {state.claimedToday ? <Check className="w-5 h-5" aria-hidden="true" /> : <Gift className="w-5 h-5" aria-hidden="true" />}
            {state.claimedToday ? `Come back tomorrow for ${tomorrow.label}` : 'Claim'}
          </button>

          <p role="status" className="mt-2 min-h-[1.25em] text-center text-[14px] font-semibold text-success">
            {justClaimed ? `${justClaimed} added` : ''}
          </p>
        </div>
      </section>

      {/* This week */}
      <section aria-labelledby="week-title">
        <h3 id="week-title" className="font-display text-[17px] font-bold text-ink mb-2">This week</h3>
        <ol className="grid grid-cols-7 gap-1">
          {Array.from({ length: 7 }).map((_, i) => {
            const day = weekStart + i;
            const reward = rewardFor(day);
            const done = day < shownDay || (day === shownDay && state.claimedToday);
            const isToday = day === shownDay && !state.claimedToday;
            return (
              <li
                key={day}
                aria-label={`Day ${day}: ${reward.label}${done ? ', claimed' : isToday ? ', today' : ''}`}
                className={cn(
                  'relative rounded-btn border flex flex-col items-center justify-center text-center py-2 px-0 min-h-[76px]',
                  done && 'bg-surface-soft border-line',
                  isToday && 'bg-accent border-ink border-2',
                  !done && !isToday && 'bg-surface border-line',
                  'isBig' in reward && reward.isBig && !done && !isToday && 'border-ink'
                )}
              >
                <span className={cn("text-[13px] font-semibold whitespace-nowrap leading-tight", isToday ? "text-ink" : "text-ink-muted")}><span className="max-[400px]:sr-only">Day </span>{i + 1}</span>
                {done ? (
                  <Check className="w-5 h-5 my-1 text-ink" aria-hidden="true" />
                ) : (
                  <RewardIcon type={reward.type} className={cn("w-5 h-5 my-1", isToday ? "text-ink" : reward.type === "gems" ? "text-sky-ink" : "text-tangerine-ink")} />
                )}
                <span className="text-[13px] font-bold text-ink tabular-nums leading-tight">
                  {reward.amount >= 1000 ? `${reward.amount / 1000}k` : reward.amount}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="border-t border-line pt-3">
        <button
          type="button"
          aria-expanded={showCalendarPreview}
          onClick={() => setShowCalendarPreview(v => !v)}
          className="min-h-[44px] flex items-center gap-2 text-[14px] font-semibold text-ink"
        >
          <Info className="w-4 h-4" aria-hidden="true" />
          How streaks work
        </button>
        <AnimatePresence initial={false}>
          {showCalendarPreview && (
            <motion.ul
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
              className="overflow-hidden text-[14px] text-ink leading-relaxed list-disc pl-5 space-y-1"
            >
              <li>Claim once a day. Each claim adds one day to your streak.</li>
              <li>Come back within 48 hours to keep it. After that it starts again at day 1.</li>
              <li>Day 7 gives the biggest reward, then the week starts again.</li>
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
