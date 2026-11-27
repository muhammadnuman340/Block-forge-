import TournamentSystem from './TournamentSystem';
import React from 'react';
import { motion } from 'motion/react';
import { 
  X, ShoppingCart, Dices, Crown, Palette, 
  Gem, Box, Sparkles, Zap, Lock, CheckCircle2, Flame,
  Target, Shield, Trophy, Mail, Gamepad2, Users, Package, Gift
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { audio } from './AudioEngine';

import LeaderboardSystem from './LeaderboardSystem';
import MissionsSystem from './MissionsSystem';
import AchievementsSystem from './AchievementsSystem';
import EventsSystem from './EventsSystem';
import PlayerProfileSystem from './PlayerProfileSystem';
import GameModesSystem from './GameModesSystem';
import ThemesSystem from './ThemesSystem';
import PowerUpsSystem from './PowerUpsSystem';
import { InboxView, SocialView } from './AdditionalFeatureViews';
import PremiumShop from './PremiumShop';
import DailyRewardsSystem from './DailyRewardsSystem';
import {
  addCoins,
  addGems,
  addPowerUp,
  hasForgePass,
  unlockForgePassWithCurrency,
  FORGE_PASS_CONFIG,
  getCoins,
  getGems,
  subscribeToEconomyUpdates,
} from './EconomyManager';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- SUB-VIEWS ---

const SpinView = () => {
  const [lastSpin, setLastSpin] = React.useState<number>(parseInt(localStorage.getItem('nx_last_spin') || '0', 10));
  const [spinning, setSpinning] = React.useState(false);
  const [reward, setReward] = React.useState<string | null>(null);

  const canSpin = Date.now() - lastSpin > 24 * 60 * 60 * 1000;

  const handleSpin = () => {
    if (!canSpin || spinning) return;
    setSpinning(true);
    setReward(null);
    audio.playMenuHover();
    setTimeout(() => {
      const rewards = [
        { label: '50 Coins', apply: () => addCoins(50) },
        { label: '100 Coins', apply: () => addCoins(100) },
        { label: '1 Gem', apply: () => addGems(1) },
        { label: 'Power-up: Grid Bomb', apply: () => addPowerUp('grid_bomb', 1) },
        { label: 'Power-up: Hammer', apply: () => addPowerUp('hammer', 1) },
      ];
      const won = rewards[Math.floor(Math.random() * rewards.length)];
      won.apply();
      setReward(won.label);
      const now = Date.now();
      setLastSpin(now);
      localStorage.setItem('nx_last_spin', now.toString());
      setSpinning(false);
      audio.playReward();
    }, 2000);
  };

  return (
    <div className="p-6 sm:p-10 flex flex-col items-center justify-center h-full relative text-center">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,240,255,0.1)_0%,rgba(0,0,0,0)_70%)] pointer-events-none" />
      
      <div className="relative w-48 h-48 sm:w-64 sm:h-64 mb-10 flex items-center justify-center pointer-events-none">
         {/* Glowing tracks */}
         <motion.div 
            animate={{ rotate: 360 }} 
            transition={{ duration: spinning ? 2 : 20, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border-4 border-dashed border-nx-cyan/30"
         />
         <motion.div 
            animate={{ rotate: -360 }} 
            transition={{ duration: spinning ? 1.5 : 15, repeat: Infinity, ease: "linear" }}
            className="absolute inset-4 rounded-full border border-nx-cyan/20 bg-nx-cyan/5 backdrop-blur-sm"
         />
         
         {/* Center Hub */}
         <div className="relative z-10 w-24 h-24 sm:w-32 sm:h-32 bg-gradient-to-br from-[#0a0a0f] to-slate-900 rounded-full border-2 border-nx-cyan flex items-center justify-center shadow-[0_0_30px_rgba(0,240,255,0.5)]">
             <Dices className={cn("w-10 h-10 sm:w-14 sm:h-14 text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]", spinning && "animate-spin")} />
         </div>

         {/* Floating Rewards */}
         <div className="absolute top-0 right-0 w-8 h-8 flex items-center justify-center"><Gem className="w-5 h-5 text-fuchsia-400" /></div>
         <div className="absolute bottom-4 left-4 w-8 h-8 flex items-center justify-center"><Crown className="w-5 h-5 text-yellow-400" /></div>
      </div>

      <motion.button 
         onClick={handleSpin}
         whileHover={{ scale: 1.05 }}
         whileTap={{ scale: 0.95 }}
         disabled={!canSpin || spinning}
         className={cn("relative px-8 py-4 bg-nx-cyan hover:bg-[#00d0e0] text-black rounded-full font-black uppercase tracking-widest text-lg sm:text-xl shadow-[0_0_30px_rgba(0,240,255,0.6)] transition-colors w-full sm:w-auto overflow-hidden group", (!canSpin || spinning) && "opacity-50 cursor-not-allowed")}
      >
         {canSpin ? (
           <span className="relative z-10 flex items-center justify-center gap-2">
             SPIN NOW <span className="bg-black/20 px-2 py-0.5 rounded text-sm ml-2 font-bold backdrop-blur-sm">FREE</span>
           </span>
         ) : (
           <span className="relative z-10">SPIN AGAIN LATER</span>
         )}
      </motion.button>
      {reward && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
           <p className="text-xl text-nx-cyan font-black uppercase tracking-widest">You won: {reward}</p>
        </motion.div>
      )}
      {!reward && canSpin && <p className="mt-4 text-xs text-nx-cyan/60 uppercase tracking-widest">Available once per day</p>}
    </div>
  );
};

