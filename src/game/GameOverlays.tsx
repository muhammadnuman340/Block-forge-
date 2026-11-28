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
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 bg-ink/40"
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
            className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 relative overflow-hidden focus:outline-none max-h-[92vh] overflow-y-auto thin-scrollbar"
          >
            <div className="absolute inset-0 pointer-events-none bg-surface-soft" />
            {stats.isNewBest && (
              <div className="absolute inset-0 pointer-events-none bg-accent-soft" />
            )}

            <div className="relative z-10 flex flex-col items-center">
              <h2 className="text-3xl font-black font-display tracking-tight text-ink mb-1.5 text-center">
                {gameMode === 'daily'
                  ? 'Daily complete'
                  : gameMode === 'time_attack' && sessionTime === 0
                    ? "Time's up blitz complete"
                    : gameMode === 'level' || gameMode === 'campaign'
                      ? campaignWon
                        ? `STAGE ${campaignStage} CLEARED!`
                        : `STAGE ${campaignStage} FAILED`
                      : gameMode === 'puzzle'
                        ? puzzleStatus === 'solved'
                          ? `PUZZLE #${puzzleStage} SOLVED!`
                          : 'Puzzle failed'
                        : stats.isNewBest
                          ? 'New record'
                          : 'Game over'}
              </h2>
              <p className="text-ink-muted text-xs sm:text-sm font-medium mb-5 text-center">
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
              <div className="w-full bg-surface rounded-2xl border border-line p-4 mb-4 relative overflow-hidden flex flex-col items-center">
                {stats.isNewBest && (
                  <div className="absolute inset-0 border-2 border-ink rounded-2xl opacity-50 pointer-events-none" />
                )}
                <span className="text-ink-muted text-[13px] font-bold mb-1">
                  Final Score
                </span>
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'text-5xl font-black font-display tracking-tighter tabular-nums',
                      stats.isNewBest ? 'text-ink' : 'text-ink'
                    )}
                  >
                    <AnimatedCounter value={score} />
                  </span>
                  <div
                    className={cn(
                      'px-2 py-1 rounded text-[13px] font-black flex items-center',
                      rankTier.bg,
                      rankTier.color,
                      rankTier.glow
                    )}
                  >
                    {rankTier.name}
                  </div>
                </div>
                <div className="flex items-center justify-between w-full px-3 text-xs font-bold text-ink-muted mt-3 pt-2.5 border-t border-line tabular-nums">
                  <span>Best score</span>
                  <span className="text-ink">{bestScore.toLocaleString()}</span>
                </div>
              </div>

              {/* Match Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2.5 w-full mb-4">
                <div className="bg-surface-soft rounded-xl p-2.5 flex flex-col items-center">
                  <Flame className="w-4 h-4 text-ink mb-1" />
                  <span className="text-base font-bold text-ink tabular-nums">
                    <AnimatedCounter value={stats.maxCombo} />
                  </span>
                  <span className="text-[13px] font-medium text-ink-muted">Max Combo</span>
                </div>
                <div className="bg-surface-soft rounded-xl p-2.5 flex flex-col items-center">
                  <Zap className="w-4 h-4 text-ink mb-1" />
                  <span className="text-base font-bold text-ink tabular-nums">
                    <AnimatedCounter value={stats.linesCleared} />
                  </span>
                  <span className="text-[13px] font-medium text-ink-muted">Lines Cleared</span>
                </div>
                <div className="bg-surface-soft rounded-xl p-2.5 flex flex-col items-center">
                  <Target className="w-4 h-4 text-success mb-1" />
                  <span className="text-base font-bold text-ink tabular-nums">
                    <AnimatedCounter value={stats.megaClears} />
                  </span>
                  <span className="text-[13px] font-medium text-ink-muted">Mega Clears</span>
                </div>
                <div className="bg-surface-soft rounded-xl p-2.5 flex flex-col items-center">
                  <Award className="w-4 h-4 text-ink mb-1" />
                  <span className="text-base font-bold text-ink tabular-nums">{efficiency}%</span>
                  <span className="text-[13px] font-medium text-ink-muted">Efficiency</span>
                </div>
              </div>

              {/* Data-Driven Tactical Coach */}
              <div className="w-full bg-surface-soft border border-line rounded-xl p-3 mb-5 flex items-start gap-2.5">
                <div className="bg-surface-soft p-1.5 rounded-lg shrink-0">
                  <Sparkles className="w-4 h-4 text-ink" />
                </div>
                <div className="flex flex-col">
                  <span className="text-ink-muted text-[13px] font-bold mb-0.5">
                    Tactical Coach
                  </span>
                  <p className="text-ink text-xs leading-relaxed">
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
                      className="w-full py-3 rounded-xl font-black text-white tracking-wide transition-all flex items-center justify-center gap-2 border border-success bg-success"
                    >
                      <Zap className="w-4 h-4 fill-ink" />
                      Second wind (clear center)
                    </button>
                  )}
                {(gameMode === 'level' || gameMode === 'campaign') && campaignWon && (
                  <button
                    onClick={onNextCampaignStage}
                    className="w-full py-3.5 rounded-xl bg-success hover:bg-success font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2 hover:text-ink hover:text-white"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    Play next stage
                  </button>
                )}
                {gameMode === 'puzzle' && puzzleStatus === 'solved' && (
                  <button
                    onClick={onNextPuzzleStage}
                    className="w-full py-3.5 rounded-xl bg-ink hover:bg-ink font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2 hover:text-ink hover:text-white"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    Next puzzle
                  </button>
                )}
                {gameMode !== 'daily' ? (
                  <button
                    onClick={onRetry}
                    className={cn(
                      'w-full rounded-xl font-black text-ink text-base tracking-wide transition-all flex items-center justify-center gap-2',
                      continuesUsed < 1 && gameMode !== 'weekly'
                        ? 'py-3 bg-ink hover:bg-ink border border-ink hover:text-ink hover:text-white'
                        : 'py-3.5 bg-ink hover:bg-ink hover:text-ink hover:text-white'
                    )}
                  >
                    <Repeat className="w-5 h-5" />
                    {gameMode === 'weekly'
                      ? 'RETRY (1 TICKET)'
                      : gameMode === 'puzzle'
                        ? 'Reset puzzle'
                        : 'Play again'}
                  </button>
                ) : (
                  <div className="w-full py-3.5 bg-accent-soft border border-line rounded-xl flex items-center justify-center gap-2 text-ink font-bold text-sm">
                    Daily attempt completed
                  </div>
                )}

                <button
                  onClick={onGoBack}
                  className="w-full py-3 rounded-xl bg-surface hover:bg-surface font-bold text-ink text-sm transition-all flex items-center justify-center gap-2 border border-line"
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
  onOpenHowToPlay?: () => void;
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
    onOpenHowToPlay,
  } = props;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-ink/40"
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
              className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 relative flex flex-col items-center text-center focus:outline-none"
            >
              <ShieldAlert className="w-12 h-12 text-danger mb-4" />
              <h2 className="text-2xl font-black text-ink mb-2">
                {gameMode === 'daily' ? 'FORFEIT DAILY?' : 'RESTART RUN?'}
              </h2>
              <p className="text-ink-muted text-sm mb-6">
                {gameMode === 'zen' ? (
                  'Are you sure you want to end your current session?'
                ) : gameMode === 'daily' ? (
                  'You will lose your daily attempt. Are you sure?'
                ) : (
                  <>
                    You will lose your current score of{' '}
                    <span className="text-ink font-bold tabular-nums">{score.toLocaleString()}</span> and all
                    progress. Are you sure?
                  </>
                )}
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={onCancelRestart}
                  className="flex-1 py-3 rounded-xl bg-surface hover:bg-surface font-bold text-ink transition-all border border-line"
                >
                  Cancel
                </button>
                <button
                  onClick={onConfirmRestart}
                  className="flex-1 py-3 rounded-xl bg-danger hover:bg-danger font-bold text-white transition-all hover:text-ink hover:text-white"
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
              className="w-full max-w-sm bg-surface border border-line rounded-3xl p-6 pb-7 relative overflow-hidden focus:outline-none"
            >
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-2xl font-black text-ink">
                  {gameMode === 'zen' ? 'Breathe' : 'Paused'}
                </h2>
                <span className="text-ink tabular-nums text-sm bg-surface-soft px-3 py-1 rounded-lg border border-line tabular-nums">
                  {formattedTime}
                </span>
              </div>

              <div
                className={cn(
                  'bg-surface rounded-2xl p-4 mb-5 flex flex-col items-center border border-line',
                  gameMode === 'zen' && 'opacity-60'
                )}
              >
                <span className="text-ink-muted text-[13px] font-bold mb-1">
                  Current score
                </span>
                <span className="text-4xl font-black font-display text-ink mb-2 tabular-nums">
                  {score.toLocaleString()}
                </span>
                <div className="w-full h-px bg-surface my-2" />
                <div className="flex justify-between w-full text-xs font-bold px-2 tabular-nums">
                  <span className="text-ink-muted">Best score</span>
                  <span className="text-ink">{bestScore.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={onResume}
                  className="w-full py-3.5 rounded-xl bg-ink hover:bg-ink font-black text-white text-base tracking-wide transition-all flex items-center justify-center gap-2 hover:text-ink hover:text-white"
                >
                  <Play className="w-5 h-5 fill-ink" />
                  Resume
                </button>
                <button
                  onClick={onRestartIntent}
                  className="w-full py-3 rounded-xl bg-surface hover:bg-surface font-bold text-ink transition-all flex items-center justify-center gap-2 border border-line"
                >
                  <Repeat className="w-4 h-4 text-ink" />
                  Restart run
                </button>
                <button
                  onClick={onSaveAndExit}
                  className="w-full py-3 rounded-xl bg-surface hover:bg-surface font-bold text-ink transition-all flex items-center justify-center gap-2 border border-line"
                >
                  <Home className="w-4 h-4 text-ink" />
                  Save and quit
                </button>
                {onOpenHowToPlay && (
                  <button
                    type="button"
                    onClick={onOpenHowToPlay}
                    className="w-full min-h-[44px] rounded-xl font-semibold text-ink hover:underline transition-colors flex items-center justify-center gap-2"
                  >
                    How to play
                  </button>
                )}
              </div>

              <div className="mt-6 flex justify-center gap-5 border-t border-line pt-5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                  aria-pressed={isAudioMuted}
                  className={cn(
                    'min-w-[44px] min-h-[44px] p-3 rounded-full transition flex items-center justify-center',
                    isAudioMuted
                      ? 'bg-danger/10 text-danger border border-line'
                      : 'bg-surface text-ink hover:bg-surface'
                  )}
                >
                  {isAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    aria-label="Open Settings"
                    className="min-w-[44px] min-h-[44px] p-3 rounded-full bg-surface text-ink hover:bg-surface transition flex items-center justify-center"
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
