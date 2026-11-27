import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gift, Calendar, Zap, Check, AlertTriangle, Play,
  ChevronRight, Lock, Crown, Star, Gem, Info, PackageOpen, LayoutGrid, Shield, X
} from 'lucide-react';
import { audio } from './AudioEngine';
import { claimDailyLoginReward } from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Data definitions
const WEEKLY_REWARDS = [
  { day: 1, type: 'coins', amount: 500, label: '500 Coins', icon: Gem, color: 'text-gray-300' },
  { day: 2, type: 'coins_boost', amount: 800, label: '800 C + Boost', icon: Zap, color: 'text-blue-400' },
  { day: 3, type: 'theme', amount: 1, label: 'Theme Token', icon: LayoutGrid, color: 'text-purple-400' },
  { day: 4, type: 'chest', amount: 1, label: 'Double Chest', icon: PackageOpen, color: 'text-blue-400' },
  { day: 5, type: 'shard', amount: 1, label: 'Rare Shard', icon: Star, color: 'text-fuchsia-400' },
  { day: 6, type: 'coins_large', amount: 3000, label: '3K Coins', icon: Gem, color: 'text-yellow-400' },
  { day: 7, type: 'epic_chest', amount: 1, label: 'Epic Chest', icon: Crown, color: 'text-yellow-400', isEpic: true },
];

