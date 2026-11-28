import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Medal, Shield, Star, Crown, Zap, 
  CheckCircle2, Lock, Flame, Sparkles, Coins, Users,
  Heart, Hexagon, PackageOpen, LayoutGrid, Award, Diamond,
  Search, Flag, Target, Crosshair, ArrowUpCircle, Dna, Image
} from 'lucide-react';
import { audio } from './AudioEngine';
import { addCoins, addGems, addXp, addPowerUp, claimIdempotentReward, isCampaignStageCompleted } from './EconomyManager';
import { getLifetimeStats } from './lifetimeStats';
import { ALL_THEMES } from './ThemesSystem';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type AchievementCategory = 'score' | 'combo' | 'skill' | 'progression' | 'collection' | 'event' | 'social' | 'secret';
type AchievementTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';
type AchievementState = 'locked' | 'unlocked' | 'claimed';

interface Reward {
    type: 'coins' | 'badge' | 'shard' | 'title' | 'xp' | 'frame' | 'theme' | 'dna';
    amount: number;
    name?: string;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  state: AchievementState;
  category: AchievementCategory;
  tier: AchievementTier;
  points: number;
  reward?: Reward;
  isSecret?: boolean;
  icon: any;
  color: string;
}

// Every achievement measures something the game really records on this device.
type Metric = 'bestScore' | 'bestCombo' | 'lines' | 'games' | 'longestGame' | 'campaign' | 'level' | 'themes';

const INITIAL_ACHIEVEMENTS: (Achievement & { metric: Metric })[] = [
    // Score (best score in any mode)
    { id: 'sc1', metric: 'bestScore', title: '1K club', description: 'Score 1,000 in one game.', progress: 0, target: 1000, state: 'locked', category: 'score', tier: 'Bronze', points: 10, reward: { type: 'coins', amount: 50 }, icon: Target, color: 'text-ink' },
    { id: 'sc2', metric: 'bestScore', title: 'Ten grand', description: 'Score 10,000 in one game.', progress: 0, target: 10000, state: 'locked', category: 'score', tier: 'Silver', points: 50, reward: { type: 'xp', amount: 500 }, icon: Target, color: 'text-ink' },
    { id: 'sc3', metric: 'bestScore', title: 'Fifty thousand', description: 'Score 50,000 in one game.', progress: 0, target: 50000, state: 'locked', category: 'score', tier: 'Diamond', points: 500, reward: { type: 'title', amount: 1, name: 'High scorer' }, icon: Crown, color: 'text-ink' },

    // Combo (best combo in one game)
    { id: 'cb1', metric: 'bestCombo', title: 'Momentum', description: 'Reach a ×5 combo.', progress: 0, target: 5, state: 'locked', category: 'combo', tier: 'Silver', points: 20, reward: { type: 'badge', amount: 1, name: 'Streak' }, icon: Flame, color: 'text-ink' },
    { id: 'cb2', metric: 'bestCombo', title: 'Combo king', description: 'Reach a ×12 combo.', progress: 0, target: 12, state: 'locked', category: 'combo', tier: 'Gold', points: 100, reward: { type: 'badge', amount: 1, name: 'Combo king' }, icon: Flame, color: 'text-ink' },

    // Skill
    { id: 'sk1', metric: 'lines', title: 'Line legend', description: 'Clear 1,000 lines in total.', progress: 0, target: 1000, state: 'locked', category: 'skill', tier: 'Gold', points: 150, reward: { type: 'frame', amount: 1, name: 'Legend frame' }, icon: Medal, color: 'text-ink' },
    { id: 'sk2', metric: 'lines', title: 'Getting started', description: 'Clear 50 lines in total.', progress: 0, target: 50, state: 'locked', category: 'skill', tier: 'Bronze', points: 10, reward: { type: 'coins', amount: 100 }, icon: Medal, color: 'text-ink' },
    { id: 'sk3', metric: 'longestGame', title: 'Survivor', description: 'Keep one game going for 10 minutes.', progress: 0, target: 10, state: 'locked', category: 'skill', tier: 'Silver', points: 50, reward: { type: 'coins', amount: 500 }, icon: Heart, color: 'text-ink' },

    // Progression
    { id: 'pr1', metric: 'campaign', title: 'Campaign hero', description: 'Clear all 50 campaign stages.', progress: 0, target: 50, state: 'locked', category: 'progression', tier: 'Gold', points: 200, reward: { type: 'xp', amount: 1000 }, icon: ArrowUpCircle, color: 'text-ink' },
    { id: 'pr2', metric: 'level', title: 'Level 25', description: 'Reach player level 25.', progress: 0, target: 25, state: 'locked', category: 'progression', tier: 'Gold', points: 200, reward: { type: 'shard', amount: 5 }, icon: ArrowUpCircle, color: 'text-ink' },
    { id: 'pr3', metric: 'games', title: 'Regular', description: 'Finish 50 games.', progress: 0, target: 50, state: 'locked', category: 'progression', tier: 'Silver', points: 50, reward: { type: 'coins', amount: 300 }, icon: Star, color: 'text-ink' },

    // Collection
    { id: 'cl1', metric: 'themes', title: 'Decorator', description: `Own all ${ALL_THEMES.length} block themes.`, progress: 0, target: ALL_THEMES.length, state: 'locked', category: 'collection', tier: 'Gold', points: 100, reward: { type: 'theme', amount: 1, name: 'Surprise theme' }, icon: Image, color: 'text-ink' },
];

