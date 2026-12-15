import { setUsePRNG, getDailySeed, getWeeklySeed, DEAL_VERSION, type DealVersion } from './PRNG';
import { safeGetItem, safeSetItem, safeGetJson } from './safeStorage';
import { canStartPointerDrag, isDragPointer, shouldCancelOnLostCapture } from './game/pointerGate';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Coins, Pause, Settings, Trophy, ShieldAlert, Crosshair, Zap, Flame, Crown, Cloud, Target, Sparkles, Timer, Ghost, Skull, Dna, Lock, Volume2, VolumeX, Lightbulb, Keyboard, Magnet, Undo2, Plus, Bomb } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { 
  createEmptyGrid, getRandomBlocks, canPlaceBlock, placeBlock, checkLines, 
  getPotentialClears, GRID_SIZE, COLORS, BlockShape,
  evaluatePlacementMove, loadIsolatedSession, saveIsolatedSession, clearIsolatedSession,
  createUndoSnapshot, UndoSnapshot, buildSessionSnapshot, countObstaclesCleared,
  isCountdownMode, getInitialSessionTime, canShowGhostPreview, arePowerUpsAllowedInMode,
  doesModeDrainMomentumFatal, createCampaignStageConfig, isCampaignGoalMet, campaignStars, describeCampaignGoal, campaignGoalProgress, type CampaignProgress, createPuzzleDefinition, PUZZLE_COUNT,
  evaluatePuzzleOutcome, computeSimulatedGhostScore, generateNeonTargetZones,
  executePowerUpAction, STONE_CELL_VALUE, ICE_CELL_VALUE, CRACKED_ICE_CELL_VALUE, findBrokenObstacles,
  CRATE_CELL_VALUE, VINE_CELL_VALUE, BALLOON_CELL_VALUE, CRATE_COINS, movesBackFor, OBSTACLE_POINTS, BOMB_PIECE_OBSTACLE_POINTS, POINT_SCALE, OBSTACLE_ORDER, CAMPAIGN_DESIGN, CAMPAIGN_TWISTS, BLITZ_DOUBLE_BONUS, BLITZ_CROSS_BONUS, CLASSIC_MILESTONE,
  isBombCell, bombTimer, isCampaignCell, VIRUS_CELL_VALUE, obstacleKind, countObstaclesByKind, countObstacles, advanceCampaignObstacles, type BrokenKind,
  getBoardTelemetry, findBestTacticalMove, type TacticalMoveHint,
  findMagneticSnapCell, canUseHoldSlotInMode, executeHoldPieceSwap,
  isOverdriveScoreBoostAllowed, advanceOverdriveState, type OverdriveState,
  startGentleDeals, stopGentleDeals
} from './GameEngine';
import { audio } from './AudioEngine';
import { validateDailyReplayDetailed, ReplayAction, packDailyReplay } from './ReplayValidator';
import { ALL_THEMES, themeForUi, type ThemeProps } from './ThemesSystem';
import { useNightUi } from './ui/appearance';
import {
  getModeBestScore, updateModeBestScore, getCoins, setCoins, addCoins, addXp,
  getPowerUpCount, consumePowerUp, spendTickets,
  getEquippedLoadout, getSelectedDnaMutation, DNA_MUTATIONS,
  getCampaignStage, setCampaignStage, completeCampaignStage, recordCampaignStars, getCampaignStars, CAMPAIGN_LAST_STAGE,
  getPuzzleStage, setPuzzleStage, completePuzzleStage, markDailyTryStarted, getDailyPlayStreak, recordCampaignLoss, recordPuzzleFail,
  getEventTokens, setEventTokens, addEventTokens, MAX_EVENT_TOKENS_PER_MATCH, subscribeToEconomyUpdates
} from './EconomyManager';
import { POWER_UPS } from './PowerUpsSystem';
import { noteGameFinished } from './ads';
import {
  DEFAULT_GAME_SETTINGS,
  loadGameSettings,
  getRankTier,
  type GameSettings,
  type MatchStats,
  type FloatingCallout,
} from './game/GameTypes';
import { HowToPlayModal, hasSeenHowToPlay, markHowToPlaySeen } from './game/HowToPlay';
import { ObstacleObject, obstacleLookOf, isObstacleSquare, nextObstacleIntro, markObstacleSeen, obstaclePicturesFor, type NewObstacle } from './game/ObstacleArt';
import { preloadImages } from './ui/preload';
import { ObstacleIntroModal } from './game/ObstacleIntro';
import { recordFinishedGame, addRecentGame, getLifetimeStats } from './lifetimeStats';
import { recordDailyProgress } from './dailyMissions';
import {
  AnimatedCounter,
  LineClearParticles,
  ClearShine,
  FloatingCalloutsLayer,
  POPUP_SECONDS,
} from './game/GameVfx';
import { ToolButton, HoldTool } from './game/ToolButton';
import { TOOL_TONE } from './game/toolTone';
import { GameOverModal, PauseOverlayModal, WIN_PICTURES } from './game/GameOverlays';
import {
    isBoardActionLocked, hasAnyMoveLeft, isReviveAllowedInMode, reviveClearGrid, pressureAfterRevive,
    matchRewardTopUp, campaignPowerUpMoveCost, campaignMovesUsed, type MatchRewardsPaid,
} from './game/gameFlow';
import { worldClearedPictures } from './game/WorldCleared';
import { LeftStatusPanel, RightToolsPanel } from './game/GameSidePanels';
import { TopHud } from './game/TopHud';
import { pickNextCampaignStage, pickNextPuzzle, campaignConfigToPlay, nextCampaignStageToPlay, shouldShowPuzzleHint, puzzleFirstMove, takeCampaignReplay } from './levelPicker';
import { NX_EASE } from './designTokens';
import { obstacleTone } from './game/popupTone';
import { zenMinuteCoins } from './game/zenRewards';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Tray piece cell size (bigger pieces, after 1.3.0): capped so the piece fits the tray height and
// its third of the tray width.
const TRAY_H = 'clamp(92px, 15dvh, 150px)';
const TRAY_SLOT_W = '((min(100vw, 448px) - 56px) / 3)';
const trayCellSize = (grid: number[][]) => {
    const rows = grid.length, cols = grid[0].length;
    const n = Math.max(rows, cols);
    const base = n > 5 ? 18 : n > 4 ? 24 : 32;
    return `min(${base}px, calc((${TRAY_H} - 14px) / ${rows}), calc((${TRAY_SLOT_W} - 8px) / ${cols}))`;
};

/** How far above the finger the dragged piece floats, in px. Drag sensitivity (0-100) moves it. */
export function dragLift(dragSens: number) {
    return 48 + (dragSens - 50);
}

/**
 * Where the board's squares are on screen: the top-left of square (0,0), the distance from one
 * square to the next (pitch) and the gap between squares. Uses square centres, which a scale
 * animation on a square does not move.
 */
export function measureBoardGeom(board: HTMLElement | null, gridSize: number) {
    if (!board) return null;
    const first = board.querySelector<HTMLElement>('[data-cell="0-0"]');
    const last = board.querySelector<HTMLElement>(`[data-cell="${gridSize - 1}-${gridSize - 1}"]`);
    if (!first || !last || gridSize < 2) {
        const r = board.getBoundingClientRect();
        if (r.width <= 0) return null;
        return { left: r.left, top: r.top, pitch: r.width / gridSize, gap: 3 };
    }
    const a = first.getBoundingClientRect();
    const b = last.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const pitch = ((b.left + b.width / 2 - ax) + (b.top + b.height / 2 - ay)) / 2 / (gridSize - 1);
    // offsetWidth is the layout size, untouched by transforms; the board itself may be scaled
    const scale = first.offsetWidth > 0 ? board.getBoundingClientRect().width / board.offsetWidth : 1;
    const gap = Math.max(1, pitch - first.offsetWidth * (Number.isFinite(scale) && scale > 0 ? scale : 1));
    return { left: ax - pitch / 2, top: ay - pitch / 2, pitch, gap };
}

/** Where the ten pieces of a breaking obstacle fly, in multiples of their own size (index.css
 *  .nx-shard-fall: they arc up and fall). */
const OBSTACLE_SHARDS: { dx: string; dy: string; rot: string }[] = [
    { dx: '-260%', dy: '-230%', rot: '-160deg' },
    { dx: '0%', dy: '-320%', rot: '120deg' },
    { dx: '270%', dy: '-210%', rot: '200deg' },
    { dx: '-340%', dy: '-40%', rot: '-120deg' },
    { dx: '350%', dy: '-60%', rot: '150deg' },
    { dx: '-280%', dy: '160%', rot: '-220deg' },
    { dx: '-60%', dy: '260%', rot: '170deg' },
    { dx: '120%', dy: '240%', rot: '-140deg' },
    { dx: '300%', dy: '150%', rot: '240deg' },
    { dx: '-150%', dy: '-280%', rot: '90deg' },
];
/** Where the sparks of a break shoot, in multiples of their own (small) size: about 1.5 squares. */
const BURST_SPARKS: { dx: string; dy: string }[] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const d = i % 2 ? 850 : 1100;
    return { dx: `${Math.round(Math.cos(a) * d)}%`, dy: `${Math.round(Math.sin(a) * d)}%` };
});

