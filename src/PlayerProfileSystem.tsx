import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, Shield, Trophy, Star, History, Hexagon,
  Settings, Share2, Copy, EyeOff, LayoutGrid, Award,
  Flame, Zap, Clock, CalendarDays, CheckCircle2, Crown, Users
} from 'lucide-react';
import { audio } from './AudioEngine';
import { getPlayerName, setPlayerName, playerInitials, PLAYER_NAME_MAX } from './playerName';
import { getBestScore, getLevel } from './EconomyManager';
import { getLifetimeStats, formatPlayTime, getRecentGames, HISTORY_MAX } from './lifetimeStats';
import { getRankTier } from './game/GameTypes';
import { renderScoreCard } from './game/scoreCard';
import { shareOrDownload } from './shareFile';
import AchievementsSystem from './AchievementsSystem';
import ThemesSystem from './ThemesSystem';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MODE_LABELS: Record<string, string> = {
  classic: 'Classic', endless: 'Endless', zen: 'Zen', time_attack: 'Blitz', survival: 'Survival',
  level: 'Campaign', campaign: 'Campaign', ghost: 'Ghost rival', event: 'Neon clash', weekly: 'Tournament',
  daily: 'Daily', puzzle: 'Puzzle lab', dna: 'DNA lab', hardcore: 'Hardcore',
};