export default function DailyRewardsSystem() {
  const [currentDay, setCurrentDay] = useState(() => {
    const parsed = parseInt(localStorage.getItem('nx_daily_streak') || '1', 10);
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  });
  
  const [claimedToday, setClaimedToday] = useState(() => {
    const lastClaim = localStorage.getItem('nx_last_claim_date');
    if (!lastClaim) return false;
    const date = new Date(parseInt(lastClaim, 10));
    return date.toDateString() === new Date().toDateString();
  });
  
  const [missedDay, setMissedDay] = useState(false); // Can be enhanced later
  
  const [showClaimAnim, setShowClaimAnim] = useState(false);
  const [claimedRewardLabel, setClaimedRewardLabel] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'weekly' | 'monthly'>('weekly');

  const activeRewardIndex = ((Math.max(1, currentDay) - 1) % WEEKLY_REWARDS.length);
  const activeReward = WEEKLY_REWARDS[activeRewardIndex];

  const handleClaim = (multiplier: number = 1) => {
    if (claimedToday || showClaimAnim) return;
    const reward = WEEKLY_REWARDS[((Math.max(1, currentDay) - 1) % WEEKLY_REWARDS.length)];
    const amount = (reward.amount || 1) * Math.max(1, multiplier);
    const result = claimDailyLoginReward(currentDay, reward.type, amount);
    if (!result.claimed) {
      setClaimedToday(true);
      return;
    }

    audio.playReward();
    setClaimedRewardLabel(multiplier > 1 ? `${multiplier}x ${reward.label}` : reward.label);
    setClaimedToday(true);
    setCurrentDay(result.nextDay);
    setShowClaimAnim(true);

    setTimeout(() => {
        setShowClaimAnim(false);
    }, 2000);
  };

  const handleRestoreStreak = () => {
    audio.playClear(2);
    setMissedDay(false);
  };

  const renderWeekly = () => (
    <div className="flex flex-col gap-4">
       <div className="bg-gradient-to-r from-blue-900/30 to-nx-cyan/10 border border-nx-cyan/30 rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(0,240,255,0.1)_0%,rgba(0,0,0,0)_60%)]" />
          <div className="flex gap-4 items-center relative z-10 w-full sm:w-auto">
             <div className="w-12 h-12 rounded-xl bg-nx-cyan/20 flex flex-shrink-0 items-center justify-center border border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.3)]">
                <Gift className="w-6 h-6 text-nx-cyan" />
             </div>
             <div>
                <h3 className="text-xl font-black text-white italic tracking-wide">WEEKLY STREAK</h3>
                <p className="text-xs text-nx-cyan font-bold uppercase tracking-widest">Day {currentDay} of 7</p>
             </div>
          </div>
          
          <div className="flex gap-2 relative z-10 w-full sm:w-auto justify-end">
             {missedDay ? (
                <button onClick={handleRestoreStreak} className="flex-1 sm:flex-none px-4 py-2 bg-red-500/20 hover:bg-red-500/40 text-red-400 font-bold uppercase text-xs rounded-xl border border-red-500/50 transition-colors flex items-center justify-center gap-2">
                   <AlertTriangle className="w-4 h-4"/> Restore Streak
                </button>
             ) : (
                <button 
                   onClick={claimedToday ? undefined : () => handleClaim(1)}
                   disabled={claimedToday}
                   className={cn(
                      "flex-1 sm:flex-none px-8 py-3 font-black uppercase tracking-widest text-sm rounded-xl transition-all flex items-center justify-center gap-2",
                      claimedToday 
                        ? "bg-white/10 text-white/50 border border-white/5 cursor-not-allowed"
                        : "bg-gradient-to-r from-nx-cyan to-blue-600 hover:from-[#00e0ff] hover:to-blue-500 text-black shadow-[0_0_20px_rgba(0,240,255,0.4)] hover:shadow-[0_0_30px_rgba(0,240,255,0.6)] cursor-pointer"
                   )}
                >
                   {claimedToday ? (
                     <><Check className="w-4 h-4"/> Claimed</>
                   ) : (
                     'Claim Reward'
                   )}
                </button>
             )}
          </div>
       </div>

       {/* Horizontal Timeline */}
       <div className="bg-black/40 rounded-2xl border border-white/5 p-4 sm:p-5">
           <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-3">
              {WEEKLY_REWARDS.map((reward, i) => {
                 const isPast = reward.day < currentDay || (reward.day === currentDay && claimedToday);
                 const isToday = reward.day === currentDay && !claimedToday;
                 const isFuture = reward.day > currentDay || (reward.day === currentDay && claimedToday && false); // simplified

                 return (
                    <motion.div 
                       key={reward.day}
                       initial={false}
                       animate={isToday && !missedDay ? { y: [-2, 2, -2] } : {}}
                       transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                       className={cn(
                          "relative rounded-xl border flex flex-col items-center p-2 sm:p-3 transition-colors h-[100px] sm:h-[120px] justify-between",
                          isPast ? "bg-white/5 border-white/10" : "",
                          isToday && !missedDay ? "bg-nx-cyan/10 border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.2)]" : "",
                          isToday && missedDay ? "bg-red-500/10 border-red-500/50" : "",
                          isFuture ? "bg-black/60 border-white/5 opacity-60" : "",
                          reward.isEpic ? "col-span-full sm:col-span-1 bg-gradient-to-b from-yellow-500/10 to-amber-900/40 border-yellow-500/40" : ""
                       )}
                    >
                        {/* Status overlays */}
                        {isPast && (
                           <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-xl z-20 backdrop-blur-[1px]">
                              <Check className="w-8 h-8 text-nx-cyan opacity-80" />
                           </div>
                        )}
                        {isToday && missedDay && (
                            <div className="absolute inset-0 bg-red-900/40 flex items-center justify-center rounded-xl z-20 backdrop-blur-[1px]">
                               <X className="w-8 h-8 text-red-500 opacity-80" />
                            </div>
                        )}

                        <span className={cn("text-[9px] sm:text-[10px] font-bold uppercase tracking-widest", isToday ? "text-nx-cyan" : "text-white/50")}>
                           Day {reward.day}
                        </span>

                        <reward.icon className={cn("w-6 h-6 sm:w-8 sm:h-8 my-1 drop-shadow-lg", reward.color, isFuture && "opacity-50 blur-[1px]")} />
                        
                        <span className={cn(
                           "text-[9px] sm:text-[10px] font-bold text-center leading-tight",
                           isFuture ? "text-white/40" : "text-white/90",
                           reward.isEpic ? "text-yellow-400" : ""
                        )}>
                           {reward.label}
                        </span>
                    </motion.div>
                 );
              })}
           </div>
       </div>
    </div>
  );

  const [showCalendarPreview, setShowCalendarPreview] = useState(false);

  const renderMonthly = () => (
     <div className="flex flex-col gap-4 items-center justify-center h-full py-8">
         <Calendar className="w-16 h-16 text-yellow-400 mb-2 opacity-60" />
         <h3 className="text-xl font-black text-white italic tracking-wide">30-DAY VIP CALENDAR</h3>
         <p className="text-sm text-center text-white/60 max-w-sm">
            Unlock the Forge Pass to earn milestone cosmetics, legendary chests, and bonus currency drops.
         </p>
         <button
            className="mt-2 px-6 py-2 bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 uppercase tracking-widest text-xs font-bold rounded-lg hover:bg-yellow-500 hover:text-black transition-colors"
            onClick={() => { audio.playTap(); setShowCalendarPreview(prev => !prev); }}
         >
            {showCalendarPreview ? 'Hide Calendar Preview' : 'Preview Calendar'}
         </button>
         {showCalendarPreview && (
            <div className="w-full mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2 bg-black/40 p-4 rounded-2xl border border-yellow-500/20">
               {[
                  { day: 5, reward: '500 Coins' },
                  { day: 10, reward: '2x Hammers' },
                  { day: 15, reward: '25 Gems' },
                  { day: 20, reward: '1x Phoenix' },
                  { day: 25, reward: '1,500 Coins' },
                  { day: 30, reward: 'VIP Chest' },
               ].map(m => (
                  <div key={m.day} className="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex flex-col items-center text-center">
                     <span className="text-[9px] font-bold uppercase tracking-widest text-yellow-400">Day {m.day}</span>
                     <span className="text-[11px] font-black text-white mt-1">{m.reward}</span>
                  </div>
               ))}
            </div>
         )}
     </div>
  );

  return (
    <div className="flex flex-col h-full w-full relative sm:py-2">
      {/* --- Safe Navigation Tabs --- */}
      <div className="px-4 pt-2 pb-4 border-b border-white/10 sticky top-0 z-20 bg-black/60 backdrop-blur-xl">
         <div className="flex gap-2 sm:gap-4">
            <button 
               onClick={() => { audio.playTap(); setActiveTab('weekly'); }}
               className={cn("flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all border", activeTab === 'weekly' ? 'bg-nx-cyan/10 border-nx-cyan/30 text-nx-cyan' : 'bg-transparent border-transparent text-white/50 hover:bg-white/5 hover:text-white')}
            >
               7 Day Streak
            </button>
            <button 
               onClick={() => { audio.playTap(); setActiveTab('monthly'); }}
               className={cn("flex-1 py-3 rounded-xl font-black text-sm uppercase tracking-widest transition-all border outline-none flex items-center justify-center gap-2", activeTab === 'monthly' ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400' : 'bg-transparent border-transparent text-white/50 hover:bg-white/5 hover:text-white')}
            >
               <Crown className="w-4 h-4"/> 30 Day Pass
            </button>
         </div>
      </div>

      <div className="flex-1 w-full p-4 sm:p-6 overflow-y-auto">
         <AnimatePresence mode="wait">
            <motion.div 
               key={activeTab}
               initial={{ opacity: 0, scale: 0.98 }}
               animate={{ opacity: 1, scale: 1 }}
               exit={{ opacity: 0, scale: 0.98 }}
               transition={{ duration: 0.2 }}
            >
               {activeTab === 'weekly' ? renderWeekly() : renderMonthly()}
            </motion.div>
         </AnimatePresence>

         {/* Trust Elements */}
         <div className="mt-8 flex flex-col justify-center items-center opacity-50">
             <div className="flex items-center gap-2 text-[10px] text-white/60 font-medium tracking-wide uppercase">
                 <Shield className="w-3 h-3" /> Missed Day Protection Active
             </div>
             <p className="text-[9px] text-white/40 mt-1 max-w-[250px] text-center">You receive 1 Free Grace Day per month. Keeps your streak safe.</p>
         </div>
      </div>

      {/* Claim Celebration Overlay */}
      <AnimatePresence>
         {showClaimAnim && (
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center pointer-events-none"
            >
               <motion.div 
                  animate={{ rotate: 360 }} 
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-[30%] bg-[conic-gradient(from_0deg,transparent,rgba(0,240,255,0.4),transparent)] rounded-full blur-[40px]"
               />
               <motion.div
                  initial={{ scale: 0, y: 50 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ type: "spring", damping: 15 }}
                  className="flex flex-col items-center relative z-10"
               >
                  <PackageOpen className="w-24 h-24 text-nx-cyan drop-shadow-[0_0_30px_rgba(0,240,255,0.8)]" />
                  <motion.h2 
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ delay: 0.3 }}
                     className="text-4xl font-black text-white italic tracking-widest mt-4 drop-shadow-md"
                  >
                     REWARD CLAIMED
                  </motion.h2>
                  <motion.p
                     initial={{ opacity: 0 }}
                     animate={{ opacity: 1 }}
                     transition={{ delay: 0.5 }}
                     className="text-nx-cyan font-bold tracking-widest uppercase mt-2 bg-nx-cyan/10 px-4 py-1 border border-nx-cyan/30 rounded-full"
                  >
                     {claimedRewardLabel || activeReward.label} Earned!
                  </motion.p>
               </motion.div>
            </motion.div>
         )}
      </AnimatePresence>
    </div>
  );
}
