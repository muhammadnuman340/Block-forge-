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
import AchievementsSystem, { rehydrateAchievements } from './AchievementsSystem';
import ThemesSystem from './ThemesSystem';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { TabIndicator } from './ui/TabIndicator';
import { CountUp } from './ui/CountUp';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MODE_LABELS: Record<string, string> = {
  classic: 'Classic', endless: 'Endless', zen: 'Zen', time_attack: 'Blitz', survival: 'Survival',
  level: 'Campaign', campaign: 'Campaign', ghost: 'Ghost rival', event: 'Token hunt', weekly: 'Tournament',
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
    const summary = `${username} in Block Forge, best score ${highestScore.toLocaleString()}`;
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
                 aria-label="Change block theme"
                 className="p-2 bg-surface-soft hover:bg-surface-soft rounded-btn border border-line transition-colors"
                 title="Change block theme"
             >
                 <Settings className="w-4 h-4 text-ink" />
             </button>
             <button
                 onClick={handleShareProfile}
                 aria-label="Share profile"
                 className="p-2 bg-surface-soft hover:bg-surface-soft rounded-btn border border-line transition-colors"
                 title="Share profile"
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
                 <div className="absolute -bottom-2 sm:-bottom-3 left-1/2 -translate-x-1/2 px-3 py-0.5 sm:py-1 rounded-full border-2 border-surface text-[13px] font-black text-on-ink bg-ink whitespace-nowrap">
                     Level {localStorage.getItem('nx_level') || '1'}
                 </div>
                 
                 <button
                    onClick={() => { audio.playTap(); setActiveTab('cosmetics'); }}
                    aria-label="Open themes"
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
                                 className="min-h-[44px] w-[12ch] px-3 rounded-btn border-[1.5px] border-line-strong bg-surface text-ink text-base font-semibold focus:border-ink"
                             />
                             <button type="submit" className="min-h-[44px] px-4 rounded-btn bg-ink text-on-ink font-display font-bold">Save</button>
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
                     <span className="px-1.5 py-0.5 text-[13px] tabular-nums font-bold bg-surface-soft border border-line-strong rounded-nx-sm text-ink">
                         Local
                     </span>
                 </div>
             </div>
         </div>
      </div>

      {/* Tabs */}
      <div className="px-4 py-3 bg-surface border-b border-line shrink-0">
          <div className="nx-tabbar">
            <TabIndicator />
              {[
                  { id: 'stats', label: 'Stats', icon: Zap },
                  { id: 'achievements', label: 'Achievements', icon: Award },
                  { id: 'history', label: 'Matches', icon: History },
                  { id: 'cosmetics', label: 'Cosmetics', icon: LayoutGrid },
                  { id: 'social', label: 'Share', icon: Users },
              ].map(tab => (
                 <button 
                    key={tab.id}
                    type="button"
                    aria-pressed={activeTab === tab.id}
                    ref={activeTab === tab.id ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) : undefined}
                    onClick={() => { audio.playMenuHover(); setActiveTab(tab.id as any); }}
                    className="nx-tab"
                 >
                     <tab.icon aria-hidden="true" />
                     {tab.label}
                 </button>
             ))}
          </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 p-4 pb-24">
         {profileNotice && (
           <div role="status" className="mb-3 p-3 rounded-btn bg-surface-soft border border-line text-ink text-[13px] font-bold text-center">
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
                    <div className="relative overflow-hidden rounded-card p-4 sm:p-5 flex items-center justify-between nx-stage">
                         
                         <div className="flex items-center gap-4 relative z-10">
                             <div className="w-14 h-14 bg-surface rounded-btn flex items-center justify-center border-[1.5px] border-ink">
                                 <Trophy className="w-7 h-7 text-ink" />
                             </div>
                             <div>
                                 <div className="text-[13px] font-semibold text-ink mb-0.5">Rank from your best score</div>
                                 <h2 className="font-display text-2xl font-extrabold text-ink">{getRankTier(highestScore).name.charAt(0) + getRankTier(highestScore).name.slice(1).toLowerCase()}</h2>
                             </div>
                         </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <StatCard icon={Award} title="Best score" value={<CountUp value={highestScore} />} tile="bg-accent text-ink" />
                        <StatCard icon={Hexagon} title="Games played" value={<CountUp value={lifetime.gamesPlayed} />} tile="bg-sky-soft text-sky-ink" />
                        <StatCard icon={Zap} title="Best combo" value={lifetime.bestCombo > 0 ? `×${lifetime.bestCombo}` : '—'} tile="bg-coral-soft text-coral-ink" />
                        <StatCard icon={LayoutGrid} title="Lines cleared" value={<CountUp value={lifetime.linesCleared} />} tile="bg-mint-soft text-mint-ink" />
                        <StatCard icon={Star} title="Level" value={String(getLevel())} tile="bg-violet-soft text-violet-ink" />
                        <StatCard icon={Clock} title="Time played" value={formatPlayTime(lifetime.secondsPlayed)} tile="bg-tangerine-soft text-tangerine-ink" />
                    </div>

                    {/* Achievements earned, from the real achievement list */}
                    {(() => {
                        const all = rehydrateAchievements(localStorage.getItem('nx_achievements_data'));
                        const earned = all.filter(x => x.state !== 'locked').length;
                        const pct = all.length ? Math.round((earned / all.length) * 100) : 0;
                        return (
                    <div className="bg-surface rounded-card border border-line p-4">
                        <div className="flex justify-between items-end mb-3">
                            <span className="text-[14px] font-bold text-ink flex items-center gap-1.5"><Shield className="w-4 h-4 text-ink" aria-hidden="true" /> Achievements</span>
                            <span className="text-[14px] font-black text-ink tabular-nums">{earned} of {all.length}</span>
                        </div>
                        <div className="w-full h-2 bg-line rounded-full overflow-hidden" role="progressbar" aria-label="Achievements earned" aria-valuemin={0} aria-valuemax={all.length} aria-valuenow={earned}>
                            <div className="h-full bg-ink rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                    </div>
                        );
                    })()}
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
                        <ol className="divide-y divide-line border border-line rounded-card bg-surface">
                            {recentGames.map((g, i) => (
                                <li key={`${g.at}-${i}`} className="flex items-center justify-between gap-3 px-4 py-3">
                                    <div className="min-w-0">
                                        <div className="text-[15px] font-semibold text-ink flex items-center gap-2">
                                            {MODE_LABELS[g.mode] ?? g.mode}, {g.gridSize}×{g.gridSize}
                                            {g.isNewBest && <span className="text-[13px] font-bold bg-accent text-ink px-1.5 rounded-nx-sm border border-ink">Best</span>}
                                        </div>
                                        <div className="text-[13px] text-ink-muted">
                                            {formatWhen(g.at)}, {g.linesCleared} {g.linesCleared === 1 ? 'line' : 'lines'}{g.maxCombo > 1 ? `, combo ×${g.maxCombo}` : ''}, {formatPlayTime(g.seconds)}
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
                    <div className="bg-surface border border-line rounded-card p-6 flex flex-col items-center text-center w-full max-w-sm">
                        <h3 className="font-display text-lg font-bold mb-2">Share your best</h3>
                        <p className="text-[15px] text-ink mb-5">Block Forge has no online friends list. Send your best score to friends instead.</p>
                        <button
                            type="button"
                            onClick={handleShareBest}
                            className="w-full min-h-[52px] rounded-btn bg-ink text-on-ink font-display font-bold flex items-center justify-center gap-2 hover:bg-ink/85 transition-colors"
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
                    className="rounded-card overflow-hidden border border-line"
                >
                    <AchievementsSystem />
                </motion.div>
            )}

            {activeTab === 'cosmetics' && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="rounded-card overflow-hidden border border-line"
                >
                    <ThemesSystem />
                </motion.div>
            )}
         </AnimatePresence>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, title, value, tile = 'bg-accent-soft text-ink' }: any) {
    return (
        <div className="rounded-card border border-line bg-surface p-3 flex flex-col gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
                <div className={cn("w-8 h-8 rounded-nx-sm flex items-center justify-center shrink-0", tile)}>
                    <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="text-[13px] font-semibold text-ink-muted leading-tight">{title}</div>
            </div>
            <div className="font-display text-xl font-black text-ink tabular-nums leading-tight">{value}</div>
        </div>
    )
}
