import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Crown, Dna, Flame, Ghost, Pause, Puzzle, Settings, Skull, Sparkles, Target, Timer, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import { audio } from '../AudioEngine';
import { isCountdownMode, createCampaignStageConfig, campaignStageLabel, createPuzzleDefinition, doesModeDrainMomentumFatal, computeSimulatedGhostScore, PUZZLE_COUNT, type BlockShape, type ObstacleKind, type OverdriveState } from '../GameEngine';
import { OBSTACLE_NAMES, ObstacleSwatch } from './ObstacleArt';
import { getSelectedDnaMutation, DNA_MUTATIONS, MAX_EVENT_TOKENS_PER_MATCH, getDailyScore, dailySeedDaysAgo } from '../EconomyManager';
import { getRankTier, type GameSettings, type MatchStats } from './GameTypes';
import { AnimatedCounter, OverdriveMeterBar } from './GameVfx';
import { POWER_UPS } from '../PowerUpsSystem';
import { NX_DURATION, NX_EASE } from '../designTokens';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface TopHudProps {
  gameMode: string;
  gridSize: number;
  onOpenSettings: (() => void) | undefined;
  activeTargetPowerUp: string | null;
  setActiveTargetPowerUp: React.Dispatch<React.SetStateAction<string | null>>;
  bestScore: number;
  campaignConfig: ReturnType<typeof createCampaignStageConfig>;
  /** Live campaign goal progress, worked out by the board. */
  campaignStatus?: {
    current: number;
    target: number;
    movesLeft: number | null;
    label: string;
    /** Obstacle goals: what is left by type, shown instead of "Obstacles broken 2 / 9". */
    left?: { kind: ObstacleKind; count: number }[];
    /** Moves until a vine grows, when vines are on the board. */
    vineGrowIn?: number | null;
  };
  comboCount: number;
  dnaMutation: ReturnType<typeof getSelectedDnaMutation>;
  draggingBlock: { block: BlockShape; originalIndex: number } | null;
  formatTime: (seconds: number) => string;
  freezeTimeRemaining: number;
  isAudioMuted: boolean;
  setIsAudioMuted: React.Dispatch<React.SetStateAction<boolean>>;
  isScoreGlowing: boolean;
  matchEventTokens: number;
  momentum: number;
  multiplier: { active: boolean; duration: number };
  pressure: number;
  puzzleDef: ReturnType<typeof createPuzzleDefinition>;
  puzzleMovesLeft: number;
  rank: ReturnType<typeof getRankTier>;
  score: number;
  sessionTime: number;
  setIsPaused: React.Dispatch<React.SetStateAction<boolean>>;
  setKbCursor: React.Dispatch<React.SetStateAction<{ row: number; col: number } | null>>;
  setSrAnnouncement: React.Dispatch<React.SetStateAction<string>>;
  settings: GameSettings;
  showSaveIndicator: boolean;
  stats: MatchStats;
  turnsPlayed: number;
  /** Power meter, shown in the top bar on phones (the desktop left panel has its own). */
  overdrive?: OverdriveState;
  overdriveBoostAllowed?: boolean;
  /** Dims the Power meter while paused or after game over. */
  powerDimmed?: boolean;
}

/** One frameless icon button with a 44px touch area (top bar rule: no boxes). */
const HudIconButton = ({ label, onClick, pressed, danger, children }: { label: string; onClick: () => void; pressed?: boolean; danger?: boolean; children: React.ReactNode }) => (
    <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        className={cn(
            "min-w-[44px] min-h-[44px] w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-95 hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink group",
            danger ? "text-danger" : "text-ink"
        )}
    >
        {children}
    </button>
);

/** A text line with a value on the right: the top bar's replacement for boxed chips. */
const HudLine = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={cn("flex justify-between w-full items-center gap-2 text-[13px] font-black text-ink min-w-0", className)}>{children}</div>
);

