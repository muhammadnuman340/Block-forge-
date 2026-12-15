import React from 'react';
import { renderScoreCard } from './scoreCard';
import { shareOrDownload } from '../shareFile';
import { isReviveAllowedInMode } from './gameFlow';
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
  Share2,
  ShieldAlert,
  Play,
  Settings,
  Volume2,
  VolumeX,
  Undo2,
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import { CountUp } from '../ui/CountUp';
import { PosterScore } from '../ui/PosterScore';
import { getRankTier, getTacticalCoachFeedback, type MatchStats } from './GameTypes';
import { BLITZ_DURATION_SECONDS, isCountdownMode, PUZZLE_COUNT, CAMPAIGN_STAGE_COUNT } from '../GameEngine';
import { AdSlot } from './AdSlot';
import { WorldCleared, bossWorldOf } from './WorldCleared';
import { formatTimeLeft, msUntilNextUtcDay } from '../EventsSystem';
import { NX_DURATION, NX_EASE } from '../designTokens';

/** The win screen's 3D pictures (scripts/blender/trophy.py): the trophy, a star earned, a star still to earn. */
export const WIN_PICTURES = ['3d/trophy.webp', '3d/star.webp', '3d/star-empty.webp'] as const;

/** The 3D trophy (rendered in Blender, scripts/blender/trophy.py) that pops up on a win; hidden if it can't load. */
const WinTrophy = () => {
  const [failed, setFailed] = React.useState(false);
  if (failed) return null;
  return (
    <motion.img
      src={WIN_PICTURES[0]}
      alt=""
      aria-hidden="true"
      draggable={false}
      data-win-trophy
      onError={() => setFailed(true)}
      className="w-28 h-28 [@media(max-height:700px)]:w-20 [@media(max-height:700px)]:h-20 -mt-2 mb-1 select-none pointer-events-none"
      initial={{ scale: 0.4, opacity: 0, rotate: -10, y: 12 }}
      animate={{ scale: 1, opacity: 1, rotate: 0, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 16, delay: 0.05 }}
    />
  );
};

