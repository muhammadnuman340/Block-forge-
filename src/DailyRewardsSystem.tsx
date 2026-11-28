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
  { day: 1, type: 'coins', amount: 500, label: '500 Coins', icon: Gem, color: 'text-ink' },
  { day: 2, type: 'coins_boost', amount: 800, label: '800 C + Boost', icon: Zap, color: 'text-ink' },
  { day: 3, type: 'theme', amount: 1, label: 'Theme Token', icon: LayoutGrid, color: 'text-ink' },
  { day: 4, type: 'chest', amount: 1, label: 'Double Chest', icon: PackageOpen, color: 'text-ink' },
  { day: 5, type: 'shard', amount: 1, label: 'Rare Shard', icon: Star, color: 'text-ink' },
  { day: 6, type: 'coins_large', amount: 3000, label: '3K Coins', icon: Gem, color: 'text-ink' },
  { day: 7, type: 'epic_chest', amount: 1, label: 'Epic Chest', icon: Crown, color: 'text-ink', isEpic: true },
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
       <div className="border border-line rounded-2xl p-4 sm:p-6 flex flex-col sm:flex-row justify-between items-center gap-4 relative overflow-hidden bg-surface-soft">
          <div className="absolute inset-0" />
          <div className="flex gap-4 items-center relative z-10 w-full sm:w-auto">
             <div className="w-12 h-12 rounded-xl bg-surface-soft flex flex-shrink-0 items-center justify-center border border-ink">
                <Gift className="w-6 h-6 text-ink" />
             </div>
             <div>
                <h3 className="text-xl font-black text-ink tracking-wide">Weekly streak</h3>
                <p className="text-xs text-ink font-bold">Day {currentDay} of 7</p>
             </div>
          </div>
          
          <div className="flex gap-2 relative z-10 w-full sm:w-auto justify-end">
             {missedDay ? (
                <button onClick={handleRestoreStreak} className="flex-1 sm:flex-none px-4 py-2 bg-danger/10 hover:bg-danger/10 text-danger font-bold text-xs rounded-xl border border-danger transition-colors flex items-center justify-center gap-2">
                   <AlertTriangle className="w-4 h-4"/> Restore Streak
                </button>
             ) : (
                <button 
                   onClick={claimedToday ? undefined : () => handleClaim(1)}
                   disabled={claimedToday}
                   className={cn(
                      "flex-1 sm:flex-none px-8 py-3 font-black text-sm rounded-xl transition-all flex items-center justify-center gap-2",
                      claimedToday 
                        ? "bg-surface-soft text-ink-muted border border-line cursor-not-allowed"
                        : "text-white cursor-pointer bg-ink"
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
       <div className="bg-surface-soft rounded-2xl border border-line p-4 sm:p-5">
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
                          isPast ? "bg-surface-soft border-line" : "",
                          isToday && !missedDay ? "bg-surface-soft border-ink" : "",
                          isToday && missedDay ? "bg-danger/10 border-danger" : "",
                          isFuture ? "bg-surface border-line opacity-60" : "",
                          reward.isEpic ? "col-span-full sm:col-span-1 border-line bg-accent-soft" : ""
                       )}
                    >
                        {/* Status overlays */}
                        {isPast && (
                           <div className="absolute inset-0 bg-surface-soft flex items-center justify-center rounded-xl z-20">
                              <Check className="w-8 h-8 text-ink opacity-80" />
                           </div>
                        )}
                        {isToday && missedDay && (
                            <div className="absolute inset-0 bg-danger/10 flex items-center justify-center rounded-xl z-20">
                               <X className="w-8 h-8 text-danger opacity-80" />
                            </div>
                        )}

                        <span className={cn("text-[11px] sm:text-[11px] font-bold", isToday ? "text-ink" : "text-ink-muted")}>
                           Day {reward.day}
                        </span>

                        <reward.icon className={cn("w-6 h-6 sm:w-8 sm:h-8 my-1", reward.color, isFuture && "opacity-50 hidden")} />
                        
                        <span className={cn(
                           "text-[11px] sm:text-[11px] font-bold text-center leading-tight",
                           isFuture ? "text-ink-muted" : "text-ink",
                           reward.isEpic ? "text-ink" : ""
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
         <Calendar className="w-16 h-16 text-ink mb-2 opacity-60" />
         <h3 className="text-xl font-black text-ink tracking-wide">30-day VIP calendar</h3>
         <p className="text-sm text-center text-ink-muted max-w-sm">
            Unlock the Forge Pass to earn milestone cosmetics, legendary chests, and bonus currency drops.
         </p>
         <button
            className="mt-2 px-6 py-2 bg-accent-soft border border-ink text-ink text-xs font-bold rounded-lg hover:bg-accent hover:text-ink transition-colors"
            onClick={() => { audio.playTap(); setShowCalendarPreview(prev => !prev); }}
         >
            {showCalendarPreview ? 'Hide Calendar Preview' : 'Preview Calendar'}
         </button>
         {showCalendarPreview && (
            <div className="w-full mt-4 grid grid-cols-3 sm:grid-cols-6 gap-2 bg-surface-soft p-4 rounded-2xl border border-line">
               {[
                  { day: 5, reward: '500 Coins' },
                  { day: 10, reward: '2x Hammers' },
                  { day: 15, reward: '25 Gems' },
                  { day: 20, reward: '1x Phoenix' },
                  { day: 25, reward: '1,500 Coins' },
                  { day: 30, reward: 'VIP Chest' },
               ].map(m => (
                  <div key={m.day} className="p-2.5 rounded-xl bg-accent-soft border border-line flex flex-col items-center text-center">
                     <span className="text-[11px] font-bold text-ink">Day {m.day}</span>
                     <span className="text-[11px] font-black text-ink mt-1">{m.reward}</span>
                  </div>
               ))}
            </div>
         )}
     </div>
  );

  return (
    <div className="flex flex-col h-full w-full relative sm:py-2">
      {/* --- Safe Navigation Tabs --- */}
      <div className="px-4 pt-2 pb-4 border-b border-line sticky top-0 z-20 bg-surface">
         <div className="flex gap-2 sm:gap-4">
            <button 
               onClick={() => { audio.playTap(); setActiveTab('weekly'); }}
               className={cn("flex-1 py-3 rounded-xl font-black text-sm transition-all border", activeTab === 'weekly' ? 'bg-surface-soft border-line text-ink' : 'bg-transparent border-transparent text-ink-muted hover:bg-surface-soft hover:text-ink')}
            >
               7 Day Streak
            </button>
            <button 
               onClick={() => { audio.playTap(); setActiveTab('monthly'); }}
               className={cn("flex-1 py-3 rounded-xl font-black text-sm transition-all border outline-none flex items-center justify-center gap-2", activeTab === 'monthly' ? 'bg-accent-soft border-line text-ink' : 'bg-transparent border-transparent text-ink-muted hover:bg-surface-soft hover:text-ink')}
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
             <div className="flex items-center gap-2 text-[11px] text-ink-muted font-medium tracking-wide">
                 <Shield className="w-3 h-3" /> Missed Day Protection Active
             </div>
             <p className="text-[11px] text-ink-muted mt-1 max-w-[250px] text-center">You receive 1 Free Grace Day per month. Keeps your streak safe.</p>
         </div>
      </div>

      {/* Claim Celebration Overlay */}
      <AnimatePresence>
         {showClaimAnim && (
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               className="fixed inset-0 z-[120] bg-ink/40 flex items-center justify-center pointer-events-none"
            >
               <motion.div 
                  animate={{ rotate: 360 }} 
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-[30%] rounded-full hidden"
               />
               <motion.div
                  initial={{ scale: 0, y: 50 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 1.5, opacity: 0 }}
                  transition={{ type: "spring", damping: 15 }}
                  className="flex flex-col items-center relative z-10"
               >
                  <PackageOpen className="w-24 h-24 text-ink" />
                  <motion.h2 
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ delay: 0.3 }}
                     className="text-4xl font-black text-ink mt-4"
                  >
                     Reward claimed
                  </motion.h2>
                  <motion.p
                     initial={{ opacity: 0 }}
                     animate={{ opacity: 1 }}
                     transition={{ delay: 0.5 }}
                     className="text-ink font-bold mt-2 bg-surface-soft px-4 py-1 border border-line rounded-full"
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