const formatWhen = (at: number) => {
  const days = Math.floor((Date.now() - at) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(at).toLocaleDateString();
};

type ProfileTab = 'stats' | 'achievements' | 'history' | 'cosmetics' | 'social';

export default function PlayerProfileSystem() {
    const [playerName, setPlayerNameState] = useState<string>(() => getPlayerName());
    const [isEditingName, setIsEditingName] = useState(false);
    const [nameDraft, setNameDraft] = useState('');
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  const lifetime = getLifetimeStats();
  const recentGames = getRecentGames();
  const highestScore = Math.max(
    getBestScore(6),
    getBestScore(8),
    getBestScore(10)
  );

  const [shareNote, setShareNote] = useState<string | null>(null);
  const handleShareBest = async () => {
    audio.playTap();
    try {
      const blob = await renderScoreCard({ score: highestScore, isNewBest: false, modeLabel: 'Best score', gridSize: 8, linesCleared: lifetime.linesCleared, maxCombo: lifetime.bestCombo });
      const res = await shareOrDownload(blob, `block-forge-best-${highestScore}.png`, `My best in Block Forge: ${highestScore.toLocaleString()}`);
      setShareNote(res === 'downloaded' ? 'Image saved to your downloads.' : res === 'shared' ? 'Shared.' : null);
    } catch {
      setShareNote('Could not make the image. Try again.');
    }
  };

  const handleShareProfile = () => {
    audio.playTap();
    const username = getPlayerName();
    const summary = `${username} in Block Forge · best score ${highestScore.toLocaleString()}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
    } catch {}
    setProfileNotice('Copied to clipboard.');
  };
  
  return (
    <div className="flex flex-col h-full w-full bg-surface text-ink">
      {/* Top Profile Banner area */}
      <div className="relative px-4 pt-6 pb-4 border-b border-line shrink-0 overflow-hidden bg-surface">
         {/* Background animated elements */}
         <div className="absolute top-0 left-0 w-full h-32 opacity-50 bg-surface-soft" />
         <div className="absolute top-0 right-0 w-64 h-64 bg-surface-soft hidden rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
         
         {/* Top Actions */}
         <div className="absolute top-4 right-4 flex gap-2 z-20">
             <button
                 onClick={() => { audio.playTap(); setActiveTab('cosmetics'); }}
                 aria-label="Customize Profile Themes"
                 className="p-2 bg-surface-soft hover:bg-surface-soft rounded-xl border border-line transition-colors"
                 title="Customize Profile Themes"
             >
                 <Settings className="w-4 h-4 text-ink" />
             </button>
             <button
                 onClick={handleShareProfile}
                 aria-label="Share Profile"
                 className="p-2 bg-surface-soft hover:bg-surface-soft rounded-xl border border-line transition-colors"
                 title="Share Profile"
             >
                 <Share2 className="w-4 h-4 text-ink" />
             </button>
         </div>

         <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 sm:gap-6 relative z-10">
             {/* Avatar Area */}
             <div className="relative group shrink-0">
                 <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-[3px] bg-ink">
                     <div className="w-full h-full rounded-full flex items-center justify-center overflow-hidden border-2 border-line bg-surface">
                        <span className="text-3xl sm:text-4xl font-black text-ink">
                          {playerInitials(playerName)}
                        </span>
                     </div>
                 </div>
                 
                 {/* Level Badge */}
                 <div className="absolute -bottom-2 sm:-bottom-3 left-1/2 -translate-x-1/2 px-3 py-0.5 sm:py-1 rounded-full border-2 border-line text-[13px] sm:text-xs font-black text-white bg-ink">
                     LV {localStorage.getItem('nx_level') || '1'}
                 </div>
                 
                 <button
                    onClick={() => { audio.playTap(); setActiveTab('cosmetics'); }}
                    aria-label="Open Cosmetics"
                    className="absolute top-0 right-0 w-8 h-8 bg-surface rounded-full border border-line-strong flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity transform hover:scale-110"
                 >
                    <LayoutGrid className="w-4 h-4 text-ink" />
                 </button>
             </div>

             {/* Identity Info */}
             <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start mt-2 sm:mt-0 text-center sm:text-left">
                 <div className="flex items-center gap-2 mb-1">
                     {isEditingName ? (
                         <form
                             className="flex items-center gap-2"
                             onSubmit={(e) => { e.preventDefault(); setPlayerNameState(setPlayerName(nameDraft)); setIsEditingName(false); audio.playTap(); }}
                         >
                             <label htmlFor="profile-name" className="sr-only">Player name</label>
                             <input
                                 id="profile-name"
                                 autoFocus
                                 value={nameDraft}
                                 maxLength={PLAYER_NAME_MAX}
                                 onChange={(e) => setNameDraft(e.target.value)}
                                 onKeyDown={(e) => { if (e.key === 'Escape') setIsEditingName(false); }}
                                 className="min-h-[44px] w-[12ch] px-3 rounded-xl border-[1.5px] border-line-strong bg-surface text-ink text-base font-semibold focus:border-ink"
                             />
                             <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-ink text-white font-display font-bold">Save</button>
                         </form>
                     ) : (
                         <>
                             <h1 className="font-display text-2xl sm:text-3xl font-extrabold">{playerName}</h1>
                             <button
                                 type="button"
                                 onClick={() => { setNameDraft(playerName); setIsEditingName(true); }}
                                 className="min-h-[44px] px-2 text-[14px] font-semibold text-ink underline underline-offset-2"
                             >
                                 Edit name
                             </button>
                         </>
                     )}
                     <span className="px-1.5 py-0.5 text-[13px] tabular-nums font-bold bg-surface-soft border border-line-strong rounded text-ink">
                         Local
                     </span>
                 </div>
             </div>
         </div>
      </div>

      {/* Tabs */}
      <div className="px-2 py-2 bg-surface border-b border-line shrink-0 overflow-x-auto no-scrollbar">
          <div className="flex bg-surface-soft p-1 rounded-xl w-full border border-line min-w-max gap-1">
              {[
                  { id: 'stats', label: 'Stats', icon: Zap },
                  { id: 'achievements', label: 'Legacy', icon: Award },
                  { id: 'history', label: 'Matches', icon: History },
                  { id: 'cosmetics', label: 'Cosmetics', icon: LayoutGrid },
                  { id: 'social', label: 'Share', icon: Users },
              ].map(tab => (
                 <button 
                    key={tab.id}
                    onClick={() => { audio.playMenuHover(); setActiveTab(tab.id as any); }}
                    className={cn(
                        "flex flex-col items-center justify-center p-2 rounded-lg transition-all min-w-[75px] sm:min-w-[90px]",
                        activeTab === tab.id 
                            ? "bg-surface-soft text-ink border border-line" 
                            : "text-ink-muted hover:text-ink hover:bg-surface-soft"
                    )}
                 >
                     <tab.icon className="w-4 h-4 mb-1" />
                     <span className="text-[13px] font-bold">{tab.label}</span>
                 </button>
             ))}
          </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 pb-24">
         {profileNotice && (
           <div role="status" className="mb-3 p-3 rounded-xl bg-surface-soft border border-line text-ink text-xs font-bold text-center">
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
                    <div className="relative overflow-hidden rounded-2xl border border-line p-4 sm:p-5 flex items-center justify-between bg-surface-soft">
                         <div className="absolute right-0 top-0 bottom-0 w-32 bg-surface-soft" />
                         
                         <div className="flex items-center gap-4 relative z-10">
                             <div className="w-14 h-14 bg-surface rounded-xl flex items-center justify-center border-2 border-ink">
                                 <Trophy className="w-7 h-7 text-ink" />
                             </div>
                             <div>
                                 <div className="text-[13px] font-bold text-ink mb-1">Current Rank</div>
                                 <h2 className="font-display text-2xl font-extrabold text-ink">{getRankTier(highestScore).name.charAt(0) + getRankTier(highestScore).name.slice(1).toLowerCase()}</h2>
                             </div>
                         </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <StatCard icon={Award} title="Best score" value={highestScore.toLocaleString()} highlight />
                        <StatCard icon={Hexagon} title="Games played" value={lifetime.gamesPlayed.toLocaleString()} />
                        <StatCard icon={Zap} title="Best combo" value={lifetime.bestCombo > 0 ? `×${lifetime.bestCombo}` : '—'} />
                        <StatCard icon={LayoutGrid} title="Lines cleared" value={lifetime.linesCleared.toLocaleString()} />
                        <StatCard icon={Star} title="Level" value={String(getLevel())} />
                        <StatCard icon={Clock} title="Time played" value={formatPlayTime(lifetime.secondsPlayed)} />
                    </div>

                    {/* Completion */}
                    <div className="bg-surface rounded-2xl border border-line p-4">
                        <div className="flex justify-between items-end mb-3">
                            <span className="text-xs font-bold text-ink-muted flex items-center gap-1.5"><Shield className="w-4 h-4 text-success" /> Achievement Progress</span>
                            <span className="text-sm font-black text-success">84%</span>
                        </div>
                        <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-line">
                            <div className="h-full bg-success w-[84%]" />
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
                    <h3 className="font-display text-[17px] font-bold text-ink px-1 mb-2">Recent games</h3>
                    {recentGames.length === 0 ? (
                        <p className="text-[15px] text-ink-muted px-1">No finished games yet. Your last {HISTORY_MAX} games will show here.</p>
                    ) : (
                        <ol className="divide-y divide-line border border-line rounded-2xl bg-surface">
                            {recentGames.map((g, i) => (
                                <li key={`${g.at}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <div className="min-w-0">
                                        <div className="text-[15px] font-semibold text-ink flex items-center gap-2">
                                            {MODE_LABELS[g.mode] ?? g.mode} · {g.gridSize}×{g.gridSize}
                                            {g.isNewBest && <span className="text-[12px] font-bold bg-accent text-ink px-1.5 rounded border border-ink">Best</span>}
                                        </div>
                                        <div className="text-[13px] text-ink-muted">
                                            {formatWhen(g.at)} · {g.linesCleared} {g.linesCleared === 1 ? 'line' : 'lines'}{g.maxCombo > 1 ? ` · combo ×${g.maxCombo}` : ''} · {formatPlayTime(g.seconds)}
                                        </div>
                                    </div>
                                    <div className="font-display text-lg font-extrabold tabular-nums text-ink shrink-0">{g.score.toLocaleString()}</div>
                                </li>
                            ))}
                        </ol>
                    )}
                </motion.div>
            )}

            {activeTab === 'social' && (
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="flex flex-col items-center justify-center py-10"
                >
                    <div className="bg-surface border border-line rounded-2xl p-6 flex flex-col items-center text-center w-full max-w-sm">
                        <h3 className="font-display text-lg font-bold mb-2">Share your best</h3>
                        <p className="text-[15px] text-ink mb-5">Block Forge has no online friends list. Send your best score to friends instead.</p>
                        <button
                            type="button"
                            onClick={handleShareBest}
                            className="w-full min-h-[52px] rounded-xl bg-ink text-white font-display font-bold flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-colors"
                        >
                            Share best score ({highestScore.toLocaleString()})
                        </button>
                        <p role="status" className="mt-2 min-h-[1.25em] text-[13px] text-ink-muted">{shareNote ?? ''}</p>
                    </div>
                </motion.div>
            )}

            {activeTab === 'achievements' && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-2xl overflow-hidden border border-line"
                >
                    <AchievementsSystem />
                </motion.div>
            )}

            {activeTab === 'cosmetics' && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-2xl overflow-hidden border border-line"
                >
                    <ThemesSystem />
                </motion.div>
            )}
         </AnimatePresence>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, title, value, highlight, color = 'text-ink' }: any) {
    return (
        <div className={cn(
            "rounded-2xl border p-3 flex flex-col",
            highlight ? "bg-surface-soft border-line-strong" : "bg-surface-soft border-line"
        )}>
            <div className="flex items-center gap-1.5 mb-2">
                <Icon className={cn("w-3.5 h-3.5", color)} />
                <span className="text-[13px] font-bold text-ink-muted truncate">{title}</span>
            </div>
            <div className="text-base sm:text-lg font-black tracking-wide text-ink">
                {value}
            </div>
        </div>
    )
}
