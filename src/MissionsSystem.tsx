import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    Target, Clock, Calendar, CheckCircle2, Star, Zap, Flame, 
    Gift, Crown, RefreshCw, Crosshair, ChevronRight, Gem,
    Shield, Coins, ArrowUpCircle
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { audio } from './AudioEngine';
import { addCoins, addGems, addXp, addPowerUp, claimIdempotentReward, hasForgePass, unlockForgePassWithCurrency } from './EconomyManager';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type MissionTier = 'standard' | 'bonus' | 'premium' | 'event';
type RewardType = 'coins' | 'xp' | 'shards' | 'powerup' | 'chest';

export interface Mission {
    id: string;
    title: string;
    description: string;
    progress: number;
    target: number;
    tier: MissionTier;
    rewardType: RewardType;
    rewardAmount: number;
    completed: boolean;
    claimed: boolean;
}

const INITIAL_MISSIONS: Mission[] = [
    { id: 'm1', title: 'Line Clearer', description: 'Clear 20 lines in any mode.', progress: 14, target: 20, tier: 'standard', rewardType: 'coins', rewardAmount: 200, completed: false, claimed: false },
    { id: 'm2', title: 'Dedicated', description: 'Play 3 matches.', progress: 3, target: 3, tier: 'standard', rewardType: 'xp', rewardAmount: 150, completed: true, claimed: false },
    { id: 'm3', title: 'Power User', description: 'Use 2 power-ups.', progress: 0, target: 2, tier: 'standard', rewardType: 'powerup', rewardAmount: 1, completed: false, claimed: false },
    { id: 'm4', title: 'Combo Master', description: 'Achieve a 10x combo.', progress: 0, target: 1, tier: 'bonus', rewardType: 'shards', rewardAmount: 5, completed: false, claimed: false },
    { id: 'm5', title: 'Perfection', description: 'Complete 3 daily standard tasks.', progress: 1, target: 3, tier: 'premium', rewardType: 'chest', rewardAmount: 1, completed: false, claimed: false },
];

export function claimMissionReward(mission: Mission): boolean {
    if (!mission || !mission.completed || mission.claimed) return false;
    const claimKey = `mission_${mission.id}`;
    if (mission.rewardType === 'coins') {
        const res = claimIdempotentReward(claimKey, 'coins', mission.rewardAmount);
        return res.claimed || res.reason === 'Reward already claimed';
    } else if (mission.rewardType === 'powerup') {
        const res = claimIdempotentReward(claimKey, 'gems', mission.rewardAmount);
        if (res.claimed) {
            addPowerUp('hammer', mission.rewardAmount);
        }
        return res.claimed || res.reason === 'Reward already claimed';
    } else if (mission.rewardType === 'shards' || mission.rewardType === 'chest') {
        const res = claimIdempotentReward(claimKey, 'gems', mission.rewardAmount);
        return res.claimed || res.reason === 'Reward already claimed';
    } else if (mission.rewardType === 'xp') {
        const res = claimIdempotentReward(claimKey, 'xp', mission.rewardAmount);
        return res.claimed || res.reason === 'Reward already claimed';
    }
    return false;
}

export function rerollMissionList(missions: Mission[], id: string): { missions: Mission[]; rerolled: boolean } {
    let rerolled = false;
    const updated = missions.map(m => {
        if (m.id !== id || m.completed || m.claimed) return m;
        rerolled = true;
        const nextProgress = Math.min(m.target, m.progress + 1);
        const nowCompleted = nextProgress >= m.target;
        return {
            ...m,
            progress: nextProgress,
            completed: nowCompleted,
        };
    });
    return { missions: updated, rerolled };
}

