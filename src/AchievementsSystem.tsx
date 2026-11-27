import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Medal, Shield, Star, Crown, Zap, 
  CheckCircle2, Lock, Flame, Sparkles, Coins, Users,
  Heart, Hexagon, PackageOpen, LayoutGrid, Award, Diamond,
  Search, Flag, Target, Crosshair, ArrowUpCircle, Dna, Image
} from 'lucide-react';
import { audio } from './AudioEngine';
import { addCoins, addGems, addXp, addPowerUp, claimIdempotentReward } from './EconomyManager';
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

const INITIAL_ACHIEVEMENTS: Achievement[] = [
    // Score
    { id: 'sc1', title: '1K Club', description: 'Reach 1,000 score.', progress: 1000, target: 1000, state: 'claimed', category: 'score', tier: 'Bronze', points: 10, reward: { type: 'coins', amount: 50 }, icon: Target, color: 'text-amber-600' },
    { id: 'sc2', title: 'Ten Grand', description: 'Reach 10,000 score.', progress: 5400, target: 10000, state: 'locked', category: 'score', tier: 'Silver', points: 50, reward: { type: 'xp', amount: 500 }, icon: Target, color: 'text-slate-300' },
    { id: 'sc3', title: 'Million Master', description: 'Reach 1,000,000 score.', progress: 5400, target: 1000000, state: 'locked', category: 'score', tier: 'Diamond', points: 1000, reward: { type: 'title', amount: 1, name: 'Million Master' }, icon: Target, color: 'text-cyan-300' },
    
    // Combo
    { id: 'cb1', title: 'Momentum', description: 'Achieve a 10 combo streak.', progress: 10, target: 10, state: 'unlocked', category: 'combo', tier: 'Silver', points: 20, reward: { type: 'badge', amount: 1, name: 'Streak' }, icon: Flame, color: 'text-slate-300' },
    { id: 'cb2', title: 'Combo Emperor', description: 'Achieve a 25 combo streak.', progress: 12, target: 25, state: 'locked', category: 'combo', tier: 'Gold', points: 100, reward: { type: 'badge', amount: 1, name: 'Emperor' }, icon: Flame, color: 'text-yellow-400' },
    
    // Skill
    { id: 'sk1', title: 'Flawless Victory', description: 'Win with no undo.', progress: 0, target: 1, state: 'locked', category: 'skill', tier: 'Gold', points: 150, reward: { type: 'frame', amount: 1, name: 'Flawless Frame' }, icon: Crosshair, color: 'text-yellow-400' },
    { id: 'sk2', title: 'Clean Slate', description: 'Perfect board clear.', progress: 0, target: 1, state: 'locked', category: 'skill', tier: 'Platinum', points: 300, reward: { type: 'title', amount: 1, name: 'Perfectionist' }, icon: Zap, color: 'text-fuchsia-400' },
    { id: 'sk3', title: 'Survivor', description: 'Survive 10 minutes.', progress: 6, target: 10, state: 'locked', category: 'skill', tier: 'Silver', points: 50, reward: { type: 'coins', amount: 500 }, icon: Heart, color: 'text-slate-300' },

    // Progression
    { id: 'pr1', title: 'Journey Begins', description: 'Complete 100 levels.', progress: 95, target: 100, state: 'locked', category: 'progression', tier: 'Silver', points: 100, reward: { type: 'xp', amount: 1000 }, icon: ArrowUpCircle, color: 'text-slate-300' },
    { id: 'pr2', title: 'Level 50', description: 'Reach Player Level 50.', progress: 24, target: 50, state: 'locked', category: 'progression', tier: 'Gold', points: 200, reward: { type: 'shard', amount: 5 }, icon: ArrowUpCircle, color: 'text-yellow-400' },

    // Collection
    { id: 'cl1', title: 'Decorator', description: 'Unlock 10 themes.', progress: 3, target: 10, state: 'locked', category: 'collection', tier: 'Gold', points: 100, reward: { type: 'theme', amount: 1, name: 'Surprise Theme' }, icon: PackageOpen, color: 'text-yellow-400' },
    { id: 'cl2', title: 'Biologist', description: 'Discover 25 DNA blocks.', progress: 25, target: 25, state: 'unlocked', category: 'collection', tier: 'Platinum', points: 250, reward: { type: 'dna', amount: 100 }, icon: Dna, color: 'text-fuchsia-400' },

    // Event
    { id: 'ev1', title: 'Participant', description: 'Join your first event.', progress: 1, target: 1, state: 'claimed', category: 'event', tier: 'Bronze', points: 10, reward: { type: 'coins', amount: 100 }, icon: Flag, color: 'text-amber-600' },
    { id: 'ev2', title: 'Champion', description: 'Win a seasonal tournament.', progress: 0, target: 1, state: 'locked', category: 'event', tier: 'Diamond', points: 1000, reward: { type: 'title', amount: 1, name: 'Champion' }, icon: Trophy, color: 'text-cyan-300' },

    // Social
    { id: 'so1', title: 'Social Butterfly', description: 'Add your first friend.', progress: 1, target: 1, state: 'claimed', category: 'social', tier: 'Bronze', points: 10, reward: { type: 'coins', amount: 100 }, icon: Users, color: 'text-amber-600' },
    { id: 'so2', title: 'Rivalry', description: 'Beat a rival score.', progress: 0, target: 1, state: 'locked', category: 'social', tier: 'Silver', points: 50, reward: { type: 'badge', amount: 1, name: 'Rival Slayer' }, icon: Medal, color: 'text-slate-300' },

    // Secret
    { id: 'sec1', title: 'Living dangerously', description: 'Survive with one cell left.', progress: 0, target: 1, state: 'locked', category: 'secret', tier: 'Gold', points: 250, isSecret: true, icon: Heart, color: 'text-yellow-400' },
    { id: 'sec2', title: 'Night Owl', description: 'Play exactly at midnight.', progress: 1, target: 1, state: 'unlocked', category: 'secret', tier: 'Platinum', points: 500, isSecret: false, reward: { type: 'title', amount: 1, name: 'Night Owl' }, icon: Sparkles, color: 'text-fuchsia-400' },
];

