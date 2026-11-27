import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Settings, Bell, Ticket, Flame, Crown, Trophy, Target, 
  Gift, ShoppingCart, Zap, Gem, LayoutDashboard,
  Home as HomeIcon, Calendar, UserCircle, CalendarRange,
  ChevronRight, Sparkles, Hexagon, Shield, Dna, Palette
} from 'lucide-react';
import { audio } from './AudioEngine';
const FeatureModal = React.lazy(() => import('./FeatureModals'));
import {
  getCoins,
  getGems,
  getXp,
  getTickets,
  getBestScore,
  migrateEconomyStorage,
  subscribeToEconomyUpdates,
} from './EconomyManager';
import { ALL_THEMES } from './ThemesSystem';
import { loadIsolatedSession } from './GameEngine';

import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface MainMenuProps {
  onOpenSettings: () => void;
  onPlayGame: (size: number, mode?: string) => void;
}

const CAROUSEL_CARDS = [
  { title: "Neon Cyberpunk", badge: "New Theme", bg: "from-fuchsia-800 to-purple-900", target: "theme", icon: Sparkles },
  { title: "Weekend Boss", badge: "Live Event", bg: "from-orange-600 to-red-800", target: "events", icon: Trophy },
  { title: "Tournaments", badge: "Elite Play", bg: "from-indigo-600 to-blue-800", target: "tournaments", icon: Trophy },
  { title: "Starter Stash", badge: "Store Offer", bg: "from-blue-600 to-indigo-800", target: "shop", icon: Gem },
  { title: "Chapter Two", badge: "New Content", bg: "from-emerald-700 to-green-900", target: "modes", icon: LayoutDashboard },
  { title: "Rival Clash", badge: "Challenge", bg: "from-rose-600 to-pink-800", target: "social", icon: Shield },
  { title: "Daily Chest", badge: "Free Reward", bg: "from-amber-600 to-yellow-800", target: "dailyrewards", icon: Gift }
];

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

