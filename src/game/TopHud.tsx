import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Crown, Dna, Flame, Ghost, Pause, Settings, Skull, Sparkles, Target, Timer, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from '../ui/cn';
import { audio } from '../AudioEngine';
import { isCountdownMode, createCampaignStageConfig, createPuzzleDefinition, doesModeDrainMomentumFatal, computeSimulatedGhostScore, PUZZLE_COUNT, type BlockShape } from '../GameEngine';
import { getSelectedDnaMutation, DNA_MUTATIONS, MAX_EVENT_TOKENS_PER_MATCH } from '../EconomyManager';
import { getRankTier, type GameSettings, type MatchStats } from './GameTypes';
import { AnimatedCounter } from './GameVfx';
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
  campaignStatus?: { current: number; target: number; movesLeft: number | null; label: string };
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
}

/** Top bar of the game screen: pause, sound, settings, level, score, rank, timers and status chips. */
export const TopHud = ({ gameMode, gridSize, onOpenSettings, activeTargetPowerUp, setActiveTargetPowerUp, bestScore, campaignConfig, campaignStatus, comboCount, dnaMutation, draggingBlock, formatTime, freezeTimeRemaining, isAudioMuted, setIsAudioMuted, isScoreGlowing, matchEventTokens, momentum, multiplier, pressure, puzzleDef, puzzleMovesLeft, rank, score, sessionTime, setIsPaused, setKbCursor, setSrAnnouncement, settings, showSaveIndicator, stats, turnsPlayed }: TopHudProps) => (
    <motion.div 
       initial={{ y: -50, opacity: 0 }}
       animate={{ y: 0, opacity: 1 }}
       className={cn(
           // Three columns: the score panel is always exactly centred, whatever sits left and right
           "w-full max-w-lg mx-auto grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 px-3 pt-2 pb-1 sm:p-4 pointer-events-auto relative z-20 transition-opacity duration-(--nx-ui) shrink-0", 
           draggingBlock ? "opacity-30" : "opacity-100",
           false
       )}
    >
        {/* Left: Controls & Context */}
        <div className={cn("flex flex-col gap-2 min-w-0", settings.leftHanded ? "order-3 justify-self-end items-end" : "order-1 justify-self-start")}>
            {/* Stacked on narrow phones so the centred score panel never overlaps them */}
            <div className="flex gap-2 max-[420px]:flex-col">
                <button onClick={() => setIsPaused(true)} aria-label="Pause" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-card bg-accent-soft border-[1.5px] border-ink hover:bg-accent flex items-center justify-center transition-all active:scale-95 group">
                    <Pause className="w-5 h-5 sm:w-6 sm:h-6 text-ink group-hover:text-ink transition-colors" />
                </button>
                <button
                    type="button"
                    onClick={() => {
                        const muted = audio.toggleMute();
                        setIsAudioMuted(muted);
                        setSrAnnouncement(muted ? 'Audio muted.' : 'Audio unmuted.');
                    }}
                    aria-label={isAudioMuted ? 'Unmute' : 'Mute'}
                    aria-pressed={isAudioMuted}
                    className={cn(
                        "min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-card flex items-center justify-center transition-all active:scale-95 group",
                        isAudioMuted
                            ? "bg-danger/10 border-[1.5px] border-danger text-danger"
                            : "bg-accent-soft border-[1.5px] border-ink hover:bg-accent text-ink"
                    )}
                >
                    {isAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                </button>
                {onOpenSettings && (
                    <button onClick={onOpenSettings} aria-label="Settings" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-card bg-accent-soft border-[1.5px] border-ink hover:bg-accent flex items-center justify-center transition-all active:scale-95 hidden sm:flex group">
                        <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-ink group-hover:text-ink transition-transform group-hover:rotate-45" />
                    </button>
                )}
            </div>
            {/* Hardcore drain level: the meter drains faster every 2,000 points */}
            {gameMode === 'hardcore' && (
                <div className="flex items-center gap-1.5 bg-surface border border-line-strong rounded-full px-2.5 py-1 w-max [@media(max-height:700px)]:hidden">
                <Flame className="w-3 h-3 text-ink" />
                <div className="flex flex-col ml-1">
                     <span className="text-[13px] font-black text-ink-muted leading-none">Drain level {Math.floor(score / 2000) + 1}</span>
                     <div className="w-16 h-1 mt-0.5 bg-surface-soft rounded-full overflow-hidden">
                         <div 
                              className="h-full transition-all duration-(--nx-reveal) bg-accent" 
                              style={{ width: `${(score % 2000) / 20}%` }}
                         />
                     </div>
                </div>
            </div>
            )}
        </div>
    
        {/* Center: Score Area */}
        <div className={cn("order-2 flex flex-col items-center transition-all duration-(--nx-mask)", gameMode === 'zen' && "opacity-30 hover:opacity-100")}>
            <div className="bg-surface border-[1.5px] border-ink px-5 py-1.5 [@media(max-height:700px)]:py-1 rounded-panel flex flex-col items-center relative group overflow-hidden">
                <div className="absolute inset-0 pointer-events-none bg-surface-soft" />
            
                {/* Dynamic glow under score when combo is high */}
                <motion.div 
                   className={cn(
                     "absolute inset-0 hidden z-0 pointer-events-none transition-colors duration-(--nx-reveal)",
                     isScoreGlowing ? "bg-surface-soft" : "bg-surface-soft"
                   )}
                   animate={isScoreGlowing ? { 
                     opacity: [0.6, 1, 0.6],
                     scale: [1, 1.3, 1]
                   } : { 
                     opacity: comboCount > 1 ? [0.4, 0.8, 0.4] : 0,
                     scale: 1
                   }}
                   transition={{ duration: isScoreGlowing ? 0.4 : 1.5, repeat: isScoreGlowing ? 1 : Infinity }}
                />
            
                <div className="relative z-10 flex flex-col items-center">
                    {gameMode === 'puzzle' ? null : gameMode !== 'zen' ? (
                    <div className="flex items-center gap-2 mb-0.5 opacity-80">
                        <Trophy className="w-3 h-3 text-ink" />
                        <span className="text-ink-muted text-[13px] font-bold">Best <AnimatedCounter value={bestScore} /></span>
                    </div>
                    ) : (
                        <div className="flex items-center gap-2 mb-0.5 opacity-80">
                            <Sparkles className="w-3 h-3 text-ink" />
                            <span className="text-ink-muted text-[13px] font-bold">{Math.floor(sessionTime / 60)}m {(sessionTime % 60).toString().padStart(2, '0')}s</span>
                        </div>
                    )}

                    <div className="relative">
                        {/* Combo Popup */}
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
                            key={score}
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
                            className={cn(
                                "text-4xl sm:text-5xl font-display font-black tracking-tighter transition-all duration-(--nx-ui) block",
                                isScoreGlowing ? "text-ink" :
                                comboCount >= 5 ? "text-ink" :
                                comboCount >= 3 ? "text-ink" : "text-ink"
                            )}
                        >
                            <AnimatedCounter value={score} />
                        </motion.span>
                    
                        {/* Rank Badge */}
                        {gameMode !== 'zen' && gameMode !== 'puzzle' && (
                        <div className="mt-1 mx-auto w-fit px-2.5 min-h-[22px] rounded-full border border-line bg-surface text-ink text-[13px] font-semibold flex items-center cursor-default">
                            {rank.name}
                        </div>
                        )}
                    </div>
                
                    {/* Blitz 3:00 / Weekly Countdown Timer */}
                    {isCountdownMode(gameMode) && (
                    <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-1">
                        <div className={cn("flex justify-between w-full items-center", sessionTime <= 15 && "")}>
                            <span className={cn("text-[13px] font-black flex items-center gap-1", sessionTime <= 15 ? "text-danger" : "text-ink")}>
                                <Timer className="w-3 h-3" /> Time left
                            </span>
                            <span className={cn("text-[13px] tabular-nums font-black", sessionTime <= 15 ? "text-danger" : "text-ink")}>
                                {formatTime(sessionTime)}
                            </span>
                        </div>
                    </div>
                    )}

                    {/* Campaign goal progress */}
                    {(gameMode === 'level' || gameMode === 'campaign') && campaignStatus && (
                    <div className="w-full min-w-0 flex flex-col gap-1 mt-2 relative mb-1" data-campaign-hud>
                        <div className="flex justify-between w-full items-center gap-2 text-[13px] font-black">
                            <span className="text-ink flex items-center gap-1 min-w-0"><Target className="w-3 h-3 shrink-0" aria-hidden="true" /> <span className="truncate">{campaignStatus.label}</span></span>
                            <span className="text-ink tabular-nums whitespace-nowrap">{campaignStatus.current.toLocaleString()} / {campaignStatus.target.toLocaleString()}</span>
                        </div>
                        <div className="w-full h-1.5 bg-surface-soft rounded-full overflow-hidden border border-line">
                            <div
                                className="h-full transition-all duration-(--nx-ui) bg-ink"
                                style={{ width: `${Math.min(100, (campaignStatus.current / Math.max(1, campaignStatus.target)) * 100)}%` }}
                            />
                        </div>
                        <div className="flex justify-between w-full items-center gap-2 text-[12px] font-semibold text-ink-muted">
                            <span className="truncate min-w-0">Stage {campaignConfig.stage} · {campaignConfig.isBoss ? 'Boss' : campaignConfig.worldName}</span>
                            {campaignStatus.movesLeft !== null && (
                                <span className={cn('tabular-nums whitespace-nowrap', campaignStatus.movesLeft <= 3 ? 'text-danger font-black' : 'text-ink')}>
                                    {campaignStatus.movesLeft} {campaignStatus.movesLeft === 1 ? 'move' : 'moves'}
                                </span>
                            )}
                        </div>
                    </div>
                    )}

                    {/* Puzzle Lab Move Budget */}
                    {gameMode === 'puzzle' && (
                    <div className="max-w-[200px] flex flex-col gap-0.5 mt-1 mb-1 text-center text-[13px] text-ink">
                        <span className="font-black">Puzzle {puzzleDef.stage} of {PUZZLE_COUNT}, {puzzleMovesLeft} {puzzleMovesLeft === 1 ? 'move' : 'moves'} left</span>
                        <span className="font-semibold">{puzzleDef.name}: clear {puzzleDef.targetLines} lines ({Math.min(stats.linesCleared, puzzleDef.targetLines)} done)</span>
                    </div>
                    )}

                    {/* Survival: pressure and time survived on one line, then the pressure bar */}
                    {gameMode === 'survival' && (
                    <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-1">
                        <div className="flex justify-between w-full items-center gap-2">
                            <span className={cn("text-[13px] font-black flex flex-row items-center gap-1 whitespace-nowrap", pressure >= 80 ? "text-danger" : "text-ink")}><Flame className="w-3 h-3" aria-hidden="true" /> Pressure {pressure}%</span>
                            <span className="text-[13px] tabular-nums font-bold text-ink-muted" aria-label={`Survived ${Math.floor(sessionTime / 60)} minutes ${sessionTime % 60} seconds`}>{Math.floor(sessionTime / 60).toString().padStart(2, '0')}:{(sessionTime % 60).toString().padStart(2, '0')}</span>
                        </div>
                        <div className="w-full h-2 bg-surface-soft rounded-full overflow-hidden relative border border-line">
                            <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-(--nx-ui)", pressure >= 80 ? 'bg-danger' : 'bg-accent')} style={{ width: `${pressure}%` }} />
                        </div>
                    </div>
                    )}

                    {/* Fatal Draining Momentum Bar (Hardcore Only) */}
                    {doesModeDrainMomentumFatal(gameMode) && (
                    <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-2">
                        <div className={cn("flex justify-between w-full opacity-80", momentum < 30 && "")}>
                            <span className={cn("text-[13px] font-black flex flex-row items-center gap-1", momentum < 30 ? "text-danger" : "text-ink")}><Skull className="w-3 h-3" /> {momentum < 30 ? "Meter low" : "Meter"}</span>
                            <span className="text-[13px] font-bold text-ink">{Math.ceil(momentum)}%</span>
                        </div>
                        <div className="w-full h-2 bg-surface-soft rounded-full overflow-hidden relative border border-line">
                            <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-(--nx-reveal)", momentum < 30 ? 'bg-danger' : 'bg-ink')} style={{ width: `${momentum}%` }} />
                        </div>
                    </div>
                    )}
                </div>
            </div>

            {/* Active Combos/Multipliers & Freeze / Targeting Status */}
            <div className="flex items-center gap-2 mt-1 empty:hidden">
                <AnimatePresence>
                    {multiplier.active && (
                        <motion.span 
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="bg-surface-soft text-ink border border-ink rounded-full px-2.5 py-0.5 text-[13px] font-bold flex items-center gap-1"
                        >
                            <Zap className="w-2.5 h-2.5" /> ×2 points, {multiplier.duration} {multiplier.duration === 1 ? 'move' : 'moves'}
                        </motion.span>
                    )}
                    {freezeTimeRemaining > 0 && (
                        <motion.span
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            className="bg-surface-soft text-ink border border-ink rounded-full px-2.5 py-0.5 text-[13px] font-bold flex items-center gap-1"
                        >
                            Time frozen {freezeTimeRemaining}s
                        </motion.span>
                    )}
                    {activeTargetPowerUp && (
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="bg-accent-soft text-ink border border-ink rounded-full pl-3 pr-1.5 py-0.5 text-[13px] font-black flex items-center gap-2"
                        >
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
                                className="min-h-[36px] sm:min-h-[44px] px-3 py-1 rounded-full bg-surface hover:bg-surface text-ink text-[13px] font-bold border border-line-strong transition-colors flex items-center justify-center"
                            >
                                Cancel
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>

        {/* Right: mode chip and local save indicator */}
        <div className={cn("flex flex-col gap-2 min-w-0", settings.leftHanded ? "order-1 justify-self-start items-start" : "order-3 justify-self-end items-end")}>
            {gameMode === 'zen' ? (
                <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-btn px-3 py-1.5 transition-all">
                    <Sparkles className="w-4 h-4 text-ink" />
                    <span className="text-[13px] font-black text-ink">
                        Zen
                    </span>
                </div>
            ) : gameMode === 'daily' ? (
                <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-btn px-3 py-1.5 transition-all">
                    <Crown className="w-4 h-4 text-ink" />
                    <span className="text-[13px] font-black text-ink">
                        Daily
                    </span>
                </div>
            ) : gameMode === 'weekly' ? (
                <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-btn px-3 py-1.5 transition-all">
                    <Trophy className="w-4 h-4 text-ink" />
                    <span className="text-[13px] font-black text-ink">
                        Weekly
                    </span>
                </div>
            ) : gameMode === 'ghost' ? (
                (() => {
                    const ghostScore = computeSimulatedGhostScore(sessionTime, turnsPlayed, gridSize);
                    const diff = score - ghostScore;
                    return (
                        <div className="flex flex-col items-end bg-surface-soft border border-line rounded-btn px-3 py-1.5">
                            <div className="flex items-center gap-1">
                                <Ghost className="w-3.5 h-3.5 text-ink" />
                                <span className="text-[13px] font-black text-ink">Simulated rival</span>
                            </div>
                            <div className="text-[13px] tabular-nums font-black text-ink">
                                {ghostScore.toLocaleString()} <span className={cn("text-[13px]", diff >= 0 ? "text-success" : "text-danger")}>({diff >= 0 ? `+${diff}` : diff})</span>
                            </div>
                        </div>
                    );
                })()
            ) : gameMode === 'dna' ? (
                <div className="flex items-center gap-1.5 bg-sky-soft border border-line rounded-btn px-3 py-1.5">
                    <Dna className="w-4 h-4 text-sky-ink" />
                    <span className="text-[13px] font-black text-sky-ink">
                        {DNA_MUTATIONS[dnaMutation]?.name || 'DNA lab'}
                    </span>
                </div>
            ) : gameMode === 'event' ? (
                <div className="flex flex-col items-end bg-surface-soft border border-line rounded-btn px-3 py-1.5">
                    <span className="text-[13px] font-black text-ink">Token hunt</span>
                    <span className="text-[13px] tabular-nums font-bold text-ink">{matchEventTokens} of {MAX_EVENT_TOKENS_PER_MATCH} tokens</span>
                </div>
            ) : gameMode === 'hardcore' ? (
                <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-btn px-3 py-1.5">
                    <Skull className="w-4 h-4 text-ink" />
                    <span className="text-[13px] font-black text-ink whitespace-nowrap"><span className="max-[400px]:sr-only">Hardcore </span>×2</span>
                </div>
            ) : (gameMode === 'survival' && pressure > 80) || (gameMode === 'classic' && momentum >= 90) ? (
            <div data-testid="hud-bonus-chip" className={cn(
                "flex items-center gap-1.5 bg-surface border rounded-btn px-3 max-[400px]:px-2 py-1.5 transition-all",
                gameMode === 'survival' ? "border-danger" : "border-ink"
            )}>
                <Flame className={cn("w-4 h-4 shrink-0", gameMode === 'survival' ? "text-danger" : "text-ink")} aria-hidden="true" />
                {/* One line always. On narrow phones (the side column is about 85px at 360dp) the words
                    stay for screen readers and the chip shows the flame and ×1.5, like the Hardcore ×2 chip. */}
                <span className="text-[13px] font-black text-ink whitespace-nowrap">
                    <span className="max-[400px]:sr-only">{gameMode === 'survival' ? 'High pressure ' : 'Fast play '}</span>×1.5
                </span>
            </div>
            ) : null}
            <AnimatePresence>
                {showSaveIndicator && (
                    <motion.div 
                        initial={{ opacity: 0, x: 10, scale: 0.5 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        transition={{ duration: NX_DURATION.ui, ease: NX_EASE }}
                        className="flex items-center gap-1.5 bg-success/10 rounded-full px-2 py-1 border border-line"
                    >
                        <Check className="w-3 h-3 text-success" aria-hidden="true" />
                        <span className="text-[13px] font-bold text-success">Saved</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    </motion.div>
);
