import React, { useState, useEffect } from 'react';
import { CheckCircle2, Clock, Coins, Crown, Flame, Gem, Gift, Target, Zap, ArrowUpCircle, Lock } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { audio } from './AudioEngine';
import { hasForgePass, subscribeToEconomyUpdates, unlockForgePassWithCurrency, FORGE_PASS_CONFIG } from './EconomyManager';
import {
  buildMissions,
  claimMissionReward,
  getMissionStreak,
  msUntilUtcMidnight,
  updateMissionStreak,
  type Mission,
  type MissionTier,
} from './dailyMissions';
import { TabIndicator } from './ui/TabIndicator';

export { claimMissionReward } from './dailyMissions';
export type { Mission } from './dailyMissions';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const formatCountdown = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m`;
};

// Tier colours: daily missions sky, bonus coral, premium violet (see the colour tokens in index.css)
const TIER_STYLE: Record<MissionTier, { label: string; tile: string; chip: string; Icon: React.ComponentType<{ className?: string }> }> = {
  standard: { label: 'Daily', tile: 'bg-sky-soft text-sky-ink', chip: 'bg-sky-soft text-sky-ink', Icon: Target },
  bonus: { label: 'Bonus', tile: 'bg-coral-soft text-coral-ink', chip: 'bg-coral-soft text-coral-ink', Icon: Flame },
  premium: { label: 'Forge pass', tile: 'bg-violet-soft text-violet-ink', chip: 'bg-violet-soft text-violet-ink', Icon: Crown },
  event: { label: 'Event', tile: 'bg-mint-soft text-mint-ink', chip: 'bg-mint-soft text-mint-ink', Icon: Gem },
};

const RewardLabel = ({ mission }: { mission: Mission }) => {
  const { rewardType: t, rewardAmount: n } = mission;
  const Icon = t === 'coins' ? Coins : t === 'xp' ? ArrowUpCircle : t === 'powerup' ? Zap : t === 'chest' ? Gift : Gem;
  const text = t === 'coins' ? `${n} coins` : t === 'xp' ? `${n} XP` : t === 'powerup' ? `${n} hammer + ${n} gem` : `${n} gems`;
  return (
    <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-ink">
      <Icon className="w-4 h-4" aria-hidden="true" />
      {text}
    </span>
  );
};

export default function MissionsSystem() {
  const [missions, setMissions] = useState<Mission[]>(() => buildMissions());
  const [streak, setStreak] = useState(() => getMissionStreak());
  const [hasPass, setHasPass] = useState(() => hasForgePass());
  const [resetIn, setResetIn] = useState(() => msUntilUtcMidnight());
  const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');
  const [missionNotice, setMissionNotice] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => {
      setMissions(buildMissions());
      setStreak(getMissionStreak());
      setHasPass(hasForgePass());
    };
    const unsub = subscribeToEconomyUpdates(refresh);
    const timer = window.setInterval(() => {
      const left = msUntilUtcMidnight();
      setResetIn(left);
      if (left < 60_000) refresh();
    }, 30_000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  const displayedMissions =
    activeTab === 'weekly' ? missions.filter(m => m.tier === 'bonus' || m.tier === 'premium') : missions.filter(m => m.tier === 'standard');
  const dailyClaimed = missions.filter(m => m.tier === 'standard' && m.claimed).length;

  const handleClaim = (mission: Mission) => {
    if (mission.needsPass && !hasPass) {
      setMissionNotice(`This mission needs the Forge pass (${FORGE_PASS_CONFIG.costCoins.toLocaleString()} coins or ${FORGE_PASS_CONFIG.costGems} gems).`);
      return;
    }
    if (!claimMissionReward(mission)) return;
    audio.playReward();
    setStreak(updateMissionStreak());
    setMissions(buildMissions());
    setMissionNotice(null);
  };

  const handleUnlockPass = () => {
    audio.playTap();
    const res = unlockForgePassWithCurrency('coins');
    if (res.success) {
      audio.playReward();
      setHasPass(true);
      setMissionNotice('Forge pass unlocked. The Full set mission can now be claimed.');
    } else {
      setMissionNotice(`The Forge pass costs ${FORGE_PASS_CONFIG.costCoins.toLocaleString()} coins, or ${FORGE_PASS_CONFIG.costGems} gems on the Forge pass screen.`);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-surface">
      {/* Summary */}
      <div className="px-4 py-4 border-b border-line shrink-0 grid grid-cols-2 gap-3">
        <div className="bg-sky-soft rounded-card p-3">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-sky-ink">
            <Clock className="w-4 h-4" aria-hidden="true" /> New in
          </p>
          <p className="font-display text-xl font-black text-ink tabular-nums mt-0.5">{formatCountdown(resetIn)}</p>
        </div>
        <div className="bg-coral-soft rounded-card p-3">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-coral-ink">
            <Flame className="w-4 h-4" aria-hidden="true" /> Mission streak
          </p>
          <p className="font-display text-xl font-black text-ink tabular-nums mt-0.5">
            {streak} {streak === 1 ? 'day' : 'days'}
          </p>
        </div>
        <p className="col-span-2 text-[13px] text-ink-muted">
          Progress counts when a game ends. Claim all 3 daily missions to grow your streak. Today: {dailyClaimed} of 3 claimed.
        </p>
      </div>

      {/* Tabs */}
      <div className="px-4 py-3 border-b border-line shrink-0 bg-surface z-20 sticky top-0">
        <div className="nx-tabbar">
          <TabIndicator />
          <button type="button" aria-pressed={activeTab === 'daily'} onClick={() => { audio.playMenuHover(); setActiveTab('daily'); }} className="nx-tab">
            Daily
          </button>
          <button type="button" aria-pressed={activeTab === 'weekly'} onClick={() => { audio.playMenuHover(); setActiveTab('weekly'); }} className="nx-tab">
            Bonus
          </button>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 p-4 space-y-3 pb-8">
        {missionNotice && (
          <div role="status" className="p-3 rounded-btn bg-accent-soft border border-line text-ink text-[14px] font-semibold text-center">
            {missionNotice}
          </div>
        )}

        {displayedMissions.map(mission => {
          const tier = TIER_STYLE[mission.tier];
          const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
          const locked = Boolean(mission.needsPass && !hasPass);
          return (
            <div
              key={mission.id}
              className={cn(
                'bg-surface rounded-card border p-4 flex flex-col gap-3',
                mission.completed && !mission.claimed ? 'border-ink border-[1.5px]' : 'border-line',
                mission.claimed && 'opacity-60'
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn('w-11 h-11 rounded-btn flex items-center justify-center shrink-0', mission.claimed ? 'bg-surface-soft text-ink-muted' : tier.tile)}>
                  {mission.claimed ? <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> : <tier.Icon className="w-5 h-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-[16px] font-bold text-ink leading-tight">{mission.title}</h3>
                    <span className={cn('text-[13px] font-semibold px-2 leading-[20px] rounded-full', tier.chip)}>{tier.label}</span>
                  </div>
                  <p className="text-[14px] text-ink-muted mt-0.5 leading-snug">{mission.description}</p>
                </div>
              </div>

              {!mission.claimed && (
                <div>
                  <div className="flex justify-between text-[13px] font-semibold mb-1">
                    <span className={mission.completed ? 'text-success' : 'text-ink-muted'}>{mission.completed ? 'Done' : 'Progress'}</span>
                    <span className="tabular-nums text-ink">
                      {mission.progress} / {mission.target}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full bg-line rounded-full overflow-hidden"
                    role="progressbar"
                    aria-label={`${mission.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={mission.target}
                    aria-valuenow={mission.progress}
                  >
                    <div className={cn('h-full rounded-full transition-[width] duration-(--nx-reveal)', mission.completed ? 'bg-success' : 'bg-ink')} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <RewardLabel mission={mission} />
                {mission.claimed ? (
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink-muted">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Claimed
                  </span>
                ) : mission.completed ? (
                  <button
                    type="button"
                    onClick={() => handleClaim(mission)}
                    className={cn(
                      'min-h-[44px] px-5 rounded-btn font-display font-bold text-[15px] transition-colors inline-flex items-center gap-1.5',
                      locked ? 'bg-surface border-[1.5px] border-ink text-ink hover:bg-accent-soft' : 'bg-ink text-on-ink hover:bg-ink/85'
                    )}
                  >
                    {locked && <Lock className="w-4 h-4" aria-hidden="true" />}
                    {locked ? 'Needs pass' : 'Claim'}
                  </button>
                ) : (
                  <span className="text-[13px] font-semibold text-ink-muted">Keep playing</span>
                )}
              </div>
            </div>
          );
        })}

        {activeTab === 'weekly' && !hasPass && (
          <div className="mt-4 rounded-card p-4 bg-violet-soft flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1">
              <h4 className="font-display text-[16px] font-bold text-ink">Forge pass</h4>
              <p className="text-[14px] text-ink mt-0.5">Adds the Full set mission (10 gems a day) for good.</p>
            </div>
            <button
              type="button"
              onClick={handleUnlockPass}
              className="min-h-[44px] px-5 rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] hover:bg-ink/85 transition-colors"
            >
              Unlock for {FORGE_PASS_CONFIG.costCoins.toLocaleString()} coins
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
