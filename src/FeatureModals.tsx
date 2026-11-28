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
  getXp,
  getPassProgress,
  PASS_MAX_TIER,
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
  const [xp, setXp] = React.useState(() => getXp());

  React.useEffect(() => {
    const sync = () => {
      setHasPass(hasForgePass());
      setCoinBalance(getCoins());
      setGemBalance(getGems());
      setXp(getXp());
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
      setUnlockError(result.reason || 'Not enough coins or gems yet.');
      audio.playInvalid();
    }
  };

  const pass = getPassProgress(xp);

  return (
    <div className="p-4 flex flex-col gap-4">
       {/* Tier progress from real XP */}
       <section className="nx-stage rounded-[24px] p-4" aria-labelledby="pass-tier">
          <div className="bg-surface rounded-2xl p-4 nx-float">
             <p className="text-[13px] font-semibold text-ink-muted">Your tier</p>
             <div className="flex items-baseline gap-2 mt-0.5">
                <h3 id="pass-tier" className="font-display text-4xl font-black text-ink tabular-nums">{pass.tier}</h3>
                <span className="text-[15px] font-semibold text-ink-muted">of {PASS_MAX_TIER}</span>
             </div>
             <div className="mt-3 h-3 w-full bg-line rounded-full overflow-hidden" role="progressbar" aria-label="Progress to next tier" aria-valuemin={0} aria-valuemax={pass.perTier} aria-valuenow={pass.inTier}>
                <div className="h-full bg-violet rounded-full transition-[width] duration-500" style={{ width: `${pass.pct}%` }} />
             </div>
             <p className="mt-2 text-[14px] text-ink">
                {pass.maxed
                  ? 'Top tier reached.'
                  : `${(pass.perTier - pass.inTier).toLocaleString()} XP to tier ${pass.tier + 1}`}
             </p>
             <p className="mt-1 text-[13px] text-ink-muted">Earn XP by playing, clearing lines and claiming missions. Every 2,000 XP is a new tier.</p>
          </div>
       </section>

       {/* What the pass adds */}
       <section className="rounded-2xl border border-line p-4 flex flex-col gap-3" aria-labelledby="pass-premium">
          <div className="flex items-start gap-3">
             <div className="w-11 h-11 rounded-xl bg-violet-soft text-violet-ink flex items-center justify-center shrink-0">
                {hasPass ? <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> : <Crown className="w-5 h-5" aria-hidden="true" />}
             </div>
             <div className="flex-1">
                <h3 id="pass-premium" className="font-display text-[17px] font-bold text-ink">{hasPass ? 'Forge pass unlocked' : 'Forge pass'}</h3>
                <p className="text-[14px] text-ink mt-0.5">Adds the daily Full set mission: claim all 3 daily missions for 10 extra gems each day. One-time unlock with coins or gems; no real money.</p>
             </div>
          </div>

          {!hasPass && (
            <>
              <p className="text-[13px] text-ink-muted tabular-nums">
                You have {coinBalance.toLocaleString()} coins and {gemBalance.toLocaleString()} gems.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleUnlock('coins')}
                  className="min-h-[48px] px-3 rounded-xl bg-ink text-white font-display font-bold text-[15px] hover:bg-[#2a2a2a] transition-colors"
                >
                  {FORGE_PASS_CONFIG.costCoins.toLocaleString()} coins
                </button>
                <button
                  type="button"
                  onClick={() => handleUnlock('gems')}
                  className="min-h-[48px] px-3 rounded-xl bg-surface border-[1.5px] border-ink text-ink font-display font-bold text-[15px] hover:bg-accent-soft transition-colors"
                >
                  {FORGE_PASS_CONFIG.costGems} gems
                </button>
              </div>
            </>
          )}

          {unlockError && (
            <p role="alert" className="text-[14px] font-semibold text-danger bg-danger/10 rounded-xl px-3 py-2">{unlockError}</p>
          )}
       </section>
     </div>
  );
};

// --- MAIN OVERLAY WRAPPER ---

export default function FeatureModal({ type, onClose, onPlayGame }: { type: string, onClose: () => void, onPlayGame?: (size: number, mode?: string) => void }) {
  const configs: Record<string, { title: string, icon: any, color: string, border: string, bg: string }> = {
    dailyrewards: { title: "Daily rewards", icon: Gift, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    shop: { title: "Store", icon: ShoppingCart, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    spin: { title: "Lucky spin", icon: Dices, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    pass: { title: "Forge pass", icon: Crown, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    theme: { title: "Block themes", icon: Palette, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    missions: { title: "Daily missions", icon: Target, color: "text-success", border: 'border-line', bg: 'bg-success/10' },
    goals: { title: "Achievements", icon: Shield, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    events: { title: "Events", icon: Flame, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    ranks: { title: "Ranks", icon: Trophy, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
    inbox: { title: "Inbox & gifts", icon: Mail, color: "text-ink", border: 'border-line-strong', bg: 'bg-surface-soft' },
    modes: { title: "Game modes", icon: Gamepad2, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    social: { title: "Friends", icon: Users, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    inventory: { title: "POWER-UPS", icon: Zap, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    profile: { title: "Profile", icon: Users, color: "text-ink", border: 'border-line', bg: 'bg-surface-soft' },
    tournaments: { title: "Tournaments", icon: Trophy, color: "text-ink", border: 'border-line', bg: 'bg-accent-soft' },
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
             {type === 'events' && <EventsSystem onPlayGame={onPlayGame} />}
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