const PassView = () => {
  const [hasPass, setHasPass] = React.useState(() => hasForgePass());
  const [unlockError, setUnlockError] = React.useState<string | null>(null);
  const [coinBalance, setCoinBalance] = React.useState(() => getCoins());
  const [gemBalance, setGemBalance] = React.useState(() => getGems());

  React.useEffect(() => {
    const sync = () => {
      setHasPass(hasForgePass());
      setCoinBalance(getCoins());
      setGemBalance(getGems());
    };
    return subscribeToEconomyUpdates(sync);
  }, []);

  const handleUnlock = (currency: 'coins' | 'gems') => {
    const result = unlockForgePassWithCurrency(currency);
    if (result.success) {
      setHasPass(true);
      setUnlockError(null);
      audio.playReward();
    } else {
      setUnlockError(result.reason || 'Insufficient balance to unlock Forge Pass.');
      audio.playInvalid();
    }
  };

  return (
    <div className="p-4 flex flex-col gap-6">
       {/* Season Header */}
       <div className="flex flex-col items-center bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-4 relative overflow-hidden">
          <Crown className="w-12 h-12 text-yellow-400 opacity-20 absolute -right-2 -top-2" />
          <span className="text-yellow-400 font-bold tracking-widest uppercase text-[10px] mb-1">Season 1 Active</span>
          <h3 className="text-2xl font-black text-white italic">NEON FORGE PASS</h3>
          
          {/* Progress Bar */}
          <div className="w-full mt-4 flex items-center gap-3">
             <div className="flex flex-col items-center">
                <span className="text-[10px] text-white/50 font-bold uppercase">Tier</span>
                <span className="text-lg font-black text-white">42</span>
             </div>
             <div className="flex-1 h-3 bg-black/50 rounded-full overflow-hidden border border-white/10 relative">
                <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-yellow-500 to-yellow-300 w-[60%]" />
                {/* Marker lines */}
                <div className="absolute top-0 left-1/4 w-px h-full bg-black/30" />
                <div className="absolute top-0 left-2/4 w-px h-full bg-black/30" />
                <div className="absolute top-0 left-3/4 w-px h-full bg-black/30" />
             </div>
             <div className="flex flex-col items-center">
                <span className="text-[10px] text-white/50 font-bold uppercase">Tier</span>
                <span className="text-lg font-black text-white/30">43</span>
             </div>
          </div>
       </div>

       {/* Upgrades */}
       <div className="bg-black/40 backdrop-blur-md rounded-2xl border border-white/5 p-4">
          <div className="flex justify-between items-center mb-4">
             <span className="text-sm font-bold text-white uppercase tracking-wider">Rewards</span>
             <span className="text-[11px] font-mono text-white/60">
               Balance: <strong className="text-nx-cyan">{coinBalance.toLocaleString()} Coins</strong> • <strong className="text-fuchsia-400">{gemBalance.toLocaleString()} Gems</strong>
             </span>
          </div>
          
          <div className="flex flex-col gap-2">
             <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl border border-white/5">
                <div className="w-10 h-10 bg-black/50 rounded-lg flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-nx-cyan" />
                </div>
                <div className="flex-1">
                   <p className="text-sm font-bold text-white uppercase">Free Track</p>
                   <p className="text-[10px] text-white/50 uppercase tracking-widest">Base Rewards Active</p>
                </div>
                <span className="px-2 py-1 bg-nx-cyan/20 text-nx-cyan text-xs font-bold rounded">ACTIVE</span>
             </div>

             <div className="flex flex-col gap-3 p-3 bg-yellow-500/10 rounded-xl border border-yellow-500/30 relative overflow-hidden group">
                {!hasPass && <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-500/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000 pointer-events-none" />}
                <div className="flex items-center gap-3 relative z-10">
                  <div className="w-10 h-10 bg-yellow-500/20 rounded-lg flex items-center justify-center shrink-0">
                    {hasPass ? <CheckCircle2 className="w-4 h-4 text-yellow-500" /> : <Lock className="w-4 h-4 text-yellow-500" />}
                  </div>
                  <div className="flex-1">
                     <p className="text-sm font-bold text-yellow-500 uppercase flex items-center gap-1">Premium Pass <Crown className="w-3 h-3" /></p>
                     <p className="text-[10px] text-yellow-500/60 uppercase tracking-widest">Exclusive Blocks & Themes</p>
                  </div>
                  {hasPass && (
                    <span className="px-2 py-1 bg-yellow-500/20 text-yellow-500 text-xs font-bold rounded z-10">UNLOCKED</span>
                  )}
                </div>

                {!hasPass && (
                  <div className="flex flex-wrap gap-2 pt-1 relative z-10">
                    <button
                      onClick={() => handleUnlock('gems')}
                      className="flex-1 py-2 px-3 bg-fuchsia-500 hover:bg-fuchsia-400 text-white text-xs font-black uppercase tracking-wider rounded-lg transition-colors shadow-[0_0_10px_rgba(217,70,239,0.3)]"
                    >
                      Unlock ({FORGE_PASS_CONFIG.costGems} Gems)
                    </button>
                    <button
                      onClick={() => handleUnlock('coins')}
                      className="flex-1 py-2 px-3 bg-yellow-500 hover:bg-yellow-400 text-black text-xs font-black uppercase tracking-wider rounded-lg transition-colors shadow-[0_0_10px_rgba(250,204,21,0.4)]"
                    >
                      Unlock ({FORGE_PASS_CONFIG.costCoins.toLocaleString()} Coins)
                    </button>
                  </div>
                )}

                {unlockError && (
                  <div className="text-[11px] font-bold text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2 relative z-10">
                    {unlockError}
                  </div>
                )}
             </div>
          </div>
       </div>
     </div>
  );
};

// --- MAIN OVERLAY WRAPPER ---

export default function FeatureModal({ type, onClose, onPlayGame }: { type: string, onClose: () => void, onPlayGame?: (size: number, mode?: string) => void }) {
  const configs: Record<string, { title: string, icon: any, color: string, border: string, bg: string }> = {
    dailyrewards: { title: "DAILY REWARDS", icon: Gift, color: "text-nx-cyan", border: 'border-nx-cyan/30', bg: 'bg-nx-cyan/10' },
    shop: { title: "STORE", icon: ShoppingCart, color: "text-fuchsia-400", border: 'border-fuchsia-500/30', bg: 'bg-fuchsia-500/10' },
    spin: { title: "LUCKY SPIN", icon: Dices, color: "text-nx-cyan", border: 'border-nx-cyan/30', bg: 'bg-nx-cyan/10' },
    pass: { title: "FORGE PASS", icon: Crown, color: "text-yellow-400", border: 'border-yellow-500/30', bg: 'bg-yellow-500/10' },
    theme: { title: "BLOCK THEMES", icon: Palette, color: "text-purple-400", border: 'border-purple-500/30', bg: 'bg-purple-500/10' },
    missions: { title: "DAILY MISSIONS", icon: Target, color: "text-green-400", border: 'border-green-500/30', bg: 'bg-green-500/10' },
    goals: { title: "ACHIEVEMENTS", icon: Shield, color: "text-blue-400", border: 'border-blue-500/30', bg: 'bg-blue-500/10' },
    events: { title: "LIVE EVENTS", icon: Flame, color: "text-orange-400", border: 'border-orange-500/30', bg: 'bg-orange-500/10' },
    ranks: { title: "GLOBAL RANKS", icon: Trophy, color: "text-yellow-400", border: 'border-yellow-500/30', bg: 'bg-yellow-500/10' },
    inbox: { title: "INBOX & GIFTS", icon: Mail, color: "text-slate-300", border: 'border-white/30', bg: 'bg-white/10' },
    modes: { title: "GAME MODES", icon: Gamepad2, color: "text-nx-magenta", border: 'border-nx-magenta/30', bg: 'bg-nx-magenta/10' },
    social: { title: "SOCIAL NETWORK", icon: Users, color: "text-blue-400", border: 'border-blue-500/30', bg: 'bg-blue-500/10' },
    inventory: { title: "POWER-UPS", icon: Zap, color: "text-fuchsia-400", border: 'border-fuchsia-500/30', bg: 'bg-fuchsia-500/10' },
    profile: { title: "PLAYER PROFILE", icon: Users, color: "text-nx-cyan", border: 'border-nx-cyan/30', bg: 'bg-nx-cyan/10' },
    tournaments: { title: "TOURNAMENTS", icon: Trophy, color: "text-yellow-400", border: 'border-yellow-500/30', bg: 'bg-yellow-500/10' },
  };

  const config = configs[type] || configs.shop;
  const Icon = config.icon;

  const dialogRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const previousActive = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    dialogRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousActive && typeof previousActive.focus === 'function') {
        previousActive.focus();
      }
    };
  }, [onClose]);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="absolute inset-0 z-[100] flex items-center justify-center p-4 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
    >
       {/* Backdrop */}
       <motion.div 
         initial={{ opacity: 0 }} 
         animate={{ opacity: 1 }} 
         exit={{ opacity: 0 }} 
         onClick={onClose} 
         className="absolute inset-0 bg-black/80 backdrop-blur-md" 
       />
       
       {/* Modal Body */}
       <motion.div 
         initial={{ scale: 0.9, opacity: 0, y: 20 }} 
         animate={{ scale: 1, opacity: 1, y: 0 }} 
         exit={{ scale: 0.9, opacity: 0, y: 20 }} 
         transition={{ type: "spring", damping: 25, stiffness: 300 }}
         className="relative bg-[#0a0a0f] border border-white/10 rounded-[2rem] w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
       >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 relative bg-gradient-to-b from-white/5 to-transparent">
             <div className="flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", config.bg, config.border)}>
                   <Icon className={cn("w-5 h-5", config.color)} />
                </div>
                <h2 className="text-2xl font-display font-black text-white tracking-wide uppercase">{config.title}</h2>
             </div>
             <button 
                onClick={onClose}
                aria-label="Close Modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors"
             >
                <X className="w-5 h-5" />
             </button>
             
             {/* Subtle top glow line based on theme */}
             <div className={cn("absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-current to-transparent opacity-50", config.color.replace('text-', 'bg-'))} />
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden relative scroll-smooth">
             {type === 'dailyrewards' && <DailyRewardsSystem />}
             {type === 'shop' && <PremiumShop />}
             {type === 'spin' && <SpinView />}
             {type === 'pass' && <PassView />}
             {type === 'theme' && <ThemesSystem />}
             {type === 'missions' && <MissionsSystem />}
             {type === 'goals' && <AchievementsSystem />}
             {type === 'events' && <EventsSystem />}
             {type === 'tournaments' && <TournamentSystem onPlayGame={onPlayGame} />}
             {type === 'ranks' && <LeaderboardSystem />}
             {type === 'profile' && <PlayerProfileSystem />}
             {type === 'inbox' && <InboxView />}
             {type === 'modes' && <GameModesSystem onPlayGame={onPlayGame} />}
             {type === 'social' && <SocialView />}
             {type === 'inventory' && <PowerUpsSystem />}
          </div>
       </motion.div>
    </div>
  );
}