export function LivingBackground({ noBg }: { noBg?: boolean } = {}) {
  const [lowPowerMode, setLowPowerMode] = React.useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return (
      localStorage.getItem('nx_opt_batterySaver') === 'true' ||
      localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
      localStorage.getItem('nx_opt_simpleUI') === 'true'
    );
  });

  React.useEffect(() => {
    const syncPowerSettings = () => {
      if (typeof localStorage === 'undefined') return;
      setLowPowerMode(
        localStorage.getItem('nx_opt_batterySaver') === 'true' ||
          localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
          localStorage.getItem('nx_opt_simpleUI') === 'true'
      );
    };
    window.addEventListener('nx_settings_updated', syncPowerSettings);
    window.addEventListener('storage', syncPowerSettings);
    return () => {
      window.removeEventListener('nx_settings_updated', syncPowerSettings);
      window.removeEventListener('storage', syncPowerSettings);
    };
  }, []);

  const blocks = React.useMemo(() => {
    const COLORS = [
      'text-nx-cyan drop-shadow-[0_0_20px_rgba(0,240,255,0.8)]',
      'text-fuchsia-500 drop-shadow-[0_0_20px_rgba(232,121,249,0.8)]',
      'text-yellow-400 drop-shadow-[0_0_20px_rgba(250,204,21,0.8)]',
      'text-emerald-400 drop-shadow-[0_0_20px_rgba(52,211,153,0.8)]',
      'text-white/40 drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]',
      'text-white/20'
    ];

    const count = lowPowerMode ? 0 : noBg ? 6 : 12; // Lightweight GPU-friendly ambient particle count
    return Array.from({ length: count }).map((_, i) => {
      const isHero = !noBg && Math.random() > 0.8; // No hero blocks in game
      const color = (noBg || !isHero) ? 'text-white/10' : COLORS[Math.floor(Math.random() * COLORS.length)];
      
      return {
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 120, // Start a bit lower
        size: Math.random() * (isHero ? 44 : 26) + 18,
        duration: Math.random() * 20 + 20,
        delay: Math.random() * -30, // Negative delay to start immediately in the middle of animation
        colorClass: color,
        opacityFactor: noBg ? 0.18 : (isHero ? 0.7 : 0.35), // Lower opacity in game
        shape: BG_SHAPES[Math.floor(Math.random() * BG_SHAPES.length)],
        rotX: Math.random() * 360,
        rotY: Math.random() * 360,
        rotZ: Math.random() * 360,
      };
    });
  }, [noBg, lowPowerMode]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="absolute inset-0 z-0 overflow-hidden pointer-events-none"
    >
       {/* Deep atmospheric clean fog */}
       {!noBg && <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#111827_0%,#050508_100%)]" />}
       
       {/* Advanced reactive ambient glowing spheres */}
       <motion.div 
         animate={{ 
           opacity: [0.05, 0.15, 0.05], 
           scale: [1, 1.2, 1],
           x: ['-5%', '5%', '-5%'],
           y: ['-5%', '5%', '-5%']
         }}
         transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
         className="absolute -top-[10%] left-[10%] w-[50%] h-[50%] bg-nx-cyan/30 rounded-full blur-[140px] mix-blend-screen"
       />
       <motion.div 
         animate={{ 
           opacity: [0.03, 0.1, 0.03], 
           scale: [1, 1.3, 1],
           x: ['5%', '-5%', '5%'],
           y: ['5%', '-5%', '5%']
         }}
         transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
         className="absolute bottom-[0%] right-[10%] w-[60%] h-[60%] bg-fuchsia-600/20 rounded-full blur-[120px] mix-blend-screen"
       />

       {/* Floating minimalist glassy elements */}
       <div style={{ perspective: '1200px' }} className="absolute inset-0">
           {blocks.map(block => {
             return (
               <motion.div
                 key={block.id}
                 initial={{ 
                   y: `${block.y}vh`, 
                   x: `${block.x}vw`, 
                   rotateX: block.rotX, 
                   rotateY: block.rotY, 
                   rotateZ: block.rotZ, 
                   opacity: 0, 
                   scale: 0.7 
                 }}
                 animate={{ 
                   y: [`${block.y}vh`, `${block.y - 60}vh`],
                   x: [`${block.x}vw`, `${block.x + (Math.random() * 20 - 10)}vw`],
                   rotateX: [block.rotX, block.rotX + 180 + Math.random() * 180],
                   rotateY: [block.rotY, block.rotY + 180 + Math.random() * 180],
                   rotateZ: [block.rotZ, block.rotZ + 180 + Math.random() * 180],
                   opacity: [0, block.opacityFactor, 0],
                   scale: [0.7, 1.2, 0.7]
                 }}
                 transition={{ 
                   duration: block.duration, 
                   delay: block.delay, 
                   repeat: Infinity,
                   ease: "easeInOut" 
                 }}
                 className={cn(
                   "absolute flex flex-col gap-1.5",
                   block.colorClass
                 )}
                 style={{ 
                   transformStyle: 'preserve-3d'
                 }}
               >
                 {block.shape.map((row, r) => (
                   <div key={r} className="flex gap-1.5 flex-nowrap shrink-0" style={{ height: block.size }}>
                     {row.map((cell, c) => (
                       <div 
                         key={`${r}-${c}`} 
                         style={{ flexShrink: 0, width: block.size, height: block.size }} 
                         className={cn(cell ? "bg-currentColor rounded-md shadow-[inset_0_0_12px_rgba(255,255,255,0.18)] border border-white/25" : "invisible")} 
                       />
                     ))}
                   </div>
                 ))}
               </motion.div>
             )
           })}
       </div>
    </motion.div>
  );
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

function getRankProgress(score: number): { tier: string; nextLabel: string } {
  if (score >= 25000) return { tier: 'Grandmaster', nextLabel: 'Grandmaster Tier Unlocked' };
  if (score >= 15000) return { tier: 'Master', nextLabel: `${(25000 - score).toLocaleString()} pts to Grandmaster` };
  if (score >= 8000) return { tier: 'Diamond', nextLabel: `${(15000 - score).toLocaleString()} pts to Master` };
  if (score >= 4000) return { tier: 'Platinum', nextLabel: `${(8000 - score).toLocaleString()} pts to Diamond` };
  if (score >= 1500) return { tier: 'Gold', nextLabel: `${(4000 - score).toLocaleString()} pts to Platinum` };
  if (score >= 500) return { tier: 'Silver', nextLabel: `${(1500 - score).toLocaleString()} pts to Gold` };
  return { tier: 'Bronze', nextLabel: `${(500 - score).toLocaleString()} pts to Silver` };
}

export default function MainMenuUltra({ onOpenSettings, onPlayGame }: MainMenuProps) {
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'modes' | 'events' | 'shop' | 'profile'>('home');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [voiceCues, setVoiceCues] = useState(false);
  const [selectedGridSize, setSelectedGridSize] = useState<number>(8);
  const [coins, setCoins] = useState('0');
  const [gems, setGems] = useState('0');
  const [xp, setXp] = useState('0');
  const [xpNum, setXpNum] = useState(0);
  const [tickets, setTickets] = useState('0');
  const [level, setLevel] = useState('1');
  const [username, setUsername] = useState('Player');
  const [bestScoreVal, setBestScoreVal] = useState<number>(0);
  const [activeThemeName, setActiveThemeName] = useState<string>('Neon');
  const [dailyClaimedToday, setDailyClaimedToday] = useState<boolean>(false);
  const [savedSessionScore, setSavedSessionScore] = useState<number | null>(null);
  const [resetCountdown, setResetCountdown] = useState<string>(() => getUtcResetCountdown());
  const [showSplash] = useState<boolean>(() => {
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
    setUsername(localStorage.getItem('nx_opt_username') || 'Viper_X');
    setLevel(localStorage.getItem('nx_level') || '12');

    const updateBalances = () => {
      const currentXp = getXp();
      setCoins(getCoins().toLocaleString());
      setGems(getGems().toLocaleString());
      setXp(currentXp.toLocaleString());
      setXpNum(currentXp);
      setTickets(getTickets().toString());
      setBestScoreVal(getBestScore(selectedGridSize));
      setLevel(localStorage.getItem('nx_level') || '12');
      setUsername(localStorage.getItem('nx_opt_username') || 'Viper_X');

      const savedThemeId = localStorage.getItem('nx_active_theme');
      const foundTheme = ALL_THEMES.find(t => t.id === savedThemeId) || ALL_THEMES[0];
      setActiveThemeName(foundTheme?.title?.split(' ')[0] || 'Neon');

      const todayKey = new Date().toISOString().slice(0, 10);
      setDailyClaimedToday(localStorage.getItem('nx_daily_last_claim') === todayKey);

      const savedRun = loadIsolatedSession(localStorage, 'endless', selectedGridSize);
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
    
    // Defer playing the sound to the first interaction to prevent autoplay block
    window.addEventListener('click', playMenuMusic);
    window.addEventListener('touchstart', playMenuMusic);
    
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
    onPlayGame(selectedGridSize);
  };

  const bestScore = bestScoreVal > 0 ? bestScoreVal.toLocaleString() : '0';
  const streakCount = localStorage.getItem('nx_daily_streak') || '1';
  const rankProgress = getRankProgress(bestScoreVal);
  const passTier = Math.min(30, Math.max(1, Math.floor(xpNum / 2000) + 1));

  return (
    <div className="w-full h-full flex flex-col bg-transparent relative overflow-hidden font-sans select-none">
      
      {/* Fast, once-per-session cinematic entrance cover */}
      {showSplash && (
      <motion.div 
         initial={{ opacity: 1 }}
         animate={{ opacity: 0, pointerEvents: 'none' }}
         transition={{ duration: 0.18, delay: 0.08 }}
         className="absolute inset-0 z-[100] bg-[#07090e] flex items-center justify-center flex-col"
      >
         <motion.div 
            initial={{ scale: 0.96, opacity: 0, y: 4 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ duration: 0.14 }}
            className="flex flex-col items-center gap-3"
         >
            <Hexagon className="w-16 h-16 text-nx-cyan drop-shadow-[0_0_20px_rgba(0,240,255,0.65)]" />
            <div className="flex flex-col items-center">
                <h1 className="text-3xl font-black text-white tracking-[0.25em] font-display drop-shadow-lg">
                  BLOCK <span className="text-nx-cyan drop-shadow-[0_0_15px_rgba(0,240,255,0.8)]">FORGE</span>
                </h1>
                <p className="text-[10px] text-nx-cyan/80 mt-1 tracking-[0.35em] uppercase font-bold">
                  Neon Glass Edition
                </p>
            </div>
         </motion.div>
      </motion.div>
      )}

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden relative z-10 pb-28 thin-scrollbar">
         {/* COMPACT SINGLE-ROW TOP HUD BAR */}
         <motion.header 
            initial={{ y: -12, opacity: 0 }} 
            animate={{ y: 0, opacity: 1 }} 
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="sticky top-0 z-50 h-14 sm:h-16 px-3.5 sm:px-5 bg-[#07090e]/80 backdrop-blur-2xl border-b border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.5)] flex items-center justify-between gap-2"
         >
            {/* Left: Compact Profile + Level + Streak Pill */}
            <motion.button 
               whileHover={{ scale: 1.02 }}
               whileTap={{ scale: 0.97 }}
               aria-label={`Open Player Profile (${username}, Level ${level})`}
               onClick={() => openModal('profile')}
               className="flex items-center gap-2.5 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-nx-cyan/40 rounded-2xl p-1 pr-3 transition-all group shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] min-h-[42px]"
            >
               <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-nx-cyan via-indigo-500 to-fuchsia-500 p-[1.5px] shadow-[0_0_14px_rgba(0,240,255,0.35)] shrink-0">
                  <div className="w-full h-full bg-[#07090e] rounded-[10px] flex items-center justify-center relative overflow-hidden">
                     <span className="font-display font-black text-xs sm:text-sm tracking-tight text-white">
                        N<span className="text-nx-cyan">X</span>
                     </span>
                  </div>
                  <div className="absolute -bottom-1 -right-1 bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 text-[8px] font-mono font-black px-1.5 py-0.2 rounded-md shadow-[0_0_8px_rgba(250,204,21,0.7)] border border-yellow-200 leading-tight">
                     {level}
                  </div>
               </div>

               <div className="flex flex-col items-start min-w-0">
                  <div className="flex items-center gap-1.5">
                     <span className="text-white font-display font-bold text-xs sm:text-sm tracking-tight truncate max-w-[84px] sm:max-w-[130px]">
                        {username}
                     </span>
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-400 font-mono tabular-nums">
                     <Flame className="w-3 h-3 text-orange-400 fill-orange-400/30 shrink-0" />
                     <span className="text-orange-300 font-bold">{streakCount}d</span>
                     <span className="text-white/20">•</span>
                     <span className="text-nx-cyan/90 font-semibold">{xp} XP</span>
                  </div>
               </div>
            </motion.button>

            {/* Right: Unified Glass Currency Track + Action Triggers */}
            <div className="flex items-center gap-1.5 sm:gap-2">
               <button 
                  type="button"
                  aria-label={`Open Store (Coins: ${coins}, Gems: ${gems}, Tickets: ${tickets})`}
                  onClick={() => openModal('shop')}
                  className="flex items-center bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-white/20 rounded-xl px-2 py-1.5 gap-2 sm:gap-3 cursor-pointer transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
               >
                  <div className="flex items-center gap-1" title="Coins">
                     <Hexagon className="w-3.5 h-3.5 text-nx-cyan fill-nx-cyan/20 drop-shadow-[0_0_6px_rgba(0,240,255,0.6)] shrink-0" />
                     <span className="text-white text-[11px] sm:text-xs font-mono font-bold tabular-nums">{coins}</span>
                  </div>
                  <div className="w-px h-3.5 bg-white/10" />
                  <div className="flex items-center gap-1" title="Gems">
                     <Gem className="w-3.5 h-3.5 text-fuchsia-400 fill-fuchsia-400/20 drop-shadow-[0_0_6px_rgba(232,121,249,0.6)] shrink-0" />
                     <span className="text-fuchsia-200 text-[11px] sm:text-xs font-mono font-bold tabular-nums">{gems}</span>
                  </div>
                  <div className="hidden xs:block w-px h-3.5 bg-white/10" />
                  <div className="hidden xs:flex items-center gap-1" title="Tickets">
                     <Ticket className="w-3.5 h-3.5 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)] shrink-0" />
                     <span className="text-amber-300 text-[11px] sm:text-xs font-mono font-bold tabular-nums">{tickets}</span>
                  </div>
               </button>

               <button 
                  aria-label="Notifications"
                  onClick={() => openModal('inbox')}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] flex items-center justify-center relative transition-all active:scale-95 group shrink-0"
               >
                  <Bell className="w-4 h-4 text-slate-300 group-hover:text-white transition-colors" />
                  <span className="absolute top-2 right-2 w-2 h-2 bg-nx-cyan rounded-full shadow-[0_0_8px_rgba(0,240,255,0.9)]" />
               </button>

               <button 
                  aria-label="Settings"
                  onClick={() => { audio.playTap(); onOpenSettings(); }}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] flex items-center justify-center transition-all active:scale-95 group shrink-0"
               >
                  <Settings className="w-4 h-4 text-slate-300 group-hover:text-white group-hover:rotate-45 transition-all" />
               </button>
            </div>
         </motion.header>

         {/* Main Container with Balanced Responsive Layout (Mobile Single-Col / Desktop 2-Col Command Deck) */}
         <div className="max-w-md sm:max-w-lg lg:max-w-4xl mx-auto w-full px-4 pt-3 lg:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 items-start">
            
            {/* LEFT COLUMN (Desktop 7 cols): HERO PLAY CARD */}
            <motion.section 
               initial={{ scale: 0.97, opacity: 0, y: 10 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
               className="w-full relative lg:col-span-7"
            >
               <div className="w-full rounded-3xl bg-[#0d121f]/85 backdrop-blur-2xl border border-nx-cyan/25 overflow-hidden relative shadow-[0_16px_40px_rgba(0,0,0,0.75),0_0_30px_rgba(0,240,255,0.10),inset_0_1px_1px_rgba(255,255,255,0.16)]">
                  
                  {/* Pure CSS Radial Mesh Lighting & Subtle Grid (Zero External Fragile URLs) */}
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(0,240,255,0.18)_0%,transparent_50%),radial-gradient(circle_at_85%_85%,rgba(168,85,247,0.18)_0%,transparent_55%),linear-gradient(180deg,rgba(15,23,42,0.5)_0%,rgba(7,9,14,0.92)_100%)] pointer-events-none" />
                  <div 
                     className="absolute inset-0 opacity-[0.07] pointer-events-none"
                     style={{
                        backgroundImage: 'linear-gradient(to right, #00f0ff 1px, transparent 1px), linear-gradient(to bottom, #00f0ff 1px, transparent 1px)',
                        backgroundSize: '24px 24px'
                     }}
                  />
                  {/* Top Specular Neon Hairline */}
                  <div className="absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-nx-cyan/80 to-transparent opacity-80" />

                  <div className="relative p-4 sm:p-5 lg:p-6 flex flex-col items-center">
                     
                     {/* Top Compact Telemetry Row (Real UTC Daily Reset + Real Grid Best) */}
                     <div className="flex w-full items-center justify-between gap-2 mb-3">
                        <div className="bg-nx-cyan/10 text-nx-cyan border border-nx-cyan/30 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg flex items-center gap-1.5 backdrop-blur-md">
                           <Calendar className="w-3 h-3 shrink-0" />
                           <span className="tabular-nums">RESET {resetCountdown}</span>
                        </div>

                        <button 
                           type="button"
                           onClick={() => openModal('ranks')}
                           className="flex items-center gap-1.5 bg-white/[0.05] hover:bg-white/[0.1] px-2.5 py-1 rounded-lg border border-white/10 backdrop-blur-md cursor-pointer transition-colors"
                        >
                           <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                           <span className="text-slate-200 text-[10px] font-mono font-bold uppercase tracking-wider tabular-nums">
                              BEST ({selectedGridSize}x{selectedGridSize}) {bestScore}
                           </span>
                        </button>
                     </div>

                     {/* Compact Display Title Lockup */}
                     <div className="text-center mb-3.5 relative">
                        <div className="relative inline-block">
                           <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-slate-300 tracking-tight drop-shadow-[0_2px_16px_rgba(0,240,255,0.35)] relative z-10">
                              BLOCK FORGE
                           </h1>
                           <motion.span 
                              animate={{ opacity: [0.22, 0.45, 0.22] }}
                              transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
                              aria-hidden="true"
                              className="font-display text-3xl sm:text-4xl lg:text-[2.6rem] font-black text-nx-cyan tracking-tight absolute inset-0 z-0 blur-[6px] mix-blend-screen select-none pointer-events-none"
                           >
                              BLOCK FORGE
                           </motion.span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-center gap-2 flex-wrap">
                           <span className="text-[10px] sm:text-[11px] font-mono font-semibold text-nx-cyan/95 tracking-wider uppercase bg-nx-cyan/10 border border-nx-cyan/25 px-2.5 py-0.5 rounded-md tabular-nums">
                              {rankProgress.tier} • {rankProgress.nextLabel}
                           </span>
                        </div>
                     </div>

                     {/* Grid Size Selector (6x6 / 8x8 / 10x10) */}
                     <div className="w-full grid grid-cols-3 gap-2 mb-3 z-20">
                        {[
                          { size: 6, label: '6×6', desc: 'Fast' },
                          { size: 8, label: '8×8', desc: 'Classic' },
                          { size: 10, label: '10×10', desc: 'Strategic' },
                        ].map((opt) => (
                          <button
                            key={opt.size}
                            type="button"
                            aria-pressed={selectedGridSize === opt.size}
                            aria-label={`Select ${opt.label} ${opt.desc} Grid`}
                            onClick={() => {
                              audio.playTap();
                              setSelectedGridSize(opt.size);
                            }}
                            className={cn(
                              "flex flex-col items-center justify-center py-2 px-2 rounded-xl border transition-all cursor-pointer min-h-[46px]",
                              selectedGridSize === opt.size
                                ? "bg-nx-cyan/20 border-nx-cyan text-nx-cyan shadow-[0_0_14px_rgba(0,240,255,0.28)]"
                                : "bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08] hover:text-white"
                            )}
                          >
                            <span className="text-xs sm:text-sm font-display font-black tracking-wider">{opt.label}</span>
                            <span className="text-[9px] uppercase tracking-widest opacity-80">{opt.desc}</span>
                          </button>
                        ))}
                     </div>

                     {/* Primary Action CTA + Mode Selector Row */}
                     <div className="w-full flex flex-col gap-2.5 z-20">
                        {/* Sleek Neon PLAY / RESUME CTA */}
                        <motion.button 
                           aria-label={savedSessionScore !== null ? `Resume Saved Endless Match (${selectedGridSize}x${selectedGridSize}, Score ${savedSessionScore.toLocaleString()})` : `Play Endless Mode (${selectedGridSize}x${selectedGridSize})`}
                           whileHover={{ scale: 1.015, boxShadow: "0 0 35px rgba(0, 240, 255, 0.55), inset 0 1px 1px rgba(255,255,255,0.6)" }}
                           whileTap={{ scale: 0.97 }}
                           onClick={handlePlayClick}
                           className="relative w-full h-13 sm:h-14 bg-gradient-to-r from-[#00f0ff] via-[#00d2ff] to-[#38bdf8] rounded-2xl flex items-center justify-center gap-2.5 overflow-hidden group shadow-[0_6px_25px_rgba(0,240,255,0.38)] border-t border-white/70 border-b-2 border-[#0284c7] transition-all cursor-pointer"
                        >
                           <motion.div 
                              animate={{ x: ['-200%', '300%'] }} 
                              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                              className="absolute top-0 bottom-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent skew-x-[25deg] z-10 pointer-events-none"
                           />
                           <Play className="w-5 h-5 text-slate-950 fill-slate-950 relative z-20 group-hover:scale-110 transition-transform duration-200" />
                           <span className="font-display text-slate-950 font-black uppercase text-base sm:text-lg tracking-[0.16em] relative z-20 tabular-nums">
                              {savedSessionScore !== null
                                ? `RESUME (${savedSessionScore.toLocaleString()} PTS)`
                                : `PLAY NOW (${selectedGridSize}×${selectedGridSize})`}
                           </span>
                        </motion.button>
                        
                        {/* Compact Glassmorphic 13-Mode Switcher Bar */}
                        <motion.button 
                           whileHover={{ scale: 1.01 }}
                           whileTap={{ scale: 0.98 }}
                           onClick={() => openModal('modes')}
                           className="w-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] hover:border-purple-400/50 rounded-xl p-2.5 px-3 flex items-center justify-between gap-2.5 transition-all group cursor-pointer backdrop-blur-md min-h-[52px]" 
                        >
                           <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-purple-500/30 to-fuchsia-600/30 border border-purple-400/40 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(168,85,247,0.25)]">
                                 <LayoutDashboard className="w-4 h-4 text-purple-300 group-hover:scale-110 transition-transform" />
                              </div>
                              <div className="flex flex-col items-start min-w-0">
                                 <div className="flex items-center gap-1.5">
                                    <span className="text-white font-display font-bold text-xs sm:text-sm tracking-wide truncate">
                                       All 13 Game Modes
                                    </span>
                                    <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-400/30">
                                       4 Categories
                                    </span>
                                 </div>
                                 <span className="text-[10px] text-slate-400 truncate">
                                    Casual • Challenge • Competitive & Events • Other
                                 </span>
                              </div>
                           </div>

                           <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-purple-300 group-hover:text-purple-200 shrink-0">
                              <span>Browse</span>
                              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                           </div>
                        </motion.button>
                     </div>
                  </div>
               </div>
            </motion.section>

            {/* RIGHT COLUMN (Desktop 5 cols): QUICK ACTIONS + PASS/DAILY + LIVE SPOTLIGHTS */}
            <div className="w-full lg:col-span-5 flex flex-col gap-3.5">
               {/* QUICK ACTIONS BENTO ROW (4-Column Responsive Grid - Live Data) */}
               <motion.section 
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.35, delay: 0.16, ease: 'easeOut' }}
                  className="w-full"
               >
                  <div className="flex items-center justify-between mb-2 px-1">
                     <h2 className="font-display text-slate-400 text-[11px] font-bold uppercase tracking-[0.16em]">
                        Quick Actions
                     </h2>
                     <button 
                        onClick={() => openModal('inventory')}
                        className="text-[10px] font-semibold text-nx-cyan/85 hover:text-nx-cyan flex items-center gap-0.5 transition-colors cursor-pointer"
                     >
                        <span>Open Vault</span>
                        <ChevronRight className="w-3 h-3" />
                     </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
                     {[
                        { id: 'theme', icon: Palette, label: 'Themes', sub: activeThemeName, accent: 'text-rose-400', border: 'border-rose-500/25 hover:border-rose-400/60', bg: 'from-rose-500/15 to-rose-900/5', glow: 'group-hover:shadow-[0_0_20px_rgba(244,63,94,0.25)]' },
                        { id: 'shop', icon: ShoppingCart, label: 'Store', sub: 'Ad-Free', accent: 'text-fuchsia-400', border: 'border-fuchsia-500/25 hover:border-fuchsia-400/60', bg: 'from-fuchsia-500/15 to-fuchsia-900/5', glow: 'group-hover:shadow-[0_0_20px_rgba(217,70,239,0.25)]' },
                        { id: 'ranks', icon: Trophy, label: 'Ranks', sub: rankProgress.tier, accent: 'text-amber-400', border: 'border-amber-500/25 hover:border-amber-400/60', bg: 'from-amber-500/15 to-amber-900/5', glow: 'group-hover:shadow-[0_0_20px_rgba(245,158,11,0.25)]' },
                        { id: 'missions', icon: Target, label: 'Quests', sub: 'Daily', accent: 'text-emerald-400', border: 'border-emerald-500/25 hover:border-emerald-400/60', bg: 'from-emerald-500/15 to-emerald-900/5', glow: 'group-hover:shadow-[0_0_20px_rgba(16,185,129,0.25)]' },
                     ].map((action) => (
                        <motion.button 
                           key={action.id} 
                           whileHover={{ y: -2, scale: 1.02 }}
                           whileTap={{ scale: 0.96 }}
                           onClick={() => openModal(action.id)}
                           className={`flex flex-col items-center justify-center py-2.5 px-1.5 rounded-2xl bg-gradient-to-b ${action.bg} bg-[#0d121f]/85 backdrop-blur-xl border ${action.border} ${action.glow} transition-all group relative overflow-hidden cursor-pointer shadow-[0_8px_20px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.1)]`}
                        >
                           <div className="w-9 h-9 rounded-xl bg-black/40 border border-white/[0.07] flex items-center justify-center mb-1.5 group-hover:scale-110 transition-transform">
                              <action.icon className={`w-4 h-4 ${action.accent}`} />
                           </div>
                           <span className="font-display text-white font-bold text-[11px] sm:text-xs tracking-tight leading-tight">
                              {action.label}
                           </span>
                           <span className={`font-mono text-[9px] font-semibold ${action.accent} opacity-90 mt-0.5 truncate max-w-full`}>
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
                  transition={{ duration: 0.35, delay: 0.22, ease: 'easeOut' }}
                  className="grid grid-cols-12 gap-2.5"
               >
                  {/* Season Pass Track Banner */}
                  <motion.button
                     whileHover={{ scale: 1.01 }}
                     whileTap={{ scale: 0.98 }}
                     onClick={() => openModal('pass')}
                     className="col-span-8 flex items-center justify-between gap-2 p-2.5 px-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-[#0d121f]/90 backdrop-blur-xl border border-amber-400/35 hover:border-amber-300/70 shadow-[0_8px_24px_rgba(0,0,0,0.45),0_0_20px_rgba(250,204,21,0.12)] transition-all group cursor-pointer text-left relative overflow-hidden"
                  >
                     <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center shrink-0 shadow-[0_0_14px_rgba(250,204,21,0.45)]">
                           <Crown className="w-4 h-4 text-slate-950 fill-slate-950" />
                        </div>
                        <div className="flex flex-col min-w-0">
                           <span className="font-display font-black text-xs text-amber-300 uppercase tracking-wider truncate">
                              Forge Pass
                           </span>
                           <span className="text-[10px] text-slate-300 font-mono tabular-nums truncate">
                              Tier {passTier} • {xp} XP
                           </span>
                        </div>
                     </div>
                     <span className="font-display text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 px-2.5 py-1.5 rounded-xl shadow-[0_0_12px_rgba(250,204,21,0.4)] group-hover:bg-amber-300 transition-colors shrink-0">
                        View
                     </span>
                  </motion.button>

                  {/* Daily Gift Trigger Card */}
                  <motion.button
                     whileHover={{ scale: 1.02 }}
                     whileTap={{ scale: 0.97 }}
                     onClick={() => openModal('dailyrewards')}
                     className="col-span-4 flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-gradient-to-br from-nx-cyan/15 to-[#0d121f]/90 backdrop-blur-xl border border-nx-cyan/30 hover:border-nx-cyan/60 shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all group cursor-pointer text-left"
                  >
                     <div className="w-8 h-8 rounded-xl bg-nx-cyan/15 border border-nx-cyan/35 flex items-center justify-center shrink-0">
                        <Gift className="w-4 h-4 text-nx-cyan group-hover:scale-110 transition-transform" />
                     </div>
                     <div className="flex flex-col min-w-0 flex-1">
                        <span className="font-display font-bold text-[11px] text-white leading-tight truncate">
                           Daily
                        </span>
                        <span className={`font-mono text-[9px] font-bold uppercase ${dailyClaimedToday ? 'text-slate-400' : 'text-nx-cyan'}`}>
                           {dailyClaimedToday ? 'Claimed' : 'Ready'}
                        </span>
                     </div>
                  </motion.button>
               </motion.section>

               {/* LIVE CONTENT CAROUSEL */}
               <motion.section 
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.35, delay: 0.28, ease: 'easeOut' }}
                  className="w-full pt-0.5"
               >
                  <div className="flex justify-between items-center mb-2 px-1">
                     <h2 className="font-display text-slate-400 text-[11px] font-bold uppercase tracking-[0.16em]">
                        Featured & Spotlights
                     </h2>
                     <div className="flex gap-1">
                        {CAROUSEL_CARDS.map((_, idx) => (
                           <button
                              key={idx}
                              aria-label={`Slide ${idx + 1}`}
                              onClick={() => setCarouselIndex(idx)}
                              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${idx === carouselIndex ? 'bg-nx-cyan w-5 shadow-[0_0_8px_rgba(0,240,255,0.8)]' : 'bg-white/20 w-2 hover:bg-white/40'}`}
                           />
                        ))}
                     </div>
                  </div>
                  
                  <div 
                     className="relative h-32 sm:h-36 overflow-hidden rounded-2xl border border-white/10 hover:border-nx-cyan/40 transition-all shadow-[0_10px_28px_rgba(0,0,0,0.55)] cursor-pointer group" 
                     onClick={() => openModal(CAROUSEL_CARDS[carouselIndex].target)}
                  >
                     <AnimatePresence mode="wait">
                        <motion.div
                           key={carouselIndex}
                           initial={{ opacity: 0, scale: 1.03 }}
                           animate={{ opacity: 1, scale: 1 }}
                           exit={{ opacity: 0, scale: 0.98 }}
                           transition={{ duration: 0.3, ease: 'easeOut' }}
                           className={`absolute inset-0 w-full h-full bg-gradient-to-br ${CAROUSEL_CARDS[carouselIndex].bg} p-4 sm:p-5 flex flex-col justify-between overflow-hidden`}
                        >
                           <div className="absolute inset-0 bg-gradient-to-t from-[#07090e]/90 via-[#07090e]/30 to-transparent z-0" />
                           
                           <div className="z-10 bg-black/40 backdrop-blur-md px-2.5 py-0.5 rounded-md w-fit flex items-center gap-1.5 border border-white/15">
                              <span className="text-nx-cyan font-mono font-bold text-[10px] uppercase tracking-wider">
                                 {CAROUSEL_CARDS[carouselIndex].badge}
                              </span>
                           </div>
                           
                           <div className="z-10 flex justify-between items-end">
                              <div>
                                 <h3 className="font-display text-white font-black text-xl sm:text-2xl tracking-tight drop-shadow-md">
                                    {CAROUSEL_CARDS[carouselIndex].title}
                                 </h3>
                                 <p className="text-slate-300 font-medium text-xs mt-0.5 flex items-center gap-1">
                                    <span>Open now</span>
                                    <ChevronRight className="w-3.5 h-3.5 text-nx-cyan group-hover:translate-x-0.5 transition-transform" />
                                 </p>
                              </div>
                              <div className="bg-white/10 p-2.5 rounded-xl backdrop-blur-md border border-white/20 group-hover:scale-105 transition-transform shadow-lg">
                                 {React.createElement(CAROUSEL_CARDS[carouselIndex].icon, { className: "w-6 h-6 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]" })}
                              </div>
                           </div>
                        </motion.div>
                     </AnimatePresence>
                  </div>
               </motion.section>
            </div>

         </div>
      </div>

      {/* BOTTOM NAVIGATION DOCK */}
      <motion.nav 
         initial={{ y: 80, opacity: 0 }}
         animate={{ y: 0, opacity: 1 }}
         transition={{ duration: 0.5, delay: 0.55, type: 'spring', damping: 22 }}
         className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
      >
         <div className="flex justify-between items-center bg-[#090d16]/90 backdrop-blur-2xl border border-white/10 px-2 py-1.5 rounded-2xl shadow-[0_16px_40px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.1)] relative overflow-hidden">
            <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-nx-cyan/40 to-transparent" />
            
            {[
               { id: 'home', icon: HomeIcon, label: 'Home' },
               { id: 'modes', icon: LayoutDashboard, label: 'Play' },
               { id: 'events', icon: CalendarRange, label: 'Events' },
               { id: 'shop', icon: ShoppingCart, label: 'Shop' },
               { id: 'profile', icon: UserCircle, label: 'Profile' },
            ].map(tab => {
               const isActive = activeTab === tab.id;
               return (
                  <button 
                     key={tab.id}
                     onClick={() => {
                        audio.playMenuHover();
                        if (voiceCues) audio.announce(tab.label);
                        setActiveTab(tab.id as any);
                        if(tab.id !== 'home') openModal(tab.id);
                     }}
                     className={`flex flex-col items-center justify-center gap-0.5 flex-1 h-12 rounded-xl transition-all relative overflow-hidden cursor-pointer ${isActive ? 'text-nx-cyan' : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'}`}
                  >
                     {isActive && (
                        <motion.div 
                           layoutId="nav-bg" 
                           className="absolute inset-0 bg-nx-cyan/12 rounded-xl border border-nx-cyan/35 shadow-[inset_0_0_12px_rgba(0,240,255,0.2)]"
                        >
                           <div className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-nx-cyan rounded-full shadow-[0_0_8px_#00f0ff]" />
                        </motion.div>
                     )}
                     <tab.icon className={`w-4 h-4 transition-transform duration-200 relative z-10 ${isActive ? 'text-nx-cyan drop-shadow-[0_0_8px_rgba(0,240,255,0.8)] scale-105' : ''}`} />
                     <span className={`font-display text-[10px] font-bold tracking-wide relative z-10 ${isActive ? 'text-white' : 'text-slate-400'}`}>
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
