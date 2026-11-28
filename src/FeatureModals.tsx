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
      <div className="absolute inset-0 pointer-events-none" />
      
      <div className="relative w-48 h-48 sm:w-64 sm:h-64 mb-10 flex items-center justify-center pointer-events-none">
         {/* Glowing tracks */}
         <motion.div 
            animate={{ rotate: 360 }} 
            transition={{ duration: spinning ? 2 : 20, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border-4 border-dashed border-line"
         />
         <motion.div 
            animate={{ rotate: -360 }} 
            transition={{ duration: spinning ? 1.5 : 15, repeat: Infinity, ease: "linear" }}
            className="absolute inset-4 rounded-full border border-line bg-surface-soft"
         />
         
         {/* Center Hub */}
         <div className="relative z-10 w-24 h-24 sm:w-32 sm:h-32 rounded-full border-2 border-ink flex items-center justify-center bg-surface">
             <Dices className={cn("w-10 h-10 sm:w-14 sm:h-14 text-ink", spinning && "animate-spin")} />
         </div>

         {/* Floating Rewards */}
         <div className="absolute top-0 right-0 w-8 h-8 flex items-center justify-center"><Gem className="w-5 h-5 text-ink" /></div>
         <div className="absolute bottom-4 left-4 w-8 h-8 flex items-center justify-center"><Crown className="w-5 h-5 text-ink" /></div>
      </div>

      <motion.button 
         onClick={handleSpin}
         whileHover={{ scale: 1.05 }}
         whileTap={{ scale: 0.95 }}
         disabled={!canSpin || spinning}
         className={cn("relative px-8 py-4 bg-ink hover:bg-ink text-white rounded-full font-black text-lg sm:text-xl transition-colors w-full sm:w-auto overflow-hidden group hover:text-ink hover:text-white", (!canSpin || spinning) && "opacity-50 cursor-not-allowed")}
      >
         {canSpin ? (
           <span className="relative z-10 flex items-center justify-center gap-2">
             Spin now <span className="bg-surface-soft px-2 py-0.5 rounded text-sm ml-2 font-bold">Free</span>
           </span>
         ) : (
           <span className="relative z-10">Spin again later</span>
         )}
      </motion.button>
      {reward && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6">
           <p className="text-xl text-ink font-black">You won: {reward}</p>
        </motion.div>
      )}
      {!reward && canSpin && <p className="mt-4 text-xs text-ink">Available once per day</p>}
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
       <div className="flex flex-col items-center bg-accent-soft border border-line rounded-2xl p-4 relative overflow-hidden">
          <Crown className="w-12 h-12 text-ink opacity-20 absolute -right-2 -top-2" />
          <span className="text-ink font-bold text-[11px] mb-1">Season 1 Active</span>
          <h3 className="text-2xl font-black text-ink ">Neon forge pass</h3>
          
          {/* Progress Bar */}
          <div className="w-full mt-4 flex items-center gap-3">
             <div className="flex flex-col items-center">
                <span className="text-[11px] text-ink-muted font-bold">Tier</span>
                <span className="text-lg font-black text-ink">42</span>
             </div>
             <div className="flex-1 h-3 bg-surface-soft rounded-full overflow-hidden border border-line relative">
                <div className="absolute top-0 left-0 h-full w-[60%] bg-accent" />
                {/* Marker lines */}
                <div className="absolute top-0 left-1/4 w-px h-full bg-surface-soft" />
                <div className="absolute top-0 left-2/4 w-px h-full bg-surface-soft" />
                <div className="absolute top-0 left-3/4 w-px h-full bg-surface-soft" />
             </div>
             <div className="flex flex-col items-center">
                <span className="text-[11px] text-ink-muted font-bold">Tier</span>
                <span className="text-lg font-black text-ink-muted">43</span>
             </div>
          </div>
       </div>

       {/* Upgrades */}
       <div className="bg-surface-soft rounded-2xl border border-line p-4">
          <div className="flex justify-between items-center mb-4">
             <span className="text-sm font-bold text-ink">Rewards</span>
             <span className="text-[11px] tabular-nums text-ink-muted">
               Balance: <strong className="text-ink">{coinBalance.toLocaleString()} Coins</strong> • <strong className="text-ink">{gemBalance.toLocaleString()} Gems</strong>
             </span>
          </div>
          
          <div className="flex flex-col gap-2">
             <div className="flex items-center gap-3 p-3 bg-surface-soft rounded-xl border border-line">
                <div className="w-10 h-10 bg-surface-soft rounded-lg flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-ink" />
                </div>
                <div className="flex-1">
                   <p className="text-sm font-bold text-ink">Free Track</p>
                   <p className="text-[11px] text-ink-muted">Base Rewards Active</p>
                </div>
                <span className="px-2 py-1 bg-surface-soft text-ink text-xs font-bold rounded">Active</span>
             </div>

             <div className="flex flex-col gap-3 p-3 bg-accent-soft rounded-xl border border-line relative overflow-hidden group">
                {!hasPass && <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 pointer-events-none" />}
                <div className="flex items-center gap-3 relative z-10">
                  <div className="w-10 h-10 bg-accent-soft rounded-lg flex items-center justify-center shrink-0">
                    {hasPass ? <CheckCircle2 className="w-4 h-4 text-ink" /> : <Lock className="w-4 h-4 text-ink" />}
                  </div>
                  <div className="flex-1">
                     <p className="text-sm font-bold text-ink flex items-center gap-1">Premium Pass <Crown className="w-3 h-3" /></p>
                     <p className="text-[11px] text-ink">Exclusive Blocks & Themes</p>
                  </div>
                  {hasPass && (
                    <span className="px-2 py-1 bg-accent-soft text-ink text-xs font-bold rounded z-10">Unlocked</span>
                  )}
                </div>

                {!hasPass && (
                  <div className="flex flex-wrap gap-2 pt-1 relative z-10">
                    <button
                      onClick={() => handleUnlock('gems')}
                      className="flex-1 py-2 px-3 bg-ink hover:bg-ink text-white text-xs font-black rounded-lg transition-colors hover:text-ink hover:text-white"
                    >
                      Unlock ({FORGE_PASS_CONFIG.costGems} Gems)
                    </button>
                    <button
                      onClick={() => handleUnlock('coins')}
                      className="flex-1 py-2 px-3 bg-accent hover:bg-accent text-ink text-xs font-black rounded-lg transition-colors"
                    >
                      Unlock ({FORGE_PASS_CONFIG.costCoins.toLocaleString()} Coins)
                    </button>
                  </div>
                )}

                {unlockError && (
                  <div className="text-[11px] font-bold text-danger bg-danger/10 border border-line rounded-lg px-3 py-2 relative z-10">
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
    dailyrewards: { title: "DAILY REWARDS", icon: Gift, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    shop: { title: "STORE", icon: ShoppingCart, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    spin: { title: "LUCKY SPIN", icon: Dices, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    pass: { title: "FORGE PASS", icon: Crown, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    theme: { title: "BLOCK THEMES", icon: Palette, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    missions: { title: "DAILY MISSIONS", icon: Target, color: "text-success", border: 'border-line', bg: 'bg-success/10' },
    goals: { title: "ACHIEVEMENTS", icon: Shield, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    events: { title: "LIVE EVENTS", icon: Flame, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    ranks: { title: "GLOBAL RANKS", icon: Trophy, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    inbox: { title: "INBOX & GIFTS", icon: Mail, color: "text-ink", border: 'border-line-strong', bg: 'bg-surface-soft' },
    modes: { title: "GAME MODES", icon: Gamepad2, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    social: { title: "SOCIAL NETWORK", icon: Users, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    inventory: { title: "POWER-UPS", icon: Zap, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    profile: { title: "PLAYER PROFILE", icon: Users, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    tournaments: { title: "TOURNAMENTS", icon: Trophy, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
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
         className="absolute inset-0 bg-surface" 
       />
       
       {/* Modal Body */}
       <motion.div 
         initial={{ scale: 0.9, opacity: 0, y: 20 }} 
         animate={{ scale: 1, opacity: 1, y: 0 }} 
         exit={{ scale: 0.9, opacity: 0, y: 20 }} 
         transition={{ type: "spring", damping: 25, stiffness: 300 }}
         className="relative bg-surface border border-line rounded-[2rem] w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]"
       >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-line relative bg-surface-soft">
             <div className="flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", config.bg, config.border)}>
                   <Icon className={cn("w-5 h-5", config.color)} />
                </div>
                <h2 className="text-2xl font-display font-black text-ink tracking-wide">{config.title}</h2>
             </div>
             <button 
                onClick={onClose}
                aria-label="Close Modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2 bg-surface-soft hover:bg-surface-soft rounded-full text-ink hover:text-ink transition-colors"
             >
                <X className="w-5 h-5" />
             </button>
             
             {/* Subtle top glow line based on theme */}
             <div className={cn("absolute top-0 left-0 w-full h-[1px] opacity-50", config.color.replace('text-', 'bg-'))} />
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
