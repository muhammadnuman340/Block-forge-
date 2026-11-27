import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, Search, ChevronRight, UserCircle2, 
  Crown, Medal, Shield, Sparkles, Clock, Globe2, 
  Users, Flame, Share2, LocateFixed, PackageOpen, LayoutDashboard, Target, Calendar, Timer, Play
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { audio } from './AudioEngine';
import { getDailySeed } from './PRNG';
import { getBestScore } from './EconomyManager';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type LeaderboardCategory = 'global' | 'daily' | 'weekly' | 'monthly' | 'alltime' | 'friends' | 'country' | 'mode' | 'event' | 'achievements' | 'guild';

interface PlayerRank {
  id: string;
  rank: number;
  name: string;
  score: number;
  avatar: string;
  trend: 'up' | 'down' | 'same';
  tier: 'bronze' | 'silver' | 'gold' | 'diamond' | 'master' | 'legend';
  country?: string;
  isMe?: boolean;
}

const INITIAL_PLAYERS: PlayerRank[] = [
  { id: '1', rank: 1, name: 'Viper_X', score: 1450200, avatar: 'V', trend: 'same', tier: 'legend', country: 'US' },
  { id: '2', rank: 2, name: 'AlexTheGreat', score: 1380100, avatar: 'A', trend: 'up', tier: 'legend', country: 'UK' },
  { id: '3', rank: 3, name: 'BlockMaster99', score: 1250050, avatar: 'B', trend: 'down', tier: 'master', country: 'CA' },
  { id: '4', rank: 4, name: 'NeonNinja', score: 1100400, avatar: 'N', trend: 'up', tier: 'master' },
  { id: '5', rank: 5, name: 'CubeCrusher', score: 1050000, avatar: 'C', trend: 'up', tier: 'diamond' },
  { id: '6', rank: 6, name: 'PuzzleKing', score: 990100, avatar: 'P', trend: 'down', tier: 'diamond' },
  { id: '7', rank: 7, name: 'ShadowRealm', score: 850020, avatar: 'S', trend: 'same', tier: 'gold' },
  { id: '8', rank: 8, name: 'CyberDash', score: 820500, avatar: 'C', trend: 'up', tier: 'gold' },
  { id: '42', rank: 42, name: 'YouPlayer', score: 345000, avatar: 'Y', trend: 'up', tier: 'silver', isMe: true },
];