const ACHIEVEMENT_ICON_MAP: Record<string, any> = Object.fromEntries(
  INITIAL_ACHIEVEMENTS.map((a) => [a.id, a.icon])
);

export function rehydrateAchievements(
  raw: string | null,
  storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null
): Achievement[] {
  const reconcileClaimMarker = (ach: Achievement): Achievement => {
    try {
      if (storage && storage.getItem(`nx_claimed_reward_achievement_${ach.id}`) === 'true') {
        return { ...ach, state: 'claimed', isSecret: false };
      }
    } catch {}
    return ach;
  };

  if (!raw) return INITIAL_ACHIEVEMENTS.map(reconcileClaimMarker);
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_ACHIEVEMENTS.map(reconcileClaimMarker);
    const savedById = new Map<string, any>();
    for (const item of parsed) {
      if (item && typeof item.id === 'string') {
        savedById.set(item.id, item);
      }
    }
    return INITIAL_ACHIEVEMENTS.map((base) => {
      const saved = savedById.get(base.id);
      if (!saved) return reconcileClaimMarker(base);
      const validState: AchievementState =
        saved.state === 'locked' || saved.state === 'unlocked' || saved.state === 'claimed'
          ? saved.state
          : base.state;
      return reconcileClaimMarker({
        ...base,
        progress: typeof saved.progress === 'number' && Number.isFinite(saved.progress) ? saved.progress : base.progress,
        state: validState,
        isSecret: typeof saved.isSecret === 'boolean' ? saved.isSecret : base.isSecret,
        icon: ACHIEVEMENT_ICON_MAP[base.id] || Trophy,
      });
    });
  } catch {
    return INITIAL_ACHIEVEMENTS.map(reconcileClaimMarker);
  }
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
      if (points >= 50000) return { title: 'Legend Status', color: 'text-cyan-300', blur: 'bg-cyan-500/20' };
      if (points >= 10000) return { title: 'Elite Grinder', color: 'text-fuchsia-400', blur: 'bg-fuchsia-500/20' };
      if (points >= 1000) return { title: 'Bronze Collector', color: 'text-amber-600', blur: 'bg-amber-600/20' };
      return { title: 'Rookie', color: 'text-slate-400', blur: 'bg-slate-400/20' };
  };

  const prestigeInfo = getPrestigeTitle(totalPrestigePoints);

  const hiddenCount = achievements.filter(a => a.isSecret).length;

  const getTierColor = (tier: AchievementTier) => {
      switch(tier) {
          case 'Bronze': return 'text-amber-600 bg-amber-900/40 border-amber-600/30';
          case 'Silver': return 'text-slate-300 bg-slate-700/40 border-slate-400/30';
          case 'Gold': return 'text-yellow-400 bg-yellow-900/40 border-yellow-500/30';
          case 'Platinum': return 'text-fuchsia-400 bg-fuchsia-900/40 border-fuchsia-500/30';
          case 'Diamond': return 'text-cyan-300 bg-cyan-900/40 border-cyan-500/30';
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
    <div className="flex flex-col h-full w-full bg-[#0a0a0f] text-white overflow-hidden">
      {/* Header Profile Area */}
      <div className="relative px-4 py-6 bg-gradient-to-b from-[#1a1a24] to-[#0a0a0f] border-b border-white/5 shrink-0 overflow-hidden">
         <div className={cn("absolute top-0 right-0 w-64 h-64 blur-[60px] rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2", prestigeInfo.blur)} />
         
         <div className="flex gap-4 relative z-10">
             {/* Profile Badge Showcase */}
             <div className="w-20 h-20 sm:w-24 sm:h-24 bg-[#12121c] rounded-2xl border-2 border-nx-cyan/30 flex items-center justify-center p-2 shadow-[0_0_20px_rgba(0,240,255,0.15)] shrink-0 relative group cursor-pointer hover:border-nx-cyan/60 transition-colors">
                 <div className="absolute inset-0 bg-nx-cyan/5 rounded-2xl animate-pulse" />
                 <div className="w-full h-full border border-nx-cyan/20 rounded-xl bg-[#0a0a0f] flex items-center justify-center relative">
                     <Medal className="w-8 h-8 sm:w-10 sm:h-10 text-nx-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.8)]" />
                     <div className="absolute -bottom-3 bg-[#0a0a0f] py-0.5 px-2 rounded font-black max-w-[120%] truncate">
                         <span className={cn("text-[9px] uppercase tracking-widest", prestigeInfo.color)}>
                             {prestigeInfo.title}
                         </span>
                     </div>
                 </div>
             </div>

             <div className="flex-1 min-w-0 flex flex-col justify-center">
                 <div className="flex items-center justify-between gap-2 mb-1">
                     <h1 className="text-xl sm:text-2xl font-black italic tracking-widest uppercase flex items-center gap-2 drop-shadow-md">
                         <Award className="w-5 h-5 sm:w-6 sm:h-6 text-nx-cyan" />
                         Achievements
                     </h1>
                     <div className="flex flex-col items-end">
                         <span className="text-[10px] uppercase font-bold text-white/50 tracking-widest">Prestige</span>
                         <span className="text-sm font-black text-white flex items-center gap-1 drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]">
                             <Hexagon className="w-3.5 h-3.5 text-nx-cyan" /> {totalPrestigePoints.toLocaleString()}
                         </span>
                     </div>
                 </div>
                 
                 <div className="flex items-center gap-2 mt-2">
                     <span className="text-xs font-bold text-white/50 uppercase tracking-widest">Completion</span>
                     <span className="text-sm font-black text-nx-cyan">{completionPct}%</span>
                 </div>
                 
                 <div className="w-full h-2 bg-black rounded-full overflow-hidden border border-white/5 mt-1.5 shadow-inner">
                     <div 
                        className="h-full bg-nx-cyan transition-all duration-1000 shadow-[0_0_10px_rgba(0,240,255,0.8)]"
                        style={{ width: `${completionPct}%` }}
                     />
                 </div>
                 <div className="mt-2 text-[9px] text-white/40 font-bold uppercase tracking-widest flex items-center gap-1">
                     <Lock className="w-3 h-3" /> {hiddenCount} Hidden Achievements Remaining
                 </div>
             </div>
         </div>
      </div>

      {/* Tools Bar */}
      <div className="px-4 py-3 bg-[#0a0a0f] border-b border-white/5 shrink-0 flex flex-col gap-3 relative z-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="relative w-full sm:w-64 max-w-full">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                  <input 
                      type="text"
                      placeholder="Search achievements..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-black/40 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-xs font-bold text-white uppercase tracking-widest focus:outline-none focus:border-nx-cyan/50 focus:bg-white/5 transition-all outline-none"
                  />
              </div>
              
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {achievements.some(a => a.state === 'unlocked') && (
                      <button 
                          onClick={handleClaimAll}
                          className="px-4 py-2 bg-fuchsia-500 hover:bg-fuchsia-400 text-black font-black uppercase text-[10px] tracking-widest rounded-lg transition-transform flex items-center gap-1.5 shrink-0 shadow-[0_0_15px_rgba(232,121,249,0.3)] transform hover:scale-105 active:scale-95 w-full sm:w-auto justify-center"
                      >
                          <Sparkles className="w-3 h-3 flex-shrink-0" />
                          Claim All Rewards
                      </button>
                  )}
              </div>
          </div>
          
          <div className="overflow-x-auto no-scrollbar flex gap-2 w-full pr-4 pb-1">
              {[
                  { id: 'all', label: 'All' },
                  { id: 'near', label: 'Near Completion' },
                  { id: 'score', label: 'Score' },
                  { id: 'combo', label: 'Combo' },
                  { id: 'skill', label: 'Skill' },
                  { id: 'progression', label: 'Progress' },
                  { id: 'collection', label: 'Collection' },
                  { id: 'event', label: 'Event' },
                  { id: 'social', label: 'Social' },
                  { id: 'secret', label: 'Secret' },
              ].map(cat => (
              <button
                  key={cat.id}
                  onClick={() => { audio.playMenuHover(); setActiveCategory(cat.id as any); }}
                  className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest whitespace-nowrap transition-all border shrink-0",
                      activeCategory === cat.id 
                          ? "bg-nx-cyan border-nx-cyan text-black shadow-[0_0_10px_rgba(0,240,255,0.3)]" 
                          : "bg-white/5 border-white/10 text-white/50 hover:text-white/80 hover:bg-white/10 relative"
                  )}
              >
                  {cat.label}
                  {cat.id !== 'all' && cat.id !== 'near' && achievements.some(a => a.category === cat.id && a.state === 'unlocked') && (
                      <div className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full -mt-0.5 -mr-0.5 border border-black shadow-[0_0_5px_rgba(239,68,68,0.8)]" />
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
                              isClaimed ? "bg-white/[0.02] border-white/5 hover:bg-white/[0.04]" :
                              isUnlocked ? "bg-gradient-to-r from-nx-cyan/10 to-blue-900/20 border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.15)]" :
                              "bg-[#12121a] border-white/10 hover:border-white/20 hover:bg-[#15151f]"
                          )}
                      >
                          {/* Claiming Forcefield */}
                          <AnimatePresence>
                              {isClaiming && (
                                  <motion.div 
                                      initial={{ opacity: 0 }}
                                      animate={{ opacity: 1 }}
                                      exit={{ opacity: 0 }}
                                      className="absolute inset-0 z-20 bg-white/10 backdrop-blur-sm flex items-center justify-center"
                                  >
                                      <div className="w-full h-full bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full animate-[slide_1s]" />
                                  </motion.div>
                              )}
                          </AnimatePresence>

                          {/* Left Block: Icon & Tier */}
                          <div className="flex sm:flex-col items-center sm:w-20 shrink-0 gap-3 sm:gap-1.5">
                              <div className={cn(
                                  "w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex flex-col items-center justify-center border relative z-10 overflow-hidden shadow-lg transition-transform hover:scale-105",
                                  isClaimed ? "bg-black/50 border-white/10 grayscale-[50%]" :
                                  isUnlocked ? "bg-gradient-to-br from-blue-900/50 to-nx-cyan/20 border-nx-cyan/40 shadow-[0_0_15px_rgba(0,240,255,0.3)]" :
                                  "bg-gradient-to-br from-black to-slate-900 border-white/10"
                              )}>
                                  {isUnlocked && (
                                      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full animate-slide mix-blend-overlay" />
                                  )}
                                  {isSecretAndLocked ? (
                                      <Lock className="w-6 h-6 text-white/20" />
                                  ) : (
                                      <>
                                          <Icon className={cn("w-6 h-6 sm:w-8 sm:h-8", isLocked ? "text-white/20" : ach.color, isUnlocked && "drop-shadow-[0_0_8px_currentColor]")} />
                                      </>
                                  )}
                              </div>
                              <div className="flex flex-col sm:items-center">
                                  <span className={cn("text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded border", getTierColor(ach.tier), isClaimed && "grayscale-[30%]")}>
                                      {ach.tier}
                                  </span>
                                  <div className="flex flex-col sm:items-center mt-0.5">
                                      <span className="text-[10px] text-white/40 font-bold uppercase tracking-widest leading-none">+{ach.points} <span className="text-[8px]">Pts</span></span>
                                  </div>
                              </div>
                          </div>

                          {/* Info Area */}
                          <div className="flex-1 min-w-0 flex flex-col justify-center py-1 relative z-10 w-full">
                              <h3 className={cn(
                                  "font-black text-sm sm:text-base mb-1 truncate uppercase tracking-wide",
                                  isUnlocked ? "text-nx-cyan drop-shadow-sm" : 
                                  isSecretAndLocked ? "text-white/30" : "text-white"
                              )}>
                                  {isSecretAndLocked ? "Secret Achievement" : ach.title}
                              </h3>
                              
                              <p className={cn(
                                  "text-[10px] sm:text-xs mb-3 leading-snug break-words pr-2",
                                  isSecretAndLocked ? "text-white/20" : "text-white/60 font-medium"
                              )}>
                                  {isSecretAndLocked ? "Keep playing to discover how to unlock this hidden milestone." : ach.description}
                              </p>

                              {/* Progress or Status */}
                              {isClaimed ? (
                                  <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-widest font-black text-emerald-500/50">
                                      <CheckCircle2 className="w-4 h-4" /> 
                                      Goal Completed
                                  </div>
                              ) : (
                                  <div className="space-y-1.5 max-w-full sm:max-w-[240px]">
                                      <div className="flex justify-between text-[9px] sm:text-[10px] font-bold font-mono tracking-widest text-white/50 uppercase">
                                          <span>{isUnlocked ? "Goal Reached" : "Progress"}</span>
                                          <span className={cn(isUnlocked ? "text-nx-cyan" : "text-white/80")}>
                                              {ach.progress.toLocaleString()} / {ach.target.toLocaleString()}
                                          </span>
                                      </div>
                                      <div className="w-full h-2 bg-[#050508] rounded-full overflow-hidden border border-white/5 shadow-inner">
                                          <div 
                                              className={cn(
                                                  "h-full rounded-full transition-all duration-1000",
                                                  isUnlocked ? "bg-nx-cyan shadow-[0_0_8px_rgba(0,240,255,0.6)] animate-pulse" : 
                                                  progressPct >= 90 ? "bg-amber-400" :
                                                  "bg-blue-500/50"
                                              )}
                                              style={{ width: `${progressPct}%` }}
                                          />
                                      </div>
                                      {progressPct >= 90 && !isUnlocked && (
                                         <p className="text-[9px] text-amber-500/80 font-black uppercase tracking-widest animate-pulse">Almost there!</p>
                                      )}
                                  </div>
                              )}
                          </div>

                          {/* Reward Area */}
                          {!isClaimed && (
                              <div className="w-full sm:w-28 shrink-0 flex flex-row sm:flex-col justify-end sm:justify-center items-center gap-3 relative z-10 border-t sm:border-t-0 sm:border-l border-white/5 pt-3 sm:pt-0 sm:pl-4 mt-2 sm:mt-0">
                                  {ach.reward && !isSecretAndLocked && (
                                      <div className="flex flex-row sm:flex-col items-center gap-2 sm:gap-1 bg-black/40 px-3 sm:px-2 py-1.5 sm:py-2 rounded-xl border border-white/5 w-auto sm:w-full">
                                          <div className="flex items-center justify-center shrink-0">
                                              {ach.reward.type === 'coins' && <Coins className="w-4 h-4 text-yellow-500" />}
                                              {ach.reward.type === 'shard' && <Diamond className="w-4 h-4 text-cyan-400" />}
                                              {ach.reward.type === 'badge' && <Shield className="w-4 h-4 text-emerald-400" />}
                                              {ach.reward.type === 'title' && <Crown className="w-4 h-4 text-fuchsia-400" />}
                                              {ach.reward.type === 'xp' && <ArrowUpCircle className="w-4 h-4 text-blue-400" />}
                                              {ach.reward.type === 'frame' && <LayoutGrid className="w-4 h-4 text-orange-400" />}
                                              {ach.reward.type === 'theme' && <Image className="w-4 h-4 text-indigo-400" />}
                                              {ach.reward.type === 'dna' && <Dna className="w-4 h-4 text-lime-400" />}
                                          </div>
                                          
                                          <span className="text-[10px] font-bold uppercase truncate w-full text-center text-white/80">
                                              {['coins', 'shard', 'xp', 'dna'].includes(ach.reward.type) ? `+${ach.reward.amount}` : ach.reward.name}
                                          </span>
                                      </div>
                                  )}
                                  
                                  {isUnlocked ? (
                                      <button 
                                          onClick={() => handleClaim(ach.id)}
                                          className="w-auto sm:w-full px-6 sm:px-0 py-2 sm:py-2.5 bg-nx-cyan hover:bg-[#00e0ff] text-black text-[10px] font-black uppercase tracking-widest rounded-xl transition-all active:scale-95 shadow-[0_0_15px_rgba(0,240,255,0.4)] transform hover:-translate-y-0.5"
                                      >
                                          Claim
                                      </button>
                                  ) : (
                                       <div className="w-auto sm:w-full px-6 sm:px-0 py-2 text-center text-[10px] font-bold uppercase tracking-widest text-white/20 border border-white/5 rounded-xl bg-white/5">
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
                      className="flex flex-col items-center justify-center p-10 mt-8 text-center space-y-4 text-white/40 bg-[#12121a] rounded-3xl border border-white/5"
                  >
                      <Medal className="w-12 h-12 mb-2 opacity-30" />
                      <h3 className="text-lg font-black uppercase tracking-widest text-white/60">No Achievements Found</h3>
                      <p className="text-sm max-w-sm">Keep playing or change your category filter to discover more objectives.</p>
                  </motion.div>
              )}
          </AnimatePresence>
      </div>
    </div>
  );
}

