import { setUsePRNG, getDailySeed, getWeeklySeed } from './PRNG';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Pause, Settings, Trophy, ShieldAlert, Shield, Crosshair, Zap, Flame, Crown, Cloud, Target, Sparkles, Timer, Ghost, Skull, Dna, Lock, Volume2, VolumeX, Lightbulb, Keyboard, Magnet } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  createEmptyGrid, getRandomBlocks, canPlaceBlock, placeBlock, checkLines, 
  getPotentialClears, GRID_SIZE, COLORS, BlockShape,
  evaluatePlacementMove, loadIsolatedSession, saveIsolatedSession, clearIsolatedSession,
  createUndoSnapshot, UndoSnapshot,
  isCountdownMode, getInitialSessionTime, canShowGhostPreview, arePowerUpsAllowedInMode,
  doesModeDrainMomentumFatal, createCampaignStageConfig, createPuzzleDefinition,
  evaluatePuzzleOutcome, computeSimulatedGhostScore, generateNeonTargetZones,
  executePowerUpAction, STONE_CELL_VALUE, ICE_CELL_VALUE,
  getBoardTelemetry, findBestTacticalMove, type TacticalMoveHint,
  findMagneticSnapCell, canUseHoldSlotInMode, executeHoldPieceSwap,
  isOverdriveScoreBoostAllowed, advanceOverdriveState, type OverdriveState
} from './GameEngine';
import { audio } from './AudioEngine';
import { validateDailyReplayDetailed, ReplayAction } from './ReplayValidator';
import { ALL_THEMES, type ThemeProps } from './ThemesSystem';
import {
  getBestScore, updateBestScore, getCoins, setCoins, addCoins, addXp,
  getPowerUpCount, consumePowerUp, spendTickets,
  getEquippedLoadout, getSelectedDnaMutation, DNA_MUTATIONS,
  getCampaignStage, setCampaignStage, completeCampaignStage,
  getPuzzleStage, setPuzzleStage, completePuzzleStage,
  getEventTokens, setEventTokens, addEventTokens, MAX_EVENT_TOKENS_PER_MATCH, subscribeToEconomyUpdates
} from './EconomyManager';
import { POWER_UPS } from './PowerUpsSystem';
import {
  DEFAULT_GAME_SETTINGS,
  loadGameSettings,
  getRankTier,
  type GameSettings,
  type MatchStats,
  type FloatingCallout,
} from './game/GameTypes';
import { HowToPlayModal, hasSeenHowToPlay, markHowToPlaySeen } from './game/HowToPlay';
import { recordFinishedGame } from './lifetimeStats';
import {
  AnimatedCounter,
  LineClearParticles,
  ClearShine,
  FloatingCalloutsLayer,
  OverdriveMeterBar,
  HoldSlotWidget,
} from './game/GameVfx';
import { GameOverModal, PauseOverlayModal } from './game/GameOverlays';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Tray piece cell size: the old fixed sizes, capped so the tallest piece fits the tray height.
const trayCellSize = (grid: number[][]) => {
    const n = Math.max(grid.length, grid[0].length);
    const base = n > 5 ? 14 : n > 4 ? 18 : 26;
    return `min(${base}px, calc((clamp(84px, 13dvh, 128px) - 14px) / ${n}))`;
};