export function rehydrateMissions(
    raw: string | null,
    storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null
): Mission[] {
    const reconcileClaimMarker = (m: Mission): Mission => {
        try {
            if (storage && storage.getItem(`nx_claimed_reward_mission_${m.id}`) === 'true') {
                return { ...m, completed: true, claimed: true };
            }
        } catch {}
        return m;
    };

    if (!raw) return INITIAL_MISSIONS.map(reconcileClaimMarker);
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return INITIAL_MISSIONS.map(reconcileClaimMarker);
        const savedById = new Map<string, any>();
        for (const item of parsed) {
            if (item && typeof item.id === 'string') {
                savedById.set(item.id, item);
            }
        }
        return INITIAL_MISSIONS.map((base) => {
            const saved = savedById.get(base.id);
            if (!saved) return reconcileClaimMarker(base);
            return reconcileClaimMarker({
                ...base,
                progress: typeof saved.progress === 'number' && Number.isFinite(saved.progress) && saved.progress >= 0 ? saved.progress : base.progress,
                completed: typeof saved.completed === 'boolean' ? saved.completed : base.completed,
                claimed: typeof saved.claimed === 'boolean' ? saved.claimed : base.claimed,
            });
        });
    } catch {
        return INITIAL_MISSIONS.map(reconcileClaimMarker);
    }
}

