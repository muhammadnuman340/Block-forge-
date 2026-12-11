import { getRankProgress } from './game/GameTypes';
import { AdSlot } from './game/AdSlot';
import { onAdStateChange, shouldReserveBanner } from './ads';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Settings, Bell, Ticket, Flame, Crown, Trophy, Target, 
  Gift, ShoppingCart, Zap, Gem, LayoutDashboard,
  Home as HomeIcon, Calendar, UserCircle, CalendarRange,
  ChevronRight, Sparkles, Hexagon, Shield, Dna, Palette, Star
} from 'lucide-react';
import { audio } from './AudioEngine';
import { nextCampaignStageToPlay, isCampaignAllCleared } from './levelPicker';
import { getPlayerName } from './playerName';
const FeatureModal = React.lazy(() => import('./FeatureModals'));
import {
  getCoins,
  getGems,
  getXp,
  getTickets,
  getBestScore,
  getModeBestScore,
  getPassProgress,
  migrateEconomyStorage,
  subscribeToEconomyUpdates,
  getDailyStreakState,
  getCampaignStarTotal,
  isCampaignStageCompleted,
} from './EconomyManager';
import { ALL_THEMES } from './ThemesSystem';
import { isWeeklyStockNew } from './storeCatalog';
import { peekIsolatedSession, createCampaignStageConfig, describeCampaignGoal } from './GameEngine';

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { useBoardSize } from './ui/boardSize';
import { BlockForgeLogo } from './ui/BlockForgeLogo';
import { NX_DURATION, NX_EASE, nxStagger } from './designTokens';
import { readyChestWorlds, CHEST_PICTURES } from './game/chestState';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface MainMenuProps {
  onOpenSettings: () => void;
  onPlayGame: (size: number, mode?: string) => void;
}

// Featured cards only point at things that exist and say plainly what they are.
const CAROUSEL_CARDS = [
  { title: "Weekly tournament", badge: "New pieces every Monday", bg: "", target: "tournaments", icon: Trophy },
  { title: "Token hunt", badge: "Event, always on", bg: "", target: "events", icon: Sparkles },
  { title: "Campaign", badge: "400 stages", bg: "", target: "modes", icon: LayoutDashboard },
  { title: "Daily missions", badge: "3 new each day", bg: "", target: "missions", icon: Target },
  { title: "Block themes", badge: "Change the look", bg: "", target: "theme", icon: Palette },
  { title: "Daily reward", badge: "Free once a day", bg: "", target: "dailyrewards", icon: Gift },
]

export const BG_SHAPES = [
  [[1]],
  [[1,1],[1,1]],
  [[1,1,1],[1,1,1],[1,1,1]],
  [[1,0],[1,0],[1,1]],
  [[1,1,1]],
  [[1],[1],[1]],
  [[0,1,0],[1,1,1]],
  [[1,1,0],[0,1,1]]
];

// NumanX design: no ambient particles, blobs or animated backgrounds.
// Kept as a component so callers don't change.
export function LivingBackground(_props: { noBg?: boolean } = {}) {
  return null;
}

