import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Flame,
  Zap,
  Target,
  Award,
  Sparkles,
  CheckCircle2,
  Repeat,
  Home,
  ShieldAlert,
  Play,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { AnimatedCounter } from './GameVfx';
import { getRankTier, getTacticalCoachFeedback, type MatchStats } from './GameTypes';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface GameOverModalProps {
  isOpen: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  gameMode: string;
  score: number;
  bestScore: number;
  sessionTime: number;
  stats: MatchStats;
  overdriveActivations: number;
  campaignStage: number;
  campaignTargetScore: number;
  campaignWon: boolean;
  puzzleStage: number;
  puzzleStatus: 'in_progress' | 'solved' | 'failed';
  continuesUsed: number;
  maxContinuesAllowed: number;
  onRevive: () => void;
  onNextCampaignStage: () => void;
  onNextPuzzleStage: () => void;
  onRetry: () => void;
  onGoBack: () => void;
}

export const GameOverModal = React.memo((props: GameOverModalProps) => {
  const {
    isOpen,
    dialogRef,
    gameMode,
    score,
    bestScore,
    sessionTime,
    stats,
    overdriveActivations,
    campaignStage,
    campaignTargetScore,
    campaignWon,
    puzzleStage,
    puzzleStatus,
    continuesUsed,
    maxContinuesAllowed,
    onRevive,
    onNextCampaignStage,
    onNextPuzzleStage,
    onRetry,
    onGoBack,
  } = props;

  const rankTier = getRankTier(score);
  const efficiency = stats.blocksPlaced > 0 ? Math.round((stats.linesCleared / stats.blocksPlaced) * 100) : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-md"
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Game Over Summary"
            initial={{ scale: 0.94, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="w-full max-w-sm bg-slate-900 border border-slate-700/60 rounded-3xl p-6 shadow-2xl relative overflow-hidden focus:outline-none max-h-[92vh] overflow-y-auto thin-scrollbar"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-nx-cyan/10 to-transparent pointer-events-none" />
            {stats.isNewBest && (
              <div className="absolute inset-0 bg-gradient-to-b from-amber-500/20 to-transparent pointer-events-none" />
            )}

            <div className="relative z-10 flex flex-col items-center">
              <h2 className="text-3xl font-black font-display tracking-tight text-white mb-1.5 text-center">
                {gameMode === 'daily'
                  ? 'DAILY COMPLETE'
                  : gameMode === 'time_attack' && sessionTime === 0
                    ? "TIME'S UP! BLITZ COMPLETE"
                    : gameMode === 'level' || gameMode === 'campaign'
                      ? campaignWon
                        ? `STAGE ${campaignStage} CLEARED!`
                        : `STAGE ${campaignStage} FAILED`
                      : gameMode === 'puzzle'
                        ? puzzleStatus === 'solved'
                          ? `PUZZLE #${puzzleStage} SOLVED!`
                          : 'PUZZLE FAILED'
                        : stats.isNewBest
                          ? 'NEW RECORD!'
                          : 'GAME OVER'}
              </h2>
              <p className="text-slate-400 text-xs sm:text-sm font-medium mb-5 text-center">
                {gameMode === 'puzzle'
                  ? puzzleStatus === 'solved'
                    ? 'Brilliant tactical execution within the 3-move budget!'
                    : 'You ran out of moves or legal placements before clearing the target.'
                  : gameMode === 'level' || gameMode === 'campaign'
                    ? campaignWon
                      ? `Target score ${campaignTargetScore.toLocaleString()} achieved!`
                      : `Target was ${campaignTargetScore.toLocaleString()} pts. Try again!`
                    : stats.isNewBest
                      ? 'Incredible run! You set a new personal best.'
                      : 'Great effort. Ready for another run?'}
              </p>

              {/* Main Score Summary */}
              <div className="w-full bg-slate-950/60 rounded-2xl border border-slate-800 p-4 mb-4 relative overflow-hidden flex flex-col items-center">
                {stats.isNewBest && (
                  <div className="absolute inset-0 border-2 border-amber-400/50 rounded-2xl opacity-50 pointer-events-none" />
                )}
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-1">
                  Final Score
                </span>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'text-5xl font-black font-display tracking-tighter drop-shadow-lg tabular-nums',
                      stats.isNewBest ? 'text-amber-400' : 'text-white'
                    )}
                  >
                    <AnimatedCounter value={score} />
                  </span>
                  <div
                    className={cn(
                      'px-2 py-1 rounded text-[10px] font-black uppercase tracking-widest flex items-center shadow-lg',
                      rankTier.bg,
                      rankTier.color,
                      rankTier.glow
                    )}
                  >
                    {rankTier.name}
                  </div>
                </div>
                <div className="flex items-center justify-between w-full px-3 text-xs font-bold text-slate-400 mt-3 pt-2.5 border-t border-slate-800 tabular-nums">
                  <span>Best Score</span>
                  <span className="text-white">{bestScore.toLocaleString()}</span>
                </div>
              </div>

              {/* Match Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2.5 w-full mb-4">
                <div className="bg-slate-800/45 rounded-xl p-2.5 flex flex-col items-center">
                  <Flame className="w-4 h-4 text-orange-400 mb-1" />
                  <span className="text-base font-bold text-white tabular-nums">
                    <AnimatedCounter value={stats.maxCombo} />
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 uppercase">Max Combo</span>
                </div>
                <div className="bg-slate-800/45 rounded-xl p-2.5 flex flex-col items-center">
                  <Zap className="w-4 h-4 text-blue-400 mb-1" />
                  <span className="text-base font-bold text-white tabular-nums">
                    <AnimatedCounter value={stats.linesCleared} />
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 uppercase">Lines Cleared</span>
                </div>
                <div className="bg-slate-800/45 rounded-xl p-2.5 flex flex-col items-center">
                  <Target className="w-4 h-4 text-emerald-400 mb-1" />
                  <span className="text-base font-bold text-white tabular-nums">
                    <AnimatedCounter value={stats.megaClears} />
                  </span>
                  <span className="text-[10px] font-medium text-slate-400 uppercase">Mega Clears</span>
                </div>
                <div className="bg-slate-800/45 rounded-xl p-2.5 flex flex-col items-center">
                  <Award className="w-4 h-4 text-purple-400 mb-1" />
                  <span className="text-base font-bold text-white tabular-nums">{efficiency}%</span>
                  <span className="text-[10px] font-medium text-slate-400 uppercase">Efficiency</span>
                </div>
              </div>

              {/* Data-Driven Tactical Coach */}
              <div className="w-full bg-indigo-950/45 border border-indigo-500/30 rounded-xl p-3 mb-5 flex items-start gap-2.5">
                <div className="bg-indigo-500/20 p-1.5 rounded-lg shrink-0">
                  <Sparkles className="w-4 h-4 text-indigo-300" />
                </div>
                <div className="flex flex-col">
                  <span className="text-white/50 text-[9px] uppercase font-bold tracking-widest mb-0.5">
                    Tactical Coach
                  </span>
                  <p className="text-indigo-200 text-xs leading-relaxed">
                    {getTacticalCoachFeedback(stats, overdriveActivations)}
                  </p>
                </div>
              </div>

              {/* Primary Actions */}
              <div className="w-full flex flex-col gap-2.5">
                {continuesUsed < maxContinuesAllowed &&
                  gameMode !== 'daily' &&
                  gameMode !== 'puzzle' &&
                  !campaignWon && (
                    <button
                      onClick={onRevive}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 font-black text-white tracking-wide shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all flex items-center justify-center gap-2 border border-emerald-400/50"
                    >
                      <Zap className="w-4 h-4 fill-white" />
                      SECOND WIND (CLEAR CENTER)
                    </button>
                  )}
                {(gameMode === 'level' || gameMode === 'campaign') && campaignWon && (
                  <button
                    onClick={onNextCampaignStage}
                    className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    PLAY NEXT STAGE
                  </button>
                )}
                {gameMode === 'puzzle' && puzzleStatus === 'solved' && (
                  <button
                    onClick={onNextPuzzleStage}
                    className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    NEXT PUZZLE
                  </button>
                )}
                {gameMode !== 'daily' ? (
                  <button
                    onClick={onRetry}
                    className={cn(
                      'w-full rounded-xl font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2',
                      continuesUsed < 1 && gameMode !== 'weekly'
                        ? 'py-3 bg-blue-600/85 hover:bg-blue-500 border border-blue-500/50'
                        : 'py-3.5 bg-blue-600 hover:bg-blue-500 shadow-[0_0_20px_rgba(37,99,235,0.4)]'
                    )}
                  >
                    <Repeat className="w-5 h-5" />
                    {gameMode === 'weekly'
                      ? 'RETRY (1 TICKET)'
                      : gameMode === 'puzzle'
                        ? 'RESET PUZZLE'
                        : 'PLAY AGAIN'}
                  </button>
                ) : (
                  <div className="w-full py-3.5 bg-yellow-500/10 border border-yellow-500/30 rounded-xl flex items-center justify-center gap-2 text-yellow-400 font-bold text-sm">
                    DAILY ATTEMPT COMPLETED
                  </div>
                )}

                <button
                  onClick={onGoBack}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white text-sm transition-all flex items-center justify-center gap-2 border border-slate-700"
                >
                  <Home className="w-4 h-4" />
                  Return to Main Menu
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

export interface PauseOverlayModalProps {
  isOpen: boolean;
  showRestartConfirm: boolean;
  dialogRef: React.RefObject<HTMLDivElement | null>;
  gameMode: string;
  score: number;
  bestScore: number;
  formattedTime: string;
  isAudioMuted: boolean;
  onResume: () => void;
  onRestartIntent: () => void;
  onConfirmRestart: () => void;
  onCancelRestart: () => void;
  onSaveAndExit: () => void;
  onToggleMute: () => void;
  onOpenSettings?: () => void;
}

export const PauseOverlayModal = React.memo((props: PauseOverlayModalProps) => {
  const {
    isOpen,
    showRestartConfirm,
    dialogRef,
    gameMode,
    score,
    bestScore,
    formattedTime,
    isAudioMuted,
    onResume,
    onRestartIntent,
    onConfirmRestart,
    onCancelRestart,
    onSaveAndExit,
    onToggleMute,
    onOpenSettings,
  } = props;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-black/70 backdrop-blur-md"
        >
          {showRestartConfirm ? (
            <motion.div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Restart"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.16 }}
              className="w-full max-w-sm bg-slate-900 border border-slate-700/60 rounded-3xl p-6 shadow-2xl relative flex flex-col items-center text-center focus:outline-none"
            >
              <ShieldAlert className="w-12 h-12 text-red-500 mb-4" />
              <h2 className="text-2xl font-black text-white mb-2">
                {gameMode === 'daily' ? 'FORFEIT DAILY?' : 'RESTART RUN?'}
              </h2>
              <p className="text-slate-400 text-sm mb-6">
                {gameMode === 'zen' ? (
                  'Are you sure you want to end your current session?'
                ) : gameMode === 'daily' ? (
                  'You will lose your daily attempt. Are you sure?'
                ) : (
                  <>
                    You will lose your current score of{' '}
                    <span className="text-white font-bold tabular-nums">{score.toLocaleString()}</span> and all
                    progress. Are you sure?
                  </>
                )}
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={onCancelRestart}
                  className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white transition-all border border-slate-700"
                >
                  Cancel
                </button>
                <button
                  onClick={onConfirmRestart}
                  className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 font-bold text-white transition-all shadow-[0_0_15px_rgba(220,38,38,0.4)]"
                >
                  Yes, Restart
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Game Paused"
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="w-full max-w-sm bg-slate-900/95 border border-slate-700/60 rounded-3xl p-6 pb-7 shadow-2xl relative overflow-hidden focus:outline-none"
            >
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-2xl font-black tracking-widest text-slate-100">
                  {gameMode === 'zen' ? 'BREATHE' : 'PAUSED'}
                </h2>
                <span className="text-nx-cyan font-mono text-sm tracking-wider bg-nx-cyan/10 px-3 py-1 rounded-lg border border-nx-cyan/25 tabular-nums">
                  {formattedTime}
                </span>
              </div>

              <div
                className={cn(
                  'bg-slate-950/60 rounded-2xl p-4 mb-5 flex flex-col items-center border border-slate-800',
                  gameMode === 'zen' && 'opacity-60'
                )}
              >
                <span className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mb-1">
                  Current Score
                </span>
                <span className="text-4xl font-black font-display text-white mb-2 tabular-nums">
                  {score.toLocaleString()}
                </span>
                <div className="w-full h-px bg-slate-800 my-2" />
                <div className="flex justify-between w-full text-xs font-bold px-2 tabular-nums">
                  <span className="text-slate-500">Best Score</span>
                  <span className="text-amber-400">{bestScore.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={onResume}
                  className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-black text-white text-base tracking-wide shadow-[0_0_20px_rgba(37,99,235,0.4)] transition-all flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-white" />
                  RESUME
                </button>
                <button
                  onClick={onRestartIntent}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white transition-all flex items-center justify-center gap-2 border border-slate-700"
                >
                  <Repeat className="w-4 h-4 text-slate-300" />
                  Restart Run
                </button>
                <button
                  onClick={onSaveAndExit}
                  className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-white transition-all flex items-center justify-center gap-2 border border-slate-700"
                >
                  <Home className="w-4 h-4 text-slate-300" />
                  Save & Quit
                </button>
              </div>

              <div className="mt-6 flex justify-center gap-5 border-t border-slate-800 pt-5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                  aria-pressed={isAudioMuted}
                  className={cn(
                    'min-w-[44px] min-h-[44px] p-3 rounded-full transition flex items-center justify-center',
                    isAudioMuted
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                      : 'bg-slate-800 text-white hover:bg-slate-700'
                  )}
                >
                  {isAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    aria-label="Open Settings"
                    className="min-w-[44px] min-h-[44px] p-3 rounded-full bg-slate-800 text-white hover:bg-slate-700 transition flex items-center justify-center"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
});
