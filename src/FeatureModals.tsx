import TournamentSystem from './TournamentSystem';
import React from 'react';
import { motion } from 'motion/react';
import { 
  X, ShoppingCart, Dices, Crown, Palette, 
  Gem, Box, Sparkles, Zap, Lock, CheckCircle2, Flame,
  Target, Shield, Trophy, Mail, Gamepad2, Users, Package, Gift, ArrowLeft
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { audio } from './AudioEngine';

import LeaderboardSystem from './LeaderboardSystem';
import MissionsSystem from './MissionsSystem';
import AchievementsSystem from './AchievementsSystem';
import EventsSystem from './EventsSystem';
import PlayerProfileSystem from './PlayerProfileSystem';
import GameModesSystem from './GameModesSystem';
import ThemesSystem from './ThemesSystem';
import PowerUpsSystem from './PowerUpsSystem';
import { InboxView } from './AdditionalFeatureViews';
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
       <section className="nx-stage rounded-panel p-4" aria-labelledby="pass-tier">
          <div className="bg-surface rounded-card p-4 nx-float">
             <p className="text-[13px] font-semibold text-ink-muted">Your tier</p>
             <div className="flex items-baseline gap-2 mt-0.5">
                <h3 id="pass-tier" className="font-display text-4xl font-black text-ink tabular-nums">{pass.tier}</h3>
                <span className="text-[15px] font-semibold text-ink-muted">of {PASS_MAX_TIER}</span>
             </div>
             <div className="mt-3 h-3 w-full bg-line rounded-full overflow-hidden" role="progressbar" aria-label="Progress to next tier" aria-valuemin={0} aria-valuemax={pass.perTier} aria-valuenow={pass.inTier}>
                <div className="h-full bg-violet rounded-full transition-[width] duration-(--nx-reveal)" style={{ width: `${pass.pct}%` }} />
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
       <section className="rounded-card border border-line p-4 flex flex-col gap-3" aria-labelledby="pass-premium">
          <div className="flex items-start gap-3">
             <div className="w-11 h-11 rounded-btn bg-violet-soft text-violet-ink flex items-center justify-center shrink-0">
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
                  className="min-h-[48px] px-3 rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] hover:bg-ink/85 transition-colors"
                >
                  {FORGE_PASS_CONFIG.costCoins.toLocaleString()} coins
                </button>
                <button
                  type="button"
                  onClick={() => handleUnlock('gems')}
                  className="min-h-[48px] px-3 rounded-btn bg-surface border-[1.5px] border-ink text-ink font-display font-bold text-[15px] hover:bg-accent-soft transition-colors"
                >
                  {FORGE_PASS_CONFIG.costGems} gems
                </button>
              </div>
            </>
          )}

          {unlockError && (
            <p role="alert" className="text-[14px] font-semibold text-danger bg-danger/10 rounded-btn px-3 py-2">{unlockError}</p>
          )}
       </section>
     </div>
  );
};

// --- MAIN OVERLAY WRAPPER ---

export default function FeatureModal({ type, onClose, onPlayGame }: { type: string, onClose: () => void, onPlayGame?: (size: number, mode?: string) => void }) {
  // Header tile colour follows the family meanings in DESIGN.md (one style for every screen).
  const configs: Record<string, { title: string, icon: any, tile: string }> = {
    dailyrewards: { title: "Daily rewards", icon: Gift, tile: 'bg-sky-soft text-sky-ink' },
    shop: { title: "Store", icon: ShoppingCart, tile: 'bg-tangerine-soft text-tangerine-ink' },
    pass: { title: "Forge pass", icon: Crown, tile: 'bg-violet-soft text-violet-ink' },
    theme: { title: "Block themes", icon: Palette, tile: 'bg-violet-soft text-violet-ink' },
    missions: { title: "Daily missions", icon: Target, tile: 'bg-mint-soft text-mint-ink' },
    goals: { title: "Achievements", icon: Shield, tile: 'bg-coral-soft text-coral-ink' },
    events: { title: "Events", icon: Flame, tile: 'bg-sky-soft text-sky-ink' },
    ranks: { title: "Ranks", icon: Trophy, tile: 'bg-sky-soft text-sky-ink' },
    inbox: { title: "Inbox", icon: Mail, tile: 'bg-tangerine-soft text-tangerine-ink' },
    modes: { title: "Game modes", icon: Gamepad2, tile: 'bg-surface-soft text-ink border border-line' },
    inventory: { title: "Power-ups", icon: Zap, tile: 'bg-surface-soft text-ink border border-line' },
    profile: { title: "Profile", icon: Users, tile: 'bg-surface-soft text-ink border border-line' },
    tournaments: { title: "Tournaments", icon: Trophy, tile: 'bg-violet-soft text-violet-ink' },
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

  // Game modes is a screen of its own (polish round), like Settings: a back arrow and the title
  // at the top, the page below, and the bottom bar of the menu still showing (it sits above this)
  if (type === 'modes') {
    return (
      <section
        ref={dialogRef}
        tabIndex={-1}
        aria-label="Game modes"
        data-modes-screen
        className="absolute inset-0 z-40 bg-surface flex flex-col focus:outline-none"
      >
        <header className="shrink-0 flex items-center gap-1 px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 border-b border-line bg-surface">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            data-modes-back
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink transition-colors"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-display font-black text-[22px] text-ink tracking-tight">Game modes</h1>
        </header>
        {/* GameModesSystem scrolls inside and keeps room at the bottom for the menu's bottom bar */}
        <div className="flex-1 min-h-0 overflow-hidden">
          <div className="w-full max-w-lg mx-auto h-full">
            <GameModesSystem onPlayGame={onPlayGame} />
          </div>
        </div>
      </section>
    );
  }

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
         className="relative bg-surface border border-line rounded-board w-full max-w-lg overflow-hidden flex flex-col h-[85vh] max-h-[85vh]"
       >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-5 border-b border-line relative bg-surface-soft">
             <div className="flex items-center gap-3">
                <div className={cn("w-10 h-10 rounded-btn flex items-center justify-center", config.tile)}>
                   <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-display font-black text-ink tracking-wide">{config.title}</h2>
             </div>
             <button 
                onClick={onClose}
                aria-label="Close"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface text-ink transition-colors"
             >
                <X className="w-5 h-5" />
             </button>

          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden relative scroll-smooth">
             {type === 'dailyrewards' && <DailyRewardsSystem />}
             {type === 'shop' && <PremiumShop />}
             {type === 'pass' && <PassView />}
             {type === 'theme' && <ThemesSystem />}
             {type === 'missions' && <MissionsSystem />}
             {type === 'goals' && <AchievementsSystem />}
             {type === 'events' && <EventsSystem onPlayGame={onPlayGame} />}
             {type === 'tournaments' && <TournamentSystem onPlayGame={onPlayGame} />}
             {type === 'ranks' && <LeaderboardSystem />}
             {type === 'profile' && <PlayerProfileSystem />}
             {type === 'inbox' && <InboxView />}
             {type === 'inventory' && <PowerUpsSystem />}
          </div>
       </motion.div>
    </div>
  );
}