export default function GameBoard({ onGoBack, onOpenSettings, gridSize = 8, gameMode = 'endless' }: { onGoBack: () => void, onOpenSettings?: () => void, gridSize?: number, gameMode?: 'endless' | 'classic' | 'zen' | 'survival' | 'daily' | 'weekly' | string }) {
    const [grid, setGrid] = useState(createEmptyGrid(gridSize));
    const [score, setScore] = useState(0);
    const [bestScore, setBestScore] = useState(() => getModeBestScore(gameMode, gridSize));
    const [blocksInTray, setBlocksInTray] = useState<(BlockShape | null)[]>([]);
    
    const [draggingBlock, setDraggingBlock] = useState<{ block: BlockShape, originalIndex: number } | null>(null);
    const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
    const dragPosRef = useRef({ x: 0, y: 0 });
    const dragCloneRef = useRef<HTMLDivElement | null>(null);
    const cachedGridRectRef = useRef<DOMRect | null>(null);
    // Where the board's squares really are on screen (measured when a drag starts). The floating
    // piece and the landing square both come from this, so the piece lands where it is drawn.
    const boardGeomRef = useRef<{ left: number; top: number; pitch: number; gap: number } | null>(null);
    const [hoverCell, setHoverCell] = useState<{ row: number, col: number } | null>(null);
    const [potentialClears, setPotentialClears] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    
    const [clearingLines, setClearingLines] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    const [almostFullLines, setAlmostFullLines] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    const [comboCount, setComboCount] = useState<number>(0);
    const [momentum, setMomentum] = useState<number>(doesModeDrainMomentumFatal(gameMode) ? 100 : 0);
    const [pressure, setPressure] = useState<number>(0); // 0 to 100 for Survival
    const [lastActionTime, setLastActionTime] = useState<number>(Date.now());
    const [turnsPlayed, setTurnsPlayed] = useState<number>(0);
    const [floatingTexts, setFloatingTexts] = useState<FloatingCallout[]>([]);
    const MILESTONE_AFTER_POSTER_MS = 1400; // a poster stays about 1.35 s
    const MILESTONE_AFTER_POPUP_MS = 800;
    const [boardScale, setBoardScale] = useState(1);
    const [history, setHistory] = useState<UndoSnapshot<ReplayAction> | null>(null);
    const [lastPlaced, setLastPlaced] = useState<{r: number, c: number}[]>([]);
    const [multiplier, setMultiplier] = useState<{ active: boolean, duration: number }>({ active: false, duration: 0 });
    const [dailyReplay, setDailyReplay] = useState<ReplayAction[]>([]);
    // The Daily seed and deal version are fixed when the run starts. Reading the date again at
    // game over gave the next day's seed for a run that crossed 05:00 PKT (00:00 UTC).
    const dailyRunRef = useRef<{ seed: number; dealVersion: DealVersion }>({ seed: getDailySeed(), dealVersion: DEAL_VERSION });
    const startDailyRun = () => {
        const run: { seed: number; dealVersion: DealVersion } = { seed: getDailySeed(), dealVersion: DEAL_VERSION };
        dailyRunRef.current = run;
        setUsePRNG(true, run.seed, run.dealVersion);
    };
    const [activeTargetPowerUp, setActiveTargetPowerUp] = useState<string | null>(null);
    const hammerTargetMode = activeTargetPowerUp === 'hammer';
    const [equippedLoadout, setEquippedLoadoutState] = useState<(string | null)[]>(() => getEquippedLoadout());
    const [freezeTimeRemaining, setFreezeTimeRemaining] = useState<number>(0);

    // Phase 2 Mode States
    const [campaignConfig, setCampaignConfig] = useState(() => {
        const next = nextCampaignStageToPlay(gridSize);
        return createCampaignStageConfig(next.stage, gridSize, { easier: next.easier });
    });
    const [campaignWon, setCampaignWon] = useState(false);
    /** Stars earned on a campaign win (0 while playing), and whether the stage ran out of moves. */
    const [campaignResult, setCampaignResult] = useState<{ stars: number; outOfMoves: boolean }>({ stars: 0, outOfMoves: false });
    const [puzzleDef, setPuzzleDef] = useState(() => createPuzzleDefinition(getPuzzleStage(), gridSize));
    const [puzzleMovesLeft, setPuzzleMovesLeft] = useState<number>(3);
    const [puzzleStatus, setPuzzleStatus] = useState<'in_progress' | 'solved' | 'failed'>('in_progress');
    const [dnaMutation, setDnaMutation] = useState(() => getSelectedDnaMutation());
    const [neonStep, setNeonStep] = useState(0);
    const [neonZones, setNeonZones] = useState<{ r: number; c: number }[]>(() => generateNeonTargetZones(gridSize, 0));
    const [matchEventTokens, setMatchEventTokens] = useState(0);

    const [powerUpCounts, setPowerUpCounts] = useState<Record<string, number>>(() => {
        const counts: Record<string, number> = {};
        for (const p of POWER_UPS) {
            counts[p.id] = getPowerUpCount(p.id);
        }
        counts.hammer = getPowerUpCount('hammer');
        counts.undo = getPowerUpCount('undo');
        counts.shuffle = getPowerUpCount('shuffle');
        return counts;
    });

    const [kbCursor, setKbCursor] = useState<{ row: number; col: number } | null>(null);
    const [srAnnouncement, setSrAnnouncement] = useState<string>('');
    const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => audio.isMuted());
    const [tacticalHint, setTacticalHint] = useState<TacticalMoveHint | null>(null);
    const tacticalHintTimeoutRef = useRef<number | null>(null);
    const startingBestRef = useRef<number>(getModeBestScore(gameMode, gridSize));
    const celebratedNewBestRef = useRef<boolean>(false);

    // Ultra Pro Max Gameplay Mechanics: Tactical Hold, Power meter & Live Points Preview
    const [heldBlock, setHeldBlock] = useState<BlockShape | null>(null);
    const [holdUsedThisTurn, setHoldUsedThisTurn] = useState<boolean>(false);
    const [overdrive, setOverdrive] = useState<OverdriveState>({ charge: 0, activeMovesLeft: 0, activations: 0 });
    const [hoverPreviewPoints, setHoverPreviewPoints] = useState<number | null>(null);
    const holdAllowed = canUseHoldSlotInMode(gameMode);
    const overdriveBoostAllowed = isOverdriveScoreBoostAllowed(gameMode);

    const boardTelemetry = React.useMemo(
        () => getBoardTelemetry(grid, blocksInTray),
        [grid, blocksInTray]
    );

    // Puzzle lab: after 2 failed tries, show where the first piece of a real solution goes,
    // until that first piece is placed
    const puzzleHint = React.useMemo<TacticalMoveHint | null>(() => {
        if (gameMode !== 'puzzle' || puzzleStatus !== 'in_progress' || turnsPlayed > 0) return null;
        if (!shouldShowPuzzleHint(puzzleDef.stage)) return null;
        const move = puzzleFirstMove(puzzleDef.stage, gridSize);
        const piece = move ? puzzleDef.tray[move.piece] : null;
        if (!move || !piece) return null;
        const cells: { r: number; c: number }[] = [];
        piece.grid.forEach((row, dr) => row.forEach((v, dc) => { if (v) cells.push({ r: move.row + dr, c: move.col + dc }); }));
        return { trayIndex: move.piece, row: move.row, col: move.col, linesCleared: 0, cells, scoreWeight: 0 };
    }, [gameMode, puzzleStatus, turnsPlayed, puzzleDef, gridSize]);
    const shownHint = tacticalHint ?? puzzleHint;
    useEffect(() => {
        if (puzzleHint) setSrAnnouncement(`Hint: piece ${puzzleHint.trayIndex + 1} goes on the marked squares, starting at row ${puzzleHint.row + 1}, column ${puzzleHint.col + 1}.`);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [puzzleHint]);

    const clearTacticalHint = () => {
        if (tacticalHintTimeoutRef.current !== null) {
            window.clearTimeout(tacticalHintTimeoutRef.current);
            tacticalHintTimeoutRef.current = null;
        }
        setTacticalHint(null);
    };

    useEffect(() => {
        clearTacticalHint();
        return () => {
            if (tacticalHintTimeoutRef.current !== null) {
                window.clearTimeout(tacticalHintTimeoutRef.current);
                tacticalHintTimeoutRef.current = null;
            }
        };
    }, [grid, gridSize, gameMode]);

    useEffect(() => {
        const syncPowerUps = () => {
            const counts: Record<string, number> = {};
            for (const p of POWER_UPS) {
                counts[p.id] = getPowerUpCount(p.id);
            }
            counts.hammer = getPowerUpCount('hammer');
            counts.undo = getPowerUpCount('undo');
            counts.shuffle = getPowerUpCount('shuffle');
            setPowerUpCounts(counts);
            setEquippedLoadoutState(getEquippedLoadout());
            setDnaMutation(getSelectedDnaMutation());
            setBestScore(getModeBestScore(gameMode, gridSize));
        };
        syncPowerUps();
        return subscribeToEconomyUpdates(syncPowerUps);
    }, [gridSize]);
    
    const [isBoardPulsing, setIsBoardPulsing] = useState(false);
    const [shakeIntensity, setShakeIntensity] = useState(0);
    const [isScoreGlowing, setIsScoreGlowing] = useState(false);
    const [lastClearData, setLastClearData] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    
    // Theme state
    const [chosenTheme, setActiveTheme] = useState<ThemeProps>(ALL_THEMES[0]);
    // Night UI shows the default board as Night board (see themeForUi)
    const nightUi = useNightUi();
    const activeTheme = React.useMemo(() => themeForUi(chosenTheme, nightUi), [chosenTheme, nightUi]);

    useEffect(() => {
        const loadTheme = () => {
            const saved = safeGetItem('nx_active_theme');
            if (saved) {
                const theme = ALL_THEMES.find(t => t.id === saved);
                if (theme) setActiveTheme(theme);
            }
        };
        loadTheme();
        window.addEventListener('theme_changed', loadTheme);
        return () => window.removeEventListener('theme_changed', loadTheme);
    }, []);

    // Helper to get color for blocks dynamically based on theme
    const getBlockColor = (colorIndex: number) => {
        // nx-cb-N adds a pattern per colour when Block patterns is on (see index.css)
        if (colorIndex >= 1 && colorIndex <= 6 && activeTheme.blockColors.length > 0) {
            // cycle through available colors in the theme
            return `${activeTheme.blockColors[(colorIndex - 1) % activeTheme.blockColors.length]} nx-cb-${colorIndex}`;
        }
        return colorIndex >= 1 && colorIndex <= 6 ? `${COLORS[colorIndex]} nx-cb-${colorIndex}` : (COLORS[colorIndex] || COLORS[0]);
    };
    
    // New stats & game over state
    const [isGameOver, setIsGameOver] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    // First-run how-to-play (untimed modes only, so a running clock never penalises reading)
    const [showHowTo, setShowHowTo] = useState<boolean>(() => !hasSeenHowToPlay() && !isCountdownMode(gameMode));
    const closeHowTo = useCallback(() => { markHowToPlaySeen(); setShowHowTo(false); }, []);
    const [showRestartConfirm, setShowRestartConfirm] = useState(false);
    const [sessionStartTime, setSessionStartTime] = useState(Date.now());
    // Timed modes start at 3:00. Starting at 0 made the "time's up" check end Blitz and the
    // weekly tournament on the very first render, before the clock was set.
    const [sessionTime, setSessionTime] = useState(() => getInitialSessionTime(gameMode));
    const [showSaveIndicator, setShowSaveIndicator] = useState(false);

    const [continuesUsed, setContinuesUsed] = useState(0);
    const [stats, setStats] = useState<MatchStats>({
        linesCleared: 0,
        blocksPlaced: 0,
        maxCombo: 0,
        megaClears: 0,
        isNewBest: false
    });
    
    // Loaded Settings (modularized via ./game/GameTypes)
    const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
    // Campaign obstacles that broke this move: chips of stone, shards of ice, splinters of crate,
    // leaves of vine or sparks of a defused bomb fly off them, and "+12" rises from each square
    const [obstacleBursts, setObstacleBursts] = useState<{ batch: number; r: number; c: number; kind: BrokenKind }[]>([]);
    const [obstaclePops, setObstaclePops] = useState<{ batch: number; r: number; c: number; points: number; coins: number; kind: BrokenKind }[]>([]);
    // Campaign: obstacle voice lines already said this stage ("Ice cracked!" and the like come once)
    const obstacleSaidRef = useRef(new Set<string>());
    useEffect(() => { obstacleSaidRef.current = new Set(); }, [campaignConfig]);
    // Zen: the board fades out and back when it renews
    const [zenWipe, setZenWipe] = useState(false);
    // Bombs that just burst: a wide ring over the 3x3 they turn to stone
    const [blasts, setBlasts] = useState<{ batch: number; r: number; c: number }[]>([]);
    // What makes a Campaign stage different, shown over the board for a moment as it starts
    const [stageIntro, setStageIntro] = useState<{ title: string; text: string } | null>(null);
    // Squares that just turned to stone (a bomb burst) or that a vine just grew into
    const [freshCells, setFreshCells] = useState<{ batch: number; r: number; c: number }[]>([]);
    // Campaign: moves since a vine was last cleared or grew (one grows at VINE_GROW_EVERY)
    const [vineMoves, setVineMoves] = useState(0);
    // Campaign: moves won back from hourglasses (moves used = pieces placed minus these)
    const [movesBack, setMovesBack] = useState(0);
    // Campaign: moves used by power-ups that broke obstacles (they count like a placed piece)
    const [powerUpMoves, setPowerUpMoves] = useState(0);
    // Campaign: obstacles broken this stage (the obstacle goal counts up from these)
    const [obstaclesBroken, setObstaclesBroken] = useState(0);
    const isCampaignGame = gameMode === 'level' || gameMode === 'campaign';
    /**
     * Everything that happens when obstacles break (a drop, a bomb piece or a power-up): their own
     * sounds and a vibration, coins from crates, "+N" from each scored square, a small shake for 3 or
     * more (not with Reduce motion or Battery saver) and the flying pieces. `pointsEach` is what the
     * move scored per obstacle (0 for power-ups, which add no obstacle points).
     */
    const burstObstacles = useCallback((before: number[][], after: number[][], pointsEach = 0) => {
        if (gameMode !== 'level' && gameMode !== 'campaign') return [];
        const broken = findBrokenObstacles(before, after);
        if (broken.length === 0) return broken;
        const cleared = countObstaclesCleared(before, after);
        if (cleared > 0) setObstaclesBroken(n => n + cleared);
        const scored = broken.filter(b => b.kind !== 'cracked-ice');
        const crates = broken.filter(b => b.kind === 'crate').length;
        const back = movesBackFor(broken);
        if (back > 0) {
            setMovesBack(m => m + back);
            setFloatingTexts(prev => [...prev, { id: Date.now() + 43, text: `+${back} moves`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 150, color: 'text-sky-ink font-black text-lg' }]);
        }
        audio.playObstacleBreak(broken.map(b => b.kind));
        if (crates > 0) addCoins(crates * CRATE_COINS);
        const batch = Date.now() + Math.random();
        if (pointsEach > 0 || crates > 0) {
            setObstaclePops(prev => [...prev, ...scored
                .filter(b => pointsEach > 0 || b.kind === 'crate')
                .slice(0, 12)
                .map(b => ({ batch, r: b.r, c: b.c, points: pointsEach, coins: b.kind === 'crate' ? CRATE_COINS : 0, kind: b.kind }))]);
            window.setTimeout(() => setObstaclePops(prev => prev.filter(p => p.batch !== batch)), 900);
        }
        // One obstacle voice line per move, after the clear's own line; "first" lines once a stage
        const said = obstacleSaidRef.current;
        const lastGone = countObstacles(before) > 0 && countObstacles(after) === 0;
        const voice = lastGone ? 'All obstacles broken!'
            : scored.length >= 3 ? 'Stone smashed!'
            : crates > 0 && !said.has('crate') ? 'Crate opened!'
            : broken.some(b => b.kind === 'ice') && !said.has('ice') ? 'Ice cracked!'
            : null;
        if (crates > 0) said.add('crate');
        if (broken.some(b => b.kind === 'ice')) said.add('ice');
        if (voice) audio.announceNext(voice);
        const motionOff = settings.reduceMotion || settings.batterySaver;
        // Every break shakes the board, harder the more go at once
        if (scored.length > 0 && !motionOff) {
            setShakeIntensity(scored.length >= 6 ? 2.2 : scored.length >= 3 ? 1.6 : scored.length === 2 ? 1.1 : 0.8);
            window.setTimeout(() => setShakeIntensity(0), scored.length >= 3 ? 340 : 240);
        }
        if (scored.length >= 3) {
            setFloatingTexts(prev => [...prev, { id: Date.now() + 41, text: `Smash ×${scored.length}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 120, color: 'text-ink' }]);
        }
        const parts: string[] = [];
        if (scored.length > 0) parts.push(`${scored.length} obstacle${scored.length > 1 ? 's' : ''} broken`);
        if (crates > 0) parts.push(`${crates > 1 ? `${crates} crates` : 'Crate'} opened, +${crates * CRATE_COINS} coins`);
        if (back > 0) parts.push(`Hourglass broken, ${back} moves back`);
        if (broken.some(b => b.kind === 'lock')) parts.push('The key is gone. The locks opened');
        if (parts.length) setSrAnnouncement(parts.join('. ') + '.');
        if (motionOff) return broken;
        setObstacleBursts(prev => [...prev, ...broken.map(b => ({ ...b, batch }))]);
        window.setTimeout(() => setObstacleBursts(prev => prev.filter(b => b.batch !== batch)), 900);
        return broken;
    }, [gameMode, settings.reduceMotion, settings.batterySaver]);

    // Campaign: the 3D pictures this stage can need (its obstacles and what they turn into, and
    // the win screen's trophy and stars, and after a boss the next land and the chest) start loading as the stage opens, so none pops in late
    useEffect(() => {
        if (!isCampaignGame) return;
        preloadImages([...obstaclePicturesFor(campaignConfig.initialGrid), ...WIN_PICTURES, ...worldClearedPictures(campaignConfig.stage)]);
    }, [campaignConfig, isCampaignGame]);

    // One-time card the first time a crate, a bomb or a vine is on the board
    const [obstacleIntro, setObstacleIntro] = useState<NewObstacle | null>(null);
    useEffect(() => {
        if (!isCampaignGame || obstacleIntro) return;
        const next = nextObstacleIntro(grid, obstacleKind);
        if (next) setObstacleIntro(next);
    }, [grid, isCampaignGame, obstacleIntro]);
    const closeObstacleIntro = useCallback(() => {
        setObstacleIntro(current => {
            if (current) markObstacleSeen(current);
            return null;
        });
    }, []);

    /** After each placed piece in Campaign: bombs lose a move (and burst at 0), vines may grow. */
    const tickObstacles = (before: number[][], cleared: number[][], movesUsed: number) => {
        const tick = advanceCampaignObstacles(before, cleared, vineMoves, campaignConfig.stage * 977 + movesUsed, campaignConfig.vineEvery);
        setVineMoves(tick.vineMoves);
        const batch = Date.now() + Math.random();
        const fresh = [...tick.petrified, ...(tick.grown ? [tick.grown] : [])];
        if (fresh.length > 0) {
            setFreshCells(prev => [...prev, ...fresh.map(f => ({ ...f, batch }))]);
            window.setTimeout(() => setFreshCells(prev => prev.filter(f => f.batch !== batch)), 600);
        }
        if (tick.burst.length > 0) {
            window.setTimeout(() => audio.playBombBurst(), 240);
            if (!settings.reduceMotion && !settings.batterySaver) {
                window.setTimeout(() => { setShakeIntensity(2.6); window.setTimeout(() => setShakeIntensity(0), 420); }, 240);
                window.setTimeout(() => {
                    setBlasts(prev => [...prev, ...tick.burst.map(b => ({ ...b, batch }))]);
                    window.setTimeout(() => setBlasts(prev => prev.filter(b => b.batch !== batch)), 900);
                }, 200);
            }
            setFloatingTexts(prev => [...prev, {
                id: Date.now() + 21,
                text: tick.burst.length > 1 ? `${tick.burst.length} bombs burst` : 'Bomb burst',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 60,
                color: 'text-danger font-black text-sm',
            }]);
            setSrAnnouncement('A bomb burst. The squares around it turned to stone.');
        } else if (tick.grown) {
            window.setTimeout(() => audio.playVineGrow(), 240);
            if (!obstacleSaidRef.current.has('vine')) { obstacleSaidRef.current.add('vine'); audio.announceNext('The vines are growing.'); }
            setSrAnnouncement('A vine grew into the square next to it.');
        } else if (tick.bombWarning) {
            window.setTimeout(() => audio.playBombWarning(), 240);
            audio.announceNext('Watch the bomb!');
            setSrAnnouncement('A bomb has 3 moves left.');
        }
        return tick.grid;
    };
    // Power-ups used this game, for the daily "Use 2 power-ups" mission
    const powerUpsUsedRef = useRef(0);
    const consumePowerUpCounted = (id: string, amount: number) => {
        const ok = consumePowerUp(id, amount);
        if (ok) powerUpsUsedRef.current += amount;
        return ok;
    };

    useEffect(() => {
        const syncSettings = () => {
            setSettings(loadGameSettings());
        };
        syncSettings();
        window.addEventListener('nx_settings_updated', syncSettings);
        window.addEventListener('storage', syncSettings);
        return () => {
            window.removeEventListener('nx_settings_updated', syncSettings);
            window.removeEventListener('storage', syncSettings);
        };
    }, []);
    
    const gridRef = useRef<HTMLDivElement>(null);
    const pauseDialogRef = useRef<HTMLDivElement>(null);
    const gameOverDialogRef = useRef<HTMLDivElement>(null);
    // End-of-run XP and coins already paid this run (a revived run is topped up when it ends again)
    const matchRewardsPaidRef = useRef<MatchRewardsPaid>({ score: 0, coins: 0 });
    const gameplayTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

    const scheduleGameplayTimeout = (fn: () => void, delayMs: number) => {
        const id = setTimeout(() => {
            gameplayTimeoutsRef.current.delete(id);
            fn();
        }, delayMs);
        gameplayTimeoutsRef.current.add(id);
        return id;
    };

    /**
     * Counts a lost stage or a failed puzzle once, when the player leaves the end screen without
     * winning (a Continue is not a loss). 3 losses in a row make the easier version; 2 failed
     * puzzle tries show the hint. Clearing the stage or solving the puzzle resets the count.
     */
    const attemptSettledRef = useRef(false);
    const settleLevelAttempt = () => {
        if (!isGameOver || attemptSettledRef.current) return;
        attemptSettledRef.current = true;
        if ((gameMode === 'level' || gameMode === 'campaign') && !campaignWon) recordCampaignLoss(campaignConfig.stage);
        if (gameMode === 'puzzle' && puzzleStatus !== 'solved') recordPuzzleFail(puzzleDef.stage);
    };
    useEffect(() => {
        if (!isGameOver) attemptSettledRef.current = false;
    }, [isGameOver]);

    /**
     * Campaign check after any move. `movesUsed` counts placed pieces, this one included
     * (power-ups pass the current count and don't use a move). Wins, or ends the stage when
     * the last allowed move is spent without meeting the goal.
     */
    const checkCampaignAfterMove = (
        progress: CampaignProgress,
        movesUsed: number
    ) => {
        if (gameMode !== 'level' && gameMode !== 'campaign') return;
        if (campaignWon) return;
        if (isCampaignGoalMet(campaignConfig, progress)) {
            const stars = campaignStars(campaignConfig, movesUsed);
            setCampaignWon(true);
            setCampaignResult({ stars, outOfMoves: false });
            const completion = completeCampaignStage(campaignConfig.stage, campaignConfig.rewardCoins);
            recordCampaignStars(campaignConfig.stage, stars);
            addXp(campaignConfig.isBoss ? 400 : 250);
            audio.playReward();
            if (campaignConfig.isBoss) audio.playWorldCleared(); // the boss ends the world: a fanfare on top
            audio.announceNext('Stage clear!');
            if (stars === 3) audio.announceNext('Three stars!');
            setFloatingTexts(prev => [...prev, {
                id: Date.now() + 12,
                text: `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}\n` + (campaignConfig.isBoss ? `${campaignConfig.worldName} complete\n` : '') + (completion.firstClear
                    ? `Stage ${campaignConfig.stage} cleared +${completion.coinsAwarded} coins`
                    : `Stage ${campaignConfig.stage} cleared`),
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 40,
                color: 'text-ink font-black text-2xl',
            }]);
            scheduleGameplayTimeout(() => {
                audio.stopMusic();
                setIsGameOver(true);
            }, 650);
            return;
        }
        if (campaignConfig.moveLimit > 0 && movesUsed >= campaignConfig.moveLimit) {
            setCampaignResult({ stars: 0, outOfMoves: true });
            setFloatingTexts(prev => [...prev, {
                id: Date.now() + 13,
                text: 'Out of moves',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 40,
                color: 'text-ink font-black text-2xl',
            }]);
            scheduleGameplayTimeout(() => {
                audio.stopMusic();
                audio.playGameOver('Out of moves.');
                setIsGameOver(true);
            }, 650);
        }
    };

    const campaignHudStatus = React.useMemo(() => {
        if (gameMode !== 'level' && gameMode !== 'campaign') return undefined;
        const p = campaignGoalProgress(campaignConfig, {
            score,
            lines: stats.linesCleared,
            bestCombo: Math.max(stats.maxCombo, comboCount),
            grid,
            obstaclesBroken,
        });
        const g = campaignConfig.goal;
        const label = g.kind === 'score' ? 'Score' : g.kind === 'lines' ? 'Lines' : g.kind === 'combo' ? 'Lines in a row' : 'Obstacles broken';
        const movesLeft = campaignConfig.moveLimit > 0 ? Math.max(0, campaignConfig.moveLimit - campaignMovesUsed(stats.blocksPlaced, movesBack, powerUpMoves)) : null;
        const counts = countObstaclesByKind(grid);
        // Obstacle goals list what is left by type (swatch and number); bursts and vines can add more
        const left = g.kind === 'obstacles' ? OBSTACLE_ORDER.filter(k => counts[k] > 0).map(k => ({ kind: k, count: counts[k] })) : undefined;
        const vineGrowIn = counts.vine > 0 ? campaignConfig.vineEvery - vineMoves : null;
        return { current: p.current, target: p.target, movesLeft, label, left, vineGrowIn };
    }, [gameMode, campaignConfig, score, stats.linesCleared, stats.maxCombo, stats.blocksPlaced, comboCount, grid, vineMoves, movesBack, powerUpMoves, obstaclesBroken]);

    const clearGameplayTimeouts = () => {
        for (const id of gameplayTimeoutsRef.current) {
            clearTimeout(id);
        }
        gameplayTimeoutsRef.current.clear();
        setBoardScale(1);
        setIsBoardPulsing(false);
        setShakeIntensity(0);
        setIsScoreGlowing(false);
        setLastPlaced([]);
        setLastClearData({ rows: [], cols: [] });
        setClearingLines({ rows: [], cols: [] });
    };

    const rank = getRankTier(score);
    const prevRank = useRef(rank.name);
    const lastMilestone = useRef(0);

    // Watch for rank promotions and milestone thresholds
    useEffect(() => {
        const currentRank = getRankTier(score).name;
        if (currentRank !== prevRank.current && score > 10) { // Don't trigger on initial 0
            prevRank.current = currentRank;
            
            // Trigger massive cinematic promotion badge
            const ts = Date.now();
            setFloatingTexts(prev => [...prev, { 
                id: ts, 
                text: `${currentRank} badge`, 
                x: window.innerWidth / 2, 
                y: window.innerHeight / 2, 
                color: 'text-ink',
                poster: true
            }]);
            
            audio.playReward(); // Huge audio and haptic fanfare
        }

        const milestones = [1000, 2500, 5000, 10000, 20000, 50000];
        for (let m of milestones) {
            if (score >= m && lastMilestone.current < m) {
                lastMilestone.current = m;
                setFloatingTexts(prev => [...prev, { 
                    id: Date.now() + 1, 
                    text: `${m.toLocaleString()} points`, 
                    x: window.innerWidth / 2, 
                    y: window.innerHeight / 2 + 50, 
                    color: "text-ink font-black text-3xl"
                }]);
                break; // Only trigger one at a time
            }
        }
    }, [score]);

    // Score callouts from the last move must not sit on top of the game-over card.
    useEffect(() => {
        if (isGameOver) setFloatingTexts([]);
    }, [isGameOver]);

    // Survival Heartbeat
    useEffect(() => {
        if (gameMode !== 'survival' || pressure < 80 || isGameOver || isPaused) return;
        const interval = setInterval(() => {
             audio.playTargetNearFail();
        }, 1000 - ((pressure - 80) * 20)); // Base 1s, speeds up as pressure rises
        return () => clearInterval(interval);
    }, [pressure, gameMode, isGameOver, isPaused]);
    
    // Hardcore Low Energy Heartbeat
    useEffect(() => {
        if (!doesModeDrainMomentumFatal(gameMode) || momentum > 30 || score === 0 || isGameOver || isPaused) return;
        const interval = setInterval(() => {
             audio.playTargetNearFail();
        }, Math.max(200, 300 + (momentum * 20))); // Speeds up as momentum falls
        return () => clearInterval(interval);
    }, [momentum, gameMode, isGameOver, isPaused, score]);

    // Zen Mode Auto-Balancer
    useEffect(() => {
        if (gameMode !== 'zen' || isGameOver || isPaused) return;
        const interval = setInterval(() => {
            setGrid(g => {
                let filled = 0;
                for(let r=0; r<gridSize; r++) {
                    for(let c=0; c<gridSize; c++) {
                        if (g[r][c] !== 0) filled++;
                    }
                }
                const density = filled / (gridSize * gridSize);
                if (density > 0.5) {
                    // Gentle dissolve 3 random blocks
                         let newG = g.map(r => [...r]);
                         let cleared = 0;
                         for(let i=0; i<50; i++) {
                             let r = Math.floor(Math.random() * gridSize);
                             let c = Math.floor(Math.random() * gridSize);
                             if (newG[r][c] !== 0) {
                                 newG[r][c] = 0;
                                 cleared++;
                                 if (cleared >= 3) break;
                             }
                         }
                         if (cleared > 0) {
                              setFloatingTexts(ft => [...ft, { id: Date.now(), text: '3 blocks faded', x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-ink font-bold" }]);
                         }
                         return newG;
                }
                return g;
            });
        }, 15000); // Check every 15 seconds
        return () => clearInterval(interval);
    }, [gameMode, isGameOver, isPaused, gridSize]);

    // Survival Virus Spreading (Locked Blocks multiply)
    useEffect(() => {
        if (gameMode !== 'survival' || isGameOver || isPaused || score === 0 || freezeTimeRemaining > 0) return;
        const interval = setInterval(() => {
            setGrid(g => {
                const newG = g.map(r => [...r]);
                const viruses = [];
                for(let r=0; r<gridSize; r++) {
                    for(let c=0; c<gridSize; c++) {
                        if (newG[r][c] === 99) viruses.push({r, c});
                    }
                }
                
                if (viruses.length > 0) {
                    // 20% chance to spread per tick
                    if (Math.random() < 0.2) {
                        const v = viruses[Math.floor(Math.random() * viruses.length)];
                        // Find adjacent empty
                        const adj = [];
                        if (v.r > 0 && newG[v.r-1][v.c] === 0) adj.push({r: v.r-1, c: v.c});
                        if (v.r < gridSize-1 && newG[v.r+1][v.c] === 0) adj.push({r: v.r+1, c: v.c});
                        if (v.c > 0 && newG[v.r][v.c-1] === 0) adj.push({r: v.r, c: v.c-1});
                        if (v.c < gridSize-1 && newG[v.r][v.c+1] === 0) adj.push({r: v.r, c: v.c+1});
                        
                        if (adj.length > 0) {
                            const pick = adj[Math.floor(Math.random() * adj.length)];
                            newG[pick.r][pick.c] = 99;
                            setFloatingTexts(ft => [...ft, { id: Date.now(), text: "Virus spread", x: window.innerWidth / 2, y: window.innerHeight / 2 - 80, color: "text-danger font-bold text-[13px]" }]);
                            audio.playTargetNearFail();
                        }
                    }
                }
                return newG;
            });
        }, 3000);
        return () => clearInterval(interval);
    }, [gameMode, isGameOver, isPaused, score, gridSize, freezeTimeRemaining]);

    // Survival Mode Pressure Timer
    useEffect(() => {
        if (isPaused || isGameOver || score === 0 || gameMode !== 'survival' || freezeTimeRemaining > 0) return;
        const interval = setInterval(() => {
            setPressure(prev => {
                let next = Math.min(100, prev + 2);
                if (next >= 100) {
                     // Game Over by pressure
                     setIsGameOver(true);
                     audio.playInvalid(); // Alert sound
                }
                return next;
            }); 
            
            // Random Events at specific pressure tiers
            setPressure(currentPressure => {
                 let spawnChance = 0;
                 if (currentPressure > 90) spawnChance = 0.3;
                 else if (currentPressure > 70) spawnChance = 0.15;
                 else if (currentPressure > 40) spawnChance = 0.05;

                 
                 if (Math.random() < spawnChance) {
                     const eventType = Math.random();
                     
                     if (eventType < 0.5) {
                         // Event 1: Spawn locked block (Heat Zone / Locked Cell)
                         setGrid(g => {
                             const newG = g.map(r => [...r]);
                             const emptyCells = [];
                             for(let i=0; i<gridSize; i++) {
                                 for(let j=0; j<gridSize; j++) {
                                     if (newG[i][j] === 0) emptyCells.push({r: i, c: j});
                                 }
                             }
                             if (emptyCells.length > 0) {
                                 const pick = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                                 newG[pick.r][pick.c] = 99; // 99 is locked block
                             }
                             return newG;
                         });
                     } else if (eventType < 0.75) {
                         // Event 2: Tray Glitch (Swap or Randomize Tray)
                         setBlocksInTray(prev => {
                             const activeBlocks = prev.filter(b => b !== null);
                             if (activeBlocks.length >= 2) {
                                 setFloatingTexts(ft => [...ft, { id: Date.now(), text: "Tray glitch", x: window.innerWidth / 2, y: window.innerHeight - 150, color: "text-ink font-bold" }]);
                                 return [prev[1], prev[2], prev[0]];
                             }
                             return prev;
                         });
                     } else {
                         // Event 3: Grid Rotation (Rotates tray blocks)
                         setFloatingTexts(ft => [...ft, { id: Date.now(), text: "Gravity shift", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-ink font-bold" }]);
                         setBlocksInTray(prev => prev.map(b => {
                             if (!b) return null;
                             const rotGrid = b.grid[0].map((_, i) => b.grid.map(row => row[i]).reverse());
                             return { ...b, grid: rotGrid };
                         }));
                     }
                 }
                 return currentPressure;
            });
            
        }, 1500); // Rises every 1.5s
        return () => clearInterval(interval);
    }, [isPaused, isGameOver, score, gameMode, gridSize, freezeTimeRemaining]);

    // Hardcore & Endless Momentum System (Classic no longer has a fatal draining energy timer)
    useEffect(() => {
        if (isPaused || isGameOver || score === 0 || freezeTimeRemaining > 0) return;
        const interval = setInterval(() => {
            if (doesModeDrainMomentumFatal(gameMode)) {
                const level = Math.floor(score / 200) + 1;
                const drainAmount = 1.5 + (level * 0.45);
                setMomentum(prev => {
                    const next = Math.max(0, prev - drainAmount);
                    if (next <= 0) {
                        setIsGameOver(true);
                        audio.playGameOver();
                    }
                    return next;
                });
            } else if (gameMode !== 'daily') {
                // Disable idle time-based momentum decay in Daily Seed mode so scoring is 100% deterministic
                // Combo Extending Aura ('pass_combo') extends the idle momentum grace window from 3s to 5s
                const idleGraceMs = (powerUpCounts['pass_combo'] ?? 0) > 0 ? 5000 : 3000;
                const now = Date.now();
                if (now - lastActionTime > idleGraceMs) {
                    setMomentum(prev => Math.max(0, prev - 2));
                }
            }
        }, 1000);
        return () => clearInterval(interval);
    }, [isPaused, isGameOver, lastActionTime, score, gameMode, freezeTimeRemaining, powerUpCounts]);

    // Initial Load & Tray Setup (F-07 Session Isolation by Mode + Grid Size + Phase 2 Modes)
    useEffect(() => {
        clearGameplayTimeouts();
        audio.playMusic(gameMode === 'zen' ? 'zen' : 'game');
        // Zen: softer clear sounds and a calm welcome
        audio.setCalm(gameMode === 'zen');
        if (gameMode === 'zen') audio.announceNext('Take your time.');
        setHistory(null);
        setActiveTargetPowerUp(null);
        setDraggingBlock(null);
        setHoverCell(null);
        setHoverPreviewPoints(null);
        setKbCursor(null);
        setPotentialClears({ rows: [], cols: [] });
        setClearingLines({ rows: [], cols: [] });
        setLastClearData({ rows: [], cols: [] });
        setFreezeTimeRemaining(0);
        setHeldBlock(null);
        setHoldUsedThisTurn(false);
        setOverdrive({ charge: 0, activeMovesLeft: 0, activations: 0 });
        setCampaignWon(false);
        setCampaignResult({ stars: 0, outOfMoves: false });
        setPuzzleStatus('in_progress');
        setIsGameOver(false);
        setIsPaused(false);
        setShowRestartConfirm(false);
        setContinuesUsed(0);
        matchRewardsPaidRef.current = { score: 0, coins: 0 };
        setDailyReplay([]);
        setMatchEventTokens(0);
        setNeonStep(0);
        setBestScore(getModeBestScore(gameMode, gridSize));
        setEquippedLoadoutState(getEquippedLoadout());
        setDnaMutation(getSelectedDnaMutation());

        if (gameMode === 'daily') {
             startDailyRun();
             clearIsolatedSession(localStorage, gameMode, gridSize);
             // Played yesterday too: a daily streak (today makes it one day longer)
             const dailyStreak = getDailyPlayStreak();
             if (dailyStreak >= 1) {
                 audio.announceNext('Daily streak!');
                 setFloatingTexts(prev => [...prev, { id: Date.now() + 61, text: `Daily streak\n${dailyStreak + 1} days`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 60, color: 'text-ink', poster: true }]);
                 setSrAnnouncement(`Daily streak: ${dailyStreak + 1} days in a row.`);
             }
             const freshGrid = createEmptyGrid(gridSize);
             setGrid(freshGrid);
             setScore(0);
             setComboCount(0);
             setTurnsPlayed(0);
             setMomentum(0);
             setPressure(0);
             setMultiplier({ active: false, duration: 0 });
             setDailyReplay([]);
             setSessionTime(0);
             setBlocksInTray(getRandomBlocks(3, freshGrid, false, 0));
        } else if (gameMode === 'weekly') {
             setUsePRNG(true, getWeeklySeed());
             clearIsolatedSession(localStorage, gameMode, gridSize);
             const freshGrid = createEmptyGrid(gridSize);
             setGrid(freshGrid);
             setScore(0);
             setComboCount(0);
             setTurnsPlayed(0);
             setMomentum(0);
             setPressure(0);
             setMultiplier({ active: false, duration: 0 });
             setSessionTime(getInitialSessionTime('weekly'));
             setBlocksInTray(getRandomBlocks(3, freshGrid, false, 0));
        } else if (gameMode === 'puzzle') {
             setUsePRNG(false);
             clearIsolatedSession(localStorage, gameMode, gridSize);
             // The game picks the puzzle (no picker): the first unsolved one
             const pDef = createPuzzleDefinition(setPuzzleStage(pickNextPuzzle()), gridSize);
             setPuzzleDef(pDef);
             setGrid(pDef.initialGrid.map(r => [...r]));
             setBlocksInTray(pDef.tray.map(b => ({ ...b, grid: b.grid.map(r => [...r]) })));
             setPuzzleMovesLeft(pDef.moveLimit);
             setPuzzleStatus('in_progress');
             setScore(0);
             setComboCount(0);
             setTurnsPlayed(0);
             setMomentum(0);
             setPressure(0);
             setMultiplier({ active: false, duration: 0 });
             setSessionTime(0);
        } else {
             setUsePRNG(false);
             // A replay asked for on the Campaign map starts that stage fresh (a saved stage ends)
             const replayStage = gameMode === 'level' || gameMode === 'campaign' ? takeCampaignReplay() : null;
             if (replayStage) clearIsolatedSession(localStorage, gameMode, gridSize);
             const restored = replayStage ? null : loadIsolatedSession(localStorage, gameMode, gridSize);
             if (restored) {
                 setGrid(restored.grid);
                 setScore(restored.score);
                 milestoneRef.current = Math.floor(restored.score / CLASSIC_MILESTONE); // no Milestone for points from before the save
                 setBlocksInTray(restored.blocksInTray);
                 setComboCount(restored.comboCount);
                 setTurnsPlayed(restored.turnsPlayed);
                 setMomentum(restored.momentum);
                 setPressure(restored.pressure);
                 setMultiplier(restored.multiplier);
                 setStats(restored.stats);
                 setSessionTime(restored.sessionTime);
                 if (gameMode === 'level' || gameMode === 'campaign') {
                     // A saved game resumes the stage it belongs to (older saves carry none)
                     const stage = setCampaignStage(restored.campaignStage ?? getCampaignStage());
                     const restoredCfg = createCampaignStageConfig(stage, gridSize, { easier: restored.campaignEasier === true });
                     setCampaignConfig(restoredCfg);
                     setVineMoves(restored.vineMoves ?? 0);
                     setMovesBack(restored.movesBack ?? 0);
                     setPowerUpMoves(restored.powerUpMoves ?? 0);
                     // Older saves have no count: start from what the board shows as broken
                     setObstaclesBroken(restored.obstaclesBroken
                         ?? (restoredCfg.goal.kind === 'obstacles' ? Math.max(0, restoredCfg.goal.target - countObstacles(restored.grid)) : 0));
                 }
                 setHeldBlock(restored.heldBlock ?? null);
                 setHoldUsedThisTurn(restored.holdUsedThisTurn === true);
                 if (restored.overdrive) setOverdrive(restored.overdrive);
                 setFreezeTimeRemaining(restored.freezeTimeRemaining ?? 0);
                 setContinuesUsed(restored.continuesUsed ?? 0);
                 if (gameMode === 'event') {
                     const step = typeof restored.neonStep === 'number' ? restored.neonStep : 0;
                     setNeonStep(step);
                     setNeonZones(generateNeonTargetZones(gridSize, step));
                 }
             } else {
                 let freshGrid = createEmptyGrid(gridSize);
                 if (gameMode === 'level' || gameMode === 'campaign') {
                     // The game picks the stage (no picker): the first one not cleared yet
                     const cfg = campaignConfigToPlay(setCampaignStage(replayStage ?? pickNextCampaignStage()), gridSize);
                     setCampaignConfig(cfg);
                     // Say what makes this stage different, as it starts: its twist, or a new world
                     if (replayStage) {
                         // A cleared stage picked on the map: no "new world", just say it is a replay
                         setStageIntro({ title: `Replay: stage ${cfg.stage}`, text: `${describeCampaignGoal(cfg)}.${getCampaignStars(cfg.stage) < 3 ? ' Try for more stars.' : ''}` });
                         window.setTimeout(() => setStageIntro(null), 2600);
                         setSrAnnouncement(`Replay, stage ${cfg.stage}. ${describeCampaignGoal(cfg)}.`);
                     } else if (cfg.isBoss) audio.announceNext('Boss stage. Good luck.');
                     else if (cfg.worldStage === 1 && cfg.world > 1) {
                         audio.announceNext('New world!');
                         setStageIntro({ title: `New world: ${cfg.worldName}`, text: `Stage ${cfg.stage}. ${describeCampaignGoal(cfg)}.` });
                         window.setTimeout(() => setStageIntro(null), 2600);
                         setSrAnnouncement(`New world, ${cfg.worldName}. Stage ${cfg.stage}.`);
                     }
                     if (cfg.twist !== 'plain' && !replayStage) {
                         const tw = CAMPAIGN_TWISTS[cfg.twist];
                         setStageIntro({ title: `Stage ${cfg.stage} · ${tw.label}`, text: tw.text });
                         window.setTimeout(() => setStageIntro(null), 2600);
                         setSrAnnouncement(`Stage ${cfg.stage}, ${tw.label}. ${tw.text}`);
                     }
                     setVineMoves(0); setMovesBack(0); setPowerUpMoves(0); setObstaclesBroken(0);
                     freshGrid = cfg.initialGrid.map(r => [...r]);
                 }
                 if (gameMode === 'event') {
                     setNeonStep(0);
                     setNeonZones(generateNeonTargetZones(gridSize, 0));
                     setMatchEventTokens(0);
                 }
                 setGrid(freshGrid);
                 setScore(0);
                 setComboCount(0);
                 setTurnsPlayed(0);
                 setMomentum(doesModeDrainMomentumFatal(gameMode) ? 100 : 0);
                 setPressure(0);
                 setMultiplier({ active: false, duration: 0 });
                 setSessionTime(getInitialSessionTime(gameMode));
                 startGentleDeals(gameMode, getLifetimeStats().gamesPlayed);
                 setBlocksInTray(getRandomBlocks(3, freshGrid, gameMode === 'endless' || gameMode === 'zen', 0));
             }
        }
        
        setSessionStartTime(Date.now());
        return () => {
            clearGameplayTimeouts();
            audio.clearPendingSfx();
            audio.stopMusic();
            audio.setCalm(false);
        };
    }, [gridSize, gameMode]);

    // Classic: a Milestone moment every 500 points. It waits for the move's own popups (a board
    // clear poster would sit under it), and a resumed game does not repeat milestones already passed.
    const milestoneRef = useRef(0);
    const prevScoreRef = useRef(0);
    const textsRef = useRef(floatingTexts);
    textsRef.current = floatingTexts;
    useEffect(() => {
        if (gameMode !== 'classic') return;
        const reached = Math.floor(score / CLASSIC_MILESTONE);
        const prev = prevScoreRef.current;
        prevScoreRef.current = score;
        if (score === 0) { milestoneRef.current = 0; return; }
        if (prev === 0) { milestoneRef.current = reached; return; } // a saved game just loaded
        if (reached > milestoneRef.current) {
            milestoneRef.current = reached;
            const showing = textsRef.current;
            const wait = showing.some(t => t.poster) ? MILESTONE_AFTER_POSTER_MS : showing.length > 0 ? MILESTONE_AFTER_POPUP_MS : 0;
            const points = (reached * CLASSIC_MILESTONE).toLocaleString();
            scheduleGameplayTimeout(() => {
                audio.playReward();
                audio.announceNext('Milestone!');
                setSrAnnouncement(`Milestone: ${points} points`);
                setFloatingTexts(list => [...list, { id: Date.now() + 51, text: `Milestone\n${points}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 60, color: 'text-ink', poster: true }]);
            }, wait);
        }
    }, [score, gameMode]);

    // Sync Best Score using EconomyManager (F-09) with accurate once-per-run celebration
    useEffect(() => {
        if (score > bestScore && score > 0) {
            // The moment the best is passed (not in Zen, which keeps the score out of sight)
            if (startingBestRef.current > 0 && !celebratedNewBestRef.current && gameMode !== 'zen') {
                celebratedNewBestRef.current = true;
                audio.playReward();
                audio.announceNext('New best score!');
                setSrAnnouncement(`New personal best score: ${score.toLocaleString()}`);
                setFloatingTexts(prev => [
                    ...prev,
                    {
                        id: Date.now() + 1,
                        text: "New best score",
                        x: window.innerWidth / 2,
                        y: 110,
                        color: "text-ink font-black text-xl"
                    }
                ]);
            }
            setBestScore(score);
            updateModeBestScore(gameMode, gridSize, score);
            setStats(prev => ({ ...prev, isNewBest: true }));
        }
    }, [score, bestScore, gridSize, gameMode]);

    // The finger or mouse that picked the piece up; null for a keyboard pick-up or no drag (see pointerGate)
    const activePointerIdRef = useRef<number | null>(null);
    const captureElRef = useRef<HTMLElement | null>(null);
    useEffect(() => {
        if (!draggingBlock) activePointerIdRef.current = null;
    }, [draggingBlock]);
    // Pausing (app sent to the background, Back, Esc) or game over drops the drag listeners, so the
    // finger's lift is never seen. Put a touch or mouse drag back in the tray, as losing focus does,
    // so the next touch on the tray is not ignored as a second finger.
    useEffect(() => {
        if ((isPaused || isGameOver) && activePointerIdRef.current !== null) {
            activePointerIdRef.current = null;
            setDraggingBlock(null);
            setHoverCell(null);
            setHoverPreviewPoints(null);
            setPotentialClears({ rows: [], cols: [] });
        }
    }, [isPaused, isGameOver]);

    useEffect(() => {
        if (!draggingBlock || isPaused || isGameOver) return;

        let rafId = 0;

        const handlePointerMove = (e: PointerEvent) => {
            if (!isDragPointer(e, activePointerIdRef.current)) return;
            dragPosRef.current = { x: e.clientX, y: e.clientY };
            if (!rafId) {
                rafId = requestAnimationFrame(() => {
                    rafId = 0;
                    if (dragCloneRef.current) {
                        dragCloneRef.current.style.left = `${dragPosRef.current.x}px`;
                        dragCloneRef.current.style.top = `${dragPosRef.current.y}px`;
                    }
                });
            }

            // Calculate hover grid cell using cached rect to avoid forced synchronous layout on every pixel
            const geom = boardGeomRef.current || (boardGeomRef.current = measureBoardGeom(gridRef.current, gridSize));
            if (geom && geom.pitch > 0) {
                const cellSize = geom.pitch;

                // The piece floats above the finger (dragLift); the same numbers place the floating
                // piece on screen, so its squares sit exactly over the squares it will fill.
                const offsetX = e.clientX - geom.left - (cellSize * draggingBlock.block.grid[0].length) / 2;
                const offsetY = e.clientY - geom.top - (cellSize * draggingBlock.block.grid.length) - dragLift(settings.dragSens);

                const exactColFloat = offsetX / cellSize;
                const exactRowFloat = offsetY / cellSize;

                // 1-cell Magnetic Snap assist (disabled in Hardcore when ghost preview is hidden)
                const allowPreview = canShowGhostPreview(gameMode);
                const snapped = findMagneticSnapCell(grid, draggingBlock.block, exactRowFloat, exactColFloat, allowPreview);
                const row = snapped.row;
                const col = snapped.col;

                // Avoid recalculating potential line clears or re-rendering React when hovered cell has not changed
                if (hoverCell && hoverCell.row === row && hoverCell.col === col) {
                    return;
                }

                setHoverCell({ row, col });

                // Check clears & compute live projected score preview (Hardcore hides previews)
                if (allowPreview) {
                    const clears = getPotentialClears(grid, draggingBlock.block, row, col);
                    setPotentialClears(clears);
                    if (canPlaceBlock(grid, draggingBlock.block, row, col)) {
                        // Same scoring as the real placement, so the chip shows exactly what the move scores
                        const preview = evaluatePlacementMove({
                            grid,
                            block: draggingBlock.block,
                            row,
                            col,
                            gridSize,
                            gameMode,
                            comboCount,
                            turnsPlayed,
                            momentum,
                            pressure,
                            sessionTime: gameMode === 'daily' ? 0 : sessionTime,
                            multiplier,
                            dnaMutation: gameMode === 'dna' ? dnaMutation : null,
                            neonZones: gameMode === 'event' ? neonZones : undefined,
                        });
                        const od = advanceOverdriveState(overdrive, preview.linesCleared, preview.newCombo, gameMode);
                        const est = preview.pointsEarned + (od.bonusMultiplier > 1 ? Math.round(preview.pointsEarned * (od.bonusMultiplier - 1)) : 0);
                        setHoverPreviewPoints(est);
                    } else {
                        setHoverPreviewPoints(null);
                    }
                } else {
                    setPotentialClears({ rows: [], cols: [] });
                    setHoverPreviewPoints(null);
                }
            }
        };

        const endPointerDrag = () => {
            activePointerIdRef.current = null;
            setDraggingBlock(null);
            setHoverCell(null);
            setHoverPreviewPoints(null);
            setKbCursor(null);
            setPotentialClears({ rows: [], cols: [] });
        };

        const handlePointerCancel = (e?: Event) => {
            if (e && e.type === 'pointercancel' && !isDragPointer(e as PointerEvent, activePointerIdRef.current)) return;
            endPointerDrag();
        };

        const handleLostCapture = (e: PointerEvent) => {
            if (shouldCancelOnLostCapture(e, activePointerIdRef.current, e.target === captureElRef.current)) endPointerDrag();
        };

        const handlePointerUp = (e: PointerEvent) => {
            if (!isDragPointer(e, activePointerIdRef.current)) return; // another finger lifted
            activePointerIdRef.current = null;
            const isClearingNow = clearingLines.rows.length > 0 || clearingLines.cols.length > 0;
            if (isGameOver || isPaused || isClearingNow || campaignWon || (gameMode === 'puzzle' && puzzleStatus !== 'in_progress') || (isCountdownMode(gameMode) && sessionTime <= 0)) {
                setDraggingBlock(null);
                setHoverCell(null);
                setHoverPreviewPoints(null);
                setPotentialClears({ rows: [], cols: [] });
                return;
            }
            if (hoverCell && draggingBlock) {
                if (canPlaceBlock(grid, draggingBlock.block, hoverCell.row, hoverCell.col)) {
                    // Capture Undo Snapshot BEFORE committing the move (F-08)
                    setHistory(
                        createUndoSnapshot({
                            grid,
                            tray: blocksInTray,
                            score,
                            comboCount,
                            turnsPlayed,
                            momentum,
                            pressure,
                            multiplier,
                            dailyReplay,
                            stats,
                            freezeTimeRemaining,
                            puzzleMovesLeft,
                            eventTokensThisMatch: matchEventTokens,
                            coinsBalance: getCoins(),
                            eventTokensBalance: getEventTokens(),
                            neonStep,
                            neonZones,
                            vineMoves,
                            movesBack,
                            powerUpMoves,
                            obstaclesBroken,
                            heldBlock,
                            holdUsedThisTurn,
                        })
                    );

                    const id = Date.now();
                    let popText = "";
                    let popColor = "text-ink";

                    // Evaluate deterministic placement move (shared with ReplayValidator - F-01 + Phase 2 Modes)
                    const evalResult = evaluatePlacementMove({
                        grid,
                        block: draggingBlock.block,
                        row: hoverCell.row,
                        col: hoverCell.col,
                        gridSize,
                        gameMode,
                        comboCount,
                        turnsPlayed,
                        momentum,
                        pressure,
                        sessionTime: gameMode === 'daily' ? 0 : sessionTime,
                        multiplier,
                        dnaMutation: gameMode === 'dna' ? dnaMutation : null,
                        neonZones: gameMode === 'event' ? neonZones : undefined,
                    });

                    const {
                        placedGrid: newGrid,
                        finalGrid: clearedGrid,
                        clearedRows,
                        clearedCols,
                        linesCleared,
                        isCross,
                        isMega,
                        isPerfect,
                        isRisk,
                        virusesCleared,
                        clearedNeonZoneCells,
                        eventTokensEarned,
                        pressureReduction,
                        pointsEarned,
                        newCombo,
                        newMomentum,
                        newPressure,
                        newTurnsPlayed,
                        newMultiplier,
                        awardedCoins,
                        precisionBonus,
                    } = evalResult;
                    // Campaign: bombs lose a move (and burst at 0) and vines may grow once the lines clear
                    const finalGrid = gameMode === 'level' || gameMode === 'campaign'
                        ? tickObstacles(grid, clearedGrid, stats.blocksPlaced + 1)
                        : clearedGrid;

                    // Record for daily mode
                    if (gameMode === 'daily') {
                        markDailyTryStarted(dailyRunRef.current.seed);
                        setDailyReplay(prev => [...prev, {
                            type: 'place',
                            r: hoverCell.row, 
                            c: hoverCell.col, 
                            blockId: draggingBlock.block.id,
                            slotIndex: draggingBlock.originalIndex,
                            timestamp: Date.now()
                        }]);
                    }

                    // Special Block Visuals & State
                    if (draggingBlock.block.type === 'bomb') {
                        setPotentialClears({ rows: [], cols: [] });
                        popText = "Boom";
                        popColor = "text-danger";
                        setBoardScale(1.1);
                        audio.playClear(4);
                        setGrid(finalGrid);
                        scheduleGameplayTimeout(() => setBoardScale(1), 300);
                    } else if (draggingBlock.block.type === 'gold') {
                        popText = "+500 COINS";
                        popColor = "text-ink font-extrabold text-2xl";
                        if (gameMode === 'survival') {
                            setPressure(newPressure);
                            popText = "Survive -30 pressure";
                            popColor = "text-ink font-extrabold text-2xl";
                        } else if (gameMode === 'classic') {
                            setMomentum(newMomentum);
                            popText = "ENERGY REFILL +30";
                            popColor = "text-ink font-extrabold text-2xl";
                        }
                        audio.playReward();
                        setBoardScale(1.02);
                        scheduleGameplayTimeout(() => setBoardScale(1), 150);
                    } else if (draggingBlock.block.type === 'multiplier') {
                        popText = "Multi 2x";
                        popColor = "text-ink font-extrabold text-2xl";
                        audio.playReward();
                        setBoardScale(1.02);
                        scheduleGameplayTimeout(() => setBoardScale(1), 150);
                    } else {
                        // Standard Place
                        setIsBoardPulsing(true);
                        scheduleGameplayTimeout(() => setIsBoardPulsing(false), 110);

                        // Shake only for big moments (2+ lines), never with reduced motion or battery saver
                        if (linesCleared >= 2 && !settings.reduceMotion && !settings.batterySaver) {
                            setShakeIntensity(Math.min(linesCleared - 1, 3) * 0.75);
                            scheduleGameplayTimeout(() => setShakeIntensity(0), 220);
                        }

                        const newlyPlaced: {r: number, c: number}[] = [];
                        for (let r = 0; r < draggingBlock.block.grid.length; r++) {
                            for (let c = 0; c < draggingBlock.block.grid[r].length; c++) {
                                if (draggingBlock.block.grid[r][c] !== 0) {
                                    newlyPlaced.push({ r: hoverCell.row + r, c: hoverCell.col + c });
                                }
                            }
                        }
                        setLastPlaced(newlyPlaced);
                        scheduleGameplayTimeout(() => setLastPlaced([]), 400);

                        if (linesCleared > 0) {
                            setClearingLines({ rows: clearedRows, cols: clearedCols });
                            setComboCount(newCombo);

                            if (newCombo > 1) {
                                setIsScoreGlowing(true);
                                scheduleGameplayTimeout(() => setIsScoreGlowing(false), 450);
                            }

                            setLastClearData({ rows: clearedRows, cols: clearedCols });
                            scheduleGameplayTimeout(() => setLastClearData({ rows: [], cols: [] }), 280);

                            setStats(prev => ({
                                ...prev,
                                linesCleared: prev.linesCleared + linesCleared,
                                maxCombo: Math.max(prev.maxCombo, newCombo),
                                megaClears: prev.megaClears + (isMega ? 1 : 0),
                                blocksPlaced: prev.blocksPlaced + 1
                            }));

                            if (awardedCoins > 0) {
                                const bonusCoins =
                                    (powerUpCounts['pass_coins'] ?? 0) > 0
                                        ? Math.ceil(awardedCoins * 1.05)
                                        : awardedCoins;
                                addCoins(bonusCoins);
                            }

                            setLastActionTime(Date.now());
                            setMomentum(newMomentum);

                            if (gameMode === 'survival') {
                                if (virusesCleared > 0) {
                                    setFloatingTexts(ft => [...ft, { id: Date.now() + 5, text: `Virus cleared ×${virusesCleared}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-ink font-bold" }]);
                                }
                                setPressure(newPressure);
                                if (pressureReduction > 0) {
                                    setFloatingTexts(prev => [...prev, { id: Date.now() + 2, text: `Pressure −${pressureReduction}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 50, color: "text-ink font-bold" }]);
                                }
                            }

                            setTurnsPlayed(newTurnsPlayed);

                            if (isMega || isPerfect) {
                                setBoardScale(1.1);
                                audio.playClear(linesCleared);
                                scheduleGameplayTimeout(() => setBoardScale(1), 300);
                            } else {
                                setBoardScale(1.05); 
                                audio.playClear(linesCleared);
                                scheduleGameplayTimeout(() => setBoardScale(1), 150);
                            }

                            if (newCombo > 1) {
                                scheduleGameplayTimeout(() => audio.playCombo(newCombo), 300);
                                audio.setIntensity(newCombo);
                            } else {
                                audio.setIntensity(0);
                            }

                            let msg = "Clear";
                            let clr = "text-ink";
                            let voiceMsg = "";

                            if (linesCleared === 1) { voiceMsg = "Good move!"; }
                            if (linesCleared === 2) { msg = "Double clear"; clr = "text-ink"; voiceMsg = "Great!"; }
                            else if (linesCleared === 3) { msg = "Triple clear"; clr = "text-ink"; voiceMsg = "Excellent!"; }
                            else if (linesCleared >= 4) { msg = "Mega clear"; clr = "text-ink"; voiceMsg = "Brilliant!"; }
                            
                            if (isCross) { 
                                msg = "Cross " + msg.toLowerCase();
                                voiceMsg = "Awesome cross!";
                            }
                            if (newCombo > 1) { 
                                msg = `Combo ×${newCombo}\n` + msg;
                                clr = "text-ink";
                                if (newCombo > 3) voiceMsg = "Unbelievable combo!";
                                else voiceMsg = "Nice combo!";
                            }
                            msg += `\n+${pointsEarned}`;
                            if (multiplier.active) msg += "\nScore ×2";
                            if (isPerfect) {
                                msg = "Board clear\n" + msg;
                                clr = "text-ink font-extrabold";
                                voiceMsg = "Perfect!";
                            }
                            if (isRisk) {
                                msg += "\nComeback bonus";
                                clr = "text-ink";
                                voiceMsg += " Nice comeback!";
                            }
                            if (precisionBonus > 0 && !isPerfect) {
                                msg += "\nBig piece bonus";
                            }
                            if (momentum >= 80) {
                                msg += "\nMomentum bonus";
                                clr = "text-ink";
                            }
                            if (awardedCoins > 0) {
                                msg += `\n+${awardedCoins} coins`;
                            }
                            // Blitz time bonus: +2 seconds for 2 lines or more, +3 for a cross
                            const timeBonus = gameMode === 'time_attack' ? (isCross ? BLITZ_CROSS_BONUS : linesCleared >= 2 ? BLITZ_DOUBLE_BONUS : 0) : 0;
                            if (timeBonus > 0) {
                                setSessionTime(t => t + timeBonus);
                                msg += `\n+${timeBonus} seconds`;
                                voiceMsg += ' Time bonus!';
                            }

                            if (voiceMsg) {
                                audio.announce(voiceMsg); // spoken only; the chip shows the plain result
                            }

                            popText = msg;
                            popColor = clr;
                            
                            setGrid(newGrid);
                            scheduleGameplayTimeout(() => {
                                setGrid(finalGrid);
                                setClearingLines({ rows: [], cols: [] });
                            }, 220);
                        } else {
                            setComboCount(0);
                            setGrid(finalGrid);
                            setLastActionTime(Date.now());
                            setMomentum(newMomentum);
                            setTurnsPlayed(newTurnsPlayed);
                            setStats(prev => ({ ...prev, blocksPlaced: prev.blocksPlaced + 1 }));
                            
                            if (gameMode !== 'zen') {
                                popText = "+" + pointsEarned;
                                if (precisionBonus > 0) popText += "\nBig piece";
                                if (momentum >= 80) {
                                    popText += "\nPower meter";
                                    popColor = "text-ink";
                                } else {
                                    popColor = "text-ink";
                                }
                            } else {
                                popText = "";
                            }
                            
                            audio.playPlace();
                            setBoardScale(1.01);
                            scheduleGameplayTimeout(() => setBoardScale(1), 100);
                        }
                    }
                    
                    setMultiplier(newMultiplier);
                    setHoldUsedThisTurn(false);
                    setHoverPreviewPoints(null);

                    // Advance Power meter gauge & apply 1.5x surge in non-competitive modes
                    const odResult = advanceOverdriveState(overdrive, linesCleared, newCombo, gameMode);
                    setOverdrive(odResult.next);
                    const overdriveExtraPoints =
                        odResult.bonusMultiplier > 1
                            ? Math.round(pointsEarned * (odResult.bonusMultiplier - 1))
                            : 0;
                    const totalMovePoints = pointsEarned + overdriveExtraPoints;

                    if (odResult.justActivated) {
                        audio.playReward();
                        if (gameMode !== 'zen') audio.announceNext('Power meter full!');
                        setSrAnnouncement(
                            overdriveBoostAllowed
                                ? 'Power meter full. Score ×1.5 for the next 3 moves.'
                                : 'Power meter full.'
                        );
                        setFloatingTexts(prev => [
                            ...prev,
                            {
                                id: Date.now() + 77,
                                text: overdriveBoostAllowed ? 'Power ×1.5' : 'Power meter full',
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 120,
                                color: 'text-ink font-black text-2xl sm:text-3xl',
                            },
                        ]);
                    }

                    // Apply Score
                    const updatedTotalScore = score + totalMovePoints;
                    setScore(updatedTotalScore);

                    // Neon Clash Event Token & Zone Rotation
                    if (gameMode === 'event' && clearedNeonZoneCells > 0) {
                        const remainingCap = Math.max(0, MAX_EVENT_TOKENS_PER_MATCH - matchEventTokens);
                        const tokensToGrant = Math.min(remainingCap, eventTokensEarned);
                        if (tokensToGrant > 0) {
                            addEventTokens(tokensToGrant);
                            setMatchEventTokens(prev => prev + tokensToGrant);
                        }
                        const nextStep = neonStep + 1;
                        setNeonStep(nextStep);
                        setNeonZones(generateNeonTargetZones(gridSize, nextStep));
                        setFloatingTexts(prev => [...prev, {
                            id: Date.now() + 9,
                            text: `+${tokensToGrant} tokens`,
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2 - 90,
                            color: "text-ink font-black text-base"
                        }]);
                    }

                    // Campaign obstacle clear callout & stage win check
                    if (gameMode === 'level' || gameMode === 'campaign') {
                        // Breaks compare the board before the bombs tick ("+12" a square; a bomb piece scores 8)
                        const broken = burstObstacles(grid, clearedGrid, draggingBlock.block.type === 'bomb' ? BOMB_PIECE_OBSTACLE_POINTS : OBSTACLE_POINTS);
                        checkCampaignAfterMove({
                            score: updatedTotalScore,
                            lines: stats.linesCleared + linesCleared,
                            bestCombo: Math.max(stats.maxCombo, newCombo),
                            grid: finalGrid,
                            obstaclesBroken: obstaclesBroken + countObstaclesCleared(grid, clearedGrid),
                        }, campaignMovesUsed(stats.blocksPlaced + 1, movesBack + movesBackFor(broken), powerUpMoves));
                    }

                    // Add floating text
                    if (settings.comboPopups && popText) {
                        const dropX = dragPosRef.current.x || dragPos.x;
                        const dropY = dragPosRef.current.y || dragPos.y;
                        // A full board clear is the one in-play signboard moment (set where msg is built above)
                        const poster = popText.startsWith('Board clear');
                        setFloatingTexts(prev => [...prev, poster
                            ? { id, text: popText, x: window.innerWidth / 2, y: window.innerHeight / 2, color: popColor, poster }
                            : { id, text: popText, x: dropX, y: dropY, color: popColor }]);
                        setTimeout(() => setFloatingTexts(prev => prev.filter(t => t.id !== id)), poster ? 1350 : POPUP_SECONDS * 1000 + 50);
                    }

                    // Remove from tray
                    const newTray = [...blocksInTray];
                    newTray[draggingBlock.originalIndex] = null;
                    setBlocksInTray(newTray);

                    // Puzzle Lab objective evaluation (fixed 3-move budget, never refills random blocks)
                    if (gameMode === 'puzzle') {
                        const nextMovesLeft = Math.max(0, puzzleMovesLeft - 1);
                        const totalPuzzleLines = stats.linesCleared + linesCleared;
                        setPuzzleMovesLeft(nextMovesLeft);
                        const outcome = evaluatePuzzleOutcome(
                            finalGrid,
                            newTray,
                            nextMovesLeft,
                            totalPuzzleLines,
                            puzzleDef.targetLines
                        );
                        setPuzzleStatus(outcome);
                        if (outcome === 'solved') {
                            const res = completePuzzleStage(puzzleDef.stage, 120);
                            if (res.firstSolve) addXp(180);
                            audio.playReward();
                            audio.announceNext('Puzzle solved!');
                            setFloatingTexts(prev => [...prev, {
                                id: Date.now() + 15,
                                text: res.firstSolve ? `Puzzle solved +${res.coinsAwarded} coins` : `Puzzle solved`,
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 40,
                                color: "text-ink font-black text-2xl"
                            }]);
                            scheduleGameplayTimeout(() => {
                                audio.stopMusic();
                                setIsGameOver(true);
                            }, 350);
                        } else if (outcome === 'failed') {
                            scheduleGameplayTimeout(() => {
                                audio.stopMusic();
                                audio.playGameOver('Try again.');
                                setIsGameOver(true);
                            }, 350);
                        }
                    } else if (newTray.every(b => b === null)) {
                        // Refill tray quickly using updated finalGrid and newMomentum
                        audio.playReward();
                        const nextTray = getRandomBlocks(3, finalGrid, (gameMode === 'endless' || gameMode === 'zen'), newMomentum);
                        scheduleGameplayTimeout(() => setBlocksInTray(nextTray), 90);
                    }
                    if (linesCleared > 0) {
                        setSrAnnouncement(
                            `Cleared ${linesCleared} ${linesCleared === 1 ? 'line' : 'lines'}${newCombo > 1 ? `, combo ${newCombo}x` : ''}. Score ${updatedTotalScore}.`
                        );
                    } else {
                        setSrAnnouncement(`Placed piece at row ${hoverCell.row + 1}, column ${hoverCell.col + 1}. Score ${updatedTotalScore}.`);
                    }
                } else {
                   // Invalid placement shake
                   audio.playInvalid();
                   setSrAnnouncement('Invalid placement.');
                }
            } else {
                // Cancelled placement
                audio.playTap(); 
            }

            setDraggingBlock(null);
            setHoverCell(null);
            setHoverPreviewPoints(null);
            setPotentialClears({ rows: [], cols: [] });
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
        window.addEventListener('pointercancel', handlePointerCancel);
        window.addEventListener('blur', handlePointerCancel);
        window.addEventListener('lostpointercapture', handleLostCapture);

        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerCancel);
            window.removeEventListener('blur', handlePointerCancel);
            window.removeEventListener('lostpointercapture', handleLostCapture);
        };
    }, [draggingBlock, grid, hoverCell, momentum, comboCount, turnsPlayed, multiplier, gameMode, sessionTime, dnaMutation, neonZones, neonStep, matchEventTokens, campaignConfig, campaignWon, puzzleDef, puzzleMovesLeft, stats, score, blocksInTray, dailyReplay, overdrive, overdriveBoostAllowed]);

    // Check Game Over condition & Almost Full logic
    useEffect(() => {
        // Tension logic (almost full lines)
        const ar: number[] = [];
        const ac: number[] = [];
        for(let r=0; r<gridSize; r++) {
            if(grid[r].filter(c => c === 0).length === 1) ar.push(r);
        }
        for(let c=0; c<gridSize; c++) {
            let empty = 0;
            for(let r=0; r<gridSize; r++) if(grid[r][c] === 0) empty++;
            if(empty === 1) ac.push(c);
        }
        const tensionLevel = Math.max(ar.length + ac.length, Math.floor(pressure / 20));
        setAlmostFullLines({ rows: ar, cols: ac });
        
        if (gameMode !== 'zen') {
            if (tensionLevel >= 2) {
                audio.setIntensity(Math.min(5, tensionLevel)); 
            } else if (comboCount <= 1) {
                audio.setIntensity(0);
            }
        } else {
            audio.setIntensity(0);
        }

        // Game Over logic (Puzzle Lab is evaluated explicitly via evaluatePuzzleOutcome)
        if (gameMode === 'puzzle') return;
        if (campaignWon) return;
        if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
        if (blocksInTray.length === 0 || draggingBlock) return;
        const validBlocks = blocksInTray.filter(b => b !== null);
        if (validBlocks.length === 0) return;

        // A held piece that fits counts as a move while this turn's swap is still free
        const canMove = hasAnyMoveLeft(grid, blocksInTray, {
            heldBlock,
            canSwap: holdAllowed && !holdUsedThisTurn,
        });

        if (!canMove && !isGameOver) {
            if (gameMode === 'zen') {
                // Zen: a calm wipe (the board fades out and back) instead of a sudden reset
                if (zenWipe) return;
                audio.playClear(1);
                setZenWipe(true);
                scheduleGameplayTimeout(() => {
                    setGrid(createEmptyGrid(gridSize));
                    setBlocksInTray(getRandomBlocks(3, createEmptyGrid(gridSize), true, 0));
                    setAlmostFullLines({ rows: [], cols: [] });
                    setSrAnnouncement('A fresh board.');
                }, 420);
                scheduleGameplayTimeout(() => setZenWipe(false), 900);
                audio.setIntensity(0);
                return;
            }

            // Phoenix Save ('phoenix') Auto-Trigger: validate rescue before consuming charge
            if (
                arePowerUpsAllowedInMode(gameMode) &&
                (powerUpCounts['phoenix'] ?? 0) > 0 &&
                getPowerUpCount('phoenix') > 0
            ) {
                const phoenixRes = executePowerUpAction({
                    powerUpId: 'phoenix',
                    grid,
                    tray: blocksInTray,
                    score,
                    comboCount,
                    momentum,
                    pressure,
                    multiplier,
                    freezeTimeRemaining,
                    gameMode,
                });
                if (phoenixRes.valid && consumePowerUpCounted('phoenix', 1)) {
                    setHistory(
                        createUndoSnapshot({
                            grid,
                            tray: blocksInTray,
                            score,
                            comboCount,
                            turnsPlayed,
                            momentum,
                            pressure,
                            multiplier,
                            dailyReplay,
                            stats,
                            freezeTimeRemaining,
                            puzzleMovesLeft,
                            eventTokensThisMatch: matchEventTokens,
                            coinsBalance: getCoins(),
                            eventTokensBalance: getEventTokens(),
                            neonStep,
                            neonZones,
                            vineMoves,
                            movesBack,
                            powerUpMoves,
                            obstaclesBroken,
                            heldBlock,
                            holdUsedThisTurn,
                        })
                    );
                    if (gameMode === 'daily') {
                        setDailyReplay(prev => [
                            ...prev,
                            {
                                type: 'phoenix',
                                r: 0,
                                c: 0,
                                blockId: 'phoenix',
                                timestamp: Date.now(),
                                scoreDelta: phoenixRes.scoreDelta,
                            },
                        ]);
                    }
                    audio.playReward();
                    setGrid(phoenixRes.grid);
                    setBlocksInTray(phoenixRes.tray);
                    setScore(s => s + phoenixRes.scoreDelta);
                    setMomentum(phoenixRes.momentum);
                    setPressure(phoenixRes.pressure);
                    setSrAnnouncement('Phoenix used: the middle of the board was cleared.');
                    setFloatingTexts(prev => [
                        ...prev,
                        {
                            id: Date.now(),
                            text: 'Phoenix save auto-revived',
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2,
                            color: 'text-ink font-black text-2xl',
                        },
                    ]);
                    return;
                }
            }

            // GAME OVER
            audio.stopMusic();
            audio.playGameOver(); // Sad sound and heavy vibration
            setIsGameOver(true);
            
            if (gameMode === 'daily') {
                const { seed, dealVersion } = dailyRunRef.current;
                const outcome = validateDailyReplayDetailed(seed, dailyReplay, score, gridSize, 'daily', undefined, dealVersion);
                // Every write is guarded: a full or blocked store must not stop the game-over screen
                safeSetItem('nx_daily_played_' + seed, score.toString());

                if (outcome.valid) {
                    safeSetItem('nx_daily_replay_' + seed, JSON.stringify(packDailyReplay(dailyReplay, dealVersion)));
                    let currentLB: any[] = safeGetJson<unknown>('nx_daily_leaderboard_' + seed, []) as any[];
                    if (!Array.isArray(currentLB)) currentLB = [];
                    currentLB = currentLB.filter((p: any) => p && p.id !== 'me');
                    currentLB.push({
                        id: 'me',
                        name: safeGetItem('nx_opt_username') || 'You',
                        score: score,
                        isMe: true
                    });
                    safeSetItem('nx_daily_leaderboard_' + seed, JSON.stringify(currentLB));
                } else {
                    console.warn("Daily replay verification mismatch:", outcome.reason);
                    // Preserve legitimate player's score on screen; completion is recorded above
                    setFloatingTexts(prev => [...prev, {
                        id: Date.now(),
                        text: "Replay sync notice",
                        x: window.innerWidth / 2,
                        y: 120,
                        color: "text-ink font-bold text-[13px]"
                    }]);
                }
            }
            
            // Economy rewards via EconomyManager (Wealth Charm 'pass_coins' adds +5% coin bonus, idempotent per match)
            // Paid as a top-up, so score made after a revive is paid when the run ends again
            const reward = matchRewardTopUp(score, matchRewardsPaidRef.current, {
                baseBonus: 10,
                coinBoost: (powerUpCounts['pass_coins'] ?? 0) > 0 || getPowerUpCount('pass_coins') > 0,
                pointScale: POINT_SCALE,
            });
            matchRewardsPaidRef.current = reward.paid;
            if (reward.xp > 0) addXp(reward.xp);
            if (reward.coins > 0) addCoins(reward.coins);
        }
    }, [grid, blocksInTray, draggingBlock, gridSize, isGameOver, score, dailyReplay, gameMode, clearingLines, campaignWon, powerUpCounts, comboCount, momentum, pressure, multiplier, freezeTimeRemaining, heldBlock, holdUsedThisTurn, holdAllowed]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden && !isGameOver) {
                setIsPaused(true);
            }
        };
        
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [isGameOver]);

    // A gentle start never leaks into another game or mode
    useEffect(() => () => stopGentleDeals(), []);

    // Lifetime stats for the profile: recorded once when a game ends
    const recordedGameOverRef = useRef(false);
    useEffect(() => {
        if (!isGameOver) { recordedGameOverRef.current = false; return; }
        if (recordedGameOverRef.current) return;
        void noteGameFinished();
        recordedGameOverRef.current = true;
        recordFinishedGame({ linesCleared: stats.linesCleared, maxCombo: stats.maxCombo, seconds: sessionTime });
        recordDailyProgress({ linesCleared: stats.linesCleared, maxCombo: stats.maxCombo, powerUpsUsed: powerUpsUsedRef.current });
        powerUpsUsedRef.current = 0;
        addRecentGame({ mode: gameMode, gridSize, score, linesCleared: stats.linesCleared, maxCombo: stats.maxCombo, seconds: sessionTime, at: Date.now(), isNewBest: Boolean(stats.isNewBest) });
    }, [isGameOver]); // eslint-disable-line react-hooks/exhaustive-deps

    // Announce key game over / stage clear transitions for screen readers & manage dialog focus
    useEffect(() => {
        if (isGameOver) {
            if ((gameMode === 'level' || gameMode === 'campaign') && campaignWon) {
                setSrAnnouncement(`Stage ${campaignConfig.stage} cleared with score ${score}.`);
            } else if (gameMode === 'puzzle' && puzzleStatus === 'solved') {
                setSrAnnouncement(`Puzzle ${puzzleDef.stage} solved with score ${score}.`);
            } else {
                setSrAnnouncement(`Game over. Final score ${score}.`);
            }
            gameOverDialogRef.current?.focus();
        }
    }, [isGameOver, gameMode, campaignWon, campaignConfig.stage, puzzleStatus, puzzleDef.stage, score]);

    useEffect(() => {
        if (isPaused && !isGameOver) {
            pauseDialogRef.current?.focus();
        }
    }, [isPaused, isGameOver, showRestartConfirm]);

    // Keyboard navigation for board, tray slots (1-3), targeted power-ups, and pause (Escape)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (showHowTo || obstacleIntro) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
                return;
            }

            if (e.key === 'Escape') {
                if (activeTargetPowerUp) {
                    setActiveTargetPowerUp(null);
                    setKbCursor(null);
                    setSrAnnouncement('Cancelled power-up targeting.');
                    return;
                }
                if (draggingBlock) {
                    setDraggingBlock(null);
                    setHoverCell(null);
                    setKbCursor(null);
                    setPotentialClears({ rows: [], cols: [] });
                    setSrAnnouncement('Cancelled piece selection.');
                    return;
                }
                if (!isGameOver) {
                    if (showRestartConfirm) {
                        setShowRestartConfirm(false);
                    } else {
                        setIsPaused(prev => !prev);
                    }
                }
                return;
            }

            if (isPaused || isGameOver || campaignWon || (gameMode === 'puzzle' && puzzleStatus !== 'in_progress') || clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;

            // H key triggers Tactical Hold / Swap pocket
            if (e.key === 'h' || e.key === 'H') {
                e.preventDefault();
                handleHoldSwap();
                return;
            }

            // Number keys 1, 2, 3 select tray pieces for keyboard placement
            if (e.key === '1' || e.key === '2' || e.key === '3') {
                const idx = parseInt(e.key, 10) - 1;
                const block = blocksInTray[idx];
                if (!block) {
                    audio.playInvalid();
                    setSrAnnouncement(`Tray slot ${idx + 1} is empty.`);
                    return;
                }
                e.preventDefault();
                const startRow = kbCursor ? kbCursor.row : Math.floor((gridSize - block.grid.length) / 2);
                const startCol = kbCursor ? kbCursor.col : Math.floor((gridSize - block.grid[0].length) / 2);
                const clampedCursor = {
                    row: Math.max(0, Math.min(gridSize - 1, startRow)),
                    col: Math.max(0, Math.min(gridSize - 1, startCol)),
                };
                audio.playPickup();
                activePointerIdRef.current = null; // keyboard drag: no finger owns it
                setKbCursor(clampedCursor);
                setDraggingBlock({ block, originalIndex: idx });
                setHoverCell(clampedCursor);
                if (gridRef.current) {
                    const rect = gridRef.current.getBoundingClientRect();
                    setDragPos({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                }
                if (canShowGhostPreview(gameMode)) {
                    setPotentialClears(getPotentialClears(grid, block, clampedCursor.row, clampedCursor.col));
                } else {
                    setPotentialClears({ rows: [], cols: [] });
                }
                setSrAnnouncement(`Selected piece ${idx + 1}. Use arrow keys to position on board and Enter to place.`);
                return;
            }

            // Arrow keys move keyboard board cursor when a piece is selected or a targeted power-up is armed
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && (draggingBlock || activeTargetPowerUp)) {
                e.preventDefault();
                const cur = kbCursor || hoverCell || { row: Math.floor(gridSize / 2), col: Math.floor(gridSize / 2) };
                const dRow = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
                const dCol = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
                const next = {
                    row: Math.max(0, Math.min(gridSize - 1, cur.row + dRow)),
                    col: Math.max(0, Math.min(gridSize - 1, cur.col + dCol)),
                };
                setKbCursor(next);
                if (draggingBlock) {
                    setHoverCell(next);
                    if (canShowGhostPreview(gameMode)) {
                        setPotentialClears(getPotentialClears(grid, draggingBlock.block, next.row, next.col));
                    } else {
                        setPotentialClears({ rows: [], cols: [] });
                    }
                }
                return;
            }

            // Enter or Space commits placement or targeted power-up at kbCursor
            if ((e.key === 'Enter' || e.key === ' ') && (draggingBlock || activeTargetPowerUp)) {
                const activeEl = document.activeElement as HTMLElement | null;
                // Let native button focus work unless board cursor is active
                if (activeEl && activeEl.tagName === 'BUTTON' && !draggingBlock) {
                    return;
                }
                e.preventDefault();
                const targetPos = kbCursor || hoverCell || { row: Math.floor(gridSize / 2), col: Math.floor(gridSize / 2) };
                if (activeTargetPowerUp && gridRef.current) {
                    const cellEl = gridRef.current.querySelector(`[data-cell="${targetPos.row}-${targetPos.col}"]`) as HTMLElement | null;
                    if (cellEl) {
                        cellEl.click();
                        setKbCursor(null);
                    }
                    return;
                }
                if (draggingBlock) {
                    window.dispatchEvent(new PointerEvent('pointerup'));
                    setKbCursor(null);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showHowTo, obstacleIntro, activeTargetPowerUp, draggingBlock, isGameOver, isPaused, showRestartConfirm, blocksInTray, kbCursor, hoverCell, gridSize, gameMode, grid, heldBlock, holdUsedThisTurn, momentum]);
    
    // Blitz: the last 10 seconds tick (the clock is red), with "Ten seconds left!" at 0:10
    useEffect(() => {
        if (gameMode !== 'time_attack' || isGameOver || isPaused) return;
        if (sessionTime > 0 && sessionTime <= 10) audio.playClockTick(sessionTime <= 3);
        if (sessionTime === 10) audio.announce('Ten seconds left!');
    }, [sessionTime, gameMode, isGameOver, isPaused]);

    // Blitz 3:00 ('time_attack') and Weekly Tournament ('weekly') Countdown Expiry
    useEffect(() => {
        if (isCountdownMode(gameMode) && sessionTime === 0 && !isGameOver) {
            setIsGameOver(true);
            audio.stopMusic();
            audio.playGameOver(gameMode === 'time_attack' ? "Time's up!" : 'Game over.');
            if (gameMode === 'weekly') {
                safeSetItem('nx_weekly_played', score.toString());
            }
            // Paid as a top-up, so score made after a revive is paid when the run ends again
            const reward = matchRewardTopUp(score, matchRewardsPaidRef.current, {
                baseBonus: 15,
                coinBoost: (powerUpCounts['pass_coins'] ?? 0) > 0 || getPowerUpCount('pass_coins') > 0,
                pointScale: POINT_SCALE,
            });
            matchRewardsPaidRef.current = reward.paid;
            if (reward.xp > 0) addXp(reward.xp);
            if (reward.coins > 0) addCoins(reward.coins);
        }
    }, [sessionTime, gameMode, isGameOver, score, powerUpCounts]);

    // Zen pays a minute's coins only when a piece was placed in it, up to a cap per game
    const zenPlacedRef = useRef(0);
    zenPlacedRef.current = stats.blocksPlaced;
    const zenMarkRef = useRef(0);
    const zenPaidRef = useRef(0);
    useEffect(() => {
        if (sessionTime === 0) { zenMarkRef.current = 0; zenPaidRef.current = 0; }
    }, [sessionTime]);

    // Update active session time & Freeze countdown while playing
    useEffect(() => {
        if (isPaused || isGameOver) return;
        
        const interval = setInterval(() => {
            setFreezeTimeRemaining(prevFreeze => {
                if (prevFreeze > 0) {
                    return prevFreeze - 1;
                }
                setSessionTime(prev => {
                    if (isCountdownMode(gameMode)) {
                        return prev > 0 ? prev - 1 : 0;
                    }
                    const newTime = prev + 1;
                    // Zen rewards: a minute of play (at least one piece placed) pays coins, up to a cap per game
                    if (gameMode === 'zen' && newTime > 0 && newTime % 60 === 0) {
                        const coins = zenMinuteCoins(zenPlacedRef.current - zenMarkRef.current, zenPaidRef.current);
                        zenMarkRef.current = zenPlacedRef.current;
                        if (coins > 0) {
                            zenPaidRef.current += coins;
                            addCoins(coins);
                            setScore(s => s + 5);
                            setFloatingTexts(ft => [...ft, { id: Date.now(), text: `+${coins} coins for a minute of Zen`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 50, color: "text-ink font-bold opacity-80" }]);
                        }
                    }
                    return newTime;
                });
                return 0;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [isPaused, isGameOver, gameMode]);

    // Every save (autosave, Save and Exit, the background save) is built here, so none leaves out
    // the Campaign stage, the Hold slot, the Power meter, Freeze or revives used.
    const currentSessionSnapshot = () => buildSessionSnapshot({
        gameMode,
        gridSize,
        grid,
        score,
        blocksInTray,
        comboCount,
        turnsPlayed,
        momentum,
        pressure,
        multiplier,
        stats,
        sessionTime,
        neonStep,
        campaignStage: campaignConfig.stage,
        campaignEasier: campaignConfig.easier === true,
        vineMoves,
        movesBack,
        powerUpMoves,
        obstaclesBroken,
        heldBlock,
        holdUsedThisTurn,
        overdrive,
        freezeTimeRemaining,
        continuesUsed,
    });
    // The background handler is bound once per change of a few values; it reads the latest save here
    const sessionSnapshotRef = useRef(currentSessionSnapshot);
    sessionSnapshotRef.current = currentSessionSnapshot;

    // Continuous Auto-Save (Isolated by Mode + Grid Size - F-07)
    useEffect(() => {
        if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
        if (!isGameOver && turnsPlayed > 0 && gameMode !== 'daily' && gameMode !== 'weekly' && gameMode !== 'puzzle') {
            saveIsolatedSession(localStorage, currentSessionSnapshot());
            
            setShowSaveIndicator(true);
            const t = setTimeout(() => setShowSaveIndicator(false), 2000);
            return () => clearTimeout(t);
        } else if (isGameOver) {
            clearIsolatedSession(localStorage, gameMode, gridSize);
        }
    }, [grid, score, blocksInTray, comboCount, turnsPlayed, momentum, pressure, multiplier, stats, sessionTime, isGameOver, gridSize, gameMode, clearingLines, neonStep, campaignConfig, vineMoves, movesBack, powerUpMoves, obstaclesBroken, heldBlock, holdUsedThisTurn, overdrive, continuesUsed]);

    // Handle Restart Intent
    const handleRestartIntent = () => {
        if ((score > 0 || turnsPlayed > 0) && settings.confirmRestart) {
            setShowRestartConfirm(true);
        } else {
            handleRetry();
            setIsPaused(false);
        }
    };

    // Save and Exit
    const handleSaveAndExit = () => {
        if (!isGameOver && turnsPlayed > 0 && gameMode !== 'daily' && gameMode !== 'weekly' && gameMode !== 'puzzle') {
            saveIsolatedSession(localStorage, currentSessionSnapshot());
        }
        onGoBack();
    };

    // Android hardware/gesture Back-button & App Lifecycle (visibilitychange/pagehide) protection
    useEffect(() => {
        const handleAndroidBack = (e: Event) => {
            e.preventDefault?.();
            if (activeTargetPowerUp) {
                setActiveTargetPowerUp(null);
                setKbCursor(null);
                if (typeof window !== 'undefined' && window.history?.pushState) {
                    window.history.pushState({ bfView: 'game' }, '');
                }
                return;
            }
            if (draggingBlock) {
                setDraggingBlock(null);
                setHoverCell(null);
                setKbCursor(null);
                setPotentialClears({ rows: [], cols: [] });
                if (typeof window !== 'undefined' && window.history?.pushState) {
                    window.history.pushState({ bfView: 'game' }, '');
                }
                return;
            }
            if (showRestartConfirm) {
                setShowRestartConfirm(false);
                if (typeof window !== 'undefined' && window.history?.pushState) {
                    window.history.pushState({ bfView: 'game' }, '');
                }
                return;
            }
            if (!isPaused && !isGameOver) {
                setIsPaused(true);
                if (typeof window !== 'undefined' && window.history?.pushState) {
                    window.history.pushState({ bfView: 'game_paused' }, '');
                }
                return;
            }
            handleSaveAndExit();
        };

        const handleLifecycleBackground = () => {
            if (document.visibilityState === 'hidden') {
                if (!isGameOver && turnsPlayed > 0 && gameMode !== 'daily' && gameMode !== 'weekly' && gameMode !== 'puzzle') {
                    // The same full save as autosave (it used to drop the Campaign stage and moves)
                    saveIsolatedSession(localStorage, sessionSnapshotRef.current());
                }
                if (!isGameOver && !isPaused) {
                    setIsPaused(true);
                }
                // The music is silenced by App (audio.suspendForBackground) and starts again when
                // the app comes back; calling stopMusic() here would make it stay silent.
            }
        };

        window.addEventListener('popstate', handleAndroidBack);
        document.addEventListener('backbutton', handleAndroidBack);
        document.addEventListener('visibilitychange', handleLifecycleBackground);
        window.addEventListener('pagehide', handleLifecycleBackground);

        return () => {
            window.removeEventListener('popstate', handleAndroidBack);
            document.removeEventListener('backbutton', handleAndroidBack);
            document.removeEventListener('visibilitychange', handleLifecycleBackground);
            window.removeEventListener('pagehide', handleLifecycleBackground);
        };
    }, [activeTargetPowerUp, draggingBlock, showRestartConfirm, isPaused, isGameOver, turnsPlayed, gameMode, gridSize, grid, score, blocksInTray, comboCount, momentum, pressure, multiplier, stats, sessionTime]);

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    // Handle Retry
    const handleRetry = () => {
        if (gameMode === 'weekly') {
             if (!spendTickets(1)) {
                 audio.playInvalid();
                 setFloatingTexts(prev => [...prev, {
                     id: Date.now(),
                     text: "No tickets left",
                     x: window.innerWidth / 2,
                     y: window.innerHeight / 2,
                     color: "text-danger font-bold text-sm"
                 }]);
                 return;
             }
        }
        
        clearGameplayTimeouts();
        clearIsolatedSession(localStorage, gameMode, gridSize);
        setHistory(null);
        setActiveTargetPowerUp(null);
        setFreezeTimeRemaining(0);
        setHeldBlock(null);
        setHoldUsedThisTurn(false);
        setOverdrive({ charge: 0, activeMovesLeft: 0, activations: 0 });
        setHoverPreviewPoints(null);
        setCampaignWon(false);
        setCampaignResult({ stars: 0, outOfMoves: false });
        setPuzzleStatus('in_progress');
        
        if (gameMode === 'daily') {
             startDailyRun();
             setDailyReplay([]);
             setSessionTime(0);
        } else if (gameMode === 'weekly') {
             setUsePRNG(true, getWeeklySeed());
             setSessionTime(getInitialSessionTime('weekly'));
        } else {
             setUsePRNG(false);
             setSessionTime(getInitialSessionTime(gameMode));
        }

        if (gameMode === 'puzzle') {
            const pDef = createPuzzleDefinition(getPuzzleStage(), gridSize);
            setPuzzleDef(pDef);
            setGrid(pDef.initialGrid.map(r => [...r]));
            setBlocksInTray(pDef.tray.map(b => ({ ...b, grid: b.grid.map(r => [...r]) })));
            setPuzzleMovesLeft(pDef.moveLimit);
        } else if (gameMode === 'level' || gameMode === 'campaign') {
            // Try again keeps the stage; Next stage set the game's pick before this runs
            const cfg = campaignConfigToPlay(getCampaignStage(), gridSize);
            setCampaignConfig(cfg);
            setVineMoves(0); setMovesBack(0); setPowerUpMoves(0); setObstaclesBroken(0);
            const initGrid = cfg.initialGrid.map(r => [...r]);
            setGrid(initGrid);
            setBlocksInTray(getRandomBlocks(3, initGrid, false, 0));
        } else {
            const empty = createEmptyGrid(gridSize);
            setGrid(empty);
            startGentleDeals(gameMode, getLifetimeStats().gamesPlayed);
            setBlocksInTray(getRandomBlocks(3, empty, gameMode === 'endless' || gameMode === 'zen', 0));
        }

        if (gameMode === 'event') {
            setNeonStep(0);
            setNeonZones(generateNeonTargetZones(gridSize, 0));
            setMatchEventTokens(0);
        }
        
        setScore(0);
        setMomentum(doesModeDrainMomentumFatal(gameMode) ? 100 : 0);
        setPressure(0);
        setComboCount(0);
        setTurnsPlayed(0);
        setMultiplier({ active: false, duration: 0 });
        setStats({
            linesCleared: 0,
            blocksPlaced: 0,
            maxCombo: 0,
            megaClears: 0,
            isNewBest: false
        });
        setContinuesUsed(0);
        clearTacticalHint();
        startingBestRef.current = getModeBestScore(gameMode, gridSize);
        celebratedNewBestRef.current = false;
        matchRewardsPaidRef.current = { score: 0, coins: 0 };
        setIsGameOver(false);
        audio.playMusic(gameMode === 'zen' ? 'zen' : 'game');
    };

    // Handle Second Wind Revive (ad-free 5x5 center clear; 'pass_revive' grants an extra revive)
    const maxContinuesAllowed = (powerUpCounts['pass_revive'] ?? 0) > 0 ? 2 : 1;
    const handleRevive = () => {
        if (!isReviveAllowedInMode(gameMode)) return;
        if (continuesUsed >= maxContinuesAllowed) return;
        if (continuesUsed >= 1 && (powerUpCounts['pass_revive'] ?? 0) > 0) {
            consumePowerUpCounted('pass_revive', 1);
        }
        setContinuesUsed(prev => prev + 1);

        // Clear a 5x5 center zone to give breathing room (Campaign obstacles stay)
        const newGrid = reviveClearGrid(grid, gameMode);
        const clears = { rows: [] as number[], cols: [] as number[] };
        // Survival: the pressure starts again from zero, or the run ends again within seconds
        setPressure(p => pressureAfterRevive(gameMode, p));

        setClearingLines(clears);
        audio.playClear(4);

        scheduleGameplayTimeout(() => {
            setGrid(newGrid);
            setIsGameOver(false);
        }, 500);
    };

    // Undo, power-ups and Hold wait while lines clear or a stage's end screen is on its way
    const boardActionLocked = isBoardActionLocked({
        isPaused,
        isGameOver,
        campaignWon,
        campaignOutOfMoves: (gameMode === 'level' || gameMode === 'campaign') && campaignResult.outOfMoves,
        clearingLines,
    });

    // Tactical Hold / Swap Pocket Handler (1 swap per placement turn; disabled in competitive/hardcore)
    const canSwapHoldNow =
        holdAllowed &&
        !holdUsedThisTurn &&
        !boardActionLocked &&
        blocksInTray.some(b => b !== null);

    const handleHoldSwap = () => {
        if (boardActionLocked) return;
        const targetIdx = draggingBlock
            ? draggingBlock.originalIndex
            : blocksInTray.findIndex(b => b !== null);
        if (targetIdx < 0) {
            audio.playInvalid();
            return;
        }
        const hadHeld = Boolean(heldBlock);
        const res = executeHoldPieceSwap({
            gameMode,
            grid,
            tray: blocksInTray,
            trayIndex: targetIdx,
            heldBlock,
            holdUsedThisTurn,
            momentum,
        });
        if (!res.valid) {
            audio.playInvalid();
            setSrAnnouncement(res.reason || 'Hold swap unavailable.');
            setFloatingTexts(prev => [
                ...prev,
                {
                    id: Date.now(),
                    text: (res.reason || 'Hold unavailable').toUpperCase(),
                    x: window.innerWidth / 2,
                    y: window.innerHeight / 2 - 40,
                    color: 'text-ink font-bold text-[13px]',
                },
            ]);
            return;
        }
        clearTacticalHint();
        setDraggingBlock(null);
        setHoverCell(null);
        setHoverPreviewPoints(null);
        setPotentialClears({ rows: [], cols: [] });
        setBlocksInTray(res.tray);
        setHeldBlock(res.heldBlock);
        setHoldUsedThisTurn(res.holdUsedThisTurn);
        audio.playPickup();
        setSrAnnouncement(hadHeld ? 'Swapped held piece with tray piece.' : 'Piece stashed in Hold.');
        setFloatingTexts(prev => [
            ...prev,
            {
                id: Date.now(),
                text: hadHeld ? 'Swapped' : 'piece held',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 40,
                color: 'text-ink font-black text-base',
            },
        ]);
    };

    // Shared Power-Up Slot Activation Handler (used by mobile bar & desktop Pro panel)
    // Puts the board back to the snapshot taken before the last move (Undo power-up, and Puzzle lab's free undo)
    const applyUndoSnapshot = (history: UndoSnapshot<ReplayAction>) => {
        clearGameplayTimeouts();
        setClearingLines({ rows: [], cols: [] });
        setGrid(history.grid.map(row => [...row]));
        setBlocksInTray(history.tray.map(b => b ? { ...b, grid: b.grid.map(r => [...r]) } : null));
        setScore(history.score);
        setComboCount(history.comboCount);
        setTurnsPlayed(history.turnsPlayed);
        setMomentum(history.momentum);
        setPressure(history.pressure);
        setMultiplier({ ...history.multiplier });
        setDailyReplay(history.dailyReplay.map(a => ({ ...a })));
        setStats({ ...history.stats });
        if (typeof history.freezeTimeRemaining === 'number') {
            setFreezeTimeRemaining(history.freezeTimeRemaining);
        }
        if (typeof history.puzzleMovesLeft === 'number') {
            setPuzzleMovesLeft(history.puzzleMovesLeft);
        }
        if (typeof history.eventTokensThisMatch === 'number') {
            setMatchEventTokens(history.eventTokensThisMatch);
        }
        if (typeof history.coinsBalance === 'number') {
            setCoins(history.coinsBalance);
        }
        if (typeof history.eventTokensBalance === 'number') {
            setEventTokens(history.eventTokensBalance);
        }
        if (typeof history.neonStep === 'number') {
            setNeonStep(history.neonStep);
        }
        if (Array.isArray(history.neonZones)) {
            setNeonZones(history.neonZones.map(z => ({ ...z })));
        }
        if (typeof history.vineMoves === 'number') {
            setVineMoves(history.vineMoves);
        }
        setMovesBack(typeof history.movesBack === 'number' ? history.movesBack : 0);
        setPowerUpMoves(typeof history.powerUpMoves === 'number' ? history.powerUpMoves : 0);
        if (typeof history.obstaclesBroken === 'number') setObstaclesBroken(history.obstaclesBroken);
        // The Hold slot goes back too, or a piece held after the move would be in two places
        if (history.heldBlock !== undefined) setHeldBlock(history.heldBlock);
        if (typeof history.holdUsedThisTurn === 'boolean') setHoldUsedThisTurn(history.holdUsedThisTurn);
        setHistory(null);
        setActiveTargetPowerUp(null);
        audio.playPlace();
        setFloatingTexts(prev => [...prev, {
            id: Date.now(),
            text: "Move undone",
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
            color: "text-ink font-bold text-sm"
        }]);
    };

    // Puzzle lab: undo the last move, free and as often as there is a move to undo (one step back).
    // It also works from the "Try again" screen when the last move used up the pieces.
    const puzzleUndoAllowed = gameMode === 'puzzle' && !!history && puzzleStatus !== 'solved' && !isPaused;
    const handlePuzzleUndo = () => {
        if (!puzzleUndoAllowed || !history) {
            audio.playInvalid();
            return;
        }
        if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
        if (puzzleStatus === 'failed') setPuzzleStatus('in_progress');
        if (isGameOver) {
            setIsGameOver(false);
            audio.playMusic('game');
        }
        applyUndoSnapshot(history);
        setSrAnnouncement('Move undone.');
    };

    const handleActivatePowerUpSlot = (slotId: string) => {
        // Also blocks Undo in the moment between a winning move and the stage-clear screen
        if (boardActionLocked) return;
        const pMeta = POWER_UPS.find(p => p.id === slotId);
        const count = powerUpCounts[slotId] ?? 0;

        // Board-targeting power-ups toggle targeting mode without consuming inventory first
        if (slotId === 'hammer' || slotId === 'line_blaster' || slotId === 'grid_bomb') {
            const hasAnyBlock = grid.some(row => row.some(cell => cell !== 0));
            if (!hasAnyBlock || (gameMode !== 'zen' && count <= 0)) {
                audio.playInvalid();
                return;
            }
            audio.playTap();
            setActiveTargetPowerUp(prev => (prev === slotId ? null : slotId));
            return;
        }

        // Undo restores snapshot
        if (slotId === 'undo') {
            if (!history) {
                audio.playInvalid();
                return;
            }
            if (gameMode !== 'zen' && !consumePowerUpCounted('undo', 1)) {
                audio.playInvalid();
                return;
            }
            applyUndoSnapshot(history);
            return;
        }

        // Instant power-ups: validate via executePowerUpAction BEFORE consuming charge
        if (gameMode !== 'zen' && count <= 0) {
            audio.playInvalid();
            return;
        }
        const res = executePowerUpAction({
            powerUpId: slotId,
            grid,
            tray: blocksInTray,
            score,
            comboCount,
            momentum,
            pressure,
            multiplier,
            freezeTimeRemaining,
            gameMode,
        });
        if (!res.valid) {
            audio.playInvalid();
            setFloatingTexts(prev => [...prev, {
                id: Date.now(),
                text: res.reason || 'Cannot use now',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2,
                color: "text-danger font-bold text-[13px]"
            }]);
            return;
        }
        if (gameMode !== 'zen' && !consumePowerUpCounted(slotId, 1)) {
            audio.playInvalid();
            return;
        }
        setHistory(
            createUndoSnapshot({
                grid,
                tray: blocksInTray,
                score,
                comboCount,
                turnsPlayed,
                momentum,
                pressure,
                multiplier,
                dailyReplay,
                stats,
                freezeTimeRemaining,
                puzzleMovesLeft,
                eventTokensThisMatch: matchEventTokens,
                coinsBalance: getCoins(),
                eventTokensBalance: getEventTokens(),
                neonStep,
                neonZones,
                vineMoves,
                movesBack,
                powerUpMoves,
                obstaclesBroken,
                heldBlock,
                holdUsedThisTurn,
            })
        );
        const updatedScore = score + res.scoreDelta;
        setGrid(res.grid);
        setBlocksInTray(res.tray);
        setScore(updatedScore);
        setComboCount(res.comboCount);
        setMomentum(res.momentum);
        setPressure(res.pressure);
        setMultiplier(res.multiplier);
        if (res.coinsDelta > 0) addCoins(res.coinsDelta);
        if (res.freezeTimeRemaining !== freezeTimeRemaining) {
            setFreezeTimeRemaining(res.freezeTimeRemaining);
        }
        if (gameMode === 'daily') {
            setDailyReplay(prev => [
                ...prev,
                {
                    type: (slotId === 'reroll' ? 'shuffle' : slotId) as any,
                    r: 0,
                    c: 0,
                    blockId: slotId,
                    timestamp: Date.now(),
                },
            ]);
        }
        const broken = burstObstacles(grid, res.grid);
        if (broken.some(b => b.kind === 'vine')) setVineMoves(0);
        // Campaign: breaking obstacles with a power-up uses a move
        const powerUpMoveCost = campaignPowerUpMoveCost(gameMode, grid, res.grid);
        if (powerUpMoveCost > 0) setPowerUpMoves(m => m + powerUpMoveCost);
        checkCampaignAfterMove({
            score: updatedScore,
            lines: stats.linesCleared,
            bestCombo: stats.maxCombo,
            grid: res.grid,
            obstaclesBroken: obstaclesBroken + countObstaclesCleared(grid, res.grid),
        }, campaignMovesUsed(stats.blocksPlaced, movesBack + movesBackFor(broken), powerUpMoves + powerUpMoveCost));
        if (gameMode === 'puzzle') {
            const outcome = evaluatePuzzleOutcome(
                res.grid,
                res.tray,
                puzzleMovesLeft,
                stats.linesCleared,
                puzzleDef.targetLines
            );
            if (outcome === 'solved') {
                setPuzzleStatus('solved');
                const pRes = completePuzzleStage(puzzleDef.stage, 120);
                if (pRes.firstSolve) addXp(180);
                audio.playReward();
                audio.announceNext('Puzzle solved!');
                setFloatingTexts(prev => [
                    ...prev,
                    {
                        id: Date.now() + 15,
                        text: pRes.firstSolve
                            ? `Puzzle solved +${pRes.coinsAwarded} coins`
                            : 'Puzzle solved',
                        x: window.innerWidth / 2,
                        y: window.innerHeight / 2 - 40,
                        color: 'text-ink font-black text-2xl',
                    },
                ]);
                scheduleGameplayTimeout(() => {
                    audio.stopMusic();
                    setIsGameOver(true);
                }, 550);
            }
        }
        setActiveTargetPowerUp(null);
        audio.playReward();
        setSrAnnouncement(`${pMeta?.title || slotId} activated.`);
        setFloatingTexts(prev => [...prev, {
            id: Date.now(),
            text: res.bannerText,
            x: window.innerWidth / 2,
            y: window.innerHeight / 2 - 40,
            color: "text-ink font-black text-base"
        }]);
    };

    // Shared Hint / Survival Pressure Purge Handler
    const handleTacticalHintOrPurge = () => {
        if (isGameOver || isPaused) return;
        if (gameMode === 'survival') {
            if (score >= 100) {
                setHistory(
                    createUndoSnapshot({
                        grid,
                        tray: blocksInTray,
                        score,
                        comboCount,
                        turnsPlayed,
                        momentum,
                        pressure,
                        multiplier,
                        dailyReplay,
                        stats,
                        freezeTimeRemaining,
                        puzzleMovesLeft,
                        eventTokensThisMatch: matchEventTokens,
                        coinsBalance: getCoins(),
                        eventTokensBalance: getEventTokens(),
                        neonStep,
                        neonZones,
                        vineMoves,
                        movesBack,
                        powerUpMoves,
                        obstaclesBroken,
                        heldBlock,
                        holdUsedThisTurn,
                    })
                );
                setScore(s => s - 100);
                setPressure(p => Math.max(0, p - 50));
                audio.playReward();
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "Pressure cleared (−100 points)", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-ink font-bold" }]);
            } else {
                audio.playTap();
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "Needs 100 points", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-danger font-bold text-[13px]" }]);
            }
            return;
        }

        // Hint for all other power-up-enabled modes
        const bestMove = findBestTacticalMove(grid, blocksInTray);
        if (!bestMove) {
            audio.playInvalid();
            setSrAnnouncement('No valid moves available on the current board.');
            setFloatingTexts(prev => [...prev, { id: Date.now(), text: "No legal move found", x: window.innerWidth / 2, y: window.innerHeight / 2 - 40, color: "text-danger font-bold text-[13px]" }]);
            return;
        }
        clearTacticalHint();
        setTacticalHint(bestMove);
        audio.playTap();
        const hintMsg = bestMove.linesCleared > 0
            ? `Hint: Piece ${bestMove.trayIndex + 1} at row ${bestMove.row + 1}, col ${bestMove.col + 1} clears ${bestMove.linesCleared} line${bestMove.linesCleared > 1 ? 's' : ''}.`
            : `Hint: Place piece ${bestMove.trayIndex + 1} at row ${bestMove.row + 1}, col ${bestMove.col + 1}.`;
        setSrAnnouncement(hintMsg);
        tacticalHintTimeoutRef.current = window.setTimeout(() => {
            setTacticalHint(null);
            tacticalHintTimeoutRef.current = null;
        }, 2600);
    };

    // Optional "Hint when stuck": after 15 s without a move in a relaxed mode, briefly
    // highlight a good spot. Free, so it is only offered where there is no score race.
    useEffect(() => {
        if (!settings.idleHint || isPaused || isGameOver || draggingBlock) return;
        if (!['classic', 'endless', 'zen'].includes(gameMode)) return;
        const t = window.setTimeout(() => {
            const move = findBestTacticalMove(grid, blocksInTray);
            if (!move) return;
            clearTacticalHint();
            setTacticalHint(move);
            setSrAnnouncement(`Hint: piece ${move.trayIndex + 1} at row ${move.row + 1}, column ${move.col + 1}.`);
            tacticalHintTimeoutRef.current = window.setTimeout(() => {
                setTacticalHint(null);
                tacticalHintTimeoutRef.current = null;
            }, 2600);
        }, 15000);
        return () => window.clearTimeout(t);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [settings.idleHint, isPaused, isGameOver, draggingBlock, gameMode, grid, blocksInTray]);

    // Floating piece geometry: measured at drag start (keyboard play has no floating piece)
    const cloneGeom = draggingBlock ? boardGeomRef.current : null;

    // Render cells
    const renderCell = (r: number, c: number) => {
        const value = grid[r][c];
        
        // Is it being cleared?
        const isClearing = clearingLines.rows.includes(r) || clearingLines.cols.includes(c);
        
        // Hover state (Hardcore disables ghost preview)
        const allowGhostPreview = canShowGhostPreview(gameMode);
        let isHoverFill = false;
        let isInvalidHover = false;
        let isComboHover = false;
        const isPotentialClear = allowGhostPreview && (potentialClears.rows.includes(r) || potentialClears.cols.includes(c));
        const isRecent = lastPlaced.some(p => p.r === r && p.c === c);
        const isAlmostFull = value === 0 && !isClearing && (almostFullLines.rows.includes(r) || almostFullLines.cols.includes(c));
        const isNeonTarget = gameMode === 'event' && neonZones.some(z => z.r === r && z.c === c);
        // A balloon the piece being dragged would pop (a piece square right next to it) wobbles
        let balloonWouldPop = false;
        if (value === BALLOON_CELL_VALUE && allowGhostPreview && draggingBlock && hoverCell && canPlaceBlock(grid, draggingBlock.block, hoverCell.row, hoverCell.col)) {
            const g = draggingBlock.block.grid;
            balloonWouldPop = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => {
                const br = r + dr - hoverCell.row, bc = c + dc - hoverCell.col;
                return br >= 0 && bc >= 0 && br < g.length && bc < g[0].length && g[br][bc] !== 0;
            });
        }

        if (allowGhostPreview && draggingBlock && hoverCell) {
            const dr = r - hoverCell.row;
            const dc = c - hoverCell.col;
            if (
                dr >= 0 && dr < draggingBlock.block.grid.length &&
                dc >= 0 && dc < draggingBlock.block.grid[0].length &&
                draggingBlock.block.grid[dr][dc] !== 0
            ) {
                isHoverFill = true;
                if (!canPlaceBlock(grid, draggingBlock.block, hoverCell.row, hoverCell.col)) {
                    isInvalidHover = true;
                } else if (comboCount >= 2) {
                    isComboHover = true;
                }
            }
        }

        // Where the dragged piece will land: drawn in the piece's own colour, see-through, so it
        // stands out on any board (the old near-white fill was invisible on the white theme).
        const isGhost = isHoverFill && !isInvalidHover && value === 0 &&
            !['bomb', 'multiplier', 'gold'].includes(draggingBlock?.block.type ?? '');

        const isTargetableCell =
            activeTargetPowerUp === 'hammer' ? value !== 0 :
            activeTargetPowerUp === 'line_blaster' ? true :
            activeTargetPowerUp === 'grid_bomb' ? true : false;
        const isKbCursorCell = kbCursor?.row === r && kbCursor?.col === c && (Boolean(draggingBlock) || Boolean(activeTargetPowerUp));
        const isHintCell = Boolean(
            !draggingBlock &&
            ((allowGhostPreview && tacticalHint?.cells.some(hc => hc.r === r && hc.c === c)) ||
             puzzleHint?.cells.some(hc => hc.r === r && hc.c === c))
        );

        const cellTypeLabel =
            value === 0
                ? (isNeonTarget ? ', empty marked square' : ', empty')
                : value === STONE_CELL_VALUE
                    ? ', stone obstacle'
                    : value === ICE_CELL_VALUE
                        ? ', ice obstacle (needs 2 clears)'
                        : value === CRACKED_ICE_CELL_VALUE
                            ? ', cracked ice (broken, clears like a block)'
                        : value === CRATE_CELL_VALUE
                            ? `, crate (one clear opens it for ${CRATE_COINS} coins)`
                        : value === VINE_CELL_VALUE
                            ? ', vine (grows if no vine is cleared)'
                        : isBombCell(value)
                            ? `, bomb, ${bombTimer(value)} ${bombTimer(value) === 1 ? 'move' : 'moves'} left`
                        : value === 99
                            ? ', virus hazard'
                            : value === 7
                                ? ', bomb block'
                                : value === 8
                                    ? ', gold block'
                                    : value === 9
                                        ? ', 2x multiplier block'
                                        : `, filled block type ${value}`;

        return (
            <motion.div 
                key={`${r}-${c}`}
                data-cell={`${r}-${c}`}
                role="gridcell"
                aria-label={`Row ${r + 1}, Column ${c + 1}${cellTypeLabel}`}
                initial={false}
                animate={{
                    scale: isClearing ? 0 : isGhost ? 1 : isPotentialClear ? 1.05 : isHoverFill && !isInvalidHover ? 1.12 : isRecent ? [1.26, 1] : 1,
                    rotate: isClearing ? 15 : isRecent ? [8, 0] : 0,
                    opacity: isClearing ? 0 : isGhost ? 0.6 : 1,
                }}
                style={{
                    zIndex: (isHoverFill || isRecent || isPotentialClear || isHintCell) ? 40 : 1,
                    ...(value !== 0 && !isCampaignCell(value) && value !== VIRUS_CELL_VALUE && activeTheme.blockTextureUrl ? { backgroundImage: `url(${activeTheme.blockTextureUrl})` } : {}),
                }}
                transition={{
                    type: isRecent ? "spring" : "tween",
                    duration: 0.11,
                    bounce: isRecent ? 0.45 : 0
                }}
                className={cn(
                    `relative w-full h-full rounded-cell sm:rounded-nx-sm border ${activeTheme.gridLine} block-pop`,
                    value === 0 
                      // A state fill (landing preview, red no-fit, line about to clear, hint) replaces the
                      // white well: .cell-well is unlayered CSS and would paint over the fill otherwise
                      ? ((isGhost || (isInvalidHover && isHoverFill) || isPotentialClear || isHintCell) ? "" : isNeonTarget
                          ? "bg-surface-soft border-ink"
                          : isAlmostFull 
                              ? "bg-surface-soft border-line-strong" 
                              : cn(activeTheme.cellWell ?? "cell-well border-line", "nx-empty-well")) 
                      : value === 99 
                          ? "bg-danger border-danger" 
                          // Obstacles are objects on an empty square (ObstacleObject below), never a block tile
                          : isObstacleSquare(value)
                              ? cn(activeTheme.cellWell ?? "cell-well border-line", "nx-obj-cell")
                                  : cn(!activeTheme.blockTextureUrl && getBlockColor(value), "block-tactile nx-tile bg-cover bg-center"),
                    isNeonTarget && value !== 0 && "ring-2 ring-ink",
                    // Custom hover states
                    isGhost && draggingBlock && cn(activeTheme.blockTextureUrl ? "bg-accent border-2 border-ink" : getBlockColor(draggingBlock.block.color), "z-10"),
                    isGhost && isComboHover && "ring-2 ring-ink",
                    isInvalidHover && isHoverFill && "bg-danger/10 border-danger z-10",
                    isPotentialClear && !isGhost && "bg-accent-soft border-ink line-clear-lock z-10",
                    isHintCell && value === 0 && "bg-surface-soft border-ink ring-1 ring-ink hint-cell-glow z-20",
                    isClearing && "scale-0 opacity-0 bg-surface", 
                    isRecent && "z-10",
                    freshCells.some(f => f.r === r && f.c === c) && "nx-fresh",
                    
                    // Spell modifiers
                    draggingBlock?.block.type === 'bomb' && isHoverFill && "bg-danger border-danger transform scale-110 z-20",
                    draggingBlock?.block.type === 'multiplier' && isHoverFill && "bg-ink border-ink transform scale-110 z-20",
                    draggingBlock?.block.type === 'gold' && isHoverFill && "bg-accent border-ink transform scale-110 z-20",
                    isTargetableCell && "ring-2 ring-ink cursor-crosshair",
                    isKbCursorCell && "ring-2 ring-ink z-30"
                )}
                onClick={() => {
                    if (!activeTargetPowerUp || boardActionLocked) return;
                    const powerId = activeTargetPowerUp;
                    const res = executePowerUpAction({
                        powerUpId: powerId,
                        grid,
                        tray: blocksInTray,
                        score,
                        comboCount,
                        momentum,
                        pressure,
                        multiplier,
                        freezeTimeRemaining,
                        gameMode,
                        targetRow: r,
                        targetCol: c,
                    });
                    if (!res.valid) {
                        audio.playInvalid();
                        setSrAnnouncement(res.reason || 'Invalid target cell for power-up.');
                        setFloatingTexts(prev => [...prev, {
                            id: Date.now(),
                            text: powerId === 'hammer' ? 'Tap a filled block' : (res.reason || 'Invalid target'),
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2 - 40,
                            color: 'text-danger font-bold text-[13px]'
                        }]);
                        return;
                    }
                    if (gameMode !== 'zen' && !consumePowerUpCounted(powerId, 1)) {
                        setActiveTargetPowerUp(null);
                        audio.playInvalid();
                        return;
                    }
                    setHistory(
                        createUndoSnapshot({
                            grid,
                            tray: blocksInTray,
                            score,
                            comboCount,
                            turnsPlayed,
                            momentum,
                            pressure,
                            multiplier,
                            dailyReplay,
                            stats,
                            freezeTimeRemaining,
                            puzzleMovesLeft,
                            eventTokensThisMatch: matchEventTokens,
                            coinsBalance: getCoins(),
                            eventTokensBalance: getEventTokens(),
                            neonStep,
                            neonZones,
                            vineMoves,
                            movesBack,
                            powerUpMoves,
                            obstaclesBroken,
                            heldBlock,
                            holdUsedThisTurn,
                        })
                    );
                    const updatedScore = score + res.scoreDelta;
                    setGrid(res.grid);
                    setScore(updatedScore);
                    setComboCount(res.comboCount);
                    setMomentum(res.momentum);
                    setPressure(res.pressure);
                    setMultiplier(res.multiplier);
                    if (res.coinsDelta > 0) addCoins(res.coinsDelta);
                    if (gameMode === 'daily') {
                        setDailyReplay(prev => [
                            ...prev,
                            {
                                type: powerId as any,
                                r,
                                c,
                                blockId: powerId,
                                timestamp: Date.now(),
                                scoreDelta: res.scoreDelta,
                            },
                        ]);
                    }
                    const broken = burstObstacles(grid, res.grid);
                    if (broken.some(b => b.kind === 'vine')) setVineMoves(0);
                    // Campaign: breaking obstacles with a power-up uses a move
                    const powerUpMoveCost = campaignPowerUpMoveCost(gameMode, grid, res.grid);
                    if (powerUpMoveCost > 0) setPowerUpMoves(m => m + powerUpMoveCost);
                    checkCampaignAfterMove({
                        score: updatedScore,
                        lines: stats.linesCleared,
                        bestCombo: stats.maxCombo,
                        grid: res.grid,
                        obstaclesBroken: obstaclesBroken + countObstaclesCleared(grid, res.grid),
                    }, campaignMovesUsed(stats.blocksPlaced, movesBack + movesBackFor(broken), powerUpMoves + powerUpMoveCost));
                    if (gameMode === 'puzzle') {
                        const outcome = evaluatePuzzleOutcome(
                            res.grid,
                            blocksInTray,
                            puzzleMovesLeft,
                            stats.linesCleared,
                            puzzleDef.targetLines
                        );
                        if (outcome === 'solved') {
                            setPuzzleStatus('solved');
                            const pRes = completePuzzleStage(puzzleDef.stage, 120);
                            if (pRes.firstSolve) addXp(180);
                            audio.playReward();
                            setFloatingTexts(prev => [
                                ...prev,
                                {
                                    id: Date.now() + 15,
                                    text: pRes.firstSolve
                                        ? `Puzzle solved +${pRes.coinsAwarded} coins`
                                        : 'Puzzle solved',
                                    x: window.innerWidth / 2,
                                    y: window.innerHeight / 2 - 40,
                                    color: 'text-ink font-black text-2xl',
                                },
                            ]);
                            scheduleGameplayTimeout(() => {
                                audio.stopMusic();
                                setIsGameOver(true);
                            }, 550);
                        }
                    }
                    setActiveTargetPowerUp(null);
                    audio.playClear(powerId === 'hammer' ? 1 : 3);
                    setFloatingTexts(prev => [...prev, {
                        id: Date.now(),
                        text: res.bannerText,
                        x: window.innerWidth / 2,
                        y: window.innerHeight / 2 - 40,
                        color: "text-ink font-black text-lg"
                    }]);
                }}
            >
                {/* Theme-provided overlay texture only; NumanX blocks stay flat */}
                {value !== 0 && !isCampaignCell(value) && value !== VIRUS_CELL_VALUE && !isClearing && activeTheme.overlayTextureUrl && (
                    <div 
                        className="absolute inset-0 rounded-cell sm:rounded-nx-sm pointer-events-none"
                        style={{ backgroundImage: `url(${activeTheme.overlayTextureUrl})`, backgroundSize: 'cover' }}
                    />
                )}
                
                {value === 7 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-on-ink bg-coral-ink px-1 rounded-cell border border-coral-ink leading-none">BOMB</span>
                    </div>
                )}
                {value === 8 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-on-ink bg-tangerine-ink px-1 rounded-cell border border-tangerine-ink leading-none">GOLD</span>
                    </div>
                )}
                {value === 9 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-on-ink bg-violet-ink px-1 rounded-cell border border-violet-ink leading-none">2×</span>
                    </div>
                )}
                {value === 99 && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 pointer-events-none z-10">
                         <ShieldAlert className="w-3/5 h-3/5 text-danger" />
                    </div>
                )}
                {isObstacleSquare(value) && (
                    // The obstacle as a thing: boulder, ice cube, crate, bomb or vine (mirrored on every other square)
                    <div
                        className={cn(
                            "absolute inset-0 pointer-events-none z-10",
                            isBombCell(value) && !settings.reduceMotion && !settings.batterySaver && "nx-bomb-live",
                            isBombCell(value) && bombTimer(value) <= 3 && "nx-bomb-urgent",
                            value === VINE_CELL_VALUE && !settings.reduceMotion && !settings.batterySaver && "nx-vine-live",
                            value === BALLOON_CELL_VALUE && !settings.reduceMotion && !settings.batterySaver && "nx-balloon-live",
                            balloonWouldPop && "nx-balloon-soon"
                        )}
                        data-balloon-pops={balloonWouldPop ? '' : undefined}
                        data-obstacle={obstacleLookOf(value)}
                        style={value === VINE_CELL_VALUE || value === BALLOON_CELL_VALUE ? { animationDelay: `${((r * 5 + c * 3) % 7) * -0.35}s` } : undefined}
                    >
                        <ObstacleObject kind={obstacleLookOf(value)!} timer={isBombCell(value) ? bombTimer(value) : 0} mirror={(r + c) % 2 === 1} />
                        {value === ICE_CELL_VALUE && <span className="nx-sparkle" style={{ animationDelay: `${((r * 7 + c * 3) % 9) * 0.7}s` }} aria-hidden="true" />}
                    </div>
                )}
                {isNeonTarget && value === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-75 pointer-events-none">
                        <Crosshair className="w-3/5 h-3/5 text-ink animate-spin" style={{ animationDuration: '8s' }} />
                    </div>
                )}
            </motion.div>
        );
    };

    return (
        <div 
            className="w-full h-full flex flex-col relative overflow-hidden text-ink disable-scroll select-none touch-none bg-transparent"
        >
            {/* Screen-reader polite announcer for key game events */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
                {srAnnouncement}
            </div>
            {/* Theme Background Layer with opacity to show global LivingBackground */}
            <div 
                className={cn("absolute inset-0 -z-10 opacity-60 pointer-events-none", !activeTheme.backgroundImageUrl && activeTheme.boardBg)}
                style={activeTheme.backgroundImageUrl ? { backgroundImage: `url(${activeTheme.backgroundImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
            />

            {/* Background elements */}
            <div className="absolute inset-0 bg-surface pointer-events-none" />
            
            {gameMode === 'zen' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-20 transition-opacity duration-(--nx-mask)">
                     <div className="absolute w-[80vmin] h-[80vmin] rounded-full hidden animate-[pulse_10s_ease-in-out_infinite] scale-150 bg-ink" />
                     <div className="absolute w-[60vmin] h-[60vmin] rounded-full border border-line-strong hidden animate-[ping_12s_ease-in-out_infinite]" />
                </div>
            )}

            {/* Combo/Energy Glow */}
            <div className={cn("absolute inset-0 transition-opacity duration-(--nx-mask)", comboCount >= 6 ? "opacity-100" : comboCount >= 3 ? "opacity-100" : "opacity-50")} />
            
            {/* Rows/columns close to clearing are marked on the board itself (yellow ring), not with a screen tint */}

            {/* Line Clear Particle Bursts & Shine (Suppressed in Battery Saver / Reduced Flashing / Reduce Motion) */}
            {!settings.batterySaver && !settings.reducedFlashing && !settings.reduceMotion && (
            <div className="absolute inset-0 pointer-events-none z-[100] flex items-center justify-center">
                <div className="w-full max-w-[360px] sm:max-w-[420px] aspect-square relative">
                    {lastClearData.rows.map(r => (
                        <React.Fragment key={`row-group-${r}`}>
                            <LineClearParticles r={r} gridSize={gridSize} colorClass="bg-ink" />
                            <ClearShine r={r} gridSize={gridSize} />
                        </React.Fragment>
                    ))}
                    {lastClearData.cols.map(c => (
                        <React.Fragment key={`col-group-${c}`}>
                            <LineClearParticles c={c} gridSize={gridSize} colorClass="bg-ink" />
                            <ClearShine c={c} gridSize={gridSize} />
                        </React.Fragment>
                    ))}
                </div>
            </div>
            )}

            
            {/* Survival Intense Overlay */}
            {gameMode === 'survival' && pressure > 70 && !isGameOver && (
               <div className={cn("absolute inset-0 pointer-events-none z-0 transition-opacity duration-(--nx-ui)", pressure > 90 ? "bg-danger/10" : "bg-danger/10")} />
            )}
            {gameMode === 'survival' && pressure > 90 && !isGameOver && (
                <div className="absolute inset-0 animate-shake border-[4px] border-danger pointer-events-none z-50 rounded-[inherit]" />
            )}
            
            {/* Survival Dark Fog Overlay */}
            {gameMode === 'survival' && pressure > 50 && !isGameOver && (
               <div className="absolute inset-0 pointer-events-none z-20 transition-opacity duration-(--nx-ui)"
                    style={{ 
                        opacity: (Math.min(100, pressure) - 50) / 50,
                        background: 'radial-gradient(ellipse at center, transparent 0%, color-mix(in srgb, var(--color-danger) 55%, transparent) 130%)'
                    }}
               />
            )}

            {/* Sweep Overlays */}
            <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden flex flex-col justify-center items-center">
                <div className="w-full max-w-[360px] sm:max-w-[420px] aspect-square relative">
                    <AnimatePresence>
                        {clearingLines.rows.map(r => (
                            <motion.div 
                                key={`sweep-r-${r}`} 
                                initial={{ scaleX: 0, scaleY: 0.5, opacity: 1 }}
                                animate={{ scaleX: 1, scaleY: [0.5, 1.8, 0.5], opacity: [1, 1, 0] }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.22, ease: NX_EASE }}
                                className="absolute left-0 right-0 bg-surface" 
                                style={{ 
                                    top: `${(r / gridSize) * 100}%`, 
                                    height: `${100 / gridSize}%`,
                                    transformOrigin: 'left'
                                }} 
                            />
                        ))}
                        {clearingLines.cols.map(c => (
                            <motion.div 
                                key={`sweep-c-${c}`} 
                                initial={{ scaleY: 0, scaleX: 0.5, opacity: 1 }}
                                animate={{ scaleY: 1, scaleX: [0.5, 1.8, 0.5], opacity: [1, 1, 0] }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.22, ease: NX_EASE }}
                                className="absolute top-0 bottom-0 bg-surface" 
                                style={{ 
                                    left: `${(c / gridSize) * 100}%`, 
                                    width: `${100 / gridSize}%`,
                                    transformOrigin: 'top'
                                }} 
                            />
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            {/* TOP HUD */}
            <TopHud
                gameMode={gameMode}
                gridSize={gridSize}
                onOpenSettings={onOpenSettings}
                activeTargetPowerUp={activeTargetPowerUp}
                setActiveTargetPowerUp={setActiveTargetPowerUp}
                bestScore={bestScore}
                campaignConfig={campaignConfig}
                campaignStatus={campaignHudStatus}
                comboCount={comboCount}
                dnaMutation={dnaMutation}
                draggingBlock={draggingBlock}
                formatTime={formatTime}
                freezeTimeRemaining={freezeTimeRemaining}
                isAudioMuted={isAudioMuted}
                setIsAudioMuted={setIsAudioMuted}
                isScoreGlowing={isScoreGlowing}
                matchEventTokens={matchEventTokens}
                momentum={momentum}
                multiplier={multiplier}
                pressure={pressure}
                puzzleDef={puzzleDef}
                puzzleMovesLeft={puzzleMovesLeft}
                rank={rank}
                score={score}
                sessionTime={sessionTime}
                setIsPaused={setIsPaused}
                setKbCursor={setKbCursor}
                setSrAnnouncement={setSrAnnouncement}
                settings={settings}
                showSaveIndicator={showSaveIndicator}
                stats={stats}
                turnsPlayed={turnsPlayed}
                overdrive={overdrive}
                overdriveBoostAllowed={overdriveBoostAllowed}
                powerDimmed={isPaused || isGameOver}
            />

            {/* COMBO CINEMATIC TEXT OVERLAYS REMOVED FOR CLEANER UX */}

            {/* PRO ARCADE ARENA (Mobile: Compact Vertical Stack | Desktop lg+: 3-Zone Tactical Layout) */}
            <div className="flex-1 min-h-0 w-full max-w-[1060px] mx-auto flex flex-col lg:grid lg:grid-cols-[240px_minmax(0,480px)_240px] lg:items-center lg:gap-6 px-3 sm:px-4 relative z-10">

                {/* DESKTOP LEFT PANEL: power meter, this game, keyboard guide */}
                <LeftStatusPanel
                    dimmed={isPaused || isGameOver}
                    gameMode={gameMode}
                    gridSize={gridSize}
                    overdrive={overdrive}
                    overdriveBoostAllowed={overdriveBoostAllowed}
                    turnsPlayed={turnsPlayed}
                />

                {/* CENTER ARENA: Board + Mobile Overdrive/Loadout + Tray */}
                <div className="flex-1 min-h-0 flex flex-col items-center w-full lg:self-stretch">

                    {/* The phone Power meter lives in the top bar (TopHud), as text with a thin bar */}

                    {/* GAME BOARD */}
                    <div className={cn("flex-1 min-h-0 [container-type:size] flex flex-col items-center w-full relative z-10 transition-all duration-(--nx-reveal)", isPaused && "opacity-40 pointer-events-none blur-sm")}>
                        {isGameOver && (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0 }}
                                animate={{ opacity: [0, 1, 0], scale: [1, 2, 3] }}
                                transition={{ duration: 1, ease: NX_EASE }}
                                className="absolute inset-0 bg-danger/10 pointer-events-none z-50 rounded-full hidden"
                            />
                        )}
                        <div aria-hidden="true" data-board-space="top" className={cn("min-h-0", settings.oneHandMode ? "flex-1" : "flex-[4] lg:flex-1")} />
                        <motion.div 
                            ref={gridRef}
                            animate={isGameOver ? {
                                scale: boardScale,
                                x: [-15, 15, -15, 15, -10, 10, -5, 5, 0],
                                y: [-10, 10, -10, 10, -5, 5, -2, 2, 0],
                                rotate: [-2, 2, -1, 1, 0],
                                opacity: 0.4,
                                filter: "grayscale(100%) blur(4px)",
                            } : (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) ? {
                                scale: (boardScale * 0.98) * (isBoardPulsing ? 1.05 : 1),
                                x: [
                                    -(4 * shakeIntensity), (4 * shakeIntensity), 
                                    -(3 * shakeIntensity), (3 * shakeIntensity), 
                                    -(1 * shakeIntensity), (1 * shakeIntensity), 0
                                ],
                                y: [
                                    -(4 * shakeIntensity), (4 * shakeIntensity), 
                                    -(3 * shakeIntensity), (3 * shakeIntensity), 
                                    -(1 * shakeIntensity), (1 * shakeIntensity), 0
                                ],
                                rotate: [
                                    -(0.5 * shakeIntensity), (0.5 * shakeIntensity), 0
                                ],
                                filter: "brightness(1.2) contrast(1.1)",
                            } : { 
                                scale: boardScale * (isBoardPulsing ? 1.03 : 1),
                                x: 0,
                                y: 0,
                                rotate: 0,
                                opacity: 1,
                                filter: "brightness(1) grayscale(0%) blur(0px)",
                            }}
                            transition={isGameOver ? { duration: 0.6, ease: "easeInOut" } : (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) ? { duration: 0.35, ease: "circOut" } : { type: "spring", stiffness: 420, damping: 22 }}
                            className={cn(
                                "w-[min(100cqw,100cqh,420px)] lg:w-[min(100cqw,100cqh,464px)] shrink-0 aspect-square rounded-btn sm:rounded-card p-1.5 sm:p-3 relative group transition-[border-color,background-color] board-container",
                                // The board panel always keeps the theme colour; only the edge changes with the action
                                activeTheme.boardBg,
                                // Light-board themes (no dark cell well) keep their light board in the night UI
                                !activeTheme.cellWell && "nx-light-scope",
                                overdrive.activeMovesLeft > 0 ? "border-[3px] border-accent" :
                                comboCount >= 6 ? "border-[3px] border-ink" :
                                comboCount >= 3 ? "border-2 border-ink" :
                                "border border-line-strong"
                            )}
                        >
                            <div className="absolute inset-0 rounded-btn sm:rounded-card pointer-events-none -z-10" />
                            {!settings.batterySaver && (
                                <motion.div 
                                    className="absolute inset-x-0 -top-px h-px pointer-events-none"
                                    animate={{ opacity: [0.3, 0.8, 0.3], scaleX: [0.8, 1, 0.8] }}
                                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                                />
                            )}
                            <div 
                                role="grid"
                                aria-label={`${gridSize} by ${gridSize} Block Forge Board`}
                                className={cn("w-full h-full grid gap-[3px] sm:gap-[4px]", zenWipe && "nx-zen-wipe", settings.gridContrast && "nx-grid-contrast")}
                                style={{
                                    gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                                    gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`
                                }}
                            >
                                {/* grid > row > gridcell for screen readers; display:contents keeps the CSS grid layout */}
                                {Array.from({ length: gridSize }).map((_, r) => (
                                    <div key={`row-${r}`} role="row" aria-rowindex={r + 1} className="contents">
                                        {Array.from({ length: gridSize }).map((_, c) => renderCell(r, c))}
                                    </div>
                                ))}
                            </div>
                            {(obstacleBursts.length > 0 || blasts.length > 0) && (
                                <div className="absolute inset-1.5 sm:inset-3 pointer-events-none z-30 nx-light-scope" aria-hidden="true" data-obstacle-bursts>
                                    {obstacleBursts.map(b => {
                                        const at = { left: `${((b.c + 0.5) / gridSize) * 100}%`, top: `${((b.r + 0.5) / gridSize) * 100}%` };
                                        const tone = b.kind === 'cracked-ice' ? 'ice' : b.kind;
                                        // with many breaks at once each square throws fewer pieces
                                        const shards = obstacleBursts.length > 8 ? OBSTACLE_SHARDS.slice(0, 5) : OBSTACLE_SHARDS;
                                        return (
                                            <React.Fragment key={`${b.batch}-${b.r}-${b.c}`}>
                                                <span className={cn("nx-burst-flash absolute aspect-square", `nx-burst-${tone}`)} style={{ ...at, width: `${100 / gridSize}%` }} />
                                                <span className={cn("nx-burst-ring absolute aspect-square", `nx-burst-${tone}`)} style={{ ...at, width: `${100 / gridSize}%`, backgroundColor: 'transparent' }} />
                                                {shards.map((d, i) => (
                                                    <span
                                                        key={i}
                                                        className={cn("nx-shard-fall absolute aspect-square",
                                                            b.kind === 'stone' ? "nx-stone nx-shard-stone"
                                                            : b.kind === 'crate' ? "nx-shard-crate"
                                                            : b.kind === 'vine' ? "nx-shard-vine"
                                                            : b.kind === 'bomb' ? "nx-shard-bomb"
                                                            : b.kind === 'balloon' ? "nx-shard-balloon"
                                                            : b.kind === 'steel' ? "nx-shard-steel"
                                                            : "nx-shard-ice")}
                                                        style={{ ...at, width: `${(i % 3 === 0 ? 58 : i % 3 === 1 ? 44 : 34) / gridSize}%`, ['--dx' as string]: d.dx, ['--dy' as string]: d.dy, ['--rot' as string]: d.rot }}
                                                    />
                                                ))}
                                                {BURST_SPARKS.map((d, i) => (
                                                    <span key={`s${i}`} className={cn("nx-burst-spark absolute aspect-square", `nx-burst-${tone}`)} style={{ ...at, width: `${14 / gridSize}%`, ['--dx' as string]: d.dx, ['--dy' as string]: d.dy }} />
                                                ))}
                                            </React.Fragment>
                                        );
                                    })}
                                    {blasts.map(b => {
                                        const at = { left: `${((b.c + 0.5) / gridSize) * 100}%`, top: `${((b.r + 0.5) / gridSize) * 100}%` };
                                        return (
                                            <React.Fragment key={`blast-${b.batch}-${b.r}-${b.c}`}>
                                                <span className="nx-burst-flash nx-burst-blast absolute aspect-square" style={{ ...at, width: `${300 / gridSize}%` }} />
                                                <span className="nx-burst-ring nx-burst-blast absolute aspect-square" style={{ ...at, width: `${300 / gridSize}%`, backgroundColor: 'transparent' }} />
                                                {BURST_SPARKS.map((d, i) => (
                                                    <span key={i} className="nx-burst-spark nx-burst-bomb absolute aspect-square" style={{ ...at, width: `${22 / gridSize}%`, ['--dx' as string]: d.dx, ['--dy' as string]: d.dy }} />
                                                ))}
                                            </React.Fragment>
                                        );
                                    })}
                                </div>
                            )}
                            {stageIntro && (
                                <div className="absolute inset-x-2 top-[30%] pointer-events-none z-40 text-center nx-stage-intro" data-stage-intro role="status">
                                    <p className="font-display font-black text-[26px] leading-tight text-ink nx-callout">{stageIntro.title}</p>
                                    <p className="font-semibold text-[15px] leading-snug text-ink mt-1 nx-callout">{stageIntro.text}</p>
                                </div>
                            )}
                            {obstaclePops.length > 0 && (
                                // "+12" from each broken square in the obstacle's colour (and "+10 coins" from a crate); the score already counts them
                                <div className="absolute inset-1.5 sm:inset-3 pointer-events-none z-40" aria-hidden="true" data-obstacle-pops>
                                    {obstaclePops.map(p => (
                                        <span
                                            key={`${p.batch}-${p.r}-${p.c}`}
                                            className={cn("nx-pop nx-callout absolute flex flex-col items-center font-display font-black text-[15px] leading-none whitespace-nowrap", obstacleTone(p.kind))}
                                            style={{
                                                // kept inside the board; every other column sits a little higher so neighbours don't cover each other
                                                left: `${((p.c === 0 ? 0.05 : p.c === gridSize - 1 ? gridSize - 0.05 : p.c + 0.5) / gridSize) * 100}%`,
                                                top: `${((p.r + (p.c % 2 ? -0.45 : 0.5)) / gridSize) * 100}%`,
                                                ['--pop-x' as string]: p.c === 0 ? '0%' : p.c === gridSize - 1 ? '-100%' : '-50%',
                                            }}
                                        >
                                            {p.points > 0 && <span>+{p.points}</span>}
                                            {p.coins > 0 && <span className="flex items-center gap-0.5 text-tangerine-ink"><Coins className="w-3 h-3" aria-hidden="true" />+{p.coins}</span>}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </motion.div>
                        {/* Spare height goes mostly above the board, so it sits near the tools and pieces (shorter drags). One-hand mode puts it all above. */}
                        <div aria-hidden="true" data-board-space="bottom" className={cn("min-h-0", settings.oneHandMode ? "h-2" : "flex-1")} />
                    </div>

                    {/* MOBILE IN-MATCH LOADOUT + HOLD POCKET BAR (Desktop renders this in Right Panel) */}
                    {arePowerUpsAllowedInMode(gameMode) ? (
                    <div className={cn("lg:hidden w-full max-w-[420px] mx-auto flex items-center justify-between px-1 mt-1.5 mb-0.5 pointer-events-auto z-10 transition-all duration-(--nx-reveal) shrink-0", settings.leftHanded && "flex-row-reverse", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
                         <div className={cn("flex items-center gap-1 sm:gap-2", gameMode === 'zen' && "w-full justify-center")}>
                             <HoldTool
                                 heldBlock={heldBlock}
                                 allowed={holdAllowed}
                                 usedThisTurn={holdUsedThisTurn}
                                 canSwapNow={canSwapHoldNow}
                                 getBlockColor={getBlockColor}
                                 onSwapClick={handleHoldSwap}
                             />
                             {equippedLoadout.map((slotId, slotIdx) => {
                                 if (!slotId) {
                                     return (
                                         <ToolButton
                                             key={`empty-slot-${slotIdx}`}
                                             tool="empty"
                                             label="Empty"
                                             icon={<Plus className="w-5 h-5" aria-hidden="true" />}
                                             disabled
                                             ariaLabel={`Empty slot ${slotIdx + 1}. Choose power-ups in the Power-ups screen.`}
                                             title="Empty slot. Choose power-ups in the Power-ups screen."
                                         />
                                     );
                                 }
                                 const pMeta = POWER_UPS.find(p => p.id === slotId);
                                 const IconComp = pMeta?.icon || Zap;
                                 const count = powerUpCounts[slotId] ?? 0;
                                 const isTargeting = activeTargetPowerUp === slotId;
                                 const isUndoDisabled = slotId === 'undo' && !history;
                                 const isAvailable = (gameMode === 'zen' || count > 0) && !isUndoDisabled;

                                 return (
                                     <ToolButton
                                         key={`slot-${slotIdx}-${slotId}`}
                                         tool={slotId}
                                         label={pMeta?.title.split(' ')[0] || slotId}
                                         icon={<IconComp className="w-5 h-5" aria-hidden="true" />}
                                         count={gameMode === 'zen' ? '∞' : count}
                                         active={isTargeting}
                                         disabled={!isAvailable && !isTargeting}
                                         onClick={() => handleActivatePowerUpSlot(slotId)}
                                         ariaLabel={`${pMeta?.title || slotId} power-up (${gameMode === 'zen' ? 'unlimited' : `${count} remaining`})`}
                                         title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                                     />
                                 );
                             })}
                         </div>
                         {gameMode !== 'zen' && (
                             <ToolButton
                                 tool={gameMode === 'survival' ? 'purge' : 'hint'}
                                 label={gameMode === 'survival' ? 'Purge' : 'Hint'}
                                 icon={gameMode === 'survival'
                                     ? <Zap className="w-5 h-5 text-danger" aria-hidden="true" />
                                     : <Lightbulb className="w-5 h-5" aria-hidden="true" />}
                                 active={!!tacticalHint && gameMode !== 'survival'}
                                 onClick={handleTacticalHintOrPurge}
                                 ariaLabel={gameMode === 'survival' ? 'Purge: pressure −50% for 100 points' : 'Hint: show a good move'}
                                 title={gameMode === 'survival' ? 'Purge: pressure −50% for 100 points' : 'Hint: show a good move'}
                             />
                         )}
                    </div>
                    ) : (
                    <div className={cn("w-full max-w-[360px] sm:max-w-[420px] mx-auto flex items-center justify-center gap-3 px-4 mt-2 mb-1", gameMode !== 'puzzle' && "lg:hidden")}>
                        <div className="lg:hidden text-[13px] font-bold text-ink-muted flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-danger" />
                            {gameMode === 'hardcore' ? 'Hardcore: no power-ups or preview' : gameMode === 'puzzle' ? 'Only these 3 pieces' : 'No power-ups in the daily challenge'}
                        </div>
                        {gameMode === 'puzzle' && (
                            <span data-puzzle-undo className="contents">
                                <ToolButton
                                    tool="undo"
                                    label="Undo"
                                    icon={<Undo2 className="w-5 h-5" aria-hidden="true" />}
                                    disabled={!puzzleUndoAllowed || isGameOver}
                                    onClick={handlePuzzleUndo}
                                    ariaLabel="Undo the last move"
                                />
                            </span>
                        )}
                    </div>
                    )}

                    {/* TRAY */}
                    <div className={cn("w-full max-w-[420px] lg:max-w-[464px] mx-auto mt-1 mb-7 relative z-20 pointer-events-auto transition-all duration-(--nx-reveal) shrink-0", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
                    
                       {/* Live Tactical Telemetry, Clear Preview & Projected Points Bar */}
                       <div className="flex justify-between items-center px-2 mb-1 min-h-[22px] gap-2">
                          {(() => {
                              const pendingClearCount = potentialClears.rows.length + potentialClears.cols.length;
                              if (canShowGhostPreview(gameMode) && draggingBlock && pendingClearCount > 0) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-mint-ink font-display font-black text-[13px]">
                                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>
                                              {pendingClearCount >= 3
                                                  ? `${pendingClearCount} lines ready to clear`
                                                  : pendingClearCount === 2
                                                      ? '2 lines ready to clear'
                                                      : 'Line ready to clear'}
                                          </span>
                                          {hoverPreviewPoints !== null && (
                                              <span className="ml-1 text-mint-ink tabular-nums text-[13px]">
                                                  +{hoverPreviewPoints}
                                              </span>
                                          )}
                                      </div>
                                  );
                              }
                              if (canShowGhostPreview(gameMode) && draggingBlock && hoverPreviewPoints !== null) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-sky-ink tabular-nums font-bold text-[13px]">
                                          <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>+{hoverPreviewPoints} points if placed here</span>
                                      </div>
                                  );
                              }
                              if (shownHint) {
                                  return (
                                      <div className={cn("flex items-center gap-1.5 tabular-nums font-bold text-[13px]", TOOL_TONE.hint)} data-hint-line>
                                          <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>
                                              {shownHint === puzzleHint
                                                  ? `Hint: piece ${shownHint.trayIndex + 1} goes on the marked squares`
                                                  : <>Hint: piece {shownHint.trayIndex + 1}{shownHint.linesCleared > 0 ? ` (clears ${shownHint.linesCleared} ${shownHint.linesCleared > 1 ? 'lines' : 'line'})` : ''}</>}
                                          </span>
                                      </div>
                                  );
                              }
                              // Nothing to say: the line stays empty (no piece count or board fill, 1.3.0)
                              return null;
                          })()}
                       </div>
               
               <div data-tray className="h-[clamp(92px,15dvh,150px)] flex items-center justify-center gap-4 sm:gap-8 p-2 border-t border-line">
                {blocksInTray.map((block, idx) => {
                    if (!block) return <div key={idx} className="w-24 h-24 sm:w-28 sm:h-28" />;

                    const isPlayable = boardTelemetry.playableTrayIndices[idx] !== false;
                    const isHintedPiece = shownHint?.trayIndex === idx;

                    return (
                        <div key={idx} className={cn(
                            "w-24 h-24 sm:w-28 sm:h-28 flex flex-col items-center justify-center relative touch-none group rounded-btn transition-all",
                            isHintedPiece && "ring-2 ring-ink bg-surface-soft"
                        )}>
                            {/* No labels on pieces (1.3.0): a piece that can't fit is dimmed, and its name says so to screen readers */}
                            {(draggingBlock?.originalIndex !== idx) && (
                                <motion.div 
                                    initial={{ scale: 0.75, opacity: 0, y: 18 }}
                                    animate={{ 
                                        scale: 1, 
                                        opacity: 1, 
                                        y: 0,
                                        rotate: 0
                                    }}
                                    transition={{
                                        type: "spring", 
                                        stiffness: 480, 
                                        damping: 28, 
                                        delay: idx * 0.025 
                                    }}
                                    whileHover={{ 
                                        scale: 1.18, 
                                        y: -10,
                                        transition: { duration: 0.14 }
                                    }}
                                    className="relative cursor-pointer touch-none rounded-nx-sm"
                                    role="button"
                                    tabIndex={0}
                                    aria-label={`Tray piece ${idx + 1}${block.type !== 'standard' ? ` (${block.type === 'multiplier' ? 'score ×2' : block.type})` : ''}${!isPlayable ? ', no room for it now' : ''}. Press ${idx + 1} or Enter to select for keyboard placement.`}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            window.dispatchEvent(new KeyboardEvent('keydown', { key: String(idx + 1) }));
                                        }
                                    }}
                                    onPointerDown={(e) => {
                                        if (isGameOver || isPaused || campaignWon || (gameMode === 'puzzle' && puzzleStatus !== 'in_progress') || clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return; // Prevent interaction
                                        // One finger per drag: ignore a second finger, a second tray touch mid-drag and non-left mouse buttons
                                        if (!canStartPointerDrag(e, activePointerIdRef.current)) return;
                                        e.preventDefault();
                                        activePointerIdRef.current = e.pointerId;
                                        // Capture on the tray, which stays mounted (the piece itself unmounts while it is dragged),
                                        // so the drag keeps its pointer even if the finger leaves the window edge
                                        const trayEl = (e.currentTarget as HTMLElement).closest('[data-tray]') as HTMLElement | null;
                                        captureElRef.current = trayEl;
                                        try { trayEl?.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
                                        clearTacticalHint();
                                        audio.playPickup();
                                        cachedGridRectRef.current = gridRef.current?.getBoundingClientRect() || null;
                                        boardGeomRef.current = measureBoardGeom(gridRef.current, gridSize);
                                        dragPosRef.current = { x: e.clientX, y: e.clientY };
                                        setDragPos({ x: e.clientX, y: e.clientY });
                                        setKbCursor(null); // touch/mouse drag: show the floating piece, not the keyboard preview
                                        setDraggingBlock({ block, originalIndex: idx });
                                    }}
                                >
                                    {block.type !== 'standard' && (
                                        <span data-special-mark={block.type} className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none" aria-hidden="true">
                                            {block.type === 'bomb' ? <Bomb className="w-5 h-5 text-on-ink" strokeWidth={2.5} />
                                                : block.type === 'gold' ? <Coins className="w-5 h-5 text-ink" strokeWidth={2.5} />
                                                : <span className="font-display font-black text-[15px] leading-none text-on-ink">×2</span>}
                                        </span>
                                    )}
                                    <div
                                       className={cn(
                                           "grid gap-[2px] transition-[opacity,filter]",
                                           // Dim only the piece (a piece that cannot fit)
                                           !isPlayable && "opacity-45 grayscale-[35%]"
                                       )}
                                       style={{ 
                                           gridTemplateColumns: `repeat(${block.grid[0].length}, 1fr)`
                                       }}
                                    >
                                        {block.grid.map((row, r) => 
                                            row.map((cell, c) => {
                                                if (cell === 0) return null;
                                                return (
                                                <div 
                                                    key={`${r}-${c}`} 
                                                    
                                                    className={cn(
                                                        "sm:rounded-cell transition-all block-pop nx-tile",
                                                        getBlockColor(block.color)
                                                   )}
   style={{ 
        gridColumn: c + 1, 
        gridRow: r + 1, 
        // Fit the tray on short phones: never taller than the tray area allows
        width: trayCellSize(block.grid),
        height: trayCellSize(block.grid),
   }} 
                                                />
                                                );
                                            })
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    );
                })}
               </div>
                    </div>
                </div>

                {/* DESKTOP RIGHT PANEL: Hold, power-ups, hint (no boxes) */}
                <RightToolsPanel
                    dimmed={isPaused || isGameOver}
                    gameMode={gameMode}
                    holdAllowed={holdAllowed}
                    holdUsedThisTurn={holdUsedThisTurn}
                    heldBlock={heldBlock}
                    canSwapHoldNow={canSwapHoldNow}
                    getBlockColor={getBlockColor}
                    handleHoldSwap={handleHoldSwap}
                    equippedLoadout={equippedLoadout}
                    powerUpCounts={powerUpCounts}
                    activeTargetPowerUp={activeTargetPowerUp}
                    hasUndoHistory={Boolean(history)}
                    handleActivatePowerUpSlot={handleActivatePowerUpSlot}
                    handleTacticalHintOrPurge={handleTacticalHintOrPurge}
                    tacticalHint={tacticalHint}
                />

            </div>


            {/* DRAGGING CLONE (Direct-DOM 120Hz position tracking for zero lag) */}
            <AnimatePresence>
                {/* Hidden for keyboard play: the on-board preview already shows where the piece goes */}
                {draggingBlock && !isGameOver && !kbCursor && cloneGeom && (
                    <motion.div 
                        ref={dragCloneRef}
                        initial={{ scale: 0.75, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.75, opacity: 0 }}
                        transition={
                             settings.inputResponsive === 'Smooth'
                             ? { type: "spring", stiffness: 320, damping: 28 }
                             : settings.inputResponsive === 'Instant'
                             ? { type: "spring", stiffness: 1400, damping: 48 }
                             : { type: "spring", stiffness: 680, damping: 32 }
                        }
                        className="fixed pointer-events-none z-[100] will-change-transform"
                        style={{ 
                            left: dragPosRef.current.x || dragPos.x, 
                            top: dragPosRef.current.y || dragPos.y,
                            // Same geometry as the landing maths in handlePointerMove (see boardGeomRef)
                            x: -(cloneGeom.pitch * draggingBlock.block.grid[0].length) / 2 + cloneGeom.gap / 2,
                            y: -(cloneGeom.pitch * draggingBlock.block.grid.length) - dragLift(settings.dragSens) + cloneGeom.gap / 2,
                            transformOrigin: '50% 100%',
                        }}
                    >
                        {/* Finger Trail Sparkles / Glow */}
                        <div className="absolute inset-0 pointer-events-none -z-10">
                        </div>
                        
                        {(() => {
                           // Board-sized squares, so the floating piece matches the board exactly
                           const pSize = Math.max(8, cloneGeom.pitch - cloneGeom.gap);
                           
                           return (
                               <div 
                                  className="grid filter" 
                                  style={{ 
                                      gap: cloneGeom.gap,
                                      gridTemplateColumns: `repeat(${draggingBlock.block.grid[0].length}, ${pSize}px)`
                                  }}
                               >
                                   {draggingBlock.block.grid.map((row, r) => 
                                       row.map((cell, c) => {
                                           if (cell === 0) return null;
                                           return (
                                           <div 
                                               key={`${r}-${c}`} 
                                               className={cn(
                                                   "rounded-cell border nx-tile block-tactile",
                                                   getBlockColor(draggingBlock.block.color),
                                                   draggingBlock.block.type !== 'standard' && ""
                                               )}
                                               style={{ width: pSize, height: pSize, gridColumn: c + 1, gridRow: r + 1 }}
                                           >
                                           </div>
                                           );
                                       })
                                   )}
                               </div>
                           );
                        })()}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* FLOATING CALLOUTS OVERLAY */}
            {/* Unmounted at game over so no callout (or its exit animation) sits on the game-over card */}
            {!isGameOver && (
                <FloatingCalloutsLayer
                    items={floatingTexts}
                    onRemove={(id) => setFloatingTexts(prev => prev.filter(x => x.id !== id))}
                />
            )}

            {/* MODULAR GAME OVER SCREEN */}
            <GameOverModal
                isOpen={isGameOver}
                dialogRef={gameOverDialogRef}
                gameMode={gameMode}
                score={score}
                bestScore={bestScore}
                sessionTime={sessionTime}
                stats={stats}
                gridSize={gridSize}
                overdriveActivations={overdrive.activations}
                campaignStage={campaignConfig.stage}
                campaignGoalText={describeCampaignGoal(campaignConfig)}
                campaignStars={campaignResult.stars}
                campaignOutOfMoves={campaignResult.outOfMoves}
                campaignWon={campaignWon}
                puzzleStage={puzzleDef.stage}
                puzzleStatus={puzzleStatus}
                continuesUsed={continuesUsed}
                maxContinuesAllowed={maxContinuesAllowed}
                eventTokens={matchEventTokens}
                onRevive={handleRevive}
                onNextCampaignStage={() => {
                    // The game picks: the next stage not cleared, or the one with the fewest stars
                    setCampaignStage(pickNextCampaignStage());
                    handleRetry();
                }}
                onNextPuzzleStage={() => {
                    setPuzzleStage(pickNextPuzzle());
                    handleRetry();
                }}
                onUndoLastMove={gameMode === 'puzzle' && puzzleUndoAllowed ? handlePuzzleUndo : undefined}
                onRetry={() => {
                    // "Try again" replays the same stage or puzzle, even after it was cleared
                    settleLevelAttempt();
                    if (gameMode === 'level' || gameMode === 'campaign') setCampaignStage(campaignConfig.stage);
                    if (gameMode === 'puzzle') setPuzzleStage(puzzleDef.stage);
                    handleRetry();
                }}
                onGoBack={() => {
                    settleLevelAttempt();
                    onGoBack();
                }}
            />

            <HowToPlayModal isOpen={showHowTo} onClose={closeHowTo} campaign={isCampaignGame} />
            <ObstacleIntroModal kind={showHowTo || isGameOver ? null : obstacleIntro} onClose={closeObstacleIntro} />


            {/* MODULAR PAUSE MENU & RESTART CONFIRM */}
            <PauseOverlayModal
                isOpen={isPaused && !isGameOver}
                showRestartConfirm={showRestartConfirm}
                dialogRef={pauseDialogRef}
                gameMode={gameMode}
                score={score}
                bestScore={bestScore}
                formattedTime={formatTime(sessionTime)}
                isAudioMuted={isAudioMuted}
                onResume={() => setIsPaused(false)}
                onRestartIntent={handleRestartIntent}
                onConfirmRestart={() => {
                    setShowRestartConfirm(false);
                    handleRetry();
                    setIsPaused(false);
                }}
                onCancelRestart={() => setShowRestartConfirm(false)}
                onSaveAndExit={handleSaveAndExit}
                onOpenHowToPlay={() => setShowHowTo(true)}
                onToggleMute={() => {
                    const muted = audio.toggleMute();
                    setIsAudioMuted(muted);
                    setSrAnnouncement(muted ? 'Audio muted.' : 'Audio unmuted.');
                }}
                onOpenSettings={onOpenSettings}
            />

        </div>
    );
}