/** One of the three stars: a 3D gold star when earned, a grey one when not (the flat star if the picture can't load). */
const WinStar = ({ index, filled }: { index: number; filled: boolean }) => {
  const [failed, setFailed] = React.useState(false);
  const pop = {
    initial: { scale: 0.4, opacity: 0, rotate: -20 },
    animate: { scale: 1, opacity: 1, rotate: 0 },
    transition: { delay: 0.15 + index * 0.12, type: 'spring' as const, stiffness: 520, damping: 18 },
  };
  if (!failed) {
    return (
      <motion.img {...pop} src={filled ? WIN_PICTURES[1] : WIN_PICTURES[2]} alt="" aria-hidden="true" draggable={false}
        data-win-star={filled ? 'filled' : 'empty'} onError={() => setFailed(true)}
        className={cn('select-none pointer-events-none', index === 2 ? 'w-14 h-14 -mt-2' : 'w-11 h-11')} />
    );
  }
  return (
    <motion.svg {...pop} viewBox="0 0 24 24" className="w-9 h-9" aria-hidden="true">
      <path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
        className={filled ? 'fill-accent stroke-ink' : 'fill-surface-soft stroke-line-strong'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
};

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const MODE_LABELS: Record<string, string> = {
  classic: 'Classic', endless: 'Endless', zen: 'Zen', time_attack: 'Blitz', survival: 'Survival',
  level: 'Campaign', campaign: 'Campaign', ghost: 'Ghost rival', event: 'Token hunt', weekly: 'Tournament',
  daily: 'Daily', puzzle: 'Puzzle lab', dna: 'DNA lab', hardcore: 'Hardcore',
};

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
  /** The stage goal in words, e.g. "Clear 5 lines in 18 moves". */
  campaignGoalText?: string;
  /** Stars earned on a win (1 to 3). */
  campaignStars?: number;
  /** The stage ended because its moves ran out. */
  campaignOutOfMoves?: boolean;
  campaignWon: boolean;
  puzzleStage: number;
  puzzleStatus: 'in_progress' | 'solved' | 'failed';
  continuesUsed: number;
  maxContinuesAllowed: number;
  onRevive: () => void;
  onNextCampaignStage: () => void;
  onNextPuzzleStage: () => void;
  onRetry: () => void;
  /** Puzzle lab: undo the move that used up the pieces (shown only when one can be undone). */
  onUndoLastMove?: () => void;
  onGoBack: () => void;
  gridSize?: number;
  /** Event tokens earned this game (Token hunt only). */
  eventTokens?: number;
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
    campaignGoalText = '',
    campaignStars = 0,
    campaignOutOfMoves = false,
    campaignWon,
    puzzleStage,
    puzzleStatus,
    continuesUsed,
    maxContinuesAllowed,
    onRevive,
    onNextCampaignStage,
    onNextPuzzleStage,
    onRetry,
    onUndoLastMove,
    onGoBack,
    gridSize = 8,
    eventTokens = 0,
  } = props;
  const timeUp = isCountdownMode(gameMode) && sessionTime === 0;
  // A failed puzzle or stage is not a moment to celebrate, even if the score is a record.
  const failedGoal = (gameMode === 'puzzle' && puzzleStatus !== 'solved') || ((gameMode === 'level' || gameMode === 'campaign') && !campaignWon);
  const showNewBest = Boolean(stats.isNewBest) && !failedGoal;
  // Win moments get the poster score (one per screen); a plain game over keeps the quiet layout.
  const isWinMoment =
    showNewBest ||
    ((gameMode === 'level' || gameMode === 'campaign') && campaignWon) ||
    (gameMode === 'puzzle' && puzzleStatus === 'solved') ||
    gameMode === 'daily';
  const playedSeconds = isCountdownMode(gameMode) ? Math.max(0, BLITZ_DURATION_SECONDS - sessionTime) : sessionTime;
  const canContinue = continuesUsed < maxContinuesAllowed && isReviveAllowedInMode(gameMode) && !timeUp && !campaignWon && !campaignOutOfMoves;

  const rankTier = getRankTier(score);
  const rankName = rankTier.name.charAt(0) + rankTier.name.slice(1).toLowerCase();
  const [shareState, setShareState] = React.useState<'idle' | 'working' | 'shared' | 'downloaded' | 'error'>('idle');
  React.useEffect(() => { if (isOpen) setShareState('idle'); }, [isOpen]);

  const handleShare = async () => {
    setShareState('working');
    try {
      const blob = await renderScoreCard({
        score,
        isNewBest: Boolean(stats.isNewBest),
        modeLabel: MODE_LABELS[gameMode] ?? 'Block Forge',
        gridSize,
        linesCleared: stats.linesCleared,
        maxCombo: stats.maxCombo,
      });
      const res = await shareOrDownload(blob, `block-forge-${score}.png`, `I scored ${score.toLocaleString()} in Block Forge.`);
      setShareState(res === 'cancelled' ? 'idle' : res);
    } catch {
      setShareState('error');
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
          className="absolute inset-0 z-50 flex flex-col items-center bg-scrim/40"
        >
          <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-center p-4 sm:p-6">
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
            initial={{ scale: 0.94, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="w-full max-w-sm bg-surface border border-line rounded-panel p-6 [@media(max-height:700px)]:p-5 relative overflow-hidden focus:outline-none max-h-full overflow-y-auto thin-scrollbar"
          >

            <div className="relative z-10 flex flex-col items-center">
              {isWinMoment && <WinTrophy />}
              <h2 id="game-over-title" className="text-[28px] leading-tight font-black font-display text-ink mb-1 text-center">
                {gameMode === 'daily'
                  ? 'Daily complete'
                  : timeUp
                    ? "Time's up"
                    : gameMode === 'level' || gameMode === 'campaign'
                      ? campaignWon
                        ? bossWorldOf(campaignStage) ? `World ${bossWorldOf(campaignStage)} cleared` : `Stage ${campaignStage} cleared`
                        : `Stage ${campaignStage} not cleared`
                      : gameMode === 'puzzle'
                        ? puzzleStatus === 'solved'
                          ? `Puzzle ${puzzleStage} of ${PUZZLE_COUNT} solved`
                          : 'Puzzle not solved'
                        : showNewBest
                          ? 'You beat your best'
                          : 'No more moves'}
              </h2>
              <p className="text-ink-muted text-[15px] mb-4 text-center">
                {gameMode === 'puzzle'
                  ? puzzleStatus === 'solved'
                    ? puzzleStage < PUZZLE_COUNT ? 'The game picks the next puzzle for you.' : `That was the last puzzle. Next, the game plays all ${PUZZLE_COUNT} again in order.`
                    : 'The target lines were not all cleared. Where you put each piece, and in what order, matters. After 2 tries the game shows where the first piece goes.'
                  : gameMode === 'level' || gameMode === 'campaign'
                    ? campaignWon
                      ? campaignStage < CAMPAIGN_STAGE_COUNT ? `${bossWorldOf(campaignStage) ? 'Boss beaten. ' : ''}Goal done: ${campaignGoalText}.` : 'That was the last stage. Next, the game picks the stages where you have the fewest stars.'
                      : campaignOutOfMoves
                        ? `Out of moves. The goal was: ${campaignGoalText}.`
                        : `The goal was: ${campaignGoalText}.`
                    : timeUp
                      ? 'The 3-minute clock ran out.'
                      : 'None of your pieces fit on the board.'}
              </p>

              {(gameMode === 'level' || gameMode === 'campaign') && campaignWon && campaignStars > 0 && (
                <div className="flex items-center gap-1.5 -mt-1 mb-3" role="img" aria-label={`${campaignStars} of 3 stars`} data-campaign-stars={campaignStars}>
                  {[1, 2, 3].map(i => <WinStar key={i} index={i} filled={i <= campaignStars} />)}
                </div>
              )}
              {(gameMode === 'level' || gameMode === 'campaign') && campaignWon && <WorldCleared stage={campaignStage} />}

              {/* Score */}
              <div className="w-full flex flex-col items-center mb-4">
                {isWinMoment ? (
                  <PosterScore label={showNewBest ? 'New best' : 'Score'} value={score} />
                ) : (
                  <>
                    <span className="text-ink-muted text-[13px] font-semibold">Score</span>
                    <CountUp
                      value={score}
                      className="text-6xl [@media(max-height:700px)]:text-5xl font-black font-display tracking-tight text-ink leading-none mt-1"
                    />
                  </>
                )}
                {gameMode !== 'puzzle' && <div className="mt-3 flex items-center gap-2 text-[14px] text-ink">
                  <span className="px-2.5 min-h-[26px] inline-flex items-center rounded-full border border-line font-semibold">{rankName}</span>
                  <span className="text-ink-muted">Best <span className="text-ink font-semibold tabular-nums">{bestScore.toLocaleString()}</span></span>
                </div>}
              </div>

              {/* Short stats, divided by hairlines (no cards in cards) */}
              <dl className="w-full grid grid-cols-3 divide-x divide-line border-y border-line py-3 mb-4 [@media(max-height:700px)]:py-2 [@media(max-height:700px)]:mb-3 text-center">
                <div>
                  <dt className="text-[13px] text-ink-muted">Lines</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums">{stats.linesCleared}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-ink-muted">Best combo</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums">{stats.maxCombo > 1 ? `×${stats.maxCombo}` : '—'}</dd>
                </div>
                <div>
                  <dt className="text-[13px] text-ink-muted">Time</dt>
                  <dd className="font-display text-xl font-extrabold tabular-nums">{Math.floor(playedSeconds / 60)}:{String(playedSeconds % 60).padStart(2, '0')}</dd>
                </div>
              </dl>

              <p className="w-full text-[14px] text-ink leading-relaxed mb-5 flex gap-2 [@media(max-height:700px)]:hidden">
                <Sparkles className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{getTacticalCoachFeedback(stats, overdriveActivations, gameMode)}</span>
              </p>
              {gameMode === 'event' && (
                <p className="w-full -mt-2 mb-5 text-[14px] text-ink flex items-center gap-2">
                  <span className="px-2.5 min-h-[26px] inline-flex items-center rounded-full bg-mint-soft text-mint-ink font-semibold tabular-nums whitespace-nowrap">+{eventTokens} tokens</span>
                  <span className="text-ink-muted">Spend them in the Store, under Token shop.</span>
                </p>
              )}

              {/* Primary Actions */}
              <div className="w-full flex flex-col gap-2.5">
                {canContinue && (
                    <button
                      type="button"
                      onClick={onRevive}
                      className="w-full min-h-[52px] rounded-btn font-display font-bold text-ink bg-accent-soft border-[1.5px] border-ink hover:bg-accent transition-colors flex items-center justify-center gap-2"
                    >
                      <Zap className="w-4 h-4" aria-hidden="true" />
                      Continue (clears the middle)
                    </button>
                  )}
                {/* The game picks what comes next (src/levelPicker.ts): Next stage, or Try again */}
                {(gameMode === 'level' || gameMode === 'campaign') && campaignWon && (
                  <button
                    onClick={onNextCampaignStage}
                    type="button"
                    data-next-stage
                    className="w-full min-h-[52px] rounded-btn bg-ink hover:bg-ink/85 font-display font-bold text-on-ink text-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    Next stage
                  </button>
                )}
                {gameMode === 'puzzle' && puzzleStatus === 'solved' && (
                  <button
                    onClick={onNextPuzzleStage}
                    type="button"
                    className="w-full min-h-[52px] rounded-btn bg-ink hover:bg-ink/85 font-display font-bold text-on-ink text-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    Next puzzle
                  </button>
                )}
                {gameMode === 'puzzle' && puzzleStatus === 'failed' && onUndoLastMove && (
                  <button
                    onClick={onUndoLastMove}
                    type="button"
                    data-puzzle-undo-last
                    className="w-full min-h-[52px] rounded-btn bg-ink hover:bg-ink/85 font-display font-bold text-on-ink text-lg transition-colors flex items-center justify-center gap-2"
                  >
                    <Undo2 className="w-5 h-5" aria-hidden="true" />
                    Undo last move
                  </button>
                )}
                {gameMode !== 'daily' ? (
                  <button
                    onClick={onRetry}
                    data-try-again
                    className={
                      // Second choice when the game offers the next stage or puzzle
                      ((gameMode === 'level' || gameMode === 'campaign') && campaignWon) || (gameMode === 'puzzle' && (puzzleStatus === 'solved' || !!onUndoLastMove))
                        ? 'w-full min-h-[52px] rounded-btn font-display font-bold text-ink text-lg bg-surface border-[1.5px] border-ink hover:bg-surface-soft transition-colors flex items-center justify-center gap-2'
                        : 'w-full min-h-[52px] rounded-btn font-display font-bold text-on-ink text-lg bg-ink hover:bg-ink/85 transition-colors flex items-center justify-center gap-2'
                    }
                  >
                    <Repeat className="w-5 h-5" />
                    {gameMode === 'weekly'
                      ? 'Play again (1 ticket)'
                      : gameMode === 'puzzle' || gameMode === 'level' || gameMode === 'campaign'
                        ? 'Try again'
                        : 'Play again'}
                  </button>
                ) : (
                  <div className="w-full py-3.5 bg-accent-soft border border-line rounded-btn flex items-center justify-center gap-2 text-ink font-bold text-sm">
                    Next daily in {formatTimeLeft(msUntilNextUtcDay()).replace(' left', '')}
                  </div>
                )}

                <button

                  type="button"

                  onClick={handleShare}

                  disabled={shareState === 'working'}

                  className="w-full min-h-[52px] rounded-btn font-display font-bold text-ink text-base bg-surface border-[1.5px] border-ink hover:bg-surface-soft transition-colors flex items-center justify-center gap-2 disabled:opacity-60"

                >

                  <Share2 className="w-4 h-4" aria-hidden="true" />

                  {shareState === 'working' ? 'Making image…' : 'Share score'}

                </button>

                <p role="status" className="text-[13px] text-center text-ink-muted min-h-[1em]">

                  {shareState === 'downloaded' ? 'Image saved to your downloads.' : shareState === 'shared' ? 'Shared.' : shareState === 'error' ? 'Could not make the image. Try again.' : ''}

                </p>

                <button
                  onClick={onGoBack}
                  className="w-full min-h-[44px] rounded-btn bg-surface hover:underline font-semibold text-ink text-sm transition-all flex items-center justify-center gap-2 border-0 border-line"
                >
                  <Home className="w-4 h-4" />
                  Main menu
                </button>
              </div>
            </div>
          </motion.div>
          </div>
          {/* Banner only here and on the menu, only online and only once an ad has loaded */}
          <AdSlot placement="gameover-banner" />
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
          transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
          className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-scrim/40"
        >
          {showRestartConfirm ? (
            <motion.div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Confirm restart"
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
              className="w-full max-w-sm bg-surface border border-line rounded-panel p-6 relative flex flex-col items-center text-center focus:outline-none"
            >
              <ShieldAlert className="w-12 h-12 text-danger mb-4" />
              <h2 className="text-2xl font-black text-ink mb-2">
                {gameMode === 'puzzle' ? 'Reset this puzzle?' : 'Restart this game?'}
              </h2>
              <p className="text-ink-muted text-sm mb-6">
                {gameMode === 'zen' ? (
                  'Your Zen board starts again from empty.'
                ) : gameMode === 'puzzle' ? (
                  'The board and your 3 pieces go back to the start.'
                ) : gameMode === 'weekly' ? (
                  'This game ends and a new one starts. It uses 1 ticket.'
                ) : (
                  <>
                    You will lose your current score of{' '}
                    <span className="text-ink font-bold tabular-nums">{score.toLocaleString()}</span> and all
                    progress.
                  </>
                )}
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={onCancelRestart}
                  className="flex-1 min-h-[48px] rounded-btn bg-surface hover:bg-surface-soft font-bold text-ink transition-colors border-[1.5px] border-ink"
                >
                  Cancel
                </button>
                <button
                  onClick={onConfirmRestart}
                  className="flex-1 min-h-[48px] rounded-btn bg-ink hover:bg-ink/85 font-bold text-on-ink transition-colors"
                >
                  {gameMode === 'puzzle' ? 'Reset' : 'Restart'}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Game paused"
              initial={{ scale: 0.94, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="w-full max-w-sm bg-surface border border-line rounded-panel p-6 pb-7 relative overflow-hidden focus:outline-none"
            >
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-2xl font-black text-ink">
                  {gameMode === 'zen' ? 'Breathe' : 'Paused'}
                </h2>
                <span className="text-ink tabular-nums text-sm bg-surface-soft px-3 py-1 rounded-nx-sm border border-line tabular-nums">
                  {formattedTime}
                </span>
              </div>

              <div
                className={cn(
                  'bg-surface rounded-card p-4 mb-5 flex flex-col items-center border border-line',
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
                <div className="flex justify-between w-full text-[13px] font-bold px-2 tabular-nums">
                  <span className="text-ink-muted">Best score</span>
                  <span className="text-ink">{bestScore.toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  onClick={onResume}
                  className="w-full min-h-[52px] rounded-btn bg-ink hover:bg-ink/85 font-black text-on-ink text-base transition-colors flex items-center justify-center gap-2"
                >
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  Resume
                </button>
                {gameMode !== 'daily' && (
                <button
                  onClick={onRestartIntent}
                  className="w-full min-h-[48px] rounded-btn bg-surface hover:bg-surface-soft font-bold text-ink transition-colors flex items-center justify-center gap-2 border-[1.5px] border-ink"
                >
                  <Repeat className="w-4 h-4 text-ink" aria-hidden="true" />
                  {gameMode === 'puzzle' ? 'Reset puzzle' : gameMode === 'weekly' ? 'Restart (1 ticket)' : 'Restart'}
                </button>
                )}
                <button
                  onClick={onSaveAndExit}
                  className="w-full min-h-[48px] rounded-btn bg-surface hover:bg-surface-soft font-bold text-ink transition-colors flex items-center justify-center gap-2 border-[1.5px] border-ink"
                >
                  <Home className="w-4 h-4 text-ink" aria-hidden="true" />
                  {gameMode === 'daily' ? "Quit (today's try is used)" : gameMode === 'weekly' || gameMode === 'puzzle' ? 'Quit (not saved)' : 'Save and quit'}
                </button>
                {onOpenHowToPlay && (
                  <button
                    type="button"
                    onClick={onOpenHowToPlay}
                    className="w-full min-h-[44px] rounded-btn font-semibold text-ink hover:underline transition-colors flex items-center justify-center gap-2"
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
