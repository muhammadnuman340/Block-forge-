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
    <div className="flex flex-col h-full w-full bg-surface text-ink relative">
      {/* Live Update Toast */}
      <AnimatePresence>
        {liveUpdate && (
          <motion.div 
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full text-white font-bold text-xs whitespace-nowrap flex items-center gap-2 bg-ink"
          >
            <Flame className="w-3.5 h-3.5" />
            {liveUpdate}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Category Tabs */}
      <div className="flex px-4 py-3 overflow-x-auto gap-2 thin-scrollbar border-b border-line shrink-0 bg-surface-soft">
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
                "flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs whitespace-nowrap transition-all border",
                category === tab.id 
                  ? "bg-surface-soft border-ink text-ink"
                  : "bg-surface-soft border-transparent text-ink-muted hover:bg-surface-soft hover:text-ink"
              )}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
         ))}
      </div>

      {/* Podium Area */}
      <div className="pt-8 pb-4 px-4 flex justify-center items-end h-56 sm:h-64 shrink-0 relative">
          <div className="absolute inset-0 pointer-events-none bg-surface-soft" />
          
          {/* Rank 2 */}
          {top3[1] && (
              <div className="flex-1 flex flex-col items-center relative z-10 translate-y-4 hover:-translate-y-1 transition-transform cursor-pointer">
                 <div className="w-12 h-12 rounded-full outline outline-[3px] outline-line-strong flex items-center justify-center font-bold text-lg mb-2 relative bg-surface">
                    {top3[1].avatar}
                    {['country', 'global'].includes(category) && top3[1].country && (
                         <div className="absolute -bottom-1 -right-1 text-[11px] bg-surface border border-line-strong rounded px-1 font-sans font-bold">
                             {top3[1].country}
                         </div>
                    )}
                 </div>
                 <span className="text-xs font-bold text-ink mb-0.5 truncate w-20 text-center">{top3[1].name}</span>
                 <span className="text-[11px] text-ink mb-2 tabular-nums bg-surface-soft px-2 py-0.5 rounded">{top3[1].score.toLocaleString()}</span>
                 <div className="w-full max-w-[80px] h-20 rounded-t-xl border-t border-line-strong flex flex-col items-center pt-2 relative overflow-hidden group bg-surface">
                    <div className="absolute inset-0 bg-surface-soft group-hover:bg-surface-soft transition-colors pointer-events-none" />
                    <span className="text-2xl font-black text-ink">2</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-2 opacity-80 group-hover:scale-110 transition-transform" title="Epic Reward">
                           <Shield className="w-5 h-5 text-ink" />
                       </div>
                    )}
                 </div>
              </div>
          )}

          {/* Rank 1 */}
          {top3[0] && (
              <div className="flex-1 flex flex-col items-center relative z-20 mx-2 hover:-translate-y-1 transition-transform cursor-pointer">
                 <motion.div animate={{ y: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}>
                    <Crown className="w-8 h-8 text-ink mb-1" />
                 </motion.div>
                 <div className="w-16 h-16 rounded-full outline outline-[4px] outline-ink flex items-center justify-center font-black text-3xl mb-2 relative bg-accent">
                    <Sparkles className="absolute inset-0 w-full h-full text-ink-muted p-1" />
                    <span className="relative z-10 text-ink">{top3[0].avatar}</span>
                    {['country', 'global'].includes(category) && top3[0].country && (
                         <div className="absolute -bottom-1 -right-1 text-[11px] bg-surface border border-line-strong rounded px-1.5 font-sans font-bold">
                             {top3[0].country}
                         </div>
                    )}
                 </div>
                 <span className="text-sm font-black text-ink mb-0.5 truncate w-24 text-center">{top3[0].name}</span>
                 <span className="text-[11px] text-ink mb-2 tabular-nums bg-accent-soft px-2 py-0.5 rounded">{top3[0].score.toLocaleString()}</span>
                 <div className="w-full max-w-[90px] h-28 rounded-t-xl border-t-2 border-ink flex flex-col items-center pt-2 relative overflow-hidden group bg-surface">
                    <div className="absolute inset-x-0 top-0 h-1/2 pointer-events-none bg-surface-soft" />
                    <span className="text-4xl font-black text-ink z-10">1</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-3 group-hover:scale-110 transition-transform z-10" title="Legendary Chest Reward">
                           <PackageOpen className="w-7 h-7 text-ink" />
                       </div>
                    )}
                 </div>
              </div>
          )}

          {/* Rank 3 */}
          {top3[2] && (
              <div className="flex-1 flex flex-col items-center relative z-10 translate-y-8 hover:-translate-y-1 transition-transform cursor-pointer">
                 <div className="w-12 h-12 rounded-full outline outline-[3px] outline-ink flex items-center justify-center font-bold text-lg mb-2 relative bg-accent">
                    {top3[2].avatar}
                    {['country', 'global'].includes(category) && top3[2].country && (
                         <div className="absolute -bottom-1 -right-1 text-[11px] bg-surface border border-line-strong rounded px-1 font-sans font-bold">
                             {top3[2].country}
                         </div>
                    )}
                 </div>
                 <span className="text-xs font-bold text-ink mb-0.5 truncate w-20 text-center">{top3[2].name}</span>
                 <span className="text-[11px] text-ink mb-2 tabular-nums bg-surface-soft px-2 py-0.5 rounded">{top3[2].score.toLocaleString()}</span>
                 <div className="w-full max-w-[80px] h-16 rounded-t-xl border-t border-ink flex flex-col items-center pt-2 relative overflow-hidden group bg-surface">
                    <div className="absolute inset-0 bg-surface-soft group-hover:bg-surface-soft transition-colors pointer-events-none" />
                    <span className="text-xl font-black text-ink">3</span>
                    {['daily', 'weekly', 'event'].includes(category) && (
                       <div className="mt-auto mb-1 opacity-80 group-hover:scale-110 transition-transform" title="Rare Reward">
                           <Medal className="w-5 h-5 text-ink" />
                       </div>
                    )}
                 </div>
              </div>
          )}
      </div>

      {/* Info Bar */}
      <div className="px-4 py-4 flex flex-col gap-3 shrink-0 relative z-30 border-y border-line bg-surface">
          <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 bg-surface-soft px-3 py-1.5 rounded-lg border border-line">
                 {['daily', 'weekly', 'event'].includes(category) ? (
                    <>
                      <Clock className="w-4 h-4 text-ink" />
                      <span className="text-xs text-ink">Ends In: <span className="text-ink font-bold block sm:inline">{timeLeft}</span></span>
                    </>
                 ) : (
                    <>
                      <Globe2 className="w-4 h-4 text-ink" />
                      <span className="text-xs text-ink">Standings: <span className="text-ink font-bold">Your Local Best vs Simulated Bracket</span></span>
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
                className="flex items-center gap-1.5 px-4 py-2 bg-surface-soft hover:bg-ink hover:text-ink hover:border-ink text-ink rounded-lg border border-line transition-all text-xs font-bold group hover:text-ink hover:text-white"
              >
                 <LocateFixed className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-500" />
                 Find Me
              </button>
          </div>
          
          {/* Search Bar & Filters */}
          <div className="flex items-center gap-2 relative">
              <div className="relative flex-1">
                  <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input 
                     type="text" 
                     placeholder="Search Global Player..." 
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     className="w-full bg-surface-soft border border-line rounded-xl py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink focus:bg-surface-soft transition-all font-medium"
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
                  className="h-10 px-3 shrink-0 bg-surface-soft hover:bg-surface-soft border border-line rounded-xl flex items-center justify-center gap-1.5 transition-colors text-[11px] font-bold text-ink"
              >
                  <LayoutDashboard className="w-4 h-4 text-ink" />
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
                       ? "bg-surface-soft border-ink" 
                       : "bg-surface-soft border-line hover:bg-surface-soft"
                 )}
              >
                  <div className="w-8 text-center font-black text-ink-muted text-base flex flex-col justify-center items-center">
                     {player.rank}
                  </div>
                  
                  <div className={cn(
                     "w-12 h-12 rounded-xl flex items-center justify-center font-bold text-xl relative overflow-hidden",
                     player.tier === 'legend' ? "outline outline-2 outline-ink bg-ink" :
                     player.tier === 'master' ? "outline outline-2 outline-danger bg-danger" :
                     player.tier === 'diamond' ? "outline outline-2 outline-ink bg-ink" :
                     player.isMe ? "bg-ink text-white" : "bg-surface-soft text-ink"
                  )}>
                     {player.tier === 'legend' && <Sparkles className="absolute opacity-30 w-full h-full p-2" />}
                     <span className="relative z-10">{player.avatar}</span>
                     
                     {['country', 'global'].includes(category) && player.country && (
                         <div className="absolute -bottom-1 -right-1 text-[11px] bg-surface border border-line-strong rounded-sm px-1 py-0.5 z-20 font-bold">
                             {player.country}
                         </div>
                     )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                     <div className="flex items-center gap-2 mb-1">
                         <span className={cn("font-bold truncate text-sm sm:text-base", player.isMe ? "text-ink" : "text-ink")}>{player.name}</span>
                         {player.isMe && <span className="px-1.5 py-0.5 bg-ink text-white text-[11px] font-black rounded">You</span>}
                         {player.tier === 'legend' && <Crown className="w-3.5 h-3.5 text-ink" />}
                     </div>
                     <div className="flex items-center gap-3 text-xs">
                        <span className="tabular-nums text-ink font-bold bg-surface-soft px-2 py-0.5 rounded text-[11px] sm:text-xs">{player.score.toLocaleString()} PTS</span>
                        <span className={cn(
                           "text-[11px] font-black px-1.5 py-0.5 rounded",
                           player.tier === 'legend' ? "bg-surface-soft text-ink" :
                           player.tier === 'master' ? "bg-danger/10 text-danger" :
                           player.tier === 'diamond' ? "bg-surface-soft text-ink" :
                           player.tier === 'gold' ? "bg-accent-soft text-ink" :
                           player.tier === 'silver' ? "bg-surface-soft text-ink-muted" :
                           "bg-accent-soft text-ink"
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
                         className="px-4 py-2 text-white font-black text-[11px] sm:text-xs rounded-lg transition-all shrink-0 bg-ink"
                     >
                         Rival
                     </button>
                  ) : (
                     <div className="flex flex-col items-end gap-1">
                        <div className="flex items-center justify-end w-12 shrink-0 bg-surface-soft py-1.5 rounded-lg">
                           {player.trend === 'up' && <div className="text-success font-black text-sm flex items-center pr-2">▲</div>}
                           {player.trend === 'down' && <div className="text-danger font-black text-sm flex items-center pr-2">▼</div>}
                           {player.trend === 'same' && <div className="text-ink-muted font-black text-sm flex items-center pr-2">—</div>}
                        </div>
                        {category === 'daily' && (
                           <button 
                              onClick={(e) => { 
                                 e.stopPropagation(); 
                                 audio.playTap(); 
                                 setLiveUpdate(`Replay preview for ${player.name} is simulated locally`);
                                 setTimeout(() => setLiveUpdate(null), 2800);
                              }}
                              className="px-2 py-1 bg-surface-soft hover:bg-surface-soft rounded border border-line transition-colors flex items-center gap-1 group"
                              title="Watch Replay"
                           >
                              <Play className="w-3 h-3 fill-ink-muted group-hover:fill-ink transition-colors" />
                              <span className="text-[11px] font-bold text-ink-muted group-hover:text-ink">Watch</span>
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
              className="w-full py-6 text-xs font-bold text-ink-muted hover:text-ink transition-colors bg-surface-soft rounded-xl hover:bg-surface-soft mt-2 border border-dashed border-line hover:border-line-strong"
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
             className="pointer-events-auto w-12 h-12 bg-ink hover:bg-ink text-white rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95 group relative hover:text-ink hover:text-white"
           >
               <Share2 className="w-5 h-5 group-hover:-translate-y-0.5 transition-transform" />
               <span className="absolute right-14 bg-surface text-ink text-[11px] font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Share Rank</span>
           </button>
       </div>
    </div>
  );
}