export default function LeaderboardSystem() {
  const [category, setCategory] = useState<LeaderboardCategory>('global');
  const [selectedGridFilter, setSelectedGridFilter] = useState<'all' | 6 | 8 | 10>('all');
  const [search, setSearch] = useState('');
  const [timeLeft, setTimeLeft] = useState('04:12:59');
  const [liveUpdate, setLiveUpdate] = useState<string | null>(null);

  const [players, setPlayers] = useState<PlayerRank[]>([]);

  useEffect(() => {
    const rebuild = () => {
      // Determine dynamic player score from unified EconomyManager
      let myScore = selectedGridFilter === 'all' ? getBestScore() : getBestScore(selectedGridFilter);
      if (category === 'daily') {
          const dailyPlayed = localStorage.getItem('nx_daily_played_' + getDailySeed());
          myScore = dailyPlayed ? parseInt(dailyPlayed, 10) : 0;
      } else if (category === 'weekly') {
          const weeklyPlayed = localStorage.getItem('nx_weekly_played');
          myScore = weeklyPlayed ? parseInt(weeklyPlayed, 10) : 0;
      }
      const myName = localStorage.getItem('nx_opt_username') || 'YouPlayer';
      const myAvatar = myName.charAt(0).toUpperCase();

      // Rebuild leaderboard with real user
      let basePlayers = INITIAL_PLAYERS.filter(p => !p.isMe).map(p => ({ ...p }));
      basePlayers.push({
        id: 'me',
        rank: 0, // calculated below
        name: myName,
        score: myScore,
        avatar: myAvatar,
        trend: 'up',
        tier: myScore >= 1000000 ? 'legend' : (myScore >= 800000 ? 'master' : (myScore >= 600000 ? 'diamond' : (myScore >= 400000 ? 'gold' : 'silver'))),
        isMe: true
      });

      // Sort and assign ranks
      basePlayers.sort((a, b) => b.score - a.score);
      if (category === 'daily') {
          basePlayers.forEach((p) => {
              if (!p.isMe) p.score = Math.floor(p.score * 0.4); // Scale down daily mock scores
          });
          basePlayers.sort((a, b) => b.score - a.score);
      } else if (category === 'weekly') {
          basePlayers.forEach((p) => {
              if (!p.isMe) p.score = Math.floor(p.score * 0.7); // Scale down tournament mock scores
          });
          basePlayers.sort((a, b) => b.score - a.score);
      }
      basePlayers = basePlayers.map((p, idx) => ({ ...p, rank: idx + 1 }));

      setPlayers(basePlayers);
    };

    rebuild();
    window.addEventListener('nx_economy_updated', rebuild);
    return () => window.removeEventListener('nx_economy_updated', rebuild);
  }, [category, selectedGridFilter]);

  // Podium logic
  const top3 = players.slice(0, 3);
  const rest = players.slice(3).filter(p => p.name.toLowerCase().includes(search.toLowerCase()));



  return (
    <div className="flex flex-col h-full w-full bg-[#0a0a0f] text-white relative">
      {/* Live Update Toast */}
      <AnimatePresence>
        {liveUpdate && (
          <motion.div 
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-blue-600 to-nx-cyan px-4 py-2 rounded-full text-black font-bold text-xs shadow-[0_0_20px_rgba(0,240,255,0.4)] whitespace-nowrap flex items-center gap-2"
          >
            <Flame className="w-3.5 h-3.5 animate-pulse" />
            {liveUpdate}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category Tabs */}
      <div className="flex px-4 py-3 overflow-x-auto gap-2 thin-scrollbar border-b border-white/5 shrink-0 bg-black/40 backdrop-blur-md">
         {[
           { id: 'global', label: 'Global', icon: Trophy },
           { id: 'daily', label: 'Daily', icon: Clock },
           { id: 'weekly', label: 'Weekly', icon: Sparkles },
           { id: 'monthly', label: 'Monthly', icon: Crown },
           { id: 'friends', label: 'Friends', icon: Users },
           { id: 'country', label: 'Country', icon: Globe2 },
           { id: 'mode', label: 'Modes', icon: LayoutDashboard },
           { id: 'event', label: 'Event', icon: Flame },
           { id: 'achievements', label: 'Achievements', icon: Target },
           { id: 'guild', label: 'Guilds', icon: Shield },
           { id: 'alltime', label: 'All-Time', icon: Trophy },
         ].map(tab => (
            <button
              key={tab.id}
              onClick={() => { audio.playMenuHover(); setCategory(tab.id as LeaderboardCategory); }}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider whitespace-nowrap transition-all border",
                category === tab.id 
                  ? "bg-nx-cyan/20 border-nx-cyan text-nx-cyan shadow-[0_0_15px_rgba(0,240,255,0.4)]"
                  : "bg-white/5 border-transparent text-white/50 hover:bg-white/10 hover:text-white"
              )}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
         ))}
      </div>

      {/* Podium Area */}
      <div className="pt-8 pb-4 px-4 flex justify-center items-end h-56 sm:h-64 shrink-0 relative">
          <div className="absolute inset-0 bg-gradient-to-b from-fuchsia-900/10 via-nx-cyan/5 to-transparent pointer-events-none" />
          
          {/* Rank 2 */}
          {top3[1] && (
              <div className="flex-1 flex flex-col items-center relative z-10 translate-y-4 hover:-translate-y-1 transition-transform cursor-pointer">
                 <div className="w-12 h-12 rounded-full outline outline-[3px] outline-slate-300 bg-gradient-to-br from-slate-600 to-slate-800 flex items-center justify-center font-bold text-lg mb-2 shadow-[0_0_20px_rgba(203,213,225,0.4)] relative">
                    {top3[1].avatar}
                    {['country', 'global'].includes(category) && top3[1].country && (
                         <div className="absolute -bottom-1 -right-1 text-[8px] bg-black border border-white/20 rounded px-1 font-sans font-bold shadow-md">
                             {top3[1].country}
                         </div>
                    )}
                 </div>
                 <span className="text-xs font-bold text-white mb-0.5 truncate w-20 text-center drop-shadow-md">{top3[1].name}</span>
                 <span className="text-[10px] text-white/70 mb-2 font-mono bg-black/40 px-2 py-0.5 rounded shadow-inner">{top3[1].score.toLocaleString()}</span>
                 <div className="w-full max-w-[80px] bg-gradient-to-t from-black via-slate-800 to-slate-400 h-20 rounded-t-xl border-t border-slate-300 flex flex-col items-center pt-2 relative overflow-hidden shadow-[0_-5px_20px_rgba(203,213,225,0.15)] group">
                    <div className="absolute inset-0 bg-white/5 group-hover:bg-white/10 transition-colors pointer-events-none" />
                    <span className="text-2xl font-black text-white/90 drop-shadow-md">2</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-2 opacity-80 group-hover:scale-110 transition-transform" title="Epic Reward">
                           <Shield className="w-5 h-5 text-slate-300 drop-shadow-sm" />
                       </div>
                    )}
                 </div>
              </div>
          )}

          {/* Rank 1 */}
          {top3[0] && (
              <div className="flex-1 flex flex-col items-center relative z-20 mx-2 hover:-translate-y-1 transition-transform cursor-pointer">
                 <motion.div animate={{ y: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}>
                    <Crown className="w-8 h-8 text-yellow-400 mb-1 drop-shadow-[0_0_15px_rgba(250,204,21,0.8)]" />
                 </motion.div>
                 <div className="w-16 h-16 rounded-full outline outline-[4px] outline-yellow-400 bg-gradient-to-br from-yellow-600 to-amber-800 flex items-center justify-center font-black text-3xl mb-2 shadow-[0_0_35px_rgba(250,204,21,0.6)] relative">
                    <Sparkles className="absolute inset-0 w-full h-full text-white/30 animate-pulse p-1" />
                    <span className="relative z-10 text-white drop-shadow-md">{top3[0].avatar}</span>
                    {['country', 'global'].includes(category) && top3[0].country && (
                         <div className="absolute -bottom-1 -right-1 text-[9px] bg-black border border-white/20 rounded px-1.5 font-sans font-bold shadow-md">
                             {top3[0].country}
                         </div>
                    )}
                 </div>
                 <span className="text-sm font-black text-yellow-400 mb-0.5 truncate w-24 text-center drop-shadow-[0_0_5px_rgba(250,204,21,0.5)]">{top3[0].name}</span>
                 <span className="text-[10px] text-yellow-400/90 mb-2 font-mono bg-yellow-900/40 px-2 py-0.5 rounded shadow-inner">{top3[0].score.toLocaleString()}</span>
                 <div className="w-full max-w-[90px] bg-gradient-to-t from-black via-yellow-900 to-yellow-500 h-28 rounded-t-xl border-t-2 border-yellow-300 flex flex-col items-center pt-2 shadow-[0_-5px_40px_rgba(250,204,21,0.3)] relative overflow-hidden group">
                    <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
                    <span className="text-4xl font-black text-black drop-shadow-[0_2px_10px_rgba(255,255,255,0.5)] z-10">1</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-3 group-hover:scale-110 transition-transform z-10" title="Legendary Chest Reward">
                           <PackageOpen className="w-7 h-7 text-black drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]" />
                       </div>
                    )}
                 </div>
              </div>
          )}

          {/* Rank 3 */}
          {top3[2] && (
              <div className="flex-1 flex flex-col items-center relative z-10 translate-y-8 hover:-translate-y-1 transition-transform cursor-pointer">
                 <div className="w-12 h-12 rounded-full outline outline-[3px] outline-amber-600 bg-gradient-to-br from-amber-700 to-amber-900 flex items-center justify-center font-bold text-lg mb-2 shadow-[0_0_15px_rgba(217,119,6,0.4)] relative">
                    {top3[2].avatar}
                    {['country', 'global'].includes(category) && top3[2].country && (
                         <div className="absolute -bottom-1 -right-1 text-[8px] bg-black border border-white/20 rounded px-1 font-sans font-bold shadow-md">
                             {top3[2].country}
                         </div>
                    )}
                 </div>
                 <span className="text-xs font-bold text-white mb-0.5 truncate w-20 text-center drop-shadow-md">{top3[2].name}</span>
                 <span className="text-[10px] text-white/70 mb-2 font-mono bg-black/40 px-2 py-0.5 rounded shadow-inner">{top3[2].score.toLocaleString()}</span>
                 <div className="w-full max-w-[80px] bg-gradient-to-t from-black via-amber-900/80 to-amber-700 h-16 rounded-t-xl border-t border-amber-600 flex flex-col items-center pt-2 relative overflow-hidden shadow-[0_-5px_15px_rgba(217,119,6,0.15)] group">
                    <div className="absolute inset-0 bg-white/5 group-hover:bg-white/10 transition-colors pointer-events-none" />
                    <span className="text-xl font-black text-white/90 drop-shadow-md">3</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-1 opacity-80 group-hover:scale-110 transition-transform" title="Rare Reward">
                           <Medal className="w-5 h-5 text-amber-200 drop-shadow-sm" />
                       </div>
                    )}
                 </div>
              </div>
          )}
      </div>

      {/* Info Bar */}
      <div className="px-4 py-4 bg-gradient-to-b from-[#0a0a0f] to-black flex flex-col gap-3 shrink-0 relative z-30 border-y border-white/5">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 bg-white/5 px-3 py-1.5 rounded-lg border border-white/10">
                 {['daily', 'weekly', 'event'].includes(category) ? (
                    <>
                      <Clock className="w-4 h-4 text-nx-cyan animate-pulse" />
                      <span className="text-xs uppercase tracking-widest text-white/70">Ends In: <span className="text-nx-cyan font-bold block sm:inline">{timeLeft}</span></span>
                    </>
                 ) : (
                    <>
                      <Globe2 className="w-4 h-4 text-nx-cyan" />
                      <span className="text-xs uppercase tracking-widest text-white/70">Standings: <span className="text-white font-bold">Your Local Best vs Simulated Bracket</span></span>
                    </>
                 )}
              </div>
              <button 
                onClick={() => {
                  audio.playTap();
                  setSearch('');
                  const me = players.find(p => p.isMe);
                  setLiveUpdate(me ? `Your Bracket Rank: #${me.rank} (${me.score.toLocaleString()} PTS)` : 'Located your position in bracket');
                  setTimeout(() => setLiveUpdate(null), 2800);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-white/5 hover:bg-nx-cyan hover:text-black hover:border-nx-cyan text-white/80 rounded-lg border border-white/10 transition-all text-xs font-bold uppercase tracking-wider group"
              >
                 <LocateFixed className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" />
                 Find Me
              </button>
          </div>
          
          {/* Search Bar & Filters */}
          <div className="flex items-center gap-2 relative">
              <div className="relative flex-1">
                  <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input 
                     type="text" 
                     placeholder="Search Global Player..." 
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-nx-cyan/50 focus:bg-white/10 focus:shadow-[0_0_15px_rgba(0,240,255,0.15)] transition-all font-medium"
                  />
              </div>
              <button
                  onClick={() => {
                    audio.playTap();
                    const order: ('all' | 6 | 8 | 10)[] = ['all', 6, 8, 10];
                    const next = order[(order.indexOf(selectedGridFilter) + 1) % order.length];
                    setSelectedGridFilter(next);
                    setLiveUpdate(next === 'all' ? 'Showing All Grid Sizes' : `Filtered by ${next}×${next} Grid`);
                    setTimeout(() => setLiveUpdate(null), 2400);
                  }}
                  aria-label="Cycle Grid Filter"
                  title="Cycle Grid Size Filter"
                  className="h-10 px-3 shrink-0 bg-white/[0.03] hover:bg-white/10 border border-white/10 rounded-xl flex items-center justify-center gap-1.5 transition-colors text-[10px] font-bold uppercase text-white/70"
              >
                  <LayoutDashboard className="w-4 h-4 text-white/70" />
                  <span>{selectedGridFilter === 'all' ? 'All' : `${selectedGridFilter}×${selectedGridFilter}`}</span>
              </button>
          </div>
      </div>

      {/* List Area */}
      <div className="flex-1 overflow-y-auto w-full p-2 space-y-2 pb-20">
          {rest.map(player => (
              <div 
                 key={player.id}
                 className={cn(
                    "flex items-center gap-3 p-3 rounded-2xl border transition-all cursor-pointer hover:-translate-y-0.5",
                    player.isMe 
                       ? "bg-nx-cyan/10 border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.15)]" 
                       : "bg-white/[0.04] border-white/5 hover:bg-white/[0.08]"
                 )}
              >
                  <div className="w-8 text-center font-black text-white/50 text-base flex flex-col justify-center items-center">
                     {player.rank}
                  </div>
                  
                  <div className={cn(
                     "w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl relative shadow-inner overflow-hidden",
                     player.tier === 'legend' ? "bg-gradient-to-br from-fuchsia-600 to-red-600 outline outline-2 outline-fuchsia-400" :
                     player.tier === 'master' ? "bg-gradient-to-br from-red-600 to-orange-600 outline outline-2 outline-red-400" :
                     player.tier === 'diamond' ? "bg-gradient-to-br from-blue-400 to-indigo-600 outline outline-2 outline-blue-400" :
                     player.isMe ? "bg-nx-cyan text-black" : "bg-white/10 text-white"
                  )}>
                     {player.tier === 'legend' && <Sparkles className="absolute opacity-30 animate-pulse w-full h-full p-2" />}
                     <span className="relative z-10">{player.avatar}</span>
                     
                     {['country', 'global'].includes(category) && player.country && (
                         <div className="absolute -bottom-1 -right-1 text-[9px] bg-black border border-white/20 rounded-sm px-1 py-0.5 z-20 font-bold shadow-md">
                             {player.country}
                         </div>
                     )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-2 mb-1">
                         <span className={cn("font-bold truncate text-sm sm:text-base", player.isMe ? "text-nx-cyan" : "text-white")}>{player.name}</span>
                         {player.isMe && <span className="px-1.5 py-0.5 bg-nx-cyan text-black text-[9px] uppercase tracking-widest font-black rounded shadow-[0_0_5px_rgba(0,240,255,0.5)]">YOU</span>}
                         {player.tier === 'legend' && <Crown className="w-3.5 h-3.5 text-yellow-400" />}
                     </div>
                     <div className="flex items-center gap-3 text-xs">
                        <span className="font-mono text-white/80 font-bold bg-black/40 px-2 py-0.5 rounded text-[10px] sm:text-xs tracking-wider">{player.score.toLocaleString()} PTS</span>
                        <span className={cn(
                           "text-[9px] uppercase tracking-widest font-black px-1.5 py-0.5 rounded",
                           player.tier === 'legend' ? "bg-fuchsia-500/20 text-fuchsia-400" :
                           player.tier === 'master' ? "bg-red-500/20 text-red-400" :
                           player.tier === 'diamond' ? "bg-blue-500/20 text-blue-400" :
                           player.tier === 'gold' ? "bg-yellow-500/20 text-yellow-500" :
                           player.tier === 'silver' ? "bg-slate-400/20 text-slate-400" :
                           "bg-orange-800/20 text-orange-700"
                        )}>{player.tier}</span>
                     </div>
                  </div>

                  {['friends', 'guild'].includes(category) && !player.isMe ? (
                     <button
                         onClick={(e) => {
                            e.stopPropagation();
                            audio.playTap();
                            setLiveUpdate(`${player.name} marked as your active Rival target!`);
                            setTimeout(() => setLiveUpdate(null), 2800);
                         }}
                         className="px-4 py-2 bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:from-fuchsia-500 hover:to-purple-500 text-white font-black text-[10px] sm:text-xs uppercase tracking-widest rounded-lg transition-all shadow-[0_0_15px_rgba(217,70,239,0.4)] shrink-0"
                     >
                         Rival
                     </button>
                  ) : (
                     <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center justify-end w-12 shrink-0 bg-black/20 py-1.5 rounded-lg">
                           {player.trend === 'up' && <div className="text-nx-green font-black text-sm flex items-center pr-2">▲</div>}
                           {player.trend === 'down' && <div className="text-red-500 font-black text-sm flex items-center pr-2">▼</div>}
                           {player.trend === 'same' && <div className="text-white/20 font-black text-sm flex items-center pr-2">—</div>}
                        </div>
                        {category === 'daily' && (
                           <button 
                              onClick={(e) => { 
                                 e.stopPropagation(); 
                                 audio.playTap(); 
                                 setLiveUpdate(`Replay preview for ${player.name} is simulated locally`);
                                 setTimeout(() => setLiveUpdate(null), 2800);
                              }}
                              className="px-2 py-1 bg-white/5 hover:bg-white/10 rounded border border-white/10 transition-colors flex items-center gap-1 group"
                              title="Watch Replay"
                           >
                              <Play className="w-3 h-3 fill-white/50 group-hover:fill-nx-cyan transition-colors" />
                              <span className="text-[8px] uppercase font-bold text-white/50 group-hover:text-nx-cyan">Watch</span>
                           </button>
                        )}
                     </div>
                  )}
              </div>
          ))}

          {/* Load More */}
          <button
              onClick={() => {
                audio.playTap();
                setLiveUpdate(`All ${players.length} bracket contenders are currently displayed.`);
                setTimeout(() => setLiveUpdate(null), 2600);
              }}
              className="w-full py-6 text-xs font-bold text-white/30 uppercase tracking-widest hover:text-white/70 transition-colors bg-white/[0.02] rounded-xl hover:bg-white/[0.05] mt-2 border border-dashed border-white/10 hover:border-white/30"
          >
              Load More Players
          </button>
      </div>

       {/* Floating Action Buttons */}
       <div className="absolute bottom-6 right-6 z-50 flex flex-col gap-3 items-end pointer-events-none">
           <button 
             onClick={() => {
               audio.playPickup();
               const me = players.find(p => p.isMe);
               const summary = me ? `Block Forge Rank #${me.rank} (${me.score.toLocaleString()} PTS)` : 'Block Forge Leaderboard';
               try {
                 if (typeof navigator !== 'undefined' && navigator.clipboard) {
                   navigator.clipboard.writeText(summary).catch(() => {});
                 }
               } catch {}
               setLiveUpdate(`${summary} copied to clipboard!`);
               setTimeout(() => setLiveUpdate(null), 2800);
             }}
             aria-label="Share Rank"
             className="pointer-events-auto w-12 h-12 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-[0_0_20px_rgba(79,70,229,0.5)] flex items-center justify-center transition-all hover:scale-110 active:scale-95 group relative"
           >
               <Share2 className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
               <span className="absolute right-14 bg-black/80 text-white text-[10px] uppercase font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Share Rank</span>
           </button>
       </div>
    </div>
  );
}