export default function GameBoard({ onGoBack, onOpenSettings, gridSize = 8, gameMode = 'endless' }: { onGoBack: () => void, onOpenSettings?: () => void, gridSize?: number, gameMode?: 'endless' | 'classic' | 'zen' | 'survival' | 'daily' | 'weekly' | string }) {
    const [grid, setGrid] = useState(createEmptyGrid(gridSize));
    const [score, setScore] = useState(0);
    const [bestScore, setBestScore] = useState(() => getBestScore(gridSize));
    const [blocksInTray, setBlocksInTray] = useState<(BlockShape | null)[]>([]);
    
    const [draggingBlock, setDraggingBlock] = useState<{ block: BlockShape, originalIndex: number } | null>(null);
    const [dragPos, setDragPos] = useState({ x: 0, y: 0 });
    const dragPosRef = useRef({ x: 0, y: 0 });
    const dragCloneRef = useRef<HTMLDivElement | null>(null);
    const cachedGridRectRef = useRef<DOMRect | null>(null);
    const [hoverCell, setHoverCell] = useState<{ row: number, col: number } | null>(null);
    const [potentialClears, setPotentialClears] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    
    const [clearingLines, setClearingLines] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    const [almostFullLines, setAlmostFullLines] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    const [comboCount, setComboCount] = useState<number>(0);
    const [momentum, setMomentum] = useState<number>(doesModeDrainMomentumFatal(gameMode) ? 100 : 0);
    const [pressure, setPressure] = useState<number>(0); // 0 to 100 for Survival
    const [lastActionTime, setLastActionTime] = useState<number>(Date.now());
    const [turnsPlayed, setTurnsPlayed] = useState<number>(0);
    const [floatingTexts, setFloatingTexts] = useState<{ id: number, text: string, x: number, y: number, color: string }[]>([]);
    const [boardScale, setBoardScale] = useState(1);
    const [history, setHistory] = useState<UndoSnapshot<ReplayAction> | null>(null);
    const [lastPlaced, setLastPlaced] = useState<{r: number, c: number}[]>([]);
    const [multiplier, setMultiplier] = useState<{ active: boolean, duration: number }>({ active: false, duration: 0 });
    const [dailyReplay, setDailyReplay] = useState<ReplayAction[]>([]);
    const [activeTargetPowerUp, setActiveTargetPowerUp] = useState<string | null>(null);
    const hammerTargetMode = activeTargetPowerUp === 'hammer';
    const [equippedLoadout, setEquippedLoadoutState] = useState<(string | null)[]>(() => getEquippedLoadout());
    const [freezeTimeRemaining, setFreezeTimeRemaining] = useState<number>(0);

    // Phase 2 Mode States
    const [campaignConfig, setCampaignConfig] = useState(() => createCampaignStageConfig(getCampaignStage(), gridSize));
    const [campaignWon, setCampaignWon] = useState(false);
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
    const startingBestRef = useRef<number>(getBestScore(gridSize));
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
            setBestScore(getBestScore(gridSize));
        };
        syncPowerUps();
        return subscribeToEconomyUpdates(syncPowerUps);
    }, [gridSize]);
    
    const [isBoardPulsing, setIsBoardPulsing] = useState(false);
    const [shakeIntensity, setShakeIntensity] = useState(0);
    const [isScoreGlowing, setIsScoreGlowing] = useState(false);
    const [lastClearData, setLastClearData] = useState<{ rows: number[], cols: number[] }>({ rows: [], cols: [] });
    
    // Theme state
    const [activeTheme, setActiveTheme] = useState<ThemeProps>(ALL_THEMES[0]);

    useEffect(() => {
        const loadTheme = () => {
            const saved = localStorage.getItem('nx_active_theme');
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
        if (colorIndex >= 1 && colorIndex <= 6 && activeTheme.blockColors.length > 0) {
            // cycle through available colors in the theme
            return activeTheme.blockColors[(colorIndex - 1) % activeTheme.blockColors.length];
        }
        return COLORS[colorIndex] || COLORS[0];
    };
    
    // New stats & game over state
    const [isGameOver, setIsGameOver] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    // First-run how-to-play (untimed modes only, so a running clock never penalises reading)
    const [showHowTo, setShowHowTo] = useState<boolean>(() => !hasSeenHowToPlay() && !isCountdownMode(gameMode));
    const closeHowTo = useCallback(() => { markHowToPlaySeen(); setShowHowTo(false); }, []);
    const [showRestartConfirm, setShowRestartConfirm] = useState(false);
    const [sessionStartTime, setSessionStartTime] = useState(Date.now());
    const [sessionTime, setSessionTime] = useState(0);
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
    const matchRewardsGrantedRef = useRef<boolean>(false);
    const gameplayTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

    const scheduleGameplayTimeout = (fn: () => void, delayMs: number) => {
        const id = setTimeout(() => {
            gameplayTimeoutsRef.current.delete(id);
            fn();
        }, delayMs);
        gameplayTimeoutsRef.current.add(id);
        return id;
    };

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
                text: `${currentRank} PROMOTED!`, 
                x: window.innerWidth / 2, 
                y: window.innerHeight / 2, 
                color: `${getRankTier(score).color} font-black text-4xl sm:text-6xl` 
            }]);
            
            audio.playReward(); // Huge audio and haptic fanfare
        }

        const milestones = [10000, 25000, 50000, 100000, 200000, 500000];
        for (let m of milestones) {
            if (score >= m && lastMilestone.current < m) {
                lastMilestone.current = m;
                setFloatingTexts(prev => [...prev, { 
                    id: Date.now() + 1, 
                    text: `${m.toLocaleString()} PTS!`, 
                    x: window.innerWidth / 2, 
                    y: window.innerHeight / 2 + 50, 
                    color: "text-ink font-black text-3xl"
                }]);
                break; // Only trigger one at a time
            }
        }
    }, [score]);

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
                              setFloatingTexts(ft => [...ft, { id: Date.now(), text: `• BREATHE •` , x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-success opacity-60 font-serif" }]);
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
                            setFloatingTexts(ft => [...ft, { id: Date.now(), text: "Virus spread", x: window.innerWidth / 2, y: window.innerHeight / 2 - 80, color: "text-danger font-bold text-xs" }]);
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
                const level = Math.floor(score / 2000) + 1;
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
        setPuzzleStatus('in_progress');
        setIsGameOver(false);
        setIsPaused(false);
        setShowRestartConfirm(false);
        setContinuesUsed(0);
        matchRewardsGrantedRef.current = false;
        setDailyReplay([]);
        setMatchEventTokens(0);
        setNeonStep(0);
        setBestScore(getBestScore(gridSize));
        setEquippedLoadoutState(getEquippedLoadout());
        setDnaMutation(getSelectedDnaMutation());

        if (gameMode === 'daily') {
             setUsePRNG(true, getDailySeed());
             clearIsolatedSession(localStorage, gameMode, gridSize);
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
             const pDef = createPuzzleDefinition(getPuzzleStage(), gridSize);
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
             const restored = loadIsolatedSession(localStorage, gameMode, gridSize);
             if (restored) {
                 setGrid(restored.grid);
                 setScore(restored.score);
                 setBlocksInTray(restored.blocksInTray);
                 setComboCount(restored.comboCount);
                 setTurnsPlayed(restored.turnsPlayed);
                 setMomentum(restored.momentum);
                 setPressure(restored.pressure);
                 setMultiplier(restored.multiplier);
                 setStats(restored.stats);
                 setSessionTime(restored.sessionTime);
                 if (gameMode === 'level' || gameMode === 'campaign') {
                     setCampaignConfig(createCampaignStageConfig(getCampaignStage(), gridSize));
                 }
                 if (gameMode === 'event') {
                     setNeonZones(generateNeonTargetZones(gridSize, restored.turnsPlayed));
                 }
             } else {
                 let freshGrid = createEmptyGrid(gridSize);
                 if (gameMode === 'level' || gameMode === 'campaign') {
                     const cfg = createCampaignStageConfig(getCampaignStage(), gridSize);
                     setCampaignConfig(cfg);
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
                 setBlocksInTray(getRandomBlocks(3, freshGrid, gameMode === 'endless' || gameMode === 'zen', 0));
             }
        }
        
        setSessionStartTime(Date.now());
        return () => {
            clearGameplayTimeouts();
            audio.clearPendingSfx();
            audio.stopMusic();
        };
    }, [gridSize, gameMode]);

    // Sync Best Score using EconomyManager (F-09) with accurate once-per-run celebration
    useEffect(() => {
        if (score > bestScore && score > 0) {
            if (startingBestRef.current > 0 && !celebratedNewBestRef.current) {
                celebratedNewBestRef.current = true;
                audio.playReward();
                setSrAnnouncement(`New personal best score: ${score.toLocaleString()}`);
                setFloatingTexts(prev => [
                    ...prev,
                    {
                        id: Date.now() + 1,
                        text: "New best",
                        x: window.innerWidth / 2,
                        y: 110,
                        color: "text-ink font-black text-xl"
                    }
                ]);
            }
            setBestScore(score);
            updateBestScore(gridSize, score);
            setStats(prev => ({ ...prev, isNewBest: true }));
        }
    }, [score, bestScore, gridSize]);

    useEffect(() => {
        if (!draggingBlock || isPaused || isGameOver) return;

        let rafId = 0;

        const handlePointerMove = (e: PointerEvent) => {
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
            const rect = cachedGridRectRef.current || gridRef.current?.getBoundingClientRect() || null;
            if (rect && rect.width > 0) {
                const cellSize = rect.width / gridSize;
                
                // Adjust for finger offset so piece stays clearly visible above the thumb/finger
                const sensOffset = (settings.dragSens - 50); // -50 to +50
                const offsetX = e.clientX - rect.left - (cellSize * draggingBlock.block.grid[0].length) / 2;
                const offsetY = e.clientY - rect.top - (cellSize * draggingBlock.block.grid.length) - 40 - sensOffset; 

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
                        let pieceCells = 0;
                        for (const rArr of draggingBlock.block.grid) {
                            for (const cVal of rArr) {
                                if (cVal !== 0) pieceCells++;
                            }
                        }
                        const totalClears = clears.rows.length + clears.cols.length;
                        let est = pieceCells * 10 + (totalClears > 0 ? totalClears * 100 * (comboCount + 1) : 0);
                        if (multiplier.active) est *= 2;
                        if (overdrive.activeMovesLeft > 0 && overdriveBoostAllowed) est = Math.round(est * 1.5);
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

        const handlePointerCancel = () => {
            setDraggingBlock(null);
            setHoverCell(null);
            setHoverPreviewPoints(null);
            setKbCursor(null);
            setPotentialClears({ rows: [], cols: [] });
        };

        const handlePointerUp = () => {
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
                        finalGrid,
                        clearedRows,
                        clearedCols,
                        linesCleared,
                        isCross,
                        isMega,
                        isPerfect,
                        isRisk,
                        virusesCleared,
                        obstaclesCleared,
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

                    // Record for daily mode
                    if (gameMode === 'daily') {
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
                            popColor = "text-success font-extrabold text-2xl";
                        } else if (gameMode === 'classic') {
                            setMomentum(newMomentum);
                            popText = "ENERGY REFILL +30";
                            popColor = "text-success font-extrabold text-2xl";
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
                                    setFloatingTexts(ft => [...ft, { id: Date.now() + 5, text: `Virus cleared ×${virusesCleared}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-success font-bold" }]);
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
                                msg = `COMBO x${newCombo}\n` + msg;
                                clr = "text-ink";
                                if (newCombo > 3) voiceMsg = "Unbelievable combo!";
                                else voiceMsg = "Nice combo!";
                            }
                            if (multiplier.active) msg += "\n2x MULTI!";
                            if (isPerfect) {
                                msg = "PERFECT CLEAR!\n" + msg;
                                clr = "text-ink font-extrabold";
                                voiceMsg = "Perfect!";
                            }
                            if (isRisk) {
                                msg += "\nCOMEBACK BONUS!";
                                clr = "text-danger";
                                voiceMsg += " Nice comeback!";
                            }
                            if (precisionBonus > 0 && !isPerfect) {
                                msg += "\nPRECISION!";
                            }
                            if (momentum >= 80) {
                                msg += "\nMOMENTUM BONUS!";
                                clr = "text-success";
                            }
                            if (awardedCoins > 0) {
                                msg += `\n+${awardedCoins} COINS!`;
                            }

                            if (voiceMsg) {
                                audio.announce(voiceMsg);
                                msg = voiceMsg.toUpperCase() + "\n" + msg;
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
                                if (precisionBonus > 0) popText += "\nPRECISION";
                                if (momentum >= 80) {
                                    popText += "\nMOMENTUM!";
                                    popColor = "text-success";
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
                            text: `NEON ZONE CLEARED! +${tokensToGrant} TOKENS`,
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2 - 90,
                            color: "text-ink font-black text-base"
                        }]);
                    }

                    // Campaign obstacle clear callout & stage win check
                    if (gameMode === 'level' || gameMode === 'campaign') {
                        if (obstaclesCleared > 0) {
                            setFloatingTexts(prev => [...prev, {
                                id: Date.now() + 11,
                                text: `OBSTACLE CRUSHED x${obstaclesCleared}!`,
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 70,
                                color: "text-ink font-black text-sm"
                            }]);
                        }
                        if (updatedTotalScore >= campaignConfig.targetScore && !campaignWon) {
                            setCampaignWon(true);
                            const completion = completeCampaignStage(campaignConfig.stage, campaignConfig.rewardCoins);
                            addXp(250);
                            audio.playReward();
                            setFloatingTexts(prev => [...prev, {
                                id: Date.now() + 12,
                                text: completion.firstClear
                                    ? `STAGE ${campaignConfig.stage} CLEARED! +${completion.coinsAwarded} COINS`
                                    : `STAGE ${campaignConfig.stage} CLEARED!`,
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 40,
                                color: "text-success font-black text-2xl"
                            }]);
                            scheduleGameplayTimeout(() => {
                                audio.stopMusic();
                                setIsGameOver(true);
                            }, 550);
                        }
                    }

                    // Add floating text
                    if (settings.comboPopups && popText) {
                        const dropX = dragPosRef.current.x || dragPos.x;
                        const dropY = dragPosRef.current.y || dragPos.y;
                        setFloatingTexts(prev => [...prev, { id, text: popText, x: dropX, y: dropY, color: popColor }]);
                        setTimeout(() => setFloatingTexts(prev => prev.filter(t => t.id !== id)), 750);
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
                            addXp(180);
                            audio.playReward();
                            setFloatingTexts(prev => [...prev, {
                                id: Date.now() + 15,
                                text: res.firstSolve ? `PUZZLE SOLVED! +${res.coinsAwarded} COINS` : `Puzzle solved`,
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
                                audio.playGameOver();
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

        return () => {
            if (rafId) cancelAnimationFrame(rafId);
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
            window.removeEventListener('pointercancel', handlePointerCancel);
            window.removeEventListener('blur', handlePointerCancel);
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

        let canMove = false;
        for (let b of validBlocks) {
            // Check bomb logic
            if (b.type === 'bomb' || b.type === 'multiplier' || b.type === 'gold') {
                 // Spells can always be played as long as there is any cell
                 canMove = true;
                 break;
            }

            for (let r = 0; r < gridSize; r++) {
                for (let c = 0; c < gridSize; c++) {
                    if (canPlaceBlock(grid, b, r, c)) {
                        canMove = true;
                        break;
                    }
                }
                if (canMove) break;
            }
            if (canMove) break;
        }

        if (!canMove && !isGameOver) {
            if (gameMode === 'zen') {
                // Zen Renewal (Endless reincarnation)
                audio.playReward();
                setGrid(createEmptyGrid(gridSize));
                setBlocksInTray(getRandomBlocks(3, createEmptyGrid(gridSize), true, 0));
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "Zen renewal", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-success font-bold text-3xl" }]);
                setAlmostFullLines({ rows: [], cols: [] });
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
                if (phoenixRes.valid && consumePowerUp('phoenix', 1)) {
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
                    setSrAnnouncement('Phoenix Save auto-triggered! Board center cleared.');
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
                const seed = getDailySeed();
                const outcome = validateDailyReplayDetailed(seed, dailyReplay, score, gridSize, 'daily');

                if (outcome.valid) {
                    localStorage.setItem('nx_daily_played_' + seed, score.toString());
                    localStorage.setItem('nx_daily_replay_' + seed, JSON.stringify(dailyReplay));
                    
                    let currentLB: any[] = [];
                    try {
                        const parsedLB = JSON.parse(localStorage.getItem('nx_daily_leaderboard_' + seed) || '[]');
                        if (Array.isArray(parsedLB)) currentLB = parsedLB;
                    } catch {
                        currentLB = [];
                    }
                    currentLB = currentLB.filter((p: any) => p && p.id !== 'me');
                    currentLB.push({
                        id: 'me',
                        name: localStorage.getItem('nx_opt_username') || 'You',
                        score: score,
                        isMe: true
                    });
                    try {
                        localStorage.setItem('nx_daily_leaderboard_' + seed, JSON.stringify(currentLB));
                    } catch {
                        // Ignore storage quota errors
                    }
                } else {
                    console.warn("Daily replay verification mismatch:", outcome.reason);
                    // Preserve legitimate player's score on screen and record daily completion safely
                    localStorage.setItem('nx_daily_played_' + seed, score.toString());
                    setFloatingTexts(prev => [...prev, {
                        id: Date.now(),
                        text: "Replay sync notice",
                        x: window.innerWidth / 2,
                        y: 120,
                        color: "text-ink font-bold text-xs"
                    }]);
                }
            }
            
            // Economy rewards via EconomyManager (Wealth Charm 'pass_coins' adds +5% coin bonus, idempotent per match)
            if (score > 0 && !matchRewardsGrantedRef.current) {
                matchRewardsGrantedRef.current = true;
                addXp(score);
                const baseCoins = Math.floor(score / 100) + 10;
                const earnedCoins =
                    (powerUpCounts['pass_coins'] ?? 0) > 0 || getPowerUpCount('pass_coins') > 0
                        ? Math.ceil(baseCoins * 1.05)
                        : baseCoins;
                addCoins(earnedCoins);
            }
        }
    }, [grid, blocksInTray, draggingBlock, gridSize, isGameOver, score, dailyReplay, gameMode, clearingLines, campaignWon, powerUpCounts, comboCount, momentum, pressure, multiplier, freezeTimeRemaining]);

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden && !isGameOver) {
                setIsPaused(true);
            }
        };
        
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [isGameOver]);

    // Lifetime stats for the profile: recorded once when a game ends
    const recordedGameOverRef = useRef(false);
    useEffect(() => {
        if (!isGameOver) { recordedGameOverRef.current = false; return; }
        if (recordedGameOverRef.current) return;
        recordedGameOverRef.current = true;
        recordFinishedGame({ linesCleared: stats.linesCleared, maxCombo: stats.maxCombo, seconds: sessionTime });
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
            if (showHowTo) return;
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
    }, [showHowTo, activeTargetPowerUp, draggingBlock, isGameOver, isPaused, showRestartConfirm, blocksInTray, kbCursor, hoverCell, gridSize, gameMode, grid, heldBlock, holdUsedThisTurn, momentum]);
    
    // Blitz 3:00 ('time_attack') and Weekly Tournament ('weekly') Countdown Expiry
    useEffect(() => {
        if (isCountdownMode(gameMode) && sessionTime === 0 && !isGameOver) {
            setIsGameOver(true);
            audio.stopMusic();
            audio.playGameOver();
            if (gameMode === 'weekly') {
                localStorage.setItem('nx_weekly_played', score.toString());
            }
            if (score > 0 && !matchRewardsGrantedRef.current) {
                matchRewardsGrantedRef.current = true;
                addXp(score);
                const baseCoins = Math.floor(score / 100) + 15;
                const earnedCoins =
                    (powerUpCounts['pass_coins'] ?? 0) > 0 || getPowerUpCount('pass_coins') > 0
                        ? Math.ceil(baseCoins * 1.05)
                        : baseCoins;
                addCoins(earnedCoins);
            }
        }
    }, [sessionTime, gameMode, isGameOver, score, powerUpCounts]);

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
                    // Zen Mode rewards: Every 60 seconds of zen playback gives 50 coins passively
                    if (gameMode === 'zen' && newTime > 0 && newTime % 60 === 0) {
                        addCoins(50);
                        setScore(s => s + 50);
                        setFloatingTexts(ft => [...ft, { id: Date.now(), text: "+50 ZEN COINS", x: window.innerWidth / 2, y: window.innerHeight / 2 - 50, color: "text-ink font-bold opacity-80" }]);
                    }
                    return newTime;
                });
                return 0;
            });
        }, 1000);
        return () => clearInterval(interval);
    }, [isPaused, isGameOver, gameMode]);

    // Continuous Auto-Save (Isolated by Mode + Grid Size - F-07)
    useEffect(() => {
        if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
        if (!isGameOver && turnsPlayed > 0 && gameMode !== 'daily' && gameMode !== 'weekly' && gameMode !== 'puzzle') {
            saveIsolatedSession(localStorage, {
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
                sessionTime
            });
            
            setShowSaveIndicator(true);
            const t = setTimeout(() => setShowSaveIndicator(false), 2000);
            return () => clearTimeout(t);
        } else if (isGameOver) {
            clearIsolatedSession(localStorage, gameMode, gridSize);
        }
    }, [grid, score, blocksInTray, comboCount, turnsPlayed, momentum, pressure, multiplier, stats, sessionTime, isGameOver, gridSize, gameMode, clearingLines]);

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
            saveIsolatedSession(localStorage, {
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
                sessionTime
            });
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
                    saveIsolatedSession(localStorage, {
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
                        sessionTime
                    });
                }
                if (!isGameOver && !isPaused) {
                    setIsPaused(true);
                }
                audio.stopMusic();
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
        setPuzzleStatus('in_progress');
        
        if (gameMode === 'daily') {
             setUsePRNG(true, getDailySeed());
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
            const cfg = createCampaignStageConfig(getCampaignStage(), gridSize);
            setCampaignConfig(cfg);
            const initGrid = cfg.initialGrid.map(r => [...r]);
            setGrid(initGrid);
            setBlocksInTray(getRandomBlocks(3, initGrid, false, 0));
        } else {
            const empty = createEmptyGrid(gridSize);
            setGrid(empty);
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
        startingBestRef.current = getBestScore(gridSize);
        celebratedNewBestRef.current = false;
        matchRewardsGrantedRef.current = false;
        setIsGameOver(false);
        audio.playMusic(gameMode === 'zen' ? 'zen' : 'game');
    };

    // Handle Second Wind Revive (ad-free 5x5 center clear; 'pass_revive' grants an extra revive)
    const maxContinuesAllowed = (powerUpCounts['pass_revive'] ?? 0) > 0 ? 2 : 1;
    const handleRevive = () => {
        if (continuesUsed >= maxContinuesAllowed) return;
        if (continuesUsed >= 1 && (powerUpCounts['pass_revive'] ?? 0) > 0) {
            consumePowerUp('pass_revive', 1);
        }
        setContinuesUsed(prev => prev + 1);

        // Clear a 5x5 center zone to give breathing room
        const newGrid = grid.map(r => [...r]);
        const centerStartR = Math.max(0, Math.floor(gridSize / 2) - 2);
        const centerStartC = Math.max(0, Math.floor(gridSize / 2) - 2);
        const centerEndR = Math.min(gridSize - 1, centerStartR + 4);
        const centerEndC = Math.min(gridSize - 1, centerStartC + 4);

        const clears = { rows: [] as number[], cols: [] as number[] };

        for (let r = centerStartR; r <= centerEndR; r++) {
            for (let c = centerStartC; c <= centerEndC; c++) {
                newGrid[r][c] = 0;
            }
        }

        setClearingLines(clears);
        audio.playClear(4);

        scheduleGameplayTimeout(() => {
            setGrid(newGrid);
            setIsGameOver(false);
        }, 500);
    };

    // Tactical Hold / Swap Pocket Handler (1 swap per placement turn; disabled in competitive/hardcore)
    const canSwapHoldNow =
        holdAllowed &&
        !holdUsedThisTurn &&
        !isPaused &&
        !isGameOver &&
        !campaignWon &&
        clearingLines.rows.length === 0 &&
        clearingLines.cols.length === 0 &&
        blocksInTray.some(b => b !== null);

    const handleHoldSwap = () => {
        if (isPaused || isGameOver || campaignWon || clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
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
                    color: 'text-ink font-bold text-xs',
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
    const handleActivatePowerUpSlot = (slotId: string) => {
        if (isPaused || isGameOver) return;
        if (clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return;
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
            if (gameMode !== 'zen' && !consumePowerUp('undo', 1)) {
                audio.playInvalid();
                return;
            }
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
                color: "text-danger font-bold text-xs"
            }]);
            return;
        }
        if (gameMode !== 'zen' && !consumePowerUp(slotId, 1)) {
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
        if (
            (gameMode === 'level' || gameMode === 'campaign') &&
            updatedScore >= campaignConfig.targetScore &&
            !campaignWon
        ) {
            setCampaignWon(true);
            const completion = completeCampaignStage(
                campaignConfig.stage,
                campaignConfig.rewardCoins
            );
            addXp(250);
            audio.playReward();
            setFloatingTexts(prev => [
                ...prev,
                {
                    id: Date.now() + 12,
                    text: completion.firstClear
                        ? `STAGE ${campaignConfig.stage} CLEARED! +${completion.coinsAwarded} COINS`
                        : `STAGE ${campaignConfig.stage} CLEARED!`,
                    x: window.innerWidth / 2,
                    y: window.innerHeight / 2 - 40,
                    color: 'text-success font-black text-2xl',
                },
            ]);
            scheduleGameplayTimeout(() => {
                audio.stopMusic();
                setIsGameOver(true);
            }, 550);
        }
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
                addXp(180);
                audio.playReward();
                setFloatingTexts(prev => [
                    ...prev,
                    {
                        id: Date.now() + 15,
                        text: pRes.firstSolve
                            ? `PUZZLE SOLVED! +${pRes.coinsAwarded} COINS`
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
            if (score >= 1000) {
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
                    })
                );
                setScore(s => s - 1000);
                setPressure(p => Math.max(0, p - 50));
                audio.playReward();
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "PRESSURE PURGED (-1000 PTS)", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-ink font-bold" }]);
            } else {
                audio.playTap();
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "NOT ENOUGH SCORE! (1000 REQ)", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-danger font-bold text-xs" }]);
            }
            return;
        }

        // Hint for all other power-up-enabled modes
        const bestMove = findBestTacticalMove(grid, blocksInTray);
        if (!bestMove) {
            audio.playInvalid();
            setSrAnnouncement('No valid moves available on the current board.');
            setFloatingTexts(prev => [...prev, { id: Date.now(), text: "No legal move found", x: window.innerWidth / 2, y: window.innerHeight / 2 - 40, color: "text-danger font-bold text-xs" }]);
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

        const isTargetableCell =
            activeTargetPowerUp === 'hammer' ? value !== 0 :
            activeTargetPowerUp === 'line_blaster' ? true :
            activeTargetPowerUp === 'grid_bomb' ? true : false;
        const isKbCursorCell = kbCursor?.row === r && kbCursor?.col === c && (Boolean(draggingBlock) || Boolean(activeTargetPowerUp));
        const isHintCell = Boolean(
            allowGhostPreview &&
            !draggingBlock &&
            tacticalHint?.cells.some(hc => hc.r === r && hc.c === c)
        );

        const cellTypeLabel =
            value === 0
                ? (isNeonTarget ? ', empty neon target zone' : ', empty')
                : value === STONE_CELL_VALUE
                    ? ', stone obstacle'
                    : value === ICE_CELL_VALUE
                        ? ', ice obstacle (2 hits)'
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
                    scale: isClearing ? 0 : isPotentialClear ? 1.05 : isHoverFill && !isInvalidHover ? 1.12 : isRecent ? [1.26, 1] : 1,
                    rotate: isClearing ? 15 : isRecent ? [8, 0] : 0,
                    opacity: isClearing ? 0 : 1,
                    zIndex: (isHoverFill || isRecent || isPotentialClear || isHintCell) ? 40 : 1
                }}
                transition={{
                    type: isRecent ? "spring" : "tween",
                    duration: 0.11,
                    bounce: isRecent ? 0.45 : 0
                }}
                className={cn(
                    `relative w-full h-full rounded-[5px] sm:rounded-md border ${activeTheme.gridLine} block-pop`,
                    value === 0 
                      ? (isNeonTarget
                          ? "bg-surface-soft border-ink"
                          : isAlmostFull 
                              ? "bg-surface-soft border-line-strong" 
                              : "cell-well border-line") 
                      : value === 99 
                          ? "bg-danger border-danger" 
                          : value === STONE_CELL_VALUE
                              ? "bg-surface border-line-strong"
                              : value === ICE_CELL_VALUE
                                  ? "bg-ink border-ink"
                                  : cn(!activeTheme.blockTextureUrl && getBlockColor(value), "block-tactile bg-cover bg-center"),
                    isNeonTarget && value !== 0 && "ring-2 ring-ink",
                    // Custom hover states
                    isHoverFill && !isInvalidHover && value === 0 && "bg-surface-soft border-line-strong z-10",
                    isComboHover && isHoverFill && !isInvalidHover && value === 0 && "bg-surface-soft border-ink z-10",
                    isInvalidHover && isHoverFill && "bg-danger/10 border-danger z-10",
                    isPotentialClear && "bg-accent-soft border-ink line-clear-lock z-10",
                    isHintCell && value === 0 && "bg-surface-soft border-ink ring-1 ring-ink hint-cell-glow z-20",
                    isClearing && "scale-0 opacity-0 bg-surface", 
                    isRecent && "nx-stamp z-10",
                    
                    // Spell modifiers
                    draggingBlock?.block.type === 'bomb' && isHoverFill && "bg-danger border-danger transform scale-110 z-20",
                    draggingBlock?.block.type === 'multiplier' && isHoverFill && "bg-ink border-ink transform scale-110 z-20",
                    draggingBlock?.block.type === 'gold' && isHoverFill && "bg-accent border-ink transform scale-110 z-20",
                    isTargetableCell && "ring-2 ring-ink cursor-crosshair",
                    isKbCursorCell && "ring-2 ring-ink z-30"
                )}
                onClick={() => {
                    if (!activeTargetPowerUp || isPaused || isGameOver) return;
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
                            color: 'text-danger font-bold text-xs'
                        }]);
                        return;
                    }
                    if (gameMode !== 'zen' && !consumePowerUp(powerId, 1)) {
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
                    if (
                        (gameMode === 'level' || gameMode === 'campaign') &&
                        updatedScore >= campaignConfig.targetScore &&
                        !campaignWon
                    ) {
                        setCampaignWon(true);
                        const completion = completeCampaignStage(
                            campaignConfig.stage,
                            campaignConfig.rewardCoins
                        );
                        addXp(250);
                        audio.playReward();
                        setFloatingTexts(prev => [
                            ...prev,
                            {
                                id: Date.now() + 12,
                                text: completion.firstClear
                                    ? `STAGE ${campaignConfig.stage} CLEARED! +${completion.coinsAwarded} COINS`
                                    : `STAGE ${campaignConfig.stage} CLEARED!`,
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 40,
                                color: 'text-success font-black text-2xl',
                            },
                        ]);
                        scheduleGameplayTimeout(() => {
                            audio.stopMusic();
                            setIsGameOver(true);
                        }, 550);
                    }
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
                            addXp(180);
                            audio.playReward();
                            setFloatingTexts(prev => [
                                ...prev,
                                {
                                    id: Date.now() + 15,
                                    text: pRes.firstSolve
                                        ? `PUZZLE SOLVED! +${pRes.coinsAwarded} COINS`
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
                style={value !== 0 && value < 90 && activeTheme.blockTextureUrl ? { backgroundImage: `url(${activeTheme.blockTextureUrl})` } : undefined}
            >
                {/* Theme-provided overlay texture only; NumanX blocks stay flat */}
                {value !== 0 && value < 90 && !isClearing && activeTheme.overlayTextureUrl && (
                    <div 
                        className="absolute inset-0 rounded-[4px] sm:rounded-md pointer-events-none"
                        style={{ backgroundImage: `url(${activeTheme.overlayTextureUrl})`, backgroundSize: 'cover' }}
                    />
                )}
                
                {value === 7 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-white bg-danger px-1 rounded border border-danger leading-none">BOMB</span>
                    </div>
                )}
                {value === 8 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-ink bg-accent px-1 rounded border border-line-strong leading-none">GOLD</span>
                    </div>
                )}
                {value === 9 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[11px] sm:text-[11px] font-black text-white bg-ink px-1 rounded border border-ink leading-none">2×</span>
                    </div>
                )}
                {value === 99 && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 pointer-events-none z-10">
                         <ShieldAlert className="w-3/5 h-3/5 text-danger" />
                    </div>
                )}
                {value === STONE_CELL_VALUE && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-95 pointer-events-none z-10">
                        <Shield className="w-3/5 h-3/5 text-ink" />
                    </div>
                )}
                {value === ICE_CELL_VALUE && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-95 pointer-events-none z-10">
                        <Sparkles className="w-3/5 h-3/5 text-ink" />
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
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-20 transition-opacity duration-1000">
                     <div className="absolute w-[80vmin] h-[80vmin] rounded-full hidden animate-[pulse_10s_ease-in-out_infinite] scale-150 bg-ink" />
                     <div className="absolute w-[60vmin] h-[60vmin] rounded-full border border-line-strong hidden animate-[ping_12s_ease-in-out_infinite]" />
                </div>
            )}

            {/* Dynamic Ambient Graphics based on Theme and Score */}
            <div className="absolute inset-0 pointer-events-none opacity-40">
                {activeTheme.category === 'animated' && (
                    <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 800 800%22%3E%3Cg fill=%22%23fff%22 opacity=%220.3%22%3E%3Ccircle cx=%22400%22 cy=%22400%22 r=%221%22/%3E%3Ccircle cx=%22200%22 cy=%22100%22 r=%222%22/%3E%3Ccircle cx=%22600%22 cy=%22700%22 r=%221.5%22/%3E%3Ccircle cx=%22750%22 cy=%22200%22 r=%221%22/%3E%3C/g%3E%3C/svg%3E')] bg-[length:100px_100px] animate-[pulse_8s_ease-in-out_infinite]" />
                )}
                {activeTheme.category === 'nature' && (
                    <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22rgba(74,222,128,0.2)%22 stroke-width=%221%22%3E%3Cpath d=%22M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z%22/%3E%3Cpath d=%22M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12%22/%3E%3C/svg%3E')] bg-[length:40px_40px] animate-[pulse_10s_ease-in-out_infinite] opacity-30 mix-blend-screen" />
                )}
                {activeTheme.category === 'scifi' && (
                    <div className="absolute inset-0 bg-[length:100%_4px]" />
                )}
            </div>

            {/* Score Evolution Background Shift */}
            <div 
                className="absolute inset-0 pointer-events-none transition-colors duration-[3000ms]" 
                style={{
                    backgroundColor: settings.gridContrast ? 'transparent' :
                        score > 20000 ? 'rgba(234, 179, 8, 0.08)' :   // Gold/Yellow
                        score > 10000 ? 'rgba(236, 72, 153, 0.08)' :  // Pink/Fuchsia
                        score > 5000 ? 'rgba(168, 85, 247, 0.08)' :   // Purple
                        score > 2000 ? 'rgba(59, 130, 246, 0.08)' :   // Blue
                        score > 500 ? 'rgba(16, 185, 129, 0.08)' :    // Green
                        'transparent',
                    mixBlendMode: 'screen'
                }} 
            />

            {/* Combo/Energy Glow */}
            <div className={cn("absolute inset-0 transition-opacity duration-1000", comboCount >= 6 ? "opacity-100" : comboCount >= 3 ? "opacity-100" : "opacity-50")} />
            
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

            {/* Classic Mode Overlays */}
            {gameMode === 'classic' && momentum >= 90 && !isGameOver && (
               <div className="absolute inset-0 border-[3px] border-success pointer-events-none z-50 rounded-[inherit] transition-all duration-500 animate-[pulse_2s_ease-in-out_infinite]" />
            )}
            {gameMode === 'classic' && momentum <= 20 && momentum > 0 && score > 0 && !isGameOver && (
               <div className="absolute inset-0 border-[3px] border-danger pointer-events-none z-50 rounded-[inherit] transition-all duration-300 animate-[pulse_0.4s_ease-in-out_infinite]" />
            )}
            
            {/* Survival Intense Overlay */}
            {gameMode === 'survival' && pressure > 70 && !isGameOver && (
               <div className={cn("absolute inset-0 pointer-events-none z-0 transition-opacity duration-300", pressure > 90 ? "bg-danger/10" : "bg-danger/10")} />
            )}
            {gameMode === 'survival' && pressure > 90 && !isGameOver && (
                <div className="absolute inset-0 animate-shake border-[4px] border-danger pointer-events-none z-50 rounded-[inherit]" />
            )}
            
            {/* Survival Dark Fog Overlay */}
            {gameMode === 'survival' && pressure > 50 && !isGameOver && (
               <div className="absolute inset-0 pointer-events-none z-20 transition-opacity duration-300"
                    style={{ 
                        opacity: (Math.min(100, pressure) - 50) / 50,
                        background: 'radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.9) 120%)'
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
                                transition={{ duration: 0.22, ease: "easeOut" }}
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
                                transition={{ duration: 0.22, ease: "easeOut" }}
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
            <motion.div 
               initial={{ y: -50, opacity: 0 }}
               animate={{ y: 0, opacity: 1 }}
               className={cn(
                   "w-full max-w-lg mx-auto flex items-start justify-between px-3 pt-2 pb-1 sm:p-4 pointer-events-auto relative z-20 transition-opacity duration-300 shrink-0", 
                   draggingBlock ? "opacity-30" : "opacity-100",
                   settings.leftHanded && "flex-row-reverse"
               )}
            >
                {/* Left: Controls & Context */}
                <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                        <button onClick={() => setIsPaused(true)} aria-label="Pause Game" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] bg-surface-soft border border-line flex items-center justify-center hover:bg-surface-soft transition-all active:scale-95 group">
                            <Pause className="w-5 h-5 sm:w-6 sm:h-6 text-ink group-hover:text-ink transition-colors" />
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const muted = audio.toggleMute();
                                setIsAudioMuted(muted);
                                setSrAnnouncement(muted ? 'Audio muted.' : 'Audio unmuted.');
                            }}
                            aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                            aria-pressed={isAudioMuted}
                            className={cn(
                                "min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] border flex items-center justify-center transition-all active:scale-95 group",
                                isAudioMuted
                                    ? "bg-danger/10 border-danger text-danger hover:bg-danger/10"
                                    : "bg-surface-soft border-line text-ink hover:bg-surface-soft hover:text-ink"
                            )}
                        >
                            {isAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        </button>
                        {onOpenSettings && (
                            <button onClick={onOpenSettings} aria-label="Open Settings" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] bg-surface-soft border border-line flex items-center justify-center hover:bg-surface-soft transition-all active:scale-95 hidden sm:flex group">
                                <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-ink group-hover:text-ink transition-transform group-hover:rotate-45" />
                            </button>
                        )}
                    </div>
                    {/* Level Tracker (Hidden in Zen) */}
                    {gameMode !== 'zen' && (
                        <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-full px-2.5 py-1 w-max [@media(max-height:700px)]:hidden">
                        <Flame className="w-3 h-3 text-ink" />
                        <div className="flex flex-col ml-1">
                             <span className="text-[13px] font-black text-ink-muted leading-none">Level {Math.floor(score / 2000) + 1}</span>
                             <div className="w-16 h-1 mt-0.5 bg-surface-soft rounded-full overflow-hidden">
                                 <div 
                                      className="h-full transition-all duration-500 bg-accent" 
                                      style={{ width: `${(score % 2000) / 20}%` }}
                                 />
                             </div>
                        </div>
                    </div>
                    )}
                </div>
                
                {/* Center: Score Area */}
                <div className={cn("flex flex-col items-center transition-all duration-1000", gameMode === 'zen' && "opacity-30 hover:opacity-100")}>
                    <div className="bg-surface-soft border border-line px-5 py-1.5 [@media(max-height:700px)]:py-1 rounded-[1.5rem] flex flex-col items-center relative group overflow-hidden">
                        <div className="absolute inset-0 pointer-events-none bg-surface-soft" />
                        
                        {/* Dynamic glow under score when combo is high */}
                        <motion.div 
                           className={cn(
                             "absolute inset-0 hidden z-0 pointer-events-none transition-colors duration-500",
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
                            {gameMode !== 'zen' ? (
                            <div className="flex items-center gap-2 mb-0.5 opacity-80">
                                <Trophy className="w-3 h-3 text-ink" />
                                <span className="text-ink-muted text-[13px] font-bold">Best <AnimatedCounter value={bestScore} /></span>
                            </div>
                            ) : (
                                <div className="flex items-center gap-2 mb-0.5 opacity-80">
                                    <Sparkles className="w-3 h-3 text-success" />
                                    <span className="text-success text-[13px] font-bold">{Math.floor(sessionTime / 60)}m {(sessionTime % 60).toString().padStart(2, '0')}s</span>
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
                                                comboCount >= 8 ? "bg-ink border-ink text-white text-3xl  animate-shake-intense" :
                                                comboCount >= 4 ? "bg-accent border-ink text-2xl" :
                                                "bg-ink border-ink text-white text-xl"
                                            )}>
                                                {comboCount >= 8 ? (
                                                    <>Unstoppable</>
                                                ) : comboCount >= 5 ? (
                                                    <>Master combo</>
                                                ) : (
                                                    <><Flame className="w-5 h-5 fill-current" /> {comboCount}X STREAK</>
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
                                        "text-4xl sm:text-5xl font-display font-black tracking-tighter transition-all duration-300 block",
                                        isScoreGlowing ? "text-ink" :
                                        comboCount >= 5 ? "text-ink" :
                                        comboCount >= 3 ? "text-ink" : "text-ink"
                                    )}
                                >
                                    <AnimatedCounter value={score} />
                                </motion.span>
                                
                                {/* Rank Badge */}
                                {gameMode !== 'zen' && (
                                <div className="mt-1 mx-auto w-fit px-2.5 min-h-[22px] rounded-full border border-line bg-surface text-ink text-[12px] font-semibold flex items-center cursor-default">
                                    {rank.name}
                                </div>
                                )}
                            </div>
                            
                            {/* Blitz 3:00 / Weekly Countdown Timer */}
                            {isCountdownMode(gameMode) && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className={cn("flex justify-between w-full items-center", sessionTime <= 15 && "")}>
                                    <span className={cn("text-[13px] font-black flex items-center gap-1", sessionTime <= 15 ? "text-danger" : "text-ink")}>
                                        <Timer className="w-3 h-3" /> {gameMode === 'time_attack' ? 'Blitz clock' : 'tournament'}
                                    </span>
                                    <span className={cn("text-xs tabular-nums font-black", sessionTime <= 15 ? "text-danger" : "text-ink")}>
                                        {formatTime(sessionTime)}
                                    </span>
                                </div>
                            </div>
                            )}

                            {/* Campaign Target Progress */}
                            {(gameMode === 'level' || gameMode === 'campaign') && (
                            <div className="w-[125%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className="flex justify-between w-full items-center text-[13px] font-black">
                                    <span className="text-ink flex items-center gap-1"><Target className="w-3 h-3" /> STAGE {campaignConfig.stage}</span>
                                    <span className="text-ink tabular-nums">{Math.min(score, campaignConfig.targetScore).toLocaleString()} / {campaignConfig.targetScore.toLocaleString()}</span>
                                </div>
                                <div className="w-full h-1.5 bg-surface-soft rounded-full overflow-hidden border border-line">
                                    <div
                                        className="h-full transition-all duration-300 bg-ink"
                                        style={{ width: `${Math.min(100, (score / Math.max(1, campaignConfig.targetScore)) * 100)}%` }}
                                    />
                                </div>
                            </div>
                            )}

                            {/* Puzzle Lab Move Budget */}
                            {gameMode === 'puzzle' && (
                            <div className="w-[125%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className="flex justify-between w-full items-center text-[13px] font-black">
                                    <span className="text-ink">PUZZLE #{puzzleDef.stage}</span>
                                    <span className="text-ink tabular-nums">{puzzleMovesLeft} MOVES LEFT</span>
                                </div>
                                <div className="text-[13px] text-ink font-bold text-center">
                                    Goal: Clear {puzzleDef.targetLines}+ Line (Cleared: {stats.linesCleared})
                                </div>
                            </div>
                            )}

                            {/* Survival UI Stats */}
                            {gameMode === 'survival' && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-2">
                                <div className="flex justify-between w-full opacity-80 items-center">
                                    <span className="text-[13px] font-black text-danger flex flex-row items-center gap-1">Survived</span>
                                    <span className="text-xs tabular-nums font-bold text-ink">{Math.floor(sessionTime / 60).toString().padStart(2, '0')}:{(sessionTime % 60).toString().padStart(2, '0')}</span>
                                </div>
                            </div>
                            )}

                            {/* Pressure Progress Bar (Survival Only) */}
                            {gameMode === 'survival' && (
                            <div className="w-[120%] flex flex-col gap-1 mt-0 relative mb-2">
                                <div className="flex justify-between w-full opacity-80">
                                    <span className="text-[13px] font-black text-danger flex flex-row items-center gap-1"><Flame className="w-3 h-3" /> Pressure</span>
                                    <span className="text-[13px] font-bold text-ink">{pressure}%</span>
                                </div>
                                <div className="w-full h-2 bg-surface-soft rounded-full overflow-hidden relative border border-line">
                                    <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-300", pressure >= 80 ? 'bg-danger' : 'bg-accent')} style={{ width: `${pressure}%` }} />
                                </div>
                            </div>
                            )}
                            
                            {/* Fatal Draining Momentum Bar (Hardcore Only) */}
                            {doesModeDrainMomentumFatal(gameMode) && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-2">
                                <div className={cn("flex justify-between w-full opacity-80", momentum < 30 && "")}>
                                    <span className={cn("text-[13px] font-black flex flex-row items-center gap-1", momentum < 30 ? "text-danger" : "text-danger")}><Skull className="w-3 h-3" /> {momentum < 30 ? "CRITICAL" : "MOMENTUM"}</span>
                                    <span className="text-[13px] font-bold text-ink">{Math.ceil(momentum)}%</span>
                                </div>
                                <div className="w-full h-2 bg-surface-soft rounded-full overflow-hidden relative border border-line">
                                    <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-500", momentum < 30 ? 'bg-danger' : 'bg-danger')} style={{ width: `${momentum}%` }} />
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
                                    <Zap className="w-2.5 h-2.5" /> 2X MULTI ({multiplier.duration})
                                </motion.span>
                            )}
                            {freezeTimeRemaining > 0 && (
                                <motion.span
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0, opacity: 0 }}
                                    className="bg-surface-soft text-ink border border-ink rounded-full px-2.5 py-0.5 text-[13px] font-bold flex items-center gap-1"
                                >
                                    FROZEN ({freezeTimeRemaining}s)
                                </motion.span>
                            )}
                            {activeTargetPowerUp && (
                                <motion.div
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.9, opacity: 0 }}
                                    className="bg-accent-soft text-ink border border-ink rounded-full pl-3 pr-1.5 py-0.5 text-[13px] font-black flex items-center gap-2"
                                >
                                    <span>TARGET: {activeTargetPowerUp.replace('_', ' ')}</span>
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

                {/* Right: XP and local save indicator */}
                <div className="flex flex-col items-end gap-2">
                    {gameMode === 'zen' ? (
                        <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-xl px-3 py-1.5 transition-all">
                            <Sparkles className="w-4 h-4 text-ink" />
                            <span className="text-[13px] font-black text-ink">
                                Zen state
                            </span>
                        </div>
                    ) : gameMode === 'daily' ? (
                        <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-xl px-3 py-1.5 transition-all">
                            <Crown className="w-4 h-4 text-ink" />
                            <span className="text-[13px] font-black text-ink">
                                Daily seed
                            </span>
                        </div>
                    ) : gameMode === 'weekly' ? (
                        <div className="flex items-center gap-1.5 bg-surface-soft border border-line rounded-xl px-3 py-1.5 transition-all">
                            <Trophy className="w-4 h-4 text-ink" />
                            <span className="text-[13px] font-black text-ink">
                                Tournament
                            </span>
                        </div>
                    ) : gameMode === 'ghost' ? (
                        (() => {
                            const ghostScore = computeSimulatedGhostScore(sessionTime, turnsPlayed, gridSize);
                            const diff = score - ghostScore;
                            return (
                                <div className="flex flex-col items-end bg-surface-soft border border-line rounded-xl px-3 py-1.5">
                                    <div className="flex items-center gap-1">
                                        <Ghost className="w-3.5 h-3.5 text-ink" />
                                        <span className="text-[13px] font-black text-ink">Simulated ghost</span>
                                    </div>
                                    <div className="text-xs tabular-nums font-black text-ink">
                                        {ghostScore.toLocaleString()} <span className={cn("text-[13px]", diff >= 0 ? "text-success" : "text-danger")}>({diff >= 0 ? `+${diff}` : diff})</span>
                                    </div>
                                </div>
                            );
                        })()
                    ) : gameMode === 'dna' ? (
                        <div className="flex items-center gap-1.5 bg-success/10 border border-line rounded-xl px-3 py-1.5">
                            <Dna className="w-4 h-4 text-success" />
                            <span className="text-[13px] font-black text-success">
                                {DNA_MUTATIONS[dnaMutation]?.name || 'DNA lab'}
                            </span>
                        </div>
                    ) : gameMode === 'event' ? (
                        <div className="flex flex-col items-end bg-surface-soft border border-line rounded-xl px-3 py-1.5">
                            <span className="text-[13px] font-black text-ink">Neon clash</span>
                            <span className="text-[13px] tabular-nums font-bold text-ink">+{matchEventTokens}/{MAX_EVENT_TOKENS_PER_MATCH} TOKENS</span>
                        </div>
                    ) : gameMode === 'hardcore' ? (
                        <div className="flex items-center gap-1.5 bg-danger/10 border border-danger rounded-xl px-3 py-1.5">
                            <Skull className="w-4 h-4 text-danger" />
                            <span className="text-[13px] font-black text-danger">Hardcore 2x</span>
                        </div>
                    ) : (
                    <div className={cn(
                        "flex items-center gap-1.5 bg-surface-soft border border-line rounded-xl px-3 py-1.5 transition-all",
                        gameMode === 'survival' && pressure > 80 ? "border-danger" : ""
                    )}>
                        <Flame className={cn("w-4 h-4", 
                            gameMode === 'survival' && pressure > 80 ? "text-danger" : "text-ink")} />
                        <span className="text-[13px] font-black text-ink">
                            {gameMode === 'survival' && pressure > 80 ? 'DANGER x1.5' : 'x1.2 XP'}
                        </span>
                    </div>
                    )}
                    <AnimatePresence>
                        {showSaveIndicator && (
                            <motion.div 
                                initial={{ opacity: 0, x: 10, scale: 0.5 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.5 }}
                                transition={{ duration: 0.3 }}
                                className="flex items-center gap-1.5 bg-success/10 rounded-full px-2 py-1 border border-line"
                            >
                                <Check className="w-3 h-3 text-success" aria-hidden="true" />
                                <span className="text-[13px] font-bold text-success">Saved</span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>

            {/* COMBO CINEMATIC TEXT OVERLAYS REMOVED FOR CLEANER UX */}

            {/* PRO ARCADE ARENA (Mobile: Compact Vertical Stack | Desktop lg+: 3-Zone Tactical Layout) */}
            <div className="flex-1 min-h-0 w-full max-w-[1060px] mx-auto flex flex-col lg:grid lg:grid-cols-[240px_minmax(0,480px)_240px] lg:items-center lg:gap-6 px-3 sm:px-4 relative z-10">

                {/* DESKTOP LEFT TACTICAL PANEL: Overdrive, Mode Intel & Shortcuts */}
                <aside aria-label="Game status" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-300", (isPaused || isGameOver) && "opacity-25 pointer-events-none")}>
                    {gameMode !== 'zen' && (
                        <div className="rounded-2xl bg-surface-soft border border-line p-3.5">
                            <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} />
                            <p className="text-[13px] text-ink-muted mt-2 leading-relaxed">
                                {overdriveBoostAllowed
                                    ? 'Clear lines to fill the power meter. When it’s full, you score ×1.5 for 3 moves. Clearing several lines adds moves.'
                                    : 'Clear lines to fill the power meter. In competitive modes it doesn’t change your score.'}
                            </p>
                        </div>
                    )}

                    <div className="rounded-2xl bg-surface-soft border border-line p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[13px] tabular-nums font-bold text-ink-muted">This game</span>
                            <span className="text-[13px] tabular-nums font-black text-ink">{gridSize}×{gridSize}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-ink-muted">Mode</span>
                            <span className="font-bold text-ink">{gameMode.replace('_', ' ')}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-ink-muted">Magnetic Snap</span>
                            <span className={cn("tabular-nums text-[13px] font-bold flex items-center gap-1", canShowGhostPreview(gameMode) ? "text-success" : "text-danger")}>
                                <Magnet className="w-3 h-3" /> {canShowGhostPreview(gameMode) ? 'Active' : 'off'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-ink-muted">Turns Played</span>
                            <span className="tabular-nums font-bold text-ink tabular-nums">{turnsPlayed}</span>
                        </div>
                    </div>

                    <div className="rounded-2xl bg-surface-soft border border-line p-3.5">
                        <div className="flex items-center gap-1.5 text-[13px] tabular-nums font-bold text-ink-muted mb-2">
                            <Keyboard className="w-3.5 h-3.5 text-ink" /> Keyboard
                        </div>
                        <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[13px] tabular-nums text-ink">
                            <span><kbd className="px-1 py-0.5 rounded bg-surface-soft text-ink">1-3</kbd> Pick</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-surface-soft text-ink">H</kbd> Hold</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-surface-soft text-ink">←↑↓→</kbd> Aim</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-surface-soft text-ink">↵</kbd> Place</span>
                        </div>
                    </div>
                </aside>

                {/* CENTER ARENA: Board + Mobile Overdrive/Loadout + Tray */}
                <div className="flex-1 min-h-0 flex flex-col items-center w-full lg:self-stretch">

                    {/* Mobile-only Compact Power meter Gauge */}
                    {gameMode !== 'zen' && (
                        <div className={cn("w-full max-w-[420px] mb-1.5 lg:hidden transition-opacity duration-300 shrink-0", (isPaused || isGameOver) && "opacity-20 pointer-events-none")}>
                            <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} compact />
                        </div>
                    )}

                    {/* GAME BOARD */}
                    <div className={cn("flex-1 min-h-0 [container-type:size] flex flex-col items-center w-full relative z-10 transition-all duration-500", (settings.oneHandMode ? "justify-end pb-6" : "justify-center"), isPaused && "opacity-40 pointer-events-none blur-sm")}>
                        {isGameOver && (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0 }}
                                animate={{ opacity: [0, 1, 0], scale: [1, 2, 3] }}
                                transition={{ duration: 1, ease: "easeOut" }}
                                className="absolute inset-0 bg-danger/10 pointer-events-none z-50 rounded-full hidden"
                            />
                        )}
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
                                "w-[min(100cqw,100cqh,420px)] lg:w-[min(100cqw,100cqh,464px)] shrink-0 aspect-square rounded-xl sm:rounded-2xl p-1.5 sm:p-3 relative group transition-all duration-500 board-container",
                                overdrive.activeMovesLeft > 0 ? "bg-surface border-2 border-ink " :
                                comboCount >= 6 ? "bg-surface border-2 border-ink " :
                                comboCount >= 3 ? "bg-surface border border-ink " : 
                                `${activeTheme.boardBg} ${settings.gridContrast ? 'bg-surface' : 'bg-surface'} border border-line-strong`
                            )}
                        >
                            <div className="absolute inset-0 rounded-xl sm:rounded-2xl pointer-events-none -z-10" />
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
                                className="w-full h-full grid gap-[3px] sm:gap-[4px]"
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
                        </motion.div>
                    </div>

                    {/* MOBILE IN-MATCH LOADOUT + HOLD POCKET BAR (Desktop renders this in Right Panel) */}
                    {arePowerUpsAllowedInMode(gameMode) ? (
                    <div className={cn("lg:hidden w-full max-w-[420px] mx-auto flex items-center justify-between px-1 mt-1.5 mb-0.5 pointer-events-auto z-10 transition-all duration-500 shrink-0", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
                         <div className={cn("flex items-center gap-2.5 sm:gap-3", gameMode === 'zen' && "w-full justify-center")}>
                             <HoldSlotWidget
                                 heldBlock={heldBlock}
                                 allowed={holdAllowed}
                                 usedThisTurn={holdUsedThisTurn}
                                 canSwapNow={canSwapHoldNow}
                                 getBlockColor={getBlockColor}
                                 onSwapClick={handleHoldSwap}
                                 compact
                             />
                             {equippedLoadout.map((slotId, slotIdx) => {
                                 if (!slotId) {
                                     return (
                                         <div
                                             key={`empty-slot-${slotIdx}`}
                                             className="w-12 h-12 rounded-2xl border border-dashed border-line bg-surface-soft flex items-center justify-center text-[13px] font-bold text-ink-muted"
                                             title="Empty Loadout Slot (Configure in Armory)"
                                         >
                                             S{slotIdx + 1}
                                         </div>
                                     );
                                 }
                                 const pMeta = POWER_UPS.find(p => p.id === slotId);
                                 const IconComp = pMeta?.icon || Zap;
                                 const count = powerUpCounts[slotId] ?? 0;
                                 const isTargeting = activeTargetPowerUp === slotId;
                                 const isUndoDisabled = slotId === 'undo' && !history;
                                 const isAvailable = (gameMode === 'zen' || count > 0) && !isUndoDisabled;

                                 return (
                                     <button
                                         key={`slot-${slotIdx}-${slotId}`}
                                         onClick={() => handleActivatePowerUpSlot(slotId)}
                                         aria-label={`${pMeta?.title || slotId} power-up (${gameMode === 'zen' ? 'unlimited' : `${count} remaining`})`}
                                         aria-pressed={isTargeting}
                                         className={cn(
                                             "relative w-12 h-12 rounded-2xl transition-all flex items-center justify-center group active:scale-95",
                                             isTargeting
                                                 ? "bg-accent-soft border-2 border-ink text-ink"
                                                 : isAvailable
                                                     ? "bg-surface border border-line-strong hover:border-ink text-ink"
                                                     : "bg-surface-soft border border-line text-ink-muted opacity-50 cursor-not-allowed grayscale"
                                         )}
                                         title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                                     >
                                         <div className="absolute -top-1.5 -right-1.5 text-white text-[13px] font-black px-1.5 h-4 flex items-center justify-center rounded-full z-10 shadow bg-ink">
                                             {gameMode === 'zen' ? '∞' : count}
                                         </div>
                                         <IconComp className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                     </button>
                                 );
                             })}
                         </div>
                         {gameMode !== 'zen' && (
                         <button 
                             type="button"
                             aria-label={gameMode === 'survival' ? 'Purge Pressure (-1000 Score)' : 'Highlight Best Tactical Move'}
                             title={gameMode === 'survival' ? 'Purge Pressure (-1,000 Score)' : 'Hint: Spotlight best placement'}
                             onClick={handleTacticalHintOrPurge}
                             className={cn(
                                 "w-12 h-12 rounded-2xl flex items-center justify-center transition-all active:scale-95 group relative border",
                                 tacticalHint && gameMode !== 'survival'
                                     ? "bg-surface-soft border-ink text-ink"
                                     : "border-line bg-surface-soft hover:bg-surface-soft"
                             )}
                         >
                             {gameMode === 'survival' ? (
                                 <Zap className="w-5 h-5 text-danger opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-all" />
                             ) : (
                                 <Lightbulb className="w-5 h-5 text-ink opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-all" />
                             )}
                             {gameMode === 'survival' ? (
                                 <div className="absolute -top-1.5 -right-1.5 text-white text-[13px] font-black px-1.5 h-4 flex items-center justify-center rounded z-10 leading-none pt-0.5 bg-danger">-1k</div>
                             ) : (
                                 <div className="absolute -top-1.5 -right-1.5 bg-surface border border-ink text-ink text-[13px] font-black px-1 h-4 flex items-center justify-center rounded z-10 tracking-tighter">Hint</div>
                             )}
                             <div className="absolute inset-0 rounded-2xl pointer-events-none" />
                         </button>
                         )}
                    </div>
                    ) : (
                    <div className="lg:hidden w-full max-w-[360px] sm:max-w-[420px] mx-auto flex items-center justify-center px-4 mt-2 mb-1">
                        <div className="px-3 py-1 rounded-full bg-surface-soft border border-line text-[13px] font-black text-ink-muted flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-danger" />
                            {gameMode === 'hardcore' ? 'Hardcore mode: power-ups & previews disabled' : 'competitive mode: power-ups locked'}
                        </div>
                    </div>
                    )}

                    {/* TRAY */}
                    <div className={cn("w-full max-w-[420px] lg:max-w-[464px] mx-auto mt-1 mb-4 relative z-20 pointer-events-auto transition-all duration-500 shrink-0", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
                    
                       {/* Live Tactical Telemetry, Clear Preview & Projected Points Bar */}
                       <div className="flex justify-between items-center px-2 mb-1 min-h-[22px] gap-2">
                          {(() => {
                              const pendingClearCount = potentialClears.rows.length + potentialClears.cols.length;
                              if (canShowGhostPreview(gameMode) && draggingBlock && pendingClearCount > 0) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-ink font-display font-black text-[13px]">
                                          <Sparkles className="w-3.5 h-3.5 text-ink" />
                                          <span>
                                              {pendingClearCount >= 3
                                                  ? `MEGA CLEAR! (${pendingClearCount} LINES)`
                                                  : pendingClearCount === 2
                                                      ? 'Double line clear ready'
                                                      : '+1 LINE CLEAR READY'}
                                          </span>
                                          {hoverPreviewPoints !== null && (
                                              <span className="ml-1 px-1.5 py-0.5 rounded bg-accent-soft border border-ink text-ink tabular-nums text-[13px] tabular-nums">
                                                  +{hoverPreviewPoints}
                                              </span>
                                          )}
                                      </div>
                                  );
                              }
                              if (canShowGhostPreview(gameMode) && draggingBlock && hoverPreviewPoints !== null) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-ink tabular-nums font-bold text-[13px] tabular-nums">
                                          <Zap className="w-3.5 h-3.5 text-ink" />
                                          <span>PROJECTED +{hoverPreviewPoints} PTS</span>
                                      </div>
                                  );
                              }
                              if (tacticalHint) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-ink tabular-nums font-bold text-[13px]">
                                          <Lightbulb className="w-3.5 h-3.5 text-ink" />
                                          <span>
                                              HINT: PIECE #{tacticalHint.trayIndex + 1}
                                              {tacticalHint.linesCleared > 0 ? ` (+${tacticalHint.linesCleared} LINE${tacticalHint.linesCleared > 1 ? 'S' : ''})` : ''}
                                          </span>
                                      </div>
                                  );
                              }
                              return (
                                  <div className="flex items-center gap-1.5">
                                      <Sparkles className="w-3 h-3 text-ink" />
                                      <span className="text-[13px] text-ink-muted font-bold">
                                          {boardTelemetry.playableCount > 0
                                              ? `${boardTelemetry.playableCount} playable piece${boardTelemetry.playableCount === 1 ? '' : 's'}`
                                              : 'No Direct Fit'}
                                      </span>
                                  </div>
                              );
                          })()}
                          <div className={cn(
                              "flex items-center gap-1.5 px-2 py-0.5 rounded border text-[13px] tabular-nums font-bold tabular-nums",
                              boardTelemetry.occupancyPct >= 85
                                  ? "bg-danger/10 border-line text-danger"
                                  : boardTelemetry.occupancyPct >= 68
                                      ? "bg-accent-soft border-line text-ink"
                                      : "bg-surface-soft border-line text-ink"
                          )}>
                              <span>{boardTelemetry.occupancyPct}% full</span>
                              <span className="text-ink-muted">•</span>
                              <span>{boardTelemetry.emptyCells} open</span>
                          </div>
                       </div>
               
               <div className="h-[clamp(84px,13dvh,128px)] flex items-center justify-center gap-4 sm:gap-8 bg-surface rounded-2xl border border-line-strong p-2 ring-1 ring-line">
                {blocksInTray.map((block, idx) => {
                    if (!block) return <div key={idx} className="w-20 h-20 sm:w-24 sm:h-24" />;

                    const isPlayable = boardTelemetry.playableTrayIndices[idx] !== false;
                    const isHintedPiece = tacticalHint?.trayIndex === idx;

                    return (
                        <div key={idx} className={cn(
                            "w-20 h-20 sm:w-24 sm:h-24 flex flex-col items-center justify-center relative touch-none group rounded-xl transition-all",
                            isHintedPiece && "ring-2 ring-ink bg-surface-soft",
                            !isPlayable && "opacity-45 grayscale-[35%]",
                            // Rarity backdrop glow
                            block.rarity === 'rare' && "after:absolute after:inset-0 after:bg-surface-soft after:blur-xl after:-z-10",
                            block.rarity === 'epic' && "after:absolute after:inset-0 after:bg-surface-soft after:blur-2xl after:-z-10",
                            block.rarity === 'legendary' && "after:absolute after:inset-0 after:bg-accent-soft after:blur-3xl after:-z-10"
                        )}>
                            {/* Unplaceable indicator */}
                            {!isPlayable && (
                                <span className="absolute -top-2.5 right-0 z-20 px-1.5 py-0.5 rounded bg-danger border border-danger text-danger text-[13px] tabular-nums font-black">
                                    NO FIT
                                </span>
                            )}
                            {/* Rarity Label */}
                            {block.rarity !== 'common' && (
                                <span className={cn(
                                    "absolute -bottom-4 text-[13px] font-black px-2 py-[1px] rounded-full sm:-bottom-6",
                                    block.rarity === 'rare' && "text-ink border border-line",
                                    block.rarity === 'epic' && "text-ink border border-ink",
                                    block.rarity === 'legendary' && "text-ink border border-ink scale-110 bg-accent"
                                )}>
                                    {block.rarity}
                                </span>
                            )}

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
                                    className="relative cursor-pointer touch-none rounded-lg"
                                    role="button"
                                    tabIndex={0}
                                    aria-label={`Tray piece ${idx + 1} (${block.rarity} ${block.type}${!isPlayable ? ', currently blocked' : ''}). Press ${idx + 1} or Enter to select for keyboard placement.`}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault();
                                            window.dispatchEvent(new KeyboardEvent('keydown', { key: String(idx + 1) }));
                                        }
                                    }}
                                    onPointerDown={(e) => {
                                        if (isGameOver || isPaused || campaignWon || (gameMode === 'puzzle' && puzzleStatus !== 'in_progress') || clearingLines.rows.length > 0 || clearingLines.cols.length > 0) return; // Prevent interaction
                                        e.preventDefault();
                                        clearTacticalHint();
                                        audio.playPickup();
                                        cachedGridRectRef.current = gridRef.current?.getBoundingClientRect() || null;
                                        dragPosRef.current = { x: e.clientX, y: e.clientY };
                                        setDragPos({ x: e.clientX, y: e.clientY });
                                        setDraggingBlock({ block, originalIndex: idx });
                                    }}
                                >
                                    {block.type !== 'standard' && (
                                        <span className={cn(
                                            "absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded text-[13px] font-black border shadow",
                                            block.type === 'bomb' ? "bg-danger text-white border-danger" :
                                            block.type === 'gold' ? "bg-accent text-ink border-line-strong" :
                                            "bg-ink text-white border-ink"
                                        )}>
                                            {block.type === 'bomb' ? 'BOMB' : block.type === 'gold' ? 'GOLD' : '2×'}
                                        </span>
                                    )}
                                    <div 
                                       className={cn(
                                           "grid gap-[2px]",
                                           block.type !== 'standard' && ""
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
                                                        "sm:rounded-sm transition-all block-pop  ", 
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

                {/* DESKTOP RIGHT TACTICAL PANEL: Hold + Power-Up Loadout + Board Telemetry */}
                <aside aria-label="Hold and Power-Ups" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-300", (isPaused || isGameOver) && "opacity-25 pointer-events-none")}>
                    <div className="rounded-2xl bg-surface-soft border border-line p-3.5">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[13px] tabular-nums font-bold text-ink-muted">Hold</span>
                            <span className="text-[13px] tabular-nums font-bold text-ink">
                                {!holdAllowed ? 'LOCKED' : holdUsedThisTurn ? 'Used' : 'ready'}
                            </span>
                        </div>
                        <HoldSlotWidget
                            heldBlock={heldBlock}
                            allowed={holdAllowed}
                            usedThisTurn={holdUsedThisTurn}
                            canSwapNow={canSwapHoldNow}
                            getBlockColor={getBlockColor}
                            onSwapClick={handleHoldSwap}
                        />
                    </div>

                    <div className="rounded-2xl bg-surface-soft border border-line p-3.5">
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-[13px] tabular-nums font-bold text-ink-muted">Power-ups</span>
                            <span className="text-[13px] tabular-nums font-bold text-ink-muted">
                                {arePowerUpsAllowedInMode(gameMode) ? '3 SLOTS' : 'LOCKED'}
                            </span>
                        </div>
                        {arePowerUpsAllowedInMode(gameMode) ? (
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    {equippedLoadout.map((slotId, slotIdx) => {
                                        if (!slotId) {
                                            return (
                                                <div
                                                    key={`desk-empty-${slotIdx}`}
                                                    className="w-12 h-12 rounded-xl border border-dashed border-line bg-surface-soft flex items-center justify-center text-[13px] font-bold text-ink-muted"
                                                >
                                                    S{slotIdx + 1}
                                                </div>
                                            );
                                        }
                                        const pMeta = POWER_UPS.find(p => p.id === slotId);
                                        const IconComp = pMeta?.icon || Zap;
                                        const count = powerUpCounts[slotId] ?? 0;
                                        const isTargeting = activeTargetPowerUp === slotId;
                                        const isUndoDisabled = slotId === 'undo' && !history;
                                        const isAvailable = (gameMode === 'zen' || count > 0) && !isUndoDisabled;
                                        return (
                                            <button
                                                key={`desk-slot-${slotIdx}-${slotId}`}
                                                onClick={() => handleActivatePowerUpSlot(slotId)}
                                                aria-label={`${pMeta?.title || slotId} power-up (${gameMode === 'zen' ? 'unlimited' : `${count} remaining`})`}
                                                aria-pressed={isTargeting}
                                                title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                                                className={cn(
                                                    "relative flex-1 h-12 rounded-xl transition-all flex items-center justify-center group active:scale-95",
                                                    isTargeting
                                                        ? "bg-accent-soft border-2 border-ink text-ink"
                                                        : isAvailable
                                                            ? "bg-surface border border-line-strong hover:border-ink text-ink"
                                                            : "bg-surface-soft border border-line text-ink-muted opacity-50 cursor-not-allowed grayscale"
                                                )}
                                            >
                                                <div className="absolute -top-1.5 -right-1.5 text-white text-[13px] font-black px-1.5 h-4 flex items-center justify-center rounded-full z-10 shadow bg-ink">
                                                    {gameMode === 'zen' ? '∞' : count}
                                                </div>
                                                <IconComp className="w-5 h-5 group-hover:scale-110 transition-transform" />
                                            </button>
                                        );
                                    })}
                                </div>
                                {gameMode !== 'zen' && (
                                    <button
                                        type="button"
                                        onClick={handleTacticalHintOrPurge}
                                        className={cn(
                                            "w-full min-h-[44px] px-3 py-2 rounded-xl border text-xs tabular-nums font-bold flex items-center justify-center gap-2 transition-all active:scale-95",
                                            gameMode === 'survival'
                                                ? "bg-danger/10 border-line text-danger hover:bg-danger/10"
                                                : tacticalHint
                                                    ? "bg-surface-soft border-ink text-ink"
                                                    : "bg-surface-soft border-line text-ink hover:border-ink hover:text-ink"
                                        )}
                                    >
                                        {gameMode === 'survival' ? (
                                            <>
                                                <Zap className="w-4 h-4 text-danger" />
                                                Purge Pressure (-1k)
                                            </>
                                        ) : (
                                            <>
                                                <Lightbulb className="w-4 h-4 text-ink" />
                                                Hint
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="text-[13px] text-ink-muted flex items-center gap-2 py-2">
                                <Lock className="w-4 h-4 text-danger shrink-0" />
                                <span>{gameMode === 'hardcore' ? 'Disabled in Hardcore' : 'Locked in Competitive'}</span>
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl bg-surface-soft border border-line p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-[13px] tabular-nums font-bold">
                            <span className="text-ink-muted">Board space</span>
                            <span className={cn("tabular-nums", boardTelemetry.occupancyPct >= 85 ? "text-danger" : boardTelemetry.occupancyPct >= 68 ? "text-ink" : "text-ink")}>
                                {boardTelemetry.occupancyPct}%
                            </span>
                        </div>
                        <div className="w-full h-1.5 bg-surface-soft rounded-full overflow-hidden">
                            <div
                                className={cn("h-full rounded-full transition-all duration-200", boardTelemetry.occupancyPct >= 85 ? "bg-danger" : boardTelemetry.occupancyPct >= 68 ? "bg-accent" : "bg-ink")}
                                style={{ width: `${boardTelemetry.occupancyPct}%` }}
                            />
                        </div>
                        <div className="flex justify-between text-[13px] tabular-nums text-ink-muted tabular-nums pt-0.5">
                            <span>{boardTelemetry.emptyCells} open cells</span>
                            <span>{boardTelemetry.playableCount}/3 fit</span>
                        </div>
                    </div>
                </aside>

            </div>

            {/* DRAGGING CLONE (Direct-DOM 120Hz position tracking for zero lag) */}
            <AnimatePresence>
                {draggingBlock && !isGameOver && (
                    <motion.div 
                        ref={dragCloneRef}
                        initial={{ scale: 0.75, opacity: 0 }}
                        animate={{ scale: 1.28, opacity: 1 }}
                        exit={{ scale: 0.75, opacity: 0 }}
                        transition={
                             settings.inputResponsive === 'Relaxed' 
                             ? { type: "spring", stiffness: 320, damping: 28 }
                             : { type: "spring", stiffness: 680, damping: 32 }
                        }
                        className="fixed pointer-events-none z-[100] will-change-transform"
                        style={{ 
                            left: dragPosRef.current.x || dragPos.x, 
                            top: dragPosRef.current.y || dragPos.y,
                            x: "-50%",
                            y: `calc(-180% - ${settings.dragSens - 50}px)` // Extra offset above finger for clear visibility + Setting
                        }}
                    >
                        {/* Finger Trail Sparkles / Glow */}
                        <div className="absolute inset-0 pointer-events-none -z-10">
                        </div>
                        
                        {(() => {
                           const getPreviewCellSize = () => {
                               if (gridSize <= 6) return 46;
                               if (gridSize <= 8) return 36;
                               if (gridSize <= 10) return 31;
                               if (gridSize <= 12) return 26;
                               return 22; 
                           };
                           const pSize = getPreviewCellSize();
                           
                           return (
                               <div 
                                  className="grid gap-[3px] filter" 
                                  style={{ 
                                      gridTemplateColumns: `repeat(${draggingBlock.block.grid[0].length}, 1fr)`
                                  }}
                               >
                                   {draggingBlock.block.grid.map((row, r) => 
                                       row.map((cell, c) => {
                                           if (cell === 0) return null;
                                           return (
                                           <div 
                                               key={`${r}-${c}`} 
                                               className={cn(
                                                   "rounded-[4px] border", 
                                                   getBlockColor(draggingBlock.block.color),
                                                   draggingBlock.block.type !== 'standard' && ""
                                               )}
                                               style={{ width: pSize, height: pSize, gridColumn: c + 1, gridRow: r + 1 }}
                                           >
                                               <div className="absolute inset-0 rounded-[4px] pointer-events-none bg-surface-soft" />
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
            <FloatingCalloutsLayer
                items={floatingTexts}
                onRemove={(id) => setFloatingTexts(prev => prev.filter(x => x.id !== id))}
            />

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
                campaignTargetScore={campaignConfig.targetScore}
                campaignWon={campaignWon}
                puzzleStage={puzzleDef.stage}
                puzzleStatus={puzzleStatus}
                continuesUsed={continuesUsed}
                maxContinuesAllowed={maxContinuesAllowed}
                onRevive={handleRevive}
                onNextCampaignStage={() => {
                    const nextStage = getCampaignStage();
                    setCampaignStage(nextStage);
                    handleRetry();
                }}
                onNextPuzzleStage={() => {
                    const nextP = getPuzzleStage();
                    setPuzzleStage(nextP);
                    handleRetry();
                }}
                onRetry={handleRetry}
                onGoBack={onGoBack}
            />

            <HowToPlayModal isOpen={showHowTo} onClose={closeHowTo} />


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