const ACHIEVEMENT_ICON_MAP: Record<string, any> = Object.fromEntries(
  INITIAL_ACHIEVEMENTS.map((a) => [a.id, a.icon])
);

function readMetrics(storage: Storage | null): Record<Metric, number> {
  const stats = getLifetimeStats(storage);
  const int = (k: string) => {
    try {
      const v = parseInt(storage?.getItem(k) || '0', 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch {
      return 0;
    }
  };
  let campaign = 0;
  for (let st = 1; st <= 50; st++) if (isCampaignStageCompleted(st, storage)) campaign++;
  const owned = new Set(ALL_THEMES.filter(t => t.isOwned).map(t => t.id));
  try {
    for (let i = 0; i < (storage?.length ?? 0); i++) {
      const k = storage!.key(i);
      if (k && k.startsWith('nx_theme_owned_theme_') && storage!.getItem(k) === 'true') owned.add(k.slice('nx_theme_owned_'.length));
    }
  } catch {
    /* storage blocked */
  }
  return {
    bestScore: int('nx_best_score'),
    bestCombo: stats.bestCombo,
    lines: stats.linesCleared,
    games: stats.gamesPlayed,
    longestGame: Math.floor(stats.longestGame / 60),
    campaign,
    level: Math.max(1, int('nx_level')),
    themes: owned.size,
  };
}

export function rehydrateAchievements(
  raw: string | null,
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null
): Achievement[] {
  // Claimed state comes from the reward marker (or an older save that says claimed);
  // progress always comes from real stats.
  let savedClaimed = new Set<string>();
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) savedClaimed = new Set(parsed.filter((i: any) => i && i.state === 'claimed' && typeof i.id === 'string').map((i: any) => i.id));
  } catch {
    /* corrupt save: ignore */
  }
  const metrics = readMetrics(storage);
  return INITIAL_ACHIEVEMENTS.map(({ metric, ...base }) => {
    const value = metrics[metric];
    let claimed = savedClaimed.has(base.id);
    try {
      if (storage?.getItem(`nx_claimed_reward_achievement_${base.id}`) === 'true') claimed = true;
    } catch {}
    const state: AchievementState = claimed ? 'claimed' : value >= base.target ? 'unlocked' : 'locked';
    return { ...base, progress: Math.min(base.target, value), state, icon: ACHIEVEMENT_ICON_MAP[base.id] || Trophy };
  });
}