export default function MissionsSystem() {
    const [missions, setMissions] = useState<Mission[]>(() => {
        try {
            return rehydrateMissions(localStorage.getItem('nx_missions_data'));
        } catch {
            return INITIAL_MISSIONS;
        }
    });
    
    // Save missions whenever they change
    useEffect(() => {
        try {
            localStorage.setItem('nx_missions_data', JSON.stringify(missions));
        } catch {
            // Ignore storage quota errors
        }
    }, [missions]);

    const [claimingId, setClaimingId] = useState<string | null>(null);
    const [timeRemaining, setTimeRemaining] = useState("14:22:05");
    const [activeTab, setActiveTab] = useState<'daily' | 'weekly'>('daily');
    const [streakDays, setStreakDays] = useState(() => {
        try {
            const parsed = parseInt(localStorage.getItem('nx_missions_streak') || "4", 10);
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : 4;
        } catch {
            return 4;
        }
    });

    const [missionNotice, setMissionNotice] = useState<string | null>(null);

    const completedCount = missions.filter(m => m.completed).length;
    const claimedCount = missions.filter(m => m.claimed).length;

    const displayedMissions = activeTab === 'weekly'
        ? missions.filter(m => m.tier === 'bonus' || m.tier === 'premium')
        : missions;

    const handleClaim = (id: string) => {
        const mission = missions.find(m => m.id === id);
        if (!mission || !mission.completed || mission.claimed || claimingId === id) return;

        if (!claimMissionReward(mission)) return;

        audio.playReward();
        setClaimingId(id);
        setMissions(prev => prev.map(m => m.id === id ? { ...m, claimed: true } : m));

        setTimeout(() => {
            setClaimingId(null);
        }, 800);
    };

    const handleReroll = (id: string) => {
        audio.playTap();
        setMissions(prev => rerollMissionList(prev, id).missions);
        setMissionNotice('Daily mission skipped forward (+1 progress boost applied).');
    };

    const getTierIcon = (tier: MissionTier) => {
        switch(tier) {
            case 'standard': return <Target className="w-5 h-5 text-blue-400" />;
            case 'bonus': return <Flame className="w-5 h-5 text-orange-400" />;
            case 'premium': return <Crown className="w-5 h-5 text-yellow-400" />;
            case 'event': return <Gem className="w-5 h-5 text-fuchsia-400" />;
        }
    };

    const getTierColor = (tier: MissionTier, completed: boolean, claimed: boolean) => {
        if (claimed) return "border-white/5 opacity-50";
        if (completed) return "border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.1)]";

        switch(tier) {
            case 'standard': return "border-blue-500/20 hover:border-blue-500/40";
            case 'bonus': return "border-orange-500/20 hover:border-orange-500/40";
            case 'premium': return "border-yellow-500/20 hover:border-yellow-500/40 backdrop-blur-sm bg-gradient-to-r from-yellow-500/5 to-transparent";
            case 'event': return "border-fuchsia-500/20 hover:border-fuchsia-500/40";
        }
    };

    return (
        <div className="flex flex-col h-full w-full bg-[#0a0a0f]">
            {/* Header / Streak Tracker */}
            <div className="px-6 py-6 border-b border-white/5 shrink-0 bg-[#0f0f16] relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-nx-cyan/10 blur-[80px] rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
                
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-xl sm:text-2xl font-black italic tracking-widest uppercase drop-shadow-md text-white flex items-center gap-2">
                                <Target className="w-6 h-6 text-nx-cyan" /> Daily Missions
                            </h1>
                        </div>
                        <div className="flex items-center gap-2 text-white/50 text-[10px] font-bold uppercase tracking-widest bg-black/40 px-3 py-1.5 rounded-lg border border-white/5 w-fit">
                            <Clock className="w-3.5 h-3.5 text-nx-cyan" />
                            Resets in: <span className="text-white">{timeRemaining}</span>
                        </div>
                    </div>

                    {/* Streak Summary */}
                    <div className="flex items-center gap-3 w-full sm:w-auto bg-black/40 px-4 py-3 rounded-2xl border border-white/5">
                        <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center shrink-0">
                            <Flame className="w-5 h-5 text-orange-400" />
                        </div>
                        <div className="flex-1">
                            <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest mb-1">Current Streak</div>
                            <div className="flex items-center gap-1">
                                {[1,2,3,4,5,6,7].map(day => (
                                    <div key={day} className={cn(
                                        "h-1.5 flex-1 rounded-full",
                                        day <= streakDays ? "bg-orange-500 shadow-[0_0_5px_rgba(249,115,22,0.5)]" : "bg-white/10"
                                    )} />
                                ))}
                            </div>
                        </div>
                        <div className="flex flex-col items-center justify-center bg-white/5 px-2 py-1 rounded w-12 shrink-0">
                            <span className="text-sm font-black text-white leading-none">{streakDays}</span>
                            <span className="text-[8px] uppercase tracking-widest text-white/40">Days</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div className="px-4 py-3 border-b border-white/5 overflow-x-auto no-scrollbar flex shrink-0 bg-[#0a0a0f] z-20 sticky top-0">
                <div className="flex gap-2">
                    <button
                        onClick={() => { audio.playMenuHover(); setActiveTab('daily'); }}
                        className={cn(
                            "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeTab === 'daily'
                                ? "bg-nx-cyan text-black border-nx-cyan shadow-[0_0_15px_rgba(0,240,255,0.3)]" 
                                : "bg-black/40 text-white/50 hover:bg-white/10 hover:text-white border-white/5"
                        )}
                    >
                        Daily Quests
                    </button>
                    <button
                        onClick={() => { audio.playMenuHover(); setActiveTab('weekly'); }}
                        className={cn(
                            "px-4 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all whitespace-nowrap border",
                            activeTab === 'weekly'
                                ? "bg-nx-cyan text-black border-nx-cyan shadow-[0_0_15px_rgba(0,240,255,0.3)]" 
                                : "bg-black/40 text-white/50 hover:bg-white/10 hover:text-white border-white/5"
                        )}
                    >
                        Weekly Bonus
                    </button>
                </div>
                
                <div className="ml-auto text-[10px] font-bold uppercase tracking-widest text-white/30 hidden sm:flex items-center gap-1">
                    <span className="text-nx-cyan">{claimedCount}</span> / {missions.length} Completed
                </div>
            </div>

            {/* List */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3 pb-8">
                {missionNotice && (
                    <div role="status" className="p-3 rounded-xl bg-nx-cyan/10 border border-nx-cyan/30 text-nx-cyan text-xs font-bold text-center">
                        {missionNotice}
                    </div>
                )}
                <AnimatePresence mode="popLayout">
                    {displayedMissions.map((mission, idx) => {
                        const progressPct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
                        const isClaiming = claimingId === mission.id;
                        
                        return (
                            <motion.div
                                layout
                                key={mission.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ delay: idx * 0.05 }}
                                className={cn(
                                    "relative bg-[#12121a] rounded-2xl border p-4 transition-all duration-300 flex flex-col sm:flex-row gap-4",
                                    getTierColor(mission.tier, mission.completed, mission.claimed)
                                )}
                            >
                                {/* Background glow for completed/premium */}
                                {mission.completed && !mission.claimed && (
                                    <div className="absolute inset-0 bg-nx-cyan/5 rounded-2xl animate-pulse" />
                                )}
                                
                                {/* Claiming FX */}
                                <AnimatePresence>
                                    {isClaiming && (
                                        <motion.div 
                                            initial={{ opacity: 0, scale: 0.8 }}
                                            animate={{ opacity: 1, scale: 1.1 }}
                                            exit={{ opacity: 0 }}
                                            className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-sm rounded-2xl"
                                        >
                                            <div className="text-nx-cyan animate-spin">
                                                <RefreshCw className="w-8 h-8" />
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {/* Icon / Tier Label */}
                                <div className="flex items-center gap-3 sm:flex-col sm:justify-start shrink-0 relative z-10 w-full sm:w-20">
                                    <div className={cn(
                                        "w-12 h-12 rounded-xl flex items-center justify-center border shrink-0",
                                        mission.claimed ? "bg-black/50 border-white/5 grayscale" : "bg-black/40 border-white/10 shadow-inner"
                                    )}>
                                        {mission.claimed ? <CheckCircle2 className="w-5 h-5 text-white/20" /> : getTierIcon(mission.tier)}
                                    </div>
                                    <div className="flex sm:flex-col items-center gap-2 sm:gap-1.5 flex-1 sm:flex-none">
                                        <span className={cn(
                                            "text-[9px] uppercase font-black tracking-widest px-1.5 py-0.5 rounded border",
                                            mission.tier === 'bonus' ? "text-orange-400 bg-orange-500/10 border-orange-500/30" :
                                            mission.tier === 'premium' ? "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" :
                                            "text-blue-400 bg-blue-500/10 border-blue-500/30",
                                            mission.claimed && "grayscale opacity-50"
                                        )}>
                                            {mission.tier}
                                        </span>
                                        {!mission.completed && mission.tier === 'standard' && (
                                            <button 
                                                onClick={() => handleReroll(mission.id)}
                                                className="hidden sm:flex text-[8px] bg-white/5 hover:bg-white/10 text-white/40 uppercase tracking-widest py-1 px-2 rounded items-center gap-1 transition-colors ml-auto sm:ml-0"
                                            >
                                                <RefreshCw className="w-2.5 h-2.5" /> Skip
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Body */}
                                <div className="flex-1 min-w-0 pr-0 sm:pr-4 flex flex-col justify-center relative z-10 border-b sm:border-b-0 border-white/5 pb-3 sm:pb-0">
                                     <h3 className={cn("text-sm sm:text-base font-black uppercase tracking-widest mb-1 truncate", mission.claimed ? "text-white/40" : "text-white")}>
                                         {mission.title}
                                     </h3>
                                     <p className={cn("text-xs mb-3 font-medium line-clamp-2", mission.claimed ? "text-white/20" : "text-white/60")}>
                                         {mission.description}
                                     </p>

                                     {/* Progress */}
                                     {!mission.claimed && (
                                         <div className="w-full max-w-[280px]">
                                              <div className="flex justify-between items-end mb-1.5">
                                                  <span className={cn(
                                                      "text-[9px] font-black uppercase tracking-widest",
                                                      mission.completed ? "text-emerald-400" : "text-white/40"
                                                  )}>
                                                      {mission.completed ? "Goal Reached" : "Progress"}
                                                  </span>
                                                  <span className={cn(
                                                      "text-[10px] font-bold font-mono tracking-widest",
                                                      mission.completed ? "text-emerald-400" : "text-white/60"
                                                  )}>
                                                      {mission.progress} / {mission.target}
                                                  </span>
                                              </div>
                                              <div className="h-2 w-full bg-black/50 rounded-full overflow-hidden border border-white/5">
                                                  <div 
                                                      className={cn(
                                                          "h-full transition-all duration-1000",
                                                          mission.completed ? "bg-nx-cyan shadow-[0_0_8px_rgba(0,240,255,0.6)] animate-pulse" : "bg-blue-500"
                                                      )}
                                                      style={{ width: `${progressPct}%` }}
                                                  />
                                              </div>
                                         </div>
                                     )}
                                </div>

                                {/* Reward Block */}
                                <div className="shrink-0 flex sm:flex-col items-center justify-between sm:justify-center gap-3 sm:gap-2 relative z-10 w-full sm:w-28 pl-0 sm:pl-4 border-l-0 sm:border-l border-white/5 bg-black/20 sm:bg-transparent -mx-4 sm:mx-0 px-4 sm:px-0 py-3 sm:py-0 rounded-b-2xl sm:rounded-none">
                                    {mission.claimed ? (
                                        <div className="w-full flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-white/20">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                                        </div>
                                    ) : (
                                        <>
                                            <div className="flex items-center gap-1.5 sm:bg-black/40 sm:px-3 sm:py-1.5 sm:rounded-lg sm:border sm:border-white/5 w-auto sm:w-full justify-center">
                                                {mission.rewardType === 'coins' && <Coins className="w-3.5 h-3.5 text-yellow-500" />}
                                                {mission.rewardType === 'xp' && <ArrowUpCircle className="w-3.5 h-3.5 text-blue-400" />}
                                                {mission.rewardType === 'shards' && <Gem className="w-3.5 h-3.5 text-cyan-400" />}
                                                {mission.rewardType === 'powerup' && <Zap className="w-3.5 h-3.5 text-fuchsia-400" />}
                                                {mission.rewardType === 'chest' && <Gift className="w-3.5 h-3.5 text-amber-400" />}
                                                
                                                <span className="text-xs sm:text-[10px] font-black tracking-widest uppercase">
                                                    +{mission.rewardAmount} {mission.rewardType === 'coins' ? '' : mission.rewardType}
                                                </span>
                                            </div>

                                            {mission.completed ? (
                                                <button 
                                                    onClick={() => handleClaim(mission.id)}
                                                    className="w-full max-w-[120px] sm:max-w-none py-2 bg-nx-cyan hover:bg-[#00e0ff] text-black text-[10px] font-black uppercase tracking-widest rounded transition-transform active:scale-95 shadow-[0_0_10px_rgba(0,240,255,0.3)]"
                                                >
                                                    Claim
                                                </button>
                                            ) : (
                                                <div className="w-full max-w-[120px] sm:max-w-none py-2 text-center text-[10px] font-bold uppercase tracking-widest text-white/30 border border-white/5 rounded bg-black/40">
                                                    In Progress
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>

                {/* Premium Teaser */}
                <div className="mt-6 border border-yellow-500/30 bg-gradient-to-br from-yellow-500/10 to-transparent rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-20 pointer-events-none">
                        <Crown className="w-24 h-24 text-yellow-500 rotate-12" />
                    </div>
                    <div className="w-12 h-12 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0 border border-yellow-500/30 z-10">
                        <Star className="w-6 h-6 text-yellow-400 shadow-xl" />
                    </div>
                    <div className="flex-1 z-10">
                        <h4 className="text-sm font-black uppercase tracking-widest text-yellow-400 mb-1">Pass Mission Available</h4>
                        <p className="text-xs text-white/60 pr-0 sm:pr-8">Unlock the battle pass to get an extra premium mission every day and earn double rewards.</p>
                    </div>
                    <button
                        onClick={() => {
                            audio.playTap();
                            setActiveTab('weekly');
                            if (hasForgePass()) {
                                setMissionNotice('Forge Pass is already active! Premium missions are unlocked.');
                                return;
                            }
                            const res = unlockForgePassWithCurrency('coins');
                            if (res.success) {
                                audio.playReward();
                                setMissionNotice('Forge Pass unlocked for 5,000 Coins! Premium mission rewards are now active.');
                            } else {
                                setMissionNotice('Forge Pass requires 5,000 Coins (or 100 Gems in the Pass tab) to unlock.');
                            }
                        }}
                        className="z-10 shrink-0 bg-yellow-500 hover:bg-yellow-400 text-black px-6 py-2.5 rounded-lg text-xs font-black uppercase tracking-widest transition-transform shadow-[0_0_15px_rgba(234,179,8,0.3)] whitespace-nowrap active:scale-95"
                    >
                        Upgrade
                    </button>
                </div>
            </div>
        </div>
    );
}