function getUtcResetCountdown(): string {
  const now = new Date();
  const nextUtcMidnight = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextUtcMidnight - now.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600).toString().padStart(2, '0');
  const mins = Math.floor((diffSec % 3600) / 60).toString().padStart(2, '0');
  const secs = (diffSec % 60).toString().padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export default function MainMenuUltra({ onOpenSettings, onPlayGame }: MainMenuProps) {
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'modes' | 'events' | 'shop' | 'profile'>('home');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [voiceCues, setVoiceCues] = useState(false);
  // Shared with the modes screen (src/ui/boardSize.ts): one board size everywhere, remembered
  const [selectedGridSize, setSelectedGridSize] = useBoardSize();
  const [coins, setCoins] = useState('0');
  const [gems, setGems] = useState('0');
  const [xp, setXp] = useState('0');
  const [xpNum, setXpNum] = useState(0);
  const [tickets, setTickets] = useState('0');
  const [level, setLevel] = useState('1');
  const [username, setUsername] = useState('Player');
  const [bestScoreVal, setBestScoreVal] = useState<number>(0);
  const [activeThemeName, setActiveThemeName] = useState<string>('Neon');
  // Re-read each render (the clock re-renders every second), so the mark clears once the shelf is seen
  const weeklyNew = isWeeklyStockNew();
  const [dailyStreak, setDailyStreak] = useState(() => getDailyStreakState());
  const dailyClaimedToday = dailyStreak.claimedToday;
  const [savedSessionScore, setSavedSessionScore] = useState<number | null>(null);
  const [resetCountdown, setResetCountdown] = useState<string>(() => getUtcResetCountdown());
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (sessionStorage.getItem('nx_splash_seen') === '1') return false;
        sessionStorage.setItem('nx_splash_seen', '1');
      }
    } catch {}
    return true;
  });

  useEffect(() => {
    migrateEconomyStorage();
    setVoiceCues(localStorage.getItem('nx_opt_voiceCues') === 'true');
    setUsername(getPlayerName());
    setLevel(localStorage.getItem('nx_level') || '1');

    const updateBalances = () => {
      const currentXp = getXp();
      setCoins(getCoins().toLocaleString());
      setGems(getGems().toLocaleString());
      setXp(currentXp.toLocaleString());
      setXpNum(currentXp);
      setTickets(getTickets().toString());
      setBestScoreVal(getModeBestScore('classic', selectedGridSize)); // the Play button starts Classic
      setLevel(localStorage.getItem('nx_level') || '1');
      setUsername(getPlayerName());

      const savedThemeId = localStorage.getItem('nx_active_theme');
      const foundTheme = ALL_THEMES.find(t => t.id === savedThemeId) || ALL_THEMES[0];
      setActiveThemeName(foundTheme?.title?.split(' ')[0] || 'Neon');

      setDailyStreak(getDailyStreakState());

      const savedRun = peekIsolatedSession(localStorage, 'classic', selectedGridSize);
      setSavedSessionScore(savedRun && savedRun.score > 0 ? savedRun.score : null);
    };

    updateBalances();
    window.addEventListener('theme_changed', updateBalances);
    const unsub = subscribeToEconomyUpdates(updateBalances);
    return () => {
      window.removeEventListener('theme_changed', updateBalances);
      unsub();
    };
  }, [selectedGridSize]);

  // Auto carousel, live daily reset timer & Startup audio unlock
  useEffect(() => {
    const playMenuMusic = () => {
      try { 
        audio.init();
        audio.playMusic('menu');
      } catch(e) {}
      window.removeEventListener('click', playMenuMusic);
      window.removeEventListener('touchstart', playMenuMusic);
    };
    
    if (audio.isUnlocked()) {
      // Coming back to Home (after a game, from Settings): sound is already allowed, so the
      // menu music starts at once instead of waiting for a tap.
      audio.playMusic('menu');
    } else {
      // First visit: browsers only allow sound after the first tap
      window.addEventListener('click', playMenuMusic);
      window.addEventListener('touchstart', playMenuMusic);
    }
    
    const int = setInterval(() => {
      setCarouselIndex(prev => (prev + 1) % CAROUSEL_CARDS.length);
    }, 5500);
    const timerInt = setInterval(() => {
      setResetCountdown(getUtcResetCountdown());
    }, 1000);
    return () => {
      clearInterval(int);
      clearInterval(timerInt);
      window.removeEventListener('click', playMenuMusic);
      window.removeEventListener('touchstart', playMenuMusic);
    };
  }, []);

  const openModal = (modal: string) => {
    audio.playTap();
    if (typeof window !== 'undefined' && window.history?.pushState && !activeModal) {
      window.history.pushState({ bfModal: modal }, '');
    }
    setActiveModal(modal);
  };

  useEffect(() => {
    if (!activeModal) return;
    const handleModalBack = (e: Event) => {
      e.preventDefault?.();
      setActiveModal(null);
      setActiveTab('home');
    };
    window.addEventListener('popstate', handleModalBack);
    document.addEventListener('backbutton', handleModalBack);
    return () => {
      window.removeEventListener('popstate', handleModalBack);
      document.removeEventListener('backbutton', handleModalBack);
    };
  }, [activeModal]);

  const handlePlayClick = () => {
    audio.playPickup();
    onPlayGame(selectedGridSize, 'classic');
  };

  // "Continue on launch": open the saved game once per app start, if the player turned it on.
  useEffect(() => {
    if (localStorage.getItem('nx_opt_autoContinue') !== 'true') return;
    try {
      if (sessionStorage.getItem('nx_auto_continued') === '1') return;
      sessionStorage.setItem('nx_auto_continued', '1');
    } catch { return; }
    const saved = peekIsolatedSession(localStorage, 'classic', selectedGridSize);
    if (saved && saved.score > 0) onPlayGame(selectedGridSize, 'classic');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bestScore = bestScoreVal > 0 ? bestScoreVal.toLocaleString() : '0';
  // Days claimed in a row (0 when the streak lapsed or nothing has been claimed yet)
  const streakCount = dailyStreak.lapsed ? 0 : Math.max(0, dailyStreak.day - 1);
  // Badge comes from the best score on any board, the same as the Ranks screen
  const rankProgress = getRankProgress(getBestScore());
  // Extra room at the bottom of the menu while a banner is showing above the bottom bar
  const [menuBannerShown, setMenuBannerShown] = useState(() => shouldReserveBanner('menu-banner'));
  useEffect(() => {
    const sync = () => setMenuBannerShown(shouldReserveBanner('menu-banner'));
    const off = onAdStateChange(sync);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => { off(); window.removeEventListener('online', sync); window.removeEventListener('offline', sync); };
  }, []);
  // The inbox dot only shows while the welcome gift is still unclaimed.
  const hasUnreadGift = (() => {
    try { return localStorage.getItem('nx_claimed_reward_inbox_gift_1') !== 'true'; } catch { return false; }
  })();
  const passTier = getPassProgress(xpNum).tier;

  return (
    <div className="w-full h-full flex flex-col bg-transparent relative overflow-hidden font-sans select-none">
      
      {/* Fast, once-per-session cinematic entrance cover */}
      {showSplash && (
      <motion.div 
         initial={{ opacity: 1 }}
         animate={{ opacity: 0, pointerEvents: 'none' }}
         transition={{ duration: NX_DURATION.press, delay: nxStagger(1), ease: NX_EASE }}
         onAnimationComplete={() => setShowSplash(false)}
         aria-hidden="true"
         className="absolute inset-0 z-[100] bg-surface flex items-center justify-center flex-col"
      >
         <motion.div 
            initial={{ scale: 0.96, opacity: 0, y: 4 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
            className="flex flex-col items-center gap-3"
         >
            <img src="/icon.svg" alt="" width="64" height="64" className="w-16 h-16 rounded-card" />
            <div className="flex flex-col items-center">
                <p className="text-3xl font-black text-ink font-display">Block Forge</p>
                <p className="text-[13px] text-ink-muted mt-1 font-semibold">NumanX Studio</p>
            </div>
         </motion.div>
      </motion.div>
      )}

      {/* Main Scrollable Content */}
      <div className={cn("flex-1 overflow-y-auto overflow-x-hidden relative z-10 thin-scrollbar", menuBannerShown ? "pb-[calc(11rem+env(safe-area-inset-bottom))]" : "pb-[calc(7.5rem+env(safe-area-inset-bottom))]")}>
         {/* COMPACT SINGLE-ROW TOP HUD BAR */}
         <motion.header 
            initial={{ y: -12, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
            className="sticky top-0 z-50 h-14 sm:h-16 px-3.5 sm:px-5 bg-surface border-b border-line flex items-center justify-between gap-2"
         >
            {/* Left: Compact Profile + Level + Streak Pill */}
            <motion.button 
               whileHover={{ scale: 1.02 }}
               whileTap={{ scale: 0.97 }}
               aria-label={`Open Player Profile (${username}, Level ${level})`}
               onClick={() => openModal('profile')}
               className="flex items-center gap-2.5 bg-surface-soft hover:bg-surface-soft border border-line hover:border-line rounded-card p-1 pr-3 transition-all group min-h-[42px]"
            >
               <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-btn p-[1.5px] shrink-0 bg-ink">
                  <div className="w-full h-full bg-surface rounded-btn flex items-center justify-center relative overflow-hidden">
                     <span className="font-display font-black text-[13px] sm:text-sm tracking-tight text-ink">
                        N<span className="text-ink">X</span>
                     </span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 text-ink text-[13px] tabular-nums font-black px-1.5 py-0.2 rounded-nx-sm border border-ink leading-tight bg-accent">
                     {level}
                  </div>
               </div>

               <div className="flex flex-col items-start min-w-0">
                  <div className="flex items-center gap-1.5">
                     <span className="text-ink font-display font-bold text-[13px] sm:text-sm tracking-tight truncate max-w-[84px] sm:max-w-[130px]">
                        {username}
                     </span>
                  </div>
                  <div className="flex items-center gap-1 text-[13px] text-ink-muted tabular-nums whitespace-nowrap">
                     <Flame className="w-3 h-3 text-ink fill-ink shrink-0" />
                     <span className="text-ink font-bold" aria-label={`${streakCount}-day streak`}>{streakCount}d<span className="max-[380px]:hidden">,</span></span>
                     <span className="text-ink font-semibold max-[380px]:hidden">{xp} XP</span>
                  </div>
               </div>
            </motion.button>

            {/* Right: Unified Glass Currency Track + Action Triggers */}
            <div className="flex items-center gap-1.5 sm:gap-2">
               <button 
                  type="button"
                  aria-label={`Open Store (Coins: ${coins}, Gems: ${gems}, Tickets: ${tickets})`}
                  onClick={() => openModal('shop')}
                  className="flex items-center bg-surface-soft hover:bg-surface-soft border border-line hover:border-line-strong rounded-btn px-2 py-1.5 gap-2 sm:gap-3 cursor-pointer transition-all"
               >
                  <div className="flex items-center gap-1" title="Coins">
                     <Hexagon className="w-3.5 h-3.5 text-tangerine fill-tangerine shrink-0" aria-hidden="true" />
                     <span className="text-ink text-[13px] sm:text-[13px] tabular-nums font-bold tabular-nums">{coins}</span>
                  </div>
                  <div className="w-px h-3.5 bg-surface-soft" />
                  <div className="flex items-center gap-1" title="Gems">
                     <Gem className="w-3.5 h-3.5 text-sky fill-sky shrink-0" aria-hidden="true" />
                     <span className="text-ink text-[13px] sm:text-[13px] tabular-nums font-bold tabular-nums">{gems}</span>
                  </div>
                  <div className="hidden xs:block w-px h-3.5 bg-surface-soft" />
                  <div className="hidden xs:flex items-center gap-1" title="Tickets">
                     <Ticket className="w-3.5 h-3.5 text-ink shrink-0" />
                     <span className="text-ink text-[13px] sm:text-[13px] tabular-nums font-bold tabular-nums">{tickets}</span>
                  </div>
               </button>

               <button 
                  aria-label={hasUnreadGift ? 'Inbox: 1 gift to claim' : 'Inbox'}
                  onClick={() => openModal('inbox')}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-btn bg-surface-soft hover:bg-surface-soft border border-line flex items-center justify-center relative transition-all active:scale-95 group shrink-0"
               >
                  <Bell className="w-4 h-4 text-ink group-hover:text-ink transition-colors" />
               </button>

               <button 
                  aria-label="Settings"
                  onClick={() => { audio.playTap(); onOpenSettings(); }}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-btn bg-surface-soft hover:bg-surface-soft border border-line flex items-center justify-center transition-all active:scale-95 group shrink-0"
               >
                  <Settings className="w-4 h-4 text-ink group-hover:text-ink group-hover:rotate-45 transition-all" />
               </button>
            </div>
         </motion.header>

         {/* Main Container with Balanced Responsive Layout (Mobile Single-Col / Desktop 2-Col Command Deck) */}
         <div className="max-w-md sm:max-w-lg lg:max-w-4xl mx-auto w-full px-4 pt-3 lg:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 items-start">
            
            {/* LEFT COLUMN (Desktop 7 cols): HERO PLAY CARD */}
            <motion.section 
               initial={{ scale: 0.97, opacity: 0, y: 10 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               transition={{ duration: NX_DURATION.ui, delay: nxStagger(1), ease: NX_EASE }}
               className="w-full relative lg:col-span-7"
            >
               {/* Hero: the one NumanX yellow stage on this screen, holding the main action */}
               <div className="nx-stage w-full rounded-board p-4 sm:p-6">
                  <div className="flex w-full items-center justify-between gap-2 mb-4">
                     <button
                        type="button"
                        onClick={() => openModal('events')}
                        aria-label={`New day in ${resetCountdown}: the daily challenge, daily missions, daily reward and the store's free box reset at 00:00 UTC`}
                        className="inline-flex items-center gap-1.5 bg-surface text-ink text-[13px] font-medium px-3 min-h-[32px] rounded-full border border-transparent hover:border-ink transition-colors"
                     >
                        <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="whitespace-nowrap">New day<span className="max-[380px]:sr-only"> in</span> <span className="tabular-nums">{resetCountdown}</span></span>
                     </button>
                     <button
                        type="button"
                        onClick={() => openModal('ranks')}
                        className="inline-flex items-center gap-1.5 bg-surface text-ink text-[13px] font-medium px-3 min-h-[32px] rounded-full border border-transparent hover:border-ink transition-colors cursor-pointer"
                     >
                        <Crown className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="whitespace-nowrap">Best<span className="max-[380px]:sr-only"> {selectedGridSize}×{selectedGridSize}</span>: <span className="tabular-nums font-semibold">{bestScore}</span></span>
                     </button>
                  </div>

                  <div className="flex items-center gap-3">
                     <BlockForgeLogo size={48} animate className="sm:w-14! sm:h-14!" />
                     <h1 className="font-display text-[34px] min-[400px]:text-[40px] sm:text-5xl font-black text-ink leading-[1.05]">
                        Block Forge
                     </h1>
                  </div>
                  <p className="mt-2 text-[15px] leading-[1.6] text-ink max-w-[34ch]">
                     Place pieces on the board. <mark className="nx-mark nx-mark-on-stage bg-transparent text-ink font-semibold">Fill a row or column</mark> to clear it.
                  </p>
                  <span className="mt-3 inline-flex items-center bg-surface text-ink text-[13px] font-medium px-3 min-h-[28px] rounded-full">
                     {rankProgress.tier}, {rankProgress.nextLabel}
                  </span>

                  <div className="mt-5 bg-surface rounded-card p-3 sm:p-4 nx-float">
                     <p className="text-[13px] font-semibold text-ink-muted mb-2">Board size</p>
                     <div className="w-full grid grid-cols-3 gap-2 mb-3">
                        {[
                          { size: 6, label: '6×6', desc: 'Fast' },
                          { size: 8, label: '8×8', desc: 'Classic' },
                          { size: 10, label: '10×10', desc: 'Strategic' },
                        ].map((opt) => (
                          <button
                            key={opt.size}
                            type="button"
                            aria-pressed={selectedGridSize === opt.size}
                            aria-label={`${opt.label} board (${opt.desc.toLowerCase()})`}
                            onClick={() => {
                              audio.playTap();
                              setSelectedGridSize(opt.size);
                            }}
                            className={cn(
                              "flex flex-col items-center justify-center px-2 rounded-btn border transition-colors cursor-pointer min-h-[52px]",
                              selectedGridSize === opt.size
                                ? "bg-accent border-ink border-[1.5px] text-ink"
                                : "bg-surface border-line border-[1.5px] text-ink hover:bg-accent-soft"
                            )}
                          >
                            <span className="font-display text-base font-extrabold tabular-nums">{opt.label}</span>
                            <span className={cn("text-[13px]", selectedGridSize === opt.size ? "text-ink" : "text-ink-muted")}>{opt.desc}</span>
                          </button>
                        ))}
                     </div>

                     <motion.button
                        whileTap={{ scale: 0.98 }}
                        onClick={handlePlayClick}
                        className="w-full min-h-[52px] rounded-btn bg-ink text-on-ink flex items-center justify-center gap-2.5 font-display font-bold text-lg transition-colors hover:bg-ink/85 cursor-pointer"
                     >
                        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                        <span className="tabular-nums">
                           {savedSessionScore !== null
                             ? `Resume game (${savedSessionScore.toLocaleString()} pts)`
                             : `Play Classic ${selectedGridSize}×${selectedGridSize}`}
                        </span>
                     </motion.button>
                  </div>
               </div>

               {/* Continue the campaign: the next stage, its goal, and how far the world is */}
               {(() => {
                  // The game picks the stage (src/levelPicker.ts); a saved game resumes its own stage
                  const next = nextCampaignStageToPlay(selectedGridSize);
                  const stage = next.stage;
                  const cfg = createCampaignStageConfig(stage, selectedGridSize, { easier: next.easier });
                  const allDone = isCampaignAllCleared();
                  const worldDone = Array.from({ length: 10 }, (_, i) => (cfg.world - 1) * 10 + i + 1).filter(s => isCampaignStageCompleted(s)).length;
                  const chests = readyChestWorlds();
                  return (
                     <>
                     <button
                        type="button"
                        data-home-campaign
                        onClick={() => { audio.playTap(); onPlayGame(selectedGridSize, 'level'); }}
                        aria-label={`${next.resumed ? 'Resume' : 'Play'} campaign: stage ${stage}, ${describeCampaignGoal(cfg)}${next.easier ? ', easier version' : ''}`}
                        className="nx-raise mt-3 w-full bg-surface rounded-card p-3.5 flex items-center gap-3 cursor-pointer text-left"
                     >
                        <div className="w-11 h-11 rounded-btn bg-ink text-on-ink flex flex-col items-center justify-center shrink-0 font-display font-extrabold leading-none">
                           <span className="text-[10px] font-sans font-semibold opacity-80">Stage</span>
                           <span className="text-[17px] tabular-nums">{stage}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                           <p className="text-[13px] text-ink-muted leading-tight flex items-center gap-1.5">
                              <span className="truncate">Campaign · {cfg.worldName}{cfg.isBoss ? ' boss' : ''}{next.easier ? ' · easier version' : ''}</span>
                              <span className="inline-flex items-center gap-0.5 text-ink font-semibold tabular-nums shrink-0"><Star className="w-3 h-3 fill-accent" aria-hidden="true" />{getCampaignStarTotal()}</span>
                           </p>
                           <p className="font-display text-[16px] font-bold text-ink leading-snug">{allDone && !next.resumed ? `Every stage cleared. Go for 3 stars: ${describeCampaignGoal(cfg).toLowerCase()}` : describeCampaignGoal(cfg)}</p>
                           <div className="mt-1.5 flex gap-[3px]" aria-hidden="true">
                              {Array.from({ length: 10 }, (_, i) => (
                                 <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < worldDone ? 'bg-ink' : i === cfg.worldStage - 1 ? 'bg-accent' : 'bg-line')} />
                              ))}
                           </div>
                        </div>
                        <span className="flex items-center gap-1 text-[14px] font-semibold text-ink shrink-0">
                           Play
                           <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </span>
                     </button>
                     {chests.length > 0 && (
                        // A chest (star or gold) has its stars: one tap opens the map at that world
                        <button
                           type="button"
                           data-home-chest={chests[0]}
                           onClick={() => openModal(`campaign-map-${chests[0]}`)}
                           className="mt-2 w-full min-h-[48px] rounded-card border border-ink bg-accent-soft px-3 py-1.5 flex items-center gap-3 text-left"
                        >
                           <img src={CHEST_PICTURES[0]} alt="" width={40} height={40} className="w-10 h-10 object-contain shrink-0 nx-chest-ready" draggable={false} />
                           <span className="flex-1 min-w-0 text-[14px] text-ink leading-snug">
                              <span className="font-semibold">Chest ready in world {chests[0]}</span>
                              {chests.length > 1 && <span className="text-ink-muted">{` and ${chests.length - 1} more`}</span>}
                           </span>
                           <span className="flex items-center gap-1 text-[14px] font-semibold text-ink shrink-0">
                              Open
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                           </span>
                        </button>
                     )}
                     </>
                  );
               })()}

               {/* All game modes */}
               <button
                  type="button"
                  onClick={() => openModal('modes')}
                  className="nx-raise mt-3 w-full bg-surface rounded-card p-4 flex items-center justify-between gap-3 cursor-pointer text-left"
               >
                  <div className="flex items-center gap-3 min-w-0">
                     <div className="w-10 h-10 rounded-btn border border-line bg-surface-soft flex items-center justify-center shrink-0">
                        <LayoutDashboard className="w-5 h-5 text-ink" aria-hidden="true" />
                     </div>
                     <div className="min-w-0">
                        <p className="font-display text-[17px] font-bold text-ink">6 game modes</p>
                        <p className="text-[13px] text-ink-muted leading-snug">Relax, challenge, daily and puzzles</p>
                     </div>
                  </div>
                  <span className="flex items-center gap-1 text-[14px] font-semibold text-ink shrink-0">
                     Browse
                     <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </span>
               </button>
            </motion.section>

            {/* RIGHT COLUMN (Desktop 5 cols): QUICK ACTIONS + PASS/DAILY + LIVE SPOTLIGHTS */}
            <div className="w-full lg:col-span-5 flex flex-col gap-3.5">
               {/* QUICK ACTIONS BENTO ROW (3 tiles, live data). The Store is not here: it has its own
                   tab in the bottom bar, which carries the weekly "New stock" dot. */}
               <motion.section 
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: NX_DURATION.ui, delay: nxStagger(2), ease: NX_EASE }}
                  className="w-full"
               >
                  <div className="flex items-center justify-between mb-2 px-1">
                     <h2 className="font-display text-ink-muted text-[13px] font-bold">
                        Quick actions
                     </h2>
                     <button 
                        onClick={() => openModal('inventory')}
                        className="text-[13px] font-semibold text-ink hover:underline flex items-center gap-0.5 min-h-[44px] px-1 -mr-1 cursor-pointer"
                     >
                        <span>Power-ups</span>
                        <ChevronRight className="w-3 h-3" />
                     </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-2.5" data-quick-actions>
                     {[
                        { id: 'theme', icon: Palette, label: 'Themes', sub: activeThemeName, tile: 'bg-violet-soft text-violet-ink' },
                        { id: 'ranks', icon: Trophy, label: 'Ranks', sub: rankProgress.tier, tile: 'bg-sky-soft text-sky-ink' },
                        { id: 'missions', icon: Target, label: 'Missions', sub: 'Daily', tile: 'bg-mint-soft text-mint-ink' },
                     ].map((action) => (
                        <motion.button
                           key={action.id}
                           whileHover={{ y: -2, scale: 1.02 }}
                           whileTap={{ scale: 0.96 }}
                           onClick={() => openModal(action.id)}
                           className="nx-raise flex flex-col items-center justify-center py-2.5 px-1.5 rounded-card bg-surface group relative overflow-hidden cursor-pointer"
                        >
                           <div className={`w-10 h-10 rounded-btn flex items-center justify-center mb-1.5 ${action.tile}`}>
                              <action.icon className="w-5 h-5" aria-hidden="true" />
                           </div>
                           <span className="font-display text-ink font-bold text-[13px] sm:text-[13px] tracking-tight leading-tight">
                              {action.label}
                           </span>
                           <span className="tabular-nums text-[13px] font-semibold text-ink-muted mt-0.5 truncate max-w-full">
                              {action.sub}
                           </span>
                        </motion.button>
                     ))}
                  </div>
               </motion.section>

               {/* INLINE SEASON PASS & DAILY REWARD BAR */}
               <motion.section
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: NX_DURATION.ui, delay: nxStagger(3), ease: NX_EASE }}
                  className="grid grid-cols-12 gap-2.5"
               >
                  {/* Season Pass Track Banner */}
                  <motion.button
                     whileHover={{ scale: 1.01 }}
                     whileTap={{ scale: 0.98 }}
                     onClick={() => openModal('pass')}
                     className="nx-raise col-span-8 flex items-center justify-between gap-2 p-2.5 px-3 rounded-card group cursor-pointer text-left relative overflow-hidden bg-accent-soft"
                  >
                     <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-btn flex items-center justify-center shrink-0 bg-accent">
                           <Crown className="w-4 h-4 text-ink fill-ink" />
                        </div>
                        <div className="flex flex-col min-w-0">
                           <span className="font-display font-black text-[13px] text-ink truncate">
                              Forge pass
                           </span>
                           <span className="text-[13px] text-ink tabular-nums tabular-nums truncate">
                              Tier {passTier}, {xp} XP
                           </span>
                        </div>
                     </div>
                     <span className="font-display text-[13px] font-black bg-accent text-ink px-2.5 py-1.5 rounded-btn group-hover:bg-accent transition-colors shrink-0">
                        View
                     </span>
                  </motion.button>

                  {/* Daily Gift Trigger Card */}
                  <motion.button
                     whileHover={{ scale: 1.02 }}
                     whileTap={{ scale: 0.97 }}
                     onClick={() => openModal('dailyrewards')}
                     className="nx-raise col-span-4 flex items-center justify-between gap-2 p-2.5 rounded-card group cursor-pointer text-left bg-surface-soft"
                  >
                     <div className="w-8 h-8 rounded-btn bg-surface-soft border border-line flex items-center justify-center shrink-0 max-[400px]:hidden">
                        <Gift className="w-4 h-4 text-ink group-hover:scale-110 transition-transform" aria-hidden="true" />
                     </div>
                     <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-display font-bold text-[13px] text-ink leading-tight truncate">
                           Reward
                        </span>
                        <span className={`tabular-nums text-[13px] font-bold whitespace-nowrap ${dailyClaimedToday ? 'text-ink-muted' : 'text-ink'}`}>
                           {dailyClaimedToday ? `Day ${Math.max(1, dailyStreak.day - 1)} done` : `Day ${dailyStreak.day}`}
                        </span>
                     </div>
                  </motion.button>
               </motion.section>

               {/* LIVE CONTENT CAROUSEL */}
               <motion.section 
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: NX_DURATION.ui, delay: nxStagger(4), ease: NX_EASE }}
                  className="w-full pt-0.5"
               >
                  <div className="flex justify-between items-center mb-2 px-1">
                     <h2 className="font-display text-ink-muted text-[13px] font-bold">
                        Featured
                     </h2>
                     <div className="flex">
                        {CAROUSEL_CARDS.map((_, idx) => (
                           <button
                              key={idx}
                              aria-label={`Featured card ${idx + 1} of ${CAROUSEL_CARDS.length}`}
                              onClick={() => setCarouselIndex(idx)}
                              aria-current={idx === carouselIndex ? 'true' : undefined}
                              className="h-6 min-w-6 px-1 flex items-center justify-center cursor-pointer group"
                           >
                              <span className={`block h-1 rounded-cell transition-all ${idx === carouselIndex ? 'bg-ink w-5' : 'bg-line-strong w-3.5 group-hover:bg-ink'}`} />
                           </button>
                        ))}
                     </div>
                  </div>
                  
                  <div 
                     className="nx-raise relative h-32 sm:h-36 overflow-hidden rounded-card cursor-pointer group" 
                     onClick={() => openModal(CAROUSEL_CARDS[carouselIndex].target)}
                  >
                     <AnimatePresence mode="wait">
                        <motion.div
                           key={carouselIndex}
                           initial={{ opacity: 0, scale: 1.03 }}
                           animate={{ opacity: 1, scale: 1 }}
                           exit={{ opacity: 0, scale: 0.98 }}
                           transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
                           className={`absolute inset-0 w-full h-full ${CAROUSEL_CARDS[carouselIndex].bg} p-4 sm:p-5 flex flex-col justify-between overflow-hidden`}
                        >
                           <div className="absolute inset-0 z-0 bg-surface" />
                           
                           <div className="z-10 bg-surface-soft px-2.5 py-0.5 rounded-nx-sm w-fit flex items-center gap-1.5 border border-line">
                              <span className="text-ink tabular-nums font-bold text-[13px]">
                                 {CAROUSEL_CARDS[carouselIndex].badge}
                              </span>
                           </div>
                           
                           <div className="z-10 flex justify-between items-end">
                              <div>
                                 <h3 className="font-display text-ink font-black text-xl sm:text-2xl tracking-tight">
                                    {CAROUSEL_CARDS[carouselIndex].title}
                                 </h3>
                                 <p className="text-ink font-medium text-[13px] mt-0.5 flex items-center gap-1">
                                    <span>Open now</span>
                                    <ChevronRight className="w-3.5 h-3.5 text-ink group-hover:translate-x-0.5 transition-transform" />
                                 </p>
                              </div>
                              <div className="bg-surface-soft p-2.5 rounded-btn border border-line-strong group-hover:scale-105 transition-transform">
                                 {React.createElement(CAROUSEL_CARDS[carouselIndex].icon, { className: "w-6 h-6 text-ink" })}
                              </div>
                           </div>
                        </motion.div>
                     </AnimatePresence>
                  </div>
               </motion.section>
            </div>

            <footer className="lg:col-span-12 mt-6 mb-2 flex flex-col items-center text-center text-[13px] text-ink-muted">
               <span>No ads, no tracking, saved on this device</span>
               <a href="/privacy.html" className="min-h-[44px] inline-flex items-center px-3 whitespace-nowrap font-semibold text-ink underline underline-offset-4 decoration-line-strong hover:decoration-ink">Privacy policy</a>
            </footer>

         </div>
      </div>

      {/* Banner above the bottom bar: only with ads on, online, and once an ad has loaded */}
      <div className="fixed left-0 right-0 z-40 pointer-events-none" style={{ bottom: 'calc(0.75rem + 4.25rem + env(safe-area-inset-bottom))' }}>
         <AdSlot placement="menu-banner" atScreenEdge={false} />
      </div>

      {/* BOTTOM NAVIGATION DOCK */}
      <motion.nav 
         initial={{ y: 80, opacity: 0 }}
         animate={{ y: 0, opacity: 1 }}
         transition={{ duration: NX_DURATION.ui, delay: nxStagger(2), ease: NX_EASE }}
         style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
         className="fixed left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
      >
         <div className="flex justify-between items-center bg-surface border border-line px-2 py-1.5 rounded-card relative overflow-hidden">
            <div className="absolute inset-x-10 top-0 h-px" />
            
            {[
               { id: 'home', icon: HomeIcon, label: 'Home' },
               { id: 'modes', icon: LayoutDashboard, label: 'Play' },
               { id: 'events', icon: CalendarRange, label: 'Events' },
               { id: 'shop', icon: ShoppingCart, label: 'Store' },
               { id: 'profile', icon: UserCircle, label: 'Profile' },
            ].map(tab => {
               const isActive = activeTab === tab.id;
               // Weekly restock: a dot on the Store tab until the "This week" shelf has been opened
               const showNewStock = tab.id === 'shop' && weeklyNew;
               return (
                  <button
                     key={tab.id}
                     aria-label={showNewStock ? `${tab.label}, new stock this week` : undefined}
                     onClick={() => {
                        audio.playMenuHover();
                        if (voiceCues) audio.announce(tab.label);
                        setActiveTab(tab.id as any);
                        if(tab.id !== 'home') openModal(tab.id);
                     }}
                     className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-12 rounded-btn transition-all relative overflow-hidden cursor-pointer ${isActive ? 'text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-soft'}`}
                  >
                     {isActive && (
                        <motion.div 
                           layoutId="nav-bg" 
                           className="absolute inset-0 bg-surface-soft rounded-btn border border-line"
                        >
                           <div className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-ink rounded-full" />
                        </motion.div>
                     )}
                     <span className="relative z-10 inline-flex">
                        <tab.icon className={`w-4 h-4 transition-transform ${isActive ? 'text-ink scale-105' : ''}`} />
                        {showNewStock && (
                           <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-coral ring-2 ring-surface" data-store-new aria-hidden="true" />
                        )}
                     </span>
                     <span className={`font-display text-[13px] font-bold tracking-wide relative z-10 ${isActive ? 'text-ink' : 'text-ink-muted'}`}>
                        {tab.label}
                     </span>
                  </button>
               );
            })}
         </div>
      </motion.nav>

      {/* GLOBAL FEATURE MODAL */}
      <React.Suspense fallback={null}>
        <AnimatePresence>
           {activeModal && (
              <FeatureModal 
                 type={activeModal} 
                 onClose={() => {
                    audio.playTap();
                    setActiveModal(null);
                    setActiveTab('home');
                 }} 
                 onPlayGame={onPlayGame} 
              />
           )}
        </AnimatePresence>
      </React.Suspense>
    </div>
  );
}