export function grantAchievementReward(achId: string, reward?: Reward): boolean {
  const claimKey = `achievement_${achId}`;
  if (!reward) {
    const res = claimIdempotentReward(claimKey, 'xp', 50);
    return res.claimed || res.reason === 'Reward already claimed';
  }
  if (reward.type === 'coins') {
    const res = claimIdempotentReward(claimKey, 'coins', reward.amount);
    return res.claimed || res.reason === 'Reward already claimed';
  } else if (reward.type === 'shard') {
    const res = claimIdempotentReward(claimKey, 'gems', reward.amount);
    return res.claimed || res.reason === 'Reward already claimed';
  } else if (reward.type === 'xp') {
    const res = claimIdempotentReward(claimKey, 'xp', reward.amount);
    return res.claimed || res.reason === 'Reward already claimed';
  } else if (reward.type === 'dna') {
    const res = claimIdempotentReward(claimKey, 'coins', reward.amount);
    if (res.claimed) {
      addPowerUp('dna_surge', 1);
    }
    return res.claimed || res.reason === 'Reward already claimed';
  } else if (reward.type === 'badge' || reward.type === 'title' || reward.type === 'frame' || reward.type === 'theme') {
    const res = claimIdempotentReward(claimKey, 'xp', Math.max(50, reward.amount * 50));
    if (res.claimed) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(`nx_achievement_cosmetic_${achId}`, reward.name || reward.type);
          if (reward.type === 'theme') {
            localStorage.setItem('nx_theme_owned_theme_winter', 'true');
          }
        }
      } catch {}
    }
    return res.claimed || res.reason === 'Reward already claimed';
  }
  return true;
}