/** A thin bar without an outline. */
const HudBar = ({ pct, className, label }: { pct: number; className?: string; label: string }) => (
    <div className="w-full h-1.5 bg-line rounded-full overflow-hidden" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.max(0, Math.min(100, pct)))}>
        <div className={cn("h-full rounded-full transition-all duration-(--nx-ui)", className ?? 'bg-ink')} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </div>
);

/** Top bar of the game screen: pause, sound and settings icons, then score, Best and rank as plain
 *  text, then the mode's goal, moves, timers and Power meter as text with thin bars. */
export const TopHud = ({ gameMode, gridSize, onOpenSettings, activeTargetPowerUp, setActiveTargetPowerUp, bestScore, campaignConfig, campaignStatus, comboCount, dnaMutation, draggingBlock, formatTime, freezeTimeRemaining, isAudioMuted, setIsAudioMuted, isScoreGlowing, matchEventTokens, momentum, multiplier, pressure, puzzleDef, puzzleMovesLeft, rank, score, sessionTime, setIsPaused, setKbCursor, setSrAnnouncement, settings, showSaveIndicator, stats, turnsPlayed, overdrive, overdriveBoostAllowed = false, powerDimmed = false }: TopHudProps) => {
    const isCampaign = (gameMode === 'level' || gameMode === 'campaign') && !!campaignStatus;
    const showPower = !!overdrive && gameMode !== 'zen' && overdriveBoostAllowed;
    const yesterdayDaily = React.useMemo(() => (gameMode === 'daily' ? getDailyScore(dailySeedDaysAgo(1)) : null), [gameMode]);
    const power = showPower ? (
        <div className={cn("lg:hidden transition-opacity duration-(--nx-ui)", powerDimmed && "opacity-20 pointer-events-none")}>
            <OverdriveMeterBar overdrive={overdrive!} boostAllowed={overdriveBoostAllowed} compact />
        </div>
    ) : null;
    return (
    <motion.div 
       initial={{ y: -50, opacity: 0 }}
       animate={{ y: 0, opacity: 1 }}
       data-top-bar
       className={cn(
           // Three columns: the score is always exactly centred, whatever sits left and right.
           // A full-width row of mode details (text and thin bars) runs underneath.
           "w-full max-w-lg mx-auto grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1 px-3 pt-1 pb-1.5 sm:px-4 sm:pt-3 pointer-events-auto relative z-20 transition-opacity duration-(--nx-ui) shrink-0", 
           draggingBlock ? "opacity-30" : "opacity-100"
       )}
    >
        {/* Pause and Mute: left, or right for left-handed play. Plain icons, no frame. */}
        <div data-hud-controls className={cn("flex items-center min-w-0", settings.leftHanded ? "order-3 justify-self-end -mr-2" : "order-1 justify-self-start -ml-2")}>
            <HudIconButton label="Pause" onClick={() => setIsPaused(true)}>
                <Pause className="w-6 h-6" aria-hidden="true" />
            </HudIconButton>
            <HudIconButton
                label={isAudioMuted ? 'Unmute' : 'Mute'}
                pressed={isAudioMuted}
                danger={isAudioMuted}
                onClick={() => {
                    const muted = audio.toggleMute();
                    setIsAudioMuted(muted);
                    setSrAnnouncement(muted ? 'Audio muted.' : 'Audio unmuted.');
                }}
            >
                {isAudioMuted ? <VolumeX className="w-6 h-6" aria-hidden="true" /> : <Volume2 className="w-6 h-6" aria-hidden="true" />}
            </HudIconButton>
        </div>
    
        {/* Centre: Best, the score and the rank, as text */}
        <div data-hud-score className="order-2 flex flex-col items-center text-center min-w-0">
            {gameMode === 'puzzle' ? null : gameMode !== 'zen' ? (
                <span className="flex items-center gap-1 text-ink-muted text-[13px] font-bold leading-tight whitespace-nowrap">
                    <Trophy className="w-3 h-3 text-ink" aria-hidden="true" /> Best <AnimatedCounter value={bestScore} />
                </span>
            ) : (
                <span className="flex items-center gap-1 text-ink-muted text-[13px] font-bold leading-tight whitespace-nowrap">
                    <Sparkles className="w-3 h-3 text-ink" aria-hidden="true" /> Time played
                </span>
            )}

            <div className="relative">
                {/* Combo popup */}
                <AnimatePresence>
                    {comboCount > 1 && (
                        <motion.div 
                            key={`combo-${comboCount}`}
                            initial={{ opacity: 0, scale: 0, y: 10, filter: "blur(10px)" }}
                            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                            exit={{ opacity: 0, scale: 1.5, y: -20, filter: "blur(5px)" }}
                            className="absolute -top-16 left-1/2 -translate-x-1/2 z-[200]"
                        >
                            <div className={cn(
                                "flex items-center gap-2 px-6 py-2 rounded-full border-2 text-ink font-display font-black tracking-tighter whitespace-nowrap",
                                comboCount >= 8 ? "bg-ink border-ink text-on-ink text-3xl  animate-shake-intense" :
                                comboCount >= 4 ? "bg-accent border-ink text-2xl" :
                                "bg-ink border-ink text-on-ink text-xl"
                            )}>
                                {comboCount >= 8 ? (
                                    <>Unstoppable</>
                                ) : comboCount >= 5 ? (
                                    <>Master combo</>
                                ) : (
                                    <><Flame className="w-5 h-5 fill-current" /> Combo ×{comboCount}</>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
                <motion.span 
                    key={gameMode === 'zen' ? 'zen' : score}
                    initial={{ scale: 1.1, filter: "brightness(2)" }}
                    animate={isScoreGlowing ? { 
                        scale: [1, 1.3, 0.95, 1], 
                        filter: ["brightness(1)", "brightness(2)", "brightness(1)"],
                        y: [0, -10, 2, 0]
                    } : { 
                        scale: 1, 
                        filter: "brightness(1)",
                        y: 0 
                    }}
                    transition={{ duration: 0.4, type: "spring", stiffness: 300 }}
                    className="text-4xl max-[380px]:text-[32px] sm:text-5xl leading-none font-display font-black tracking-tighter text-ink tabular-nums block py-0.5"
                >
                    {/* Zen keeps no score in sight: only the minutes played */}
                    {gameMode === 'zen'
                        ? <span data-zen-time aria-label={`${Math.floor(sessionTime / 60)} minutes ${sessionTime % 60} seconds played`}>{Math.floor(sessionTime / 60)}:{(sessionTime % 60).toString().padStart(2, '0')}</span>
                        : <AnimatedCounter value={score} />}
                </motion.span>
            </div>

            {/* Rank: the word, not a pill */}
            {gameMode !== 'zen' && gameMode !== 'puzzle' && (
                <span data-hud-rank className="text-[13px] font-semibold text-ink-muted leading-tight cursor-default">{rank.name}</span>
            )}
        </div>

        {/* Settings: right, or left for left-handed play. Then the mode note and the save tick, as text. */}
        <div className={cn("flex flex-col gap-0.5 min-w-0", settings.leftHanded ? "order-1 justify-self-start items-start -ml-2" : "order-3 justify-self-end items-end -mr-2")}>
            {onOpenSettings && (
                <HudIconButton label="Settings" onClick={onOpenSettings}>
                    <Settings className="w-6 h-6 transition-transform group-hover:rotate-45" aria-hidden="true" />
                </HudIconButton>
            )}
            <div className={cn("flex flex-col gap-0.5 min-w-0 px-2", settings.leftHanded ? "items-start" : "items-end")}>
            {gameMode === 'zen' ? (
                <span className="flex items-center gap-1 text-[13px] font-black text-ink whitespace-nowrap"><Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> Zen</span>
            ) : gameMode === 'daily' ? (
                <>
                    <span className="flex items-center gap-1 text-[13px] font-black text-ink whitespace-nowrap"><Crown className="w-3.5 h-3.5" aria-hidden="true" /> Daily</span>
                    {/* Yesterday's daily score is today's target (only when yesterday was played) */}
                    {yesterdayDaily !== null && (
                        <span className={cn("text-[13px] tabular-nums font-bold whitespace-nowrap", score > yesterdayDaily ? "text-success" : "text-ink-muted")} data-daily-target>
                            {score > yesterdayDaily ? 'Beat ' : 'To beat '}{yesterdayDaily.toLocaleString()}<span className="sr-only">, your daily score yesterday</span>
                        </span>
                    )}
                </>
            ) : gameMode === 'weekly' ? (
                <span className="flex items-center gap-1 text-[13px] font-black text-ink whitespace-nowrap"><Trophy className="w-3.5 h-3.5" aria-hidden="true" /> Weekly</span>
            ) : gameMode === 'ghost' ? (
                (() => {
                    const ghostScore = computeSimulatedGhostScore(sessionTime, turnsPlayed, gridSize);
                    const diff = score - ghostScore;
                    return (
                        <>
                            <span className="flex items-center gap-1 text-[13px] font-black text-ink whitespace-nowrap"><Ghost className="w-3.5 h-3.5" aria-hidden="true" /> <span className="max-[400px]:sr-only">Simulated </span>rival</span>
                            <span className="text-[13px] tabular-nums font-black text-ink whitespace-nowrap">
                                {ghostScore.toLocaleString()} <span className={cn(diff >= 0 ? "text-success" : "text-danger")}>({diff >= 0 ? `+${diff}` : diff})</span>
                            </span>
                        </>
                    );
                })()
            ) : gameMode === 'dna' ? (
                <span className="flex items-center gap-1 text-[13px] font-black text-sky-ink whitespace-nowrap max-w-full truncate"><Dna className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> {DNA_MUTATIONS[dnaMutation]?.name || 'DNA lab'}</span>
            ) : gameMode === 'event' ? (
                <>
                    <span className="text-[13px] font-black text-ink whitespace-nowrap">Token hunt</span>
                    <span className="text-[13px] tabular-nums font-bold text-ink whitespace-nowrap">{matchEventTokens} of {MAX_EVENT_TOKENS_PER_MATCH}<span className="max-[400px]:sr-only"> tokens</span></span>
                </>
            ) : gameMode === 'hardcore' ? (
                <span className="flex items-center gap-1 text-[13px] font-black text-ink whitespace-nowrap"><Skull className="w-3.5 h-3.5" aria-hidden="true" /><span className="max-[400px]:sr-only">Hardcore </span>×2</span>
            ) : (gameMode === 'survival' && pressure > 80) || (gameMode === 'classic' && momentum >= 90) ? (
            <span data-testid="hud-bonus-chip" className={cn("flex items-center gap-1", gameMode === 'survival' ? "text-danger" : "text-ink")}>
                <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {/* One line always. On narrow phones the words stay for screen readers and the line
                    shows the flame and ×1.5, like the Hardcore ×2 note. */}
                <span className="text-[13px] font-black whitespace-nowrap">
                    <span className="max-[400px]:sr-only">{gameMode === 'survival' ? 'High pressure ' : 'Fast play '}</span>×1.5
                </span>
            </span>
            ) : null}
            <AnimatePresence>
                {showSaveIndicator && (
                    <motion.span 
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
                        className="flex items-center gap-1 text-[13px] font-bold text-success whitespace-nowrap"
                    >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" /> Saved
                    </motion.span>
                )}
            </AnimatePresence>
            </div>
        </div>

        {/* Full width under the icons: the mode's goal, moves, timers and Power meter */}
        <div data-hud-details className="order-4 col-span-3 w-full flex flex-col gap-1 empty:hidden">
            {/* Blitz / Weekly countdown */}
            {isCountdownMode(gameMode) && (
                <HudLine className={sessionTime <= 10 ? 'text-danger' : undefined}>
                    <span className="flex items-center gap-1"><Timer className="w-3.5 h-3.5" aria-hidden="true" /> Time left</span>
                    <span className="tabular-nums">{formatTime(sessionTime)}</span>
                </HudLine>
            )}

            {/* Campaign goal, moves, stage and Power meter */}
            {isCampaign && campaignStatus && (
                <div className="w-full min-w-0 flex flex-col gap-1" data-campaign-hud>
                    <HudLine>
                        {campaignStatus.left ? (
                            // What is left to break, by type: a swatch and a number each, no names
                            <span className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 min-w-0" data-obstacles-left>
                                <span className="sr-only">Obstacles left: </span>
                                {campaignStatus.left.length === 0 ? <span>All broken</span> : campaignStatus.left.map((o, i) => (
                                    <span key={o.kind} className="flex items-center gap-1 whitespace-nowrap" data-obstacle-left={o.kind}>
                                        {i > 0 && <span className="text-ink-muted" aria-hidden="true">·</span>}
                                        <ObstacleSwatch kind={o.kind} />
                                        <span className="sr-only">{OBSTACLE_NAMES[o.kind]}</span> <span className="tabular-nums">{o.count}</span>
                                    </span>
                                ))}
                            </span>
                        ) : (
                            <span className="flex items-center gap-1 min-w-0"><Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{campaignStatus.label}</span> <span className="tabular-nums whitespace-nowrap">{campaignStatus.current.toLocaleString()} / {campaignStatus.target.toLocaleString()}</span></span>
                        )}
                        {campaignStatus.movesLeft !== null && (
                            <span className={cn('tabular-nums whitespace-nowrap', campaignStatus.movesLeft <= 3 && 'text-danger')}>
                                {campaignStatus.movesLeft} {campaignStatus.movesLeft === 1 ? 'move' : 'moves'}
                            </span>
                        )}
                    </HudLine>
                    <HudBar label="Goal progress" pct={(campaignStatus.current / Math.max(1, campaignStatus.target)) * 100} />
                    {typeof campaignStatus.vineGrowIn === 'number' && (
                        <HudLine className="font-semibold text-ink-muted">
                            <span className="flex items-center gap-1" data-vine-timer><ObstacleSwatch kind="vine" /> Vines grow in {campaignStatus.vineGrowIn} {campaignStatus.vineGrowIn === 1 ? 'move' : 'moves'}</span>
                        </HudLine>
                    )}
                    <div className="flex items-center w-full gap-3 min-w-0">
                        <span className="text-[13px] font-semibold text-ink-muted truncate min-w-0 shrink-0 max-w-[50%]">Stage {campaignConfig.stage} · {campaignStageLabel(campaignConfig)}</span>
                        <div className="flex-1 min-w-0">{power}</div>
                    </div>
                </div>
            )}

            {/* Puzzle lab: puzzle, moves left, lines */}
            {gameMode === 'puzzle' && (
                <div className="w-full min-w-0 flex flex-col gap-1" data-puzzle-hud>
                    <HudLine>
                        <span className="flex items-center gap-1 min-w-0"><Puzzle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">Puzzle {puzzleDef.stage} of {PUZZLE_COUNT}: {puzzleDef.name}</span></span>
                        <span className={cn('tabular-nums whitespace-nowrap', puzzleMovesLeft <= 1 && 'text-danger')}>{puzzleMovesLeft} {puzzleMovesLeft === 1 ? 'move' : 'moves'} left</span>
                    </HudLine>
                    <HudBar label="Lines cleared" pct={(Math.min(stats.linesCleared, puzzleDef.targetLines) / Math.max(1, puzzleDef.targetLines)) * 100} />
                    <HudLine className="font-semibold text-ink-muted">
                        <span>Clear {puzzleDef.targetLines} lines</span>
                        <span className="tabular-nums">{Math.min(stats.linesCleared, puzzleDef.targetLines)} of {puzzleDef.targetLines} done</span>
                    </HudLine>
                </div>
            )}

            {/* Survival: pressure and time survived, then the pressure bar */}
            {gameMode === 'survival' && (
                <>
                    <HudLine className={pressure >= 80 ? 'text-danger' : undefined}>
                        <span className="flex items-center gap-1 whitespace-nowrap"><Flame className="w-3.5 h-3.5" aria-hidden="true" /> Pressure {pressure}%</span>
                        <span className="tabular-nums font-bold text-ink-muted" aria-label={`Survived ${Math.floor(sessionTime / 60)} minutes ${sessionTime % 60} seconds`}>{Math.floor(sessionTime / 60).toString().padStart(2, '0')}:{(sessionTime % 60).toString().padStart(2, '0')}</span>
                    </HudLine>
                    <HudBar label="Pressure" pct={pressure} className={pressure >= 80 ? 'bg-danger' : 'bg-accent'} />
                </>
            )}

            {/* Hardcore: the draining meter and the drain level (it drains faster every 2,000 points) */}
            {doesModeDrainMomentumFatal(gameMode) && (
                <>
                    <HudLine className={momentum < 30 ? 'text-danger' : undefined}>
                        <span className="flex items-center gap-1 whitespace-nowrap"><Skull className="w-3.5 h-3.5" aria-hidden="true" /> {momentum < 30 ? 'Meter low' : 'Meter'} {Math.ceil(momentum)}%</span>
                        {gameMode === 'hardcore' && <span className="font-bold text-ink-muted whitespace-nowrap">Drain level {Math.floor(score / 2000) + 1}</span>}
                    </HudLine>
                    <HudBar label="Meter" pct={momentum} className={momentum < 30 ? 'bg-danger' : 'bg-ink'} />
                </>
            )}

            {/* Power meter on its own line (Campaign shows it next to the stage) */}
            {!isCampaign && power}

            {/* ×2 points, time frozen and power-up targeting: text with an icon */}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 empty:hidden">
                <AnimatePresence>
                    {multiplier.active && (
                        <motion.span 
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="text-ink text-[13px] font-bold flex items-center gap-1 whitespace-nowrap"
                        >
                            <Zap className="w-3.5 h-3.5" aria-hidden="true" /> ×2 points, {multiplier.duration} {multiplier.duration === 1 ? 'move' : 'moves'}
                        </motion.span>
                    )}
                    {freezeTimeRemaining > 0 && (
                        <motion.span
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="text-ink text-[13px] font-bold flex items-center gap-1 whitespace-nowrap"
                        >
                            <Timer className="w-3.5 h-3.5" aria-hidden="true" /> Time frozen {freezeTimeRemaining}s
                        </motion.span>
                    )}
                    {activeTargetPowerUp && (
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="text-ink text-[13px] font-black flex items-center gap-2"
                        >
                            <Target className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tap a square: {(POWER_UPS.find(p => p.id === activeTargetPowerUp)?.title ?? activeTargetPowerUp.replace('_', ' ')).toLowerCase()}</span>
                            <button
                                type="button"
                                onClick={() => {
                                    audio.playTap();
                                    setActiveTargetPowerUp(null);
                                    setKbCursor(null);
                                    setSrAnnouncement('Cancelled power-up targeting.');
                                }}
                                aria-label="Cancel power-up targeting"
                                className="min-h-[44px] px-3 py-1 rounded-full bg-surface hover:bg-surface-soft text-ink text-[13px] font-bold border border-line-strong transition-colors flex items-center justify-center"
                            >
                                Cancel
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    </motion.div>
    );
};
