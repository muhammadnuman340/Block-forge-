import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Shield, Trophy, Star, History, Hexagon,
  Settings, Share2, Copy, EyeOff, LayoutGrid, Award,
  Flame, Zap, Clock, CalendarDays, CheckCircle2, Crown, Users
} from 'lucide-react';
import { audio } from './AudioEngine';
import { getBestScore } from './EconomyManager';
import AchievementsSystem from './AchievementsSystem';
import ThemesSystem from './ThemesSystem';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type ProfileTab = 'stats' | 'achievements' | 'history' | 'cosmetics' | 'social';

export default function PlayerProfileSystem() {
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const highestScore = Math.max(
    124500,
    getBestScore(6),
    getBestScore(8),
    getBestScore(10)
  );

  const handleCopyFriendCode = () => {
    audio.playTap();
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText('NMNX-8492-XBT').catch(() => {});
      }
    } catch {}
    setProfileNotice('Friend Code NMNX-8492-XBT copied to clipboard!');
  };

  const handleShareProfile = () => {
    audio.playTap();
    const username = localStorage.getItem('nx_opt_username') || 'Guest User';
    const summary = `Block Forge Profile: ${username} • Best Score: ${highestScore.toLocaleString()} • Friend Code: NMNX-8492-XBT`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
    } catch {}
    setProfileNotice('Profile summary copied to clipboard!');
  };
  
  return (
    <div className="flex flex-col h-full w-full bg-[#0a0a0f] text-white">
      {/* Top Profile Banner area */}
      <div className="relative px-4 pt-6 pb-4 bg-gradient-to-b from-[#1a1a24] to-[#0a0a0f] border-b border-white/5 shrink-0 overflow-hidden">
         {/* Background animated elements */}
         <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-nx-cyan/20 to-transparent opacity-50" />
         <div className="absolute top-0 right-0 w-64 h-64 bg-nx-magenta/10 blur-[50px] rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
         
         {/* Top Actions */}
         <div className="absolute top-4 right-4 flex gap-2 z-20">
             <button
                 onClick={() => { audio.playTap(); setActiveTab('cosmetics'); }}
                 aria-label="Customize Profile Themes"
                 className="p-2 bg-black/40 hover:bg-white/10 rounded-xl border border-white/10 transition-colors"
                 title="Customize Profile Themes"
             >
                 <Settings className="w-4 h-4 text-white/70" />
             </button>
             <button
                 onClick={handleShareProfile}
                 aria-label="Share Profile"
                 className="p-2 bg-black/40 hover:bg-white/10 rounded-xl border border-white/10 transition-colors"
                 title="Share Profile"
             >
                 <Share2 className="w-4 h-4 text-white/70" />
             </button>
         </div>

         <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 relative z-10">
             {/* Avatar Area */}
             <div className="relative group shrink-0">
                 <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-tr from-nx-cyan to-blue-600 p-[3px] shadow-[0_0_25px_rgba(0,240,255,0.3)]">
                     <div className="w-full h-full rounded-full bg-gradient-to-br from-[#121629] to-[#0a0a0f] flex items-center justify-center overflow-hidden border-2 border-[#0a0a0f]">
                        <span className="text-3xl sm:text-4xl font-black italic tracking-wider text-nx-cyan drop-shadow-[0_0_12px_rgba(0,240,255,0.6)] uppercase">
                          {(localStorage.getItem('nx_opt_username') || 'NX').trim().slice(0, 2).toUpperCase()}
                        </span>
                     </div>
                 </div>
                 
                 {/* Level Badge */}
                 <div className="absolute -bottom-2 sm:-bottom-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-nx-magenta to-nx-cyan px-3 py-0.5 sm:py-1 rounded-full border-2 border-[#0a0a0f] text-[10px] sm:text-xs font-black tracking-widest text-white shadow-lg">
                     LV {localStorage.getItem('nx_level') || '1'}
                 </div>
                 
                 <button
                    onClick={() => { audio.playTap(); setActiveTab('cosmetics'); }}
                    aria-label="Open Cosmetics"
                    className="absolute top-0 right-0 w-8 h-8 bg-black/80 rounded-full border border-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity transform hover:scale-110"
                 >
                    <LayoutGrid className="w-4 h-4 text-white/70" />
                 </button>
             </div>

             {/* Identity Info */}
             <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start mt-2 sm:mt-0 text-center sm:text-left">
                 <div className="flex items-center gap-2 mb-1">
                     <h1 className="text-2xl sm:text-3xl font-black italic tracking-widest uppercase">
                         {localStorage.getItem('nx_opt_username') || 'Guest User'}
                     </h1>
                     <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase bg-white/10 border border-white/20 rounded text-white/70">
                         LOCAL
                     </span>
                 </div>
                 
                 <div className="flex items-center gap-2 px-2 py-1 bg-black/30 rounded-lg border border-white/5 mb-3 inline-flex">
                     <Star className="w-3.5 h-3.5 text-nx-cyan" fill="currentColor"/>
                     <span className="text-xs font-bold text-white/70">"Combo King"</span>
                 </div>

                 {/* Badges / Flairs */}
                 <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                     <div className="flex items-center gap-1.5 px-2.5 py-1 bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                         <Crown className="w-3.5 h-3.5" /> Founder
                     </div>
                     <div className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                         <Trophy className="w-3.5 h-3.5" /> Top 100
                     </div>
                 </div>
             </div>
         </div>
      </div>

      {/* Tabs */}
      <div className="px-2 py-2 bg-[#0a0a0f] border-b border-white/5 shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex bg-black/40 p-1 rounded-xl w-full border border-white/5 min-w-max gap-1">
              {[
                  { id: 'stats', label: 'Stats', icon: Zap },
                  { id: 'achievements', label: 'Legacy', icon: Award },
                  { id: 'history', label: 'Matches', icon: History },
                  { id: 'cosmetics', label: 'Cosmetics', icon: LayoutGrid },
                  { id: 'social', label: 'Social', icon: Users },
              ].map(tab => (
                 <button 
                    key={tab.id}
                    onClick={() => { audio.playMenuHover(); setActiveTab(tab.id as any); }}
                    className={cn(
                        "flex flex-col items-center justify-center p-2 rounded-lg transition-all min-w-[75px] sm:min-w-[90px]",
                        activeTab === tab.id 
                            ? "bg-white/10 text-white shadow-md border border-white/10" 
                            : "text-white/40 hover:text-white/80 hover:bg-white/5"
                    )}
                 >
                     <tab.icon className="w-4 h-4 mb-1" />
                     <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest">{tab.label}</span>
                 </button>
             ))}
          </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-24">
         {profileNotice && (
           <div role="status" className="mb-3 p-3 rounded-xl bg-nx-cyan/10 border border-nx-cyan/30 text-nx-cyan text-xs font-bold text-center">
             {profileNotice}
           </div>
         )}
         <AnimatePresence mode="popLayout">
            {activeTab === 'stats' && (
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-4"
                >
                    {/* Prestige Rank Banner */}
                    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-900/40 to-nx-cyan/20 border border-nx-cyan/30 p-4 sm:p-5 flex items-center justify-between shadow-[0_0_20px_rgba(0,240,255,0.1)]">
                         <div className="absolute right-0 top-0 bottom-0 w-32 bg-gradient-to-l from-nx-cyan/20 to-transparent mix-blend-overlay" />
                         
                         <div className="flex items-center gap-4 relative z-10">
                             <div className="w-14 h-14 bg-[#0a0a0f] rounded-xl flex items-center justify-center border-2 border-nx-cyan shadow-[0_0_15px_rgba(0,240,255,0.4)]">
                                 <Trophy className="w-7 h-7 text-nx-cyan" />
                             </div>
                             <div>
                                 <div className="text-[10px] uppercase font-bold tracking-widest text-nx-cyan mb-1">Current Rank</div>
                                 <h2 className="text-2xl font-black italic tracking-widest text-white drop-shadow-md">DIAMOND I</h2>
                             </div>
                         </div>
                         <div className="relative z-10 text-right hidden sm:block">
                             <div className="text-white/50 text-[10px] font-bold uppercase tracking-wider mb-1">Rank Points</div>
                             <div className="text-lg font-black text-white">12,450 <span className="text-nx-cyan text-xs">RP</span></div>
                         </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <StatCard icon={Award} title="Highest Score" value={highestScore.toLocaleString()} highlight />
                        <StatCard icon={Hexagon} title="Total Sessions" value="1,402" />
                        <StatCard icon={Zap} title="Best Combo" value="24x" highlight color="text-orange-400" />
                        <StatCard icon={LayoutGrid} title="Lines Cleared" value="8,450" />
                        <StatCard icon={Star} title="Global Rank" value="#432" color="text-yellow-400" />
                        <StatCard icon={Clock} title="Time Played" value="142h" />
                    </div>

                    {/* Completion */}
                    <div className="bg-[#12121a] rounded-2xl border border-white/10 p-4">
                        <div className="flex justify-between items-end mb-3">
                            <span className="text-xs font-bold text-white/50 uppercase tracking-widest flex items-center gap-1.5"><Shield className="w-4 h-4 text-emerald-400" /> Achievement Progress</span>
                            <span className="text-sm font-black text-emerald-400">84%</span>
                        </div>
                        <div className="w-full h-2 bg-black rounded-full overflow-hidden border border-white/5">
                            <div className="h-full bg-emerald-400 w-[84%] shadow-[0_0_10px_rgba(52,211,153,0.5)]" />
                        </div>
                    </div>
                </motion.div>
            )}

            {activeTab === 'history' && (
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-3"
                >
                    <h3 className="text-xs font-bold uppercase tracking-widest text-white/50 px-1 mb-2">Recent Matches</h3>
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="bg-[#12121a] border border-white/10 rounded-xl p-3 sm:p-4 flex items-center justify-between hover:bg-white/5 transition-colors cursor-default">
                             <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 rounded-lg bg-black/50 border border-white/5 flex items-center justify-center shrink-0">
                                      <span className="text-xs font-bold text-white/30">#{i}</span>
                                  </div>
                                  <div>
                                      <div className="text-sm font-bold text-white mb-0.5">Classic Mode</div>
                                      <div className="text-[10px] text-white/40 flex items-center gap-2">
                                          <CalendarDays className="w-3 h-3" /> {i === 1 ? 'Today' : `${i} days ago`}
                                      </div>
                                  </div>
                             </div>
                             <div className="text-right">
                                  <div className="text-sm font-black text-nx-cyan mb-0.5">{(125000 - i * 15000).toLocaleString()}</div>
                                  <div className="text-[10px] text-white/40 uppercase tracking-wider font-bold">Score</div>
                             </div>
                        </div>
                    ))}
                </motion.div>
            )}

            {activeTab === 'social' && (
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col items-center justify-center py-10"
                >
                    <div className="bg-[#12121a] border border-white/10 rounded-2xl p-6 flex flex-col items-center text-center w-full max-w-sm">
                        <Users className="w-12 h-12 text-blue-400 mb-4 opacity-50" />
                        <h3 className="text-lg font-bold mb-2">Friend Code</h3>
                        <p className="text-xs text-white/50 mb-6">Share this code with friends so they can add you and view your score runs.</p>
                        
                        <div className="w-full flex items-center gap-2 bg-black/60 p-2 rounded-xl border border-white/10">
                            <div className="flex-1 font-mono text-nx-cyan font-bold tracking-[0.2em]">NMNX-8492-XBT</div>
                            <button
                                onClick={handleCopyFriendCode}
                                aria-label="Copy Friend Code"
                                className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
                            >
                                <Copy className="w-4 h-4 text-white/80" />
                            </button>
                        </div>
                    </div>
                </motion.div>
            )}

            {activeTab === 'achievements' && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-2xl overflow-hidden border border-white/10"
                >
                    <AchievementsSystem />
                </motion.div>
            )}

            {activeTab === 'cosmetics' && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-2xl overflow-hidden border border-white/10"
                >
                    <ThemesSystem />
                </motion.div>
            )}
         </AnimatePresence>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, title, value, highlight, color = 'text-nx-cyan' }: any) {
    return (
        <div className={cn(
            "rounded-2xl border p-3 flex flex-col",
            highlight ? "bg-white/5 border-white/20" : "bg-black/50 border-white/5"
        )}>
            <div className="flex items-center gap-1.5 mb-2">
                <Icon className={cn("w-3.5 h-3.5", color)} />
                <span className="text-[9px] font-bold uppercase tracking-widest text-white/50 truncate">{title}</span>
            </div>
            <div className="text-base sm:text-lg font-black tracking-wide text-white">
                {value}
            </div>
        </div>
    )
}