export default function AchievementsSystem() {
  const [activeCategory, setActiveCategory] = useState<AchievementCategory | 'all' | 'near'>('all');
  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    try {
      return rehydrateAchievements(localStorage.getItem('nx_achievements_data'));
    } catch {
      return INITIAL_ACHIEVEMENTS;
    }
  });
  
  useEffect(() => {
    try {
      const serializable = achievements.map(({ icon, ...rest }) => rest);
      localStorage.setItem('nx_achievements_data', JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [achievements]);

  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Stats
  const unlockedCount = achievements.filter(a => a.state !== 'locked').length;
  const totalCount = achievements.length;
  const completionPct = Math.round((unlockedCount / totalCount) * 100);

  // Prestige Calculation
  const totalPrestigePoints = achievements
      .filter(a => a.state !== 'locked')
      .reduce((acc, a) => acc + a.points, 0);

  const getPrestigeTitle = (points: number) => {
      if (points >= 50000) return { title: 'Legend Status', color: 'text-ink', blur: 'bg-surface-soft' };
      if (points >= 10000) return { title: 'Elite Grinder', color: 'text-ink', blur: 'bg-surface-soft' };
      if (points >= 1000) return { title: 'Bronze Collector', color: 'text-ink', blur: 'bg-accent-soft' };
      return { title: 'Rookie', color: 'text-ink-muted', blur: 'bg-surface-soft' };
  };

  const prestigeInfo = getPrestigeTitle(totalPrestigePoints);


  const getTierColor = (tier: AchievementTier) => {
      switch(tier) {
          case 'Bronze': return 'text-ink bg-accent-soft border-line';
          case 'Silver': return 'text-ink bg-surface-soft border-line-strong';
          case 'Gold': return 'text-ink bg-accent-soft border-line';
          case 'Platinum': return 'text-ink bg-surface-soft border-line';
          case 'Diamond': return 'text-ink bg-surface-soft border-line';
      }
  };

  const displayedAchievements = useMemo(() => {
      let filtered = achievements;

      if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          filtered = filtered.filter(a => 
              a.title.toLowerCase().includes(q) || 
              (!a.isSecret && a.description.toLowerCase().includes(q))
          );
      } else {
          if (activeCategory === 'near') {
              filtered = filtered.filter(a => a.state === 'locked' && (a.progress / a.target) >= 0.9);
          } else if (activeCategory !== 'all') {
              filtered = filtered.filter(a => a.category === activeCategory);
          }
      }

      // Sort: Unlocked first, then near completion, then remaining
      return filtered.sort((a, b) => {
          if (a.state === 'unlocked' && b.state !== 'unlocked') return -1;
          if (b.state === 'unlocked' && a.state !== 'unlocked') return 1;
          
          const aProg = a.progress / a.target;
          const bProg = b.progress / b.target;
          return bProg - aProg;
      });
  }, [achievements, activeCategory, searchQuery]);

  const grantReward = (achId: string, reward?: Reward): boolean => grantAchievementReward(achId, reward);

  const handleClaim = (id: string) => {
      const ach = achievements.find(a => a.id === id);
      if (!ach || ach.state !== 'unlocked' || claimingId === id) return;

      if (!grantReward(ach.id, ach.reward)) return;
      audio.playAchievementUnlock();
      setClaimingId(id);
      setAchievements(prev => prev.map(a => 
          a.id === id ? { ...a, state: 'claimed', isSecret: false } : a
      ));
      
      setTimeout(() => {
          setClaimingId(null);
      }, 800);
  };

  const handleClaimAll = () => {
      const claimable = achievements.filter(a => a.state === 'unlocked');
      if (claimable.length === 0) return;
      
      const succeededIds = new Set<string>();
      claimable.forEach(ach => {
          if (grantReward(ach.id, ach.reward)) {
              succeededIds.add(ach.id);
          }
      });
      if (succeededIds.size === 0) return;
      audio.playAchievementUnlock();
      
      setAchievements(prev => prev.map(a => {
          if (succeededIds.has(a.id)) {
              return { ...a, state: 'claimed', isSecret: false };
          }
          return a;
      }));
  };

  return (
    <div className="flex flex-col h-full w-full bg-surface text-ink overflow-hidden">
      {/* Header Profile Area */}
      <div className="relative px-4 py-6 border-b border-line shrink-0 overflow-hidden bg-surface">
         <div className={cn("absolute top-0 right-0 w-64 h-64 hidden rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2", prestigeInfo.blur)} />
         
         <div className="flex gap-4 relative z-10">
             {/* Profile Badge Showcase */}
             <div className="w-20 h-20 sm:w-24 sm:h-24 bg-surface rounded-2xl border-2 border-line flex items-center justify-center p-2 shrink-0 relative group cursor-pointer hover:border-ink transition-colors">
                 <div className="absolute inset-0 bg-surface-soft rounded-2xl" />
                 <div className="w-full h-full border border-line rounded-xl bg-surface flex items-center justify-center relative">
                     <Medal className="w-8 h-8 sm:w-10 sm:h-10 text-ink" />
                     <div className="absolute -bottom-3 bg-surface py-0.5 px-2 rounded font-black max-w-[120%] truncate">
                         <span className={cn("text-[13px]", prestigeInfo.color)}>
                             {prestigeInfo.title}
                         </span>
                     </div>
                 </div>
             </div>

             <div className="flex-1 min-w-0 flex flex-col justify-center">
                 <h2 className="font-display text-xl sm:text-2xl font-black flex items-center gap-2 leading-tight">
                     <Award className="w-5 h-5 sm:w-6 sm:h-6 text-ink shrink-0" aria-hidden="true" />
                     Achievements
                 </h2>

                 <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-2 text-[13px]">
                     <span className="font-semibold text-ink-muted">Done <span className="font-black text-ink tabular-nums">{completionPct}%</span></span>
                     <span className="font-semibold text-ink-muted flex items-center gap-1">
                         <Hexagon className="w-3.5 h-3.5 text-ink" aria-hidden="true" /> Prestige <span className="font-black text-ink tabular-nums">{totalPrestigePoints.toLocaleString()}</span>
                     </span>
                 </div>
                 
                 <div className="w-full h-2 bg-line rounded-full overflow-hidden mt-2">
                     <div 
                        className="h-full bg-ink transition-all duration-1000"
                        style={{ width: `${completionPct}%` }}
                     />
                 </div>
             </div>
         </div>
      </div>

      {/* Tools Bar */}
      <div className="px-4 py-3 bg-surface border-b border-line shrink-0 flex flex-col gap-3 relative z-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-64 max-w-full">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                  <input 
                      type="text"
                      placeholder="Search achievements"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search achievements"
                      className="w-full min-h-[44px] bg-surface border border-line-strong rounded-xl pl-9 pr-3 text-[14px] text-ink focus:outline-none focus:border-ink transition-colors"
                  />
              </div>
              
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {achievements.some(a => a.state === 'unlocked') && (
                      <button 
                          onClick={handleClaimAll}
                          type="button"
                          className="min-h-[44px] px-4 bg-ink hover:bg-[#2a2a2a] text-white font-display font-bold text-[15px] rounded-xl transition-colors flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-center"
                      >
                          <Sparkles className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                          Claim all rewards
                      </button>
                  )}
              </div>
          </div>
          
          <div className="nx-tabbar w-full pb-1">
              {[
                  { id: 'all', label: 'All' },
                  { id: 'near', label: 'Almost done' },
                  { id: 'score', label: 'Score' },
                  { id: 'combo', label: 'Combo' },
                  { id: 'skill', label: 'Skill' },
                  { id: 'progression', label: 'Progress' },
                  { id: 'collection', label: 'Collection' },
              ].map(cat => (
              <button
                  key={cat.id}
                  type="button"
                  aria-pressed={activeCategory === cat.id}
                  ref={activeCategory === cat.id ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) : undefined}
                  onClick={() => { audio.playMenuHover(); setActiveCategory(cat.id as any); }}
                  className="nx-tab relative"
              >
                  {cat.label}
                  {cat.id !== 'all' && cat.id !== 'near' && achievements.some(a => a.category === cat.id && a.state === 'unlocked') && (
                      <div className="absolute top-0 right-0 w-2 h-2 bg-danger rounded-full -mt-0.5 -mr-0.5 border border-line" />
                  )}
              </button>
          ))}
          </div>
      </div>

      {/* Achievement List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 pb-8">
          <AnimatePresence mode="popLayout">
              {displayedAchievements.map((ach, idx) => {
                  const Icon = ach.icon || Trophy;
                  const isLocked = ach.state === 'locked';
                  const isUnlocked = ach.state === 'unlocked';
                  const isClaimed = ach.state === 'claimed';
                  const isClaiming = claimingId === ach.id;
                  const isSecretAndLocked = ach.isSecret && isLocked;
                  
                  const progressPct = Math.min(100, Math.max(0, (ach.progress / ach.target) * 100));

                  return (
                      <motion.div 
                          key={ach.id}
                          layout
                          initial={{ opacity: 0, y: 10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                          className={cn(
                              "relative overflow-hidden rounded-2xl border p-3 sm:p-4 transition-all flex flex-col sm:flex-row gap-3 sm:gap-4",
                              isClaimed ? "bg-surface-soft border-line hover:bg-surface-soft" :
                              isUnlocked ? "border-ink bg-surface-soft" :
                              "bg-surface border-line hover:border-line-strong hover:bg-surface"
                          )}
                      >
                          {/* Claiming Forcefield */}
                          <AnimatePresence>
                              {isClaiming && (
                                  <motion.div 
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      className="absolute inset-0 z-20 bg-surface-soft flex items-center justify-center"
                                  >
                                      <div className="w-full h-full -translate-x-full animate-[slide_1s]" />
                                  </motion.div>
                              )}
                          </AnimatePresence>

                          {/* Left Block: Icon & Tier */}
                          <div className="flex sm:flex-col items-center sm:w-20 shrink-0 gap-3 sm:gap-1.5">
                              <div className={cn(
                                  "w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex flex-col items-center justify-center border relative z-10 overflow-hidden transition-transform hover:scale-105",
                                  isClaimed ? "bg-surface-soft border-line grayscale-[50%]" :
                                  isUnlocked ? "border-line bg-surface-soft" :
                                  "border-line bg-surface"
                              )}>
                                  {isUnlocked && (
                                      <div className="absolute inset-0 -translate-x-full" />
                                  )}
                                  {isSecretAndLocked ? (
                                      <Lock className="w-6 h-6 text-ink-muted" />
                                  ) : (
                                      <>
                                          <Icon className={cn("w-6 h-6 sm:w-8 sm:h-8", isLocked ? "text-ink-muted" : ach.color, isUnlocked && "")} />
                                      </>
                                  )}
                              </div>
                              <div className="flex flex-col sm:items-center">
                                  <span className={cn("text-[13px] font-black px-1.5 py-0.5 rounded border", getTierColor(ach.tier), isClaimed && "grayscale-[30%]")}>
                                      {ach.tier}
                                  </span>
                                  <div className="flex flex-col sm:items-center mt-0.5">
                                      <span className="text-[13px] text-ink-muted font-bold leading-none">+{ach.points} <span className="text-[13px]">Pts</span></span>
                                  </div>
                              </div>
                          </div>

                          {/* Info Area */}
                          <div className="flex-1 min-w-0 flex flex-col justify-center py-1 relative z-10 w-full">
                              <h3 className={cn(
                                  "font-black text-sm sm:text-base mb-1 truncate tracking-wide",
                                  isUnlocked ? "text-ink" : 
                                  isSecretAndLocked ? "text-ink-muted" : "text-ink"
                              )}>
                                  {isSecretAndLocked ? "Secret Achievement" : ach.title}
                              </h3>
                              
                              <p className={cn(
                                  "text-[13px] sm:text-xs mb-3 leading-snug break-words pr-2",
                                  isSecretAndLocked ? "text-ink-muted" : "text-ink-muted font-medium"
                              )}>
                                  {isSecretAndLocked ? "Keep playing to discover how to unlock this hidden milestone." : ach.description}
                              </p>

                              {/* Progress or Status */}
                              {isClaimed ? (
                                  <div className="flex items-center gap-1.5 text-[13px] font-black text-success">
                                      <CheckCircle2 className="w-4 h-4" /> 
                                      Goal Completed
                                  </div>
                              ) : (
                                  <div className="space-y-1.5 max-w-full sm:max-w-[240px]">
                                      <div className="flex justify-between text-[13px] font-bold tabular-nums text-ink-muted">
                                          <span>{isUnlocked ? "Goal Reached" : "Progress"}</span>
                                          <span className={cn(isUnlocked ? "text-ink" : "text-ink")}>
                                              {ach.progress.toLocaleString()} / {ach.target.toLocaleString()}
                                          </span>
                                      </div>
                                      <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-line">
                                          <div 
                                              className={cn(
                                                  "h-full rounded-full transition-all duration-1000",
                                                  isUnlocked ? "bg-ink" : 
                                                  progressPct >= 90 ? "bg-accent" :
                                                  "bg-surface-soft"
                                              )}
                                              style={{ width: `${progressPct}%` }}
                                          />
                                      </div>
                                      {progressPct >= 90 && !isUnlocked && (
                                         <p className="text-[13px] text-ink font-black">Almost there</p>
                                      )}
                                  </div>
                              )}
                          </div>

                          {/* Reward Area */}
                          {!isClaimed && (
                              <div className="w-full sm:w-28 shrink-0 flex flex-row sm:flex-col justify-end sm:justify-center items-center gap-3 relative z-10 border-t sm:border-t-0 sm:border-l border-line pt-3 sm:pt-0 sm:pl-4 mt-2 sm:mt-0">
                                  {ach.reward && !isSecretAndLocked && (
                                      <div className="flex flex-row sm:flex-col items-center gap-2 sm:gap-1 bg-surface-soft px-3 sm:px-2 py-1.5 sm:py-2 rounded-xl border border-line w-auto sm:w-full">
                                          <div className="flex items-center justify-center shrink-0">
                                              {ach.reward.type === 'coins' && <Coins className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'shard' && <Diamond className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'badge' && <Shield className="w-4 h-4 text-success" />}
                                              {ach.reward.type === 'title' && <Crown className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'xp' && <ArrowUpCircle className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'frame' && <LayoutGrid className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'theme' && <Image className="w-4 h-4 text-ink" />}
                                              {ach.reward.type === 'dna' && <Dna className="w-4 h-4 text-success" />}
                                          </div>
                                          
                                          <span className="text-[13px] font-bold truncate w-full text-center text-ink">
                                              {['coins', 'shard', 'xp', 'dna'].includes(ach.reward.type) ? `+${ach.reward.amount}` : ach.reward.name}
                                          </span>
                                      </div>
                                  )}
                                  
                                  {isUnlocked ? (
                                      <button 
                                          onClick={() => handleClaim(ach.id)}
                                          className="w-auto sm:w-full px-6 sm:px-0 py-2 sm:py-2.5 bg-ink hover:bg-ink text-white text-[13px] font-black rounded-xl transition-all active:scale-95 transform hover:-translate-y-0.5 hover:text-ink hover:text-white"
                                      >
                                          Claim
                                      </button>
                                  ) : (
                                       <div className="w-auto sm:w-full px-6 sm:px-0 py-2 text-center text-[13px] font-bold text-ink-muted border border-line rounded-xl bg-surface-soft">
                                           Locked
                                       </div>
                                  )}
                              </div>
                          )}
                      </motion.div>
                  );
              })}

              {displayedAchievements.length === 0 && (
                  <motion.div 
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className="flex flex-col items-center justify-center p-10 mt-8 text-center space-y-4 text-ink-muted bg-surface rounded-3xl border border-line"
                  >
                      <Medal className="w-12 h-12 mb-2 opacity-30" />
                      <h3 className="text-lg font-black text-ink-muted">No Achievements Found</h3>
                      <p className="text-sm max-w-sm">Keep playing or change your category filter to discover more objectives.</p>
                  </motion.div>
              )}
          </AnimatePresence>
      </div>
    </div>
  );
}

