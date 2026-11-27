import { setUsePRNG, getDailySeed, getWeeklySeed } from './PRNG';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Pause, Settings, Trophy, ShieldAlert, Shield, Crosshair, Zap, Flame, Crown, Cloud, Target, Sparkles, Timer, Ghost, Skull, Dna, Lock, Volume2, VolumeX, Lightbulb, Keyboard, Magnet } from 'lucide-react';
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

    // Ultra Pro Max Gameplay Mechanics: Tactical Hold Pocket, Forge Overdrive & Live Points Preview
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
                color: `${getRankTier(score).color} font-black text-4xl sm:text-6xl drop-shadow-[0_0_40px_currentColor]` 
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
                    color: "text-amber-300 font-black text-3xl drop-shadow-[0_0_20px_rgba(251,191,36,1)]"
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
                              setFloatingTexts(ft => [...ft, { id: Date.now(), text: `• BREATHE •` , x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-emerald-300 opacity-60 font-serif tracking-widest" }]);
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
                            setFloatingTexts(ft => [...ft, { id: Date.now(), text: "VIRUS SPREAD!", x: window.innerWidth / 2, y: window.innerHeight / 2 - 80, color: "text-red-500 font-bold text-xs" }]);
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
                                 setFloatingTexts(ft => [...ft, { id: Date.now(), text: "TRAY GLITCH!", x: window.innerWidth / 2, y: window.innerHeight - 150, color: "text-fuchsia-500 font-bold animate-pulse" }]);
                                 return [prev[1], prev[2], prev[0]];
                             }
                             return prev;
                         });
                     } else {
                         // Event 3: Grid Rotation (Rotates tray blocks)
                         setFloatingTexts(ft => [...ft, { id: Date.now(), text: "GRAVITY SHIFT!", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-purple-500 font-bold" }]);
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
                        text: "NEW BEST!",
                        x: window.innerWidth / 2,
                        y: 110,
                        color: "text-amber-300 font-black text-xl drop-shadow-[0_0_20px_rgba(251,191,36,0.9)]"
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
                    let popColor = "text-white";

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
                        popText = "BOOM!";
                        popColor = "text-red-500";
                        setBoardScale(1.1);
                        audio.playClear(4);
                        setGrid(finalGrid);
                        scheduleGameplayTimeout(() => setBoardScale(1), 300);
                    } else if (draggingBlock.block.type === 'gold') {
                        popText = "+500 COINS";
                        popColor = "text-yellow-400 font-extrabold text-2xl drop-shadow-[0_0_15px_rgba(250,204,21,1)]";
                        if (gameMode === 'survival') {
                            setPressure(newPressure);
                            popText = "SURVIVE! -30 PRESSURE";
                            popColor = "text-green-400 font-extrabold text-2xl shadow-green-500 animate-pulse";
                        } else if (gameMode === 'classic') {
                            setMomentum(newMomentum);
                            popText = "ENERGY REFILL +30";
                            popColor = "text-emerald-400 font-extrabold text-2xl shadow-[0_0_15px_rgba(16,185,129,0.8)] animate-bounce";
                        }
                        audio.playReward();
                        setBoardScale(1.02);
                        scheduleGameplayTimeout(() => setBoardScale(1), 150);
                    } else if (draggingBlock.block.type === 'multiplier') {
                        popText = "MULTI 2X!";
                        popColor = "text-blue-400 font-extrabold text-2xl";
                        audio.playReward();
                        setBoardScale(1.02);
                        scheduleGameplayTimeout(() => setBoardScale(1), 150);
                    } else {
                        // Standard Place
                        setIsBoardPulsing(true);
                        scheduleGameplayTimeout(() => setIsBoardPulsing(false), 110);

                        if (linesCleared > 0) {
                            setShakeIntensity(linesCleared);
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
                                    setFloatingTexts(ft => [...ft, { id: Date.now() + 5, text: `VIRUS KILLED x${virusesCleared}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 100, color: "text-emerald-400 font-bold" }]);
                                }
                                setPressure(newPressure);
                                if (pressureReduction > 0) {
                                    setFloatingTexts(prev => [...prev, { id: Date.now() + 2, text: `PRESSURE -${pressureReduction}`, x: window.innerWidth / 2, y: window.innerHeight / 2 - 50, color: "text-blue-400 font-bold" }]);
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

                            let msg = "CLEAR";
                            let clr = "text-white";
                            let voiceMsg = "";

                            if (linesCleared === 1) { voiceMsg = "Good move!"; }
                            if (linesCleared === 2) { msg = "DOUBLE CLEAR!"; clr = "text-blue-400"; voiceMsg = "Great!"; }
                            else if (linesCleared === 3) { msg = "TRIPLE CLEAR!!"; clr = "text-yellow-400"; voiceMsg = "Excellent!"; }
                            else if (linesCleared >= 4) { msg = "MEGA CLEAR!!!"; clr = "text-fuchsia-400"; voiceMsg = "Brilliant!"; }
                            
                            if (isCross) { 
                                msg = "CROSS " + msg;
                                voiceMsg = "Awesome cross!";
                            }
                            if (newCombo > 1) { 
                                msg = `COMBO x${newCombo}\n` + msg;
                                clr = "text-orange-400";
                                if (newCombo > 3) voiceMsg = "Unbelievable combo!";
                                else voiceMsg = "Nice combo!";
                            }
                            if (multiplier.active) msg += "\n2x MULTI!";
                            if (isPerfect) {
                                msg = "PERFECT CLEAR!\n" + msg;
                                clr = "text-yellow-300 font-extrabold drop-shadow-[0_0_20px_rgba(250,204,21,1)]";
                                voiceMsg = "Perfect!";
                            }
                            if (isRisk) {
                                msg += "\nCOMEBACK BONUS!";
                                clr = "text-red-400";
                                voiceMsg += " Nice comeback!";
                            }
                            if (precisionBonus > 0 && !isPerfect) {
                                msg += "\nPRECISION!";
                            }
                            if (momentum >= 80) {
                                msg += "\nMOMENTUM BONUS!";
                                clr = "text-emerald-400";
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
                                    popColor = "text-emerald-400";
                                } else {
                                    popColor = "text-slate-300";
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

                    // Advance Forge Overdrive gauge & apply 1.5x surge in non-competitive modes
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
                                ? 'Forge Overdrive activated! 1.5x score multiplier for 3 moves.'
                                : 'Flow Surge activated!'
                        );
                        setFloatingTexts(prev => [
                            ...prev,
                            {
                                id: Date.now() + 77,
                                text: overdriveBoostAllowed ? 'FORGE OVERDRIVE! 1.5×' : 'FLOW SURGE!',
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 120,
                                color: 'text-amber-300 font-black text-2xl sm:text-3xl drop-shadow-[0_0_24px_rgba(251,191,36,0.95)]',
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
                            color: "text-pink-400 font-black text-base drop-shadow-[0_0_15px_rgba(236,72,153,0.9)]"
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
                                color: "text-cyan-300 font-black text-sm"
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
                                color: "text-emerald-400 font-black text-2xl drop-shadow-[0_0_25px_rgba(16,185,129,1)]"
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
                                text: res.firstSolve ? `PUZZLE SOLVED! +${res.coinsAwarded} COINS` : `PUZZLE SOLVED!`,
                                x: window.innerWidth / 2,
                                y: window.innerHeight / 2 - 40,
                                color: "text-teal-300 font-black text-2xl drop-shadow-[0_0_20px_rgba(20,184,166,1)]"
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
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "ZEN RENEWAL", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-emerald-400 font-bold drop-shadow-[0_0_15px_rgba(52,211,153,1)] text-3xl" }]);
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
                            text: 'PHOENIX SAVE! AUTO-REVIVED',
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2,
                            color: 'text-orange-400 font-black drop-shadow-[0_0_20px_rgba(249,115,22,1)] text-2xl',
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
                        text: "REPLAY SYNC NOTICE",
                        x: window.innerWidth / 2,
                        y: 120,
                        color: "text-amber-400 font-bold text-xs"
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
    }, [activeTargetPowerUp, draggingBlock, isGameOver, isPaused, showRestartConfirm, blocksInTray, kbCursor, hoverCell, gridSize, gameMode, grid, heldBlock, holdUsedThisTurn, momentum]);
    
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
                        setFloatingTexts(ft => [...ft, { id: Date.now(), text: "+50 ZEN COINS", x: window.innerWidth / 2, y: window.innerHeight / 2 - 50, color: "text-purple-300 font-bold opacity-80" }]);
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
                     text: "NO TICKETS LEFT!",
                     x: window.innerWidth / 2,
                     y: window.innerHeight / 2,
                     color: "text-red-400 font-bold text-sm"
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
                    text: (res.reason || 'HOLD UNAVAILABLE').toUpperCase(),
                    x: window.innerWidth / 2,
                    y: window.innerHeight / 2 - 40,
                    color: 'text-amber-300 font-bold text-xs',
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
        setSrAnnouncement(hadHeld ? 'Swapped held piece with tray piece.' : 'Piece stashed in Hold pocket.');
        setFloatingTexts(prev => [
            ...prev,
            {
                id: Date.now(),
                text: hadHeld ? 'SWAPPED!' : 'PIECE HELD',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2 - 40,
                color: 'text-nx-cyan font-black text-base drop-shadow-[0_0_16px_rgba(0,240,255,0.8)]',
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
                text: "MOVE UNDONE",
                x: window.innerWidth / 2,
                y: window.innerHeight / 2,
                color: "text-blue-300 font-bold text-sm"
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
                text: res.reason || 'CANNOT USE NOW',
                x: window.innerWidth / 2,
                y: window.innerHeight / 2,
                color: "text-red-400 font-bold text-xs"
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
                    color: 'text-emerald-400 font-black text-2xl drop-shadow-[0_0_25px_rgba(16,185,129,1)]',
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
                            : 'PUZZLE SOLVED!',
                        x: window.innerWidth / 2,
                        y: window.innerHeight / 2 - 40,
                        color: 'text-teal-300 font-black text-2xl drop-shadow-[0_0_20px_rgba(20,184,166,1)]',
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
            color: "text-cyan-300 font-black text-base"
        }]);
    };

    // Shared Tactical Hint / Survival Pressure Purge Handler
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
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "PRESSURE PURGED (-1000 PTS)", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-blue-400 font-bold" }]);
            } else {
                audio.playTap();
                setFloatingTexts(prev => [...prev, { id: Date.now(), text: "NOT ENOUGH SCORE! (1000 REQ)", x: window.innerWidth / 2, y: window.innerHeight / 2, color: "text-red-400 font-bold text-xs" }]);
            }
            return;
        }

        // Tactical Hint for all other power-up-enabled modes
        const bestMove = findBestTacticalMove(grid, blocksInTray);
        if (!bestMove) {
            audio.playInvalid();
            setSrAnnouncement('No valid moves available on the current board.');
            setFloatingTexts(prev => [...prev, { id: Date.now(), text: "NO LEGAL MOVE FOUND", x: window.innerWidth / 2, y: window.innerHeight / 2 - 40, color: "text-red-400 font-bold text-xs" }]);
            return;
        }
        clearTacticalHint();
        setTacticalHint(bestMove);
        audio.playTap();
        const hintMsg = bestMove.linesCleared > 0
            ? `Tactical hint: Piece ${bestMove.trayIndex + 1} at row ${bestMove.row + 1}, col ${bestMove.col + 1} clears ${bestMove.linesCleared} line${bestMove.linesCleared > 1 ? 's' : ''}.`
            : `Tactical hint: Place piece ${bestMove.trayIndex + 1} at row ${bestMove.row + 1}, col ${bestMove.col + 1}.`;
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
                          ? "bg-pink-500/20 border-pink-400/70 shadow-[inset_0_0_12px_rgba(236,72,153,0.45)]"
                          : isAlmostFull 
                              ? "bg-white/20 shadow-[inset_0_0_15px_rgba(255,255,255,0.3)] animate-pulse border-white/30" 
                              : "cell-well border-white/10") 
                      : value === 99 
                          ? "bg-red-950/80 border-red-500 shadow-[inset_0_0_15px_rgba(239,68,68,0.8),0_0_10px_rgba(239,68,68,0.5)] animate-pulse" 
                          : value === STONE_CELL_VALUE
                              ? "bg-slate-700 border-slate-400 shadow-[inset_0_2px_6px_rgba(255,255,255,0.3),0_4px_10px_rgba(0,0,0,0.8)]"
                              : value === ICE_CELL_VALUE
                                  ? "bg-cyan-300/70 border-cyan-100 shadow-[inset_0_0_15px_rgba(255,255,255,0.9),0_0_12px_rgba(34,211,238,0.6)]"
                                  : cn(!activeTheme.blockTextureUrl && getBlockColor(value), "block-tactile bg-cover bg-center ring-1 ring-white/25 border-white/25"),
                    isNeonTarget && value !== 0 && "ring-2 ring-pink-400 shadow-[0_0_15px_rgba(236,72,153,0.7)]",
                    // Custom hover states
                    isHoverFill && !isInvalidHover && value === 0 && "bg-white/35 border-white/85 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45)] z-10",
                    isComboHover && isHoverFill && !isInvalidHover && value === 0 && "bg-nx-cyan/45 border-nx-cyan shadow-[inset_0_2px_10px_rgba(0,240,255,0.6)] z-10",
                    isInvalidHover && isHoverFill && "bg-red-500/55 border-red-400 z-10",
                    isPotentialClear && "bg-yellow-400/55 border-yellow-200 line-clear-lock z-10",
                    isHintCell && value === 0 && "bg-nx-cyan/25 border-nx-cyan ring-1 ring-nx-cyan/80 hint-cell-glow z-20",
                    isClearing && "scale-0 opacity-0 bg-white", 
                    isRecent && "brightness-125 saturate-150 ring-2 ring-white/40 drop-shadow-[0_0_10px_rgba(255,255,255,0.8)] z-10",
                    
                    // Spell modifiers
                    draggingBlock?.block.type === 'bomb' && isHoverFill && "bg-red-500/80 border-red-400 animate-pulse shadow-[0_0_20px_rgba(239,68,68,0.8)] transform scale-110 z-20",
                    draggingBlock?.block.type === 'multiplier' && isHoverFill && "bg-blue-400 border-indigo-300 shadow-[0_0_20px_rgba(59,130,246,0.8)] transform scale-110 z-20",
                    draggingBlock?.block.type === 'gold' && isHoverFill && "bg-yellow-400 border-yellow-200 shadow-[0_0_20px_rgba(251,191,36,0.8)] transform scale-110 z-20",
                    isTargetableCell && "ring-2 ring-amber-400 cursor-crosshair animate-pulse",
                    isKbCursorCell && "ring-2 ring-cyan-300 z-30 shadow-[0_0_12px_rgba(0,240,255,0.9)]"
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
                            text: powerId === 'hammer' ? 'TAP A FILLED BLOCK!' : (res.reason || 'INVALID TARGET'),
                            x: window.innerWidth / 2,
                            y: window.innerHeight / 2 - 40,
                            color: 'text-red-400 font-bold text-xs'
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
                                color: 'text-emerald-400 font-black text-2xl drop-shadow-[0_0_25px_rgba(16,185,129,1)]',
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
                                        : 'PUZZLE SOLVED!',
                                    x: window.innerWidth / 2,
                                    y: window.innerHeight / 2 - 40,
                                    color: 'text-teal-300 font-black text-2xl drop-shadow-[0_0_20px_rgba(20,184,166,1)]',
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
                        color: "text-amber-300 font-black text-lg"
                    }]);
                }}
                style={value !== 0 && value < 90 && activeTheme.blockTextureUrl ? { backgroundImage: `url(${activeTheme.blockTextureUrl})` } : undefined}
            >
                {/* Glossy overlay for placed blocks to give premium feel */}
                {value !== 0 && value < 90 && !isClearing && (
                    <div 
                        className="absolute inset-0 rounded-[4px] sm:rounded-md pointer-events-none"
                        style={activeTheme.overlayTextureUrl 
                            ? { backgroundImage: `url(${activeTheme.overlayTextureUrl})`, backgroundSize: 'cover' } 
                            : { backgroundImage: 'linear-gradient(to bottom right, rgba(255,255,255,0.3), transparent, rgba(0,0,0,0.3))' }
                        }
                    />
                )}
                
                {value === 7 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[8px] sm:text-[9px] font-black text-white bg-red-950/80 px-1 rounded border border-red-300/60 leading-none">BOMB</span>
                    </div>
                )}
                {value === 8 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[8px] sm:text-[9px] font-black text-black bg-yellow-300/90 px-1 rounded border border-white/60 leading-none">GOLD</span>
                    </div>
                )}
                {value === 9 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                        <span className="text-[9px] sm:text-[10px] font-black text-white bg-indigo-950/80 px-1 rounded border border-cyan-300/60 leading-none">2×</span>
                    </div>
                )}
                {value === 99 && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-90 pointer-events-none z-10">
                         <ShieldAlert className="w-3/5 h-3/5 text-red-400 drop-shadow-[0_0_8px_rgba(239,68,68,1)]" />
                    </div>
                )}
                {value === STONE_CELL_VALUE && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-95 pointer-events-none z-10">
                        <Shield className="w-3/5 h-3/5 text-slate-200 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]" />
                    </div>
                )}
                {value === ICE_CELL_VALUE && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-95 pointer-events-none z-10">
                        <Sparkles className="w-3/5 h-3/5 text-white drop-shadow-[0_0_6px_rgba(34,211,238,1)]" />
                    </div>
                )}
                {isNeonTarget && value === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-75 pointer-events-none">
                        <Crosshair className="w-3/5 h-3/5 text-pink-400 animate-spin" style={{ animationDuration: '8s' }} />
                    </div>
                )}
            </motion.div>
        );
    };

    return (
        <div 
            className="w-full h-full flex flex-col relative overflow-hidden text-white disable-scroll select-none touch-none bg-transparent"
        >
            {/* Screen-reader polite announcer for key game events */}
            <div className="sr-only" aria-live="polite" aria-atomic="true">
                {srAnnouncement}
            </div>
            {/* Theme Background Layer with opacity to show global LivingBackground */}
            <div 
                className={cn("absolute inset-0 -z-10 opacity-60 pointer-events-none mix-blend-overlay", !activeTheme.backgroundImageUrl && activeTheme.boardBg)}
                style={activeTheme.backgroundImageUrl ? { backgroundImage: `url(${activeTheme.backgroundImageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
            />

            {/* Background elements */}
            <div className="absolute inset-0 bg-black/70 pointer-events-none" />
            
            {gameMode === 'zen' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none opacity-20 transition-opacity duration-1000">
                     <div className="absolute w-[80vmin] h-[80vmin] rounded-full bg-gradient-to-tr from-cyan-400 via-purple-500 to-emerald-400 blur-[80px] animate-[pulse_10s_ease-in-out_infinite] scale-150" />
                     <div className="absolute w-[60vmin] h-[60vmin] rounded-full border border-white/20 blur-[2px] animate-[ping_12s_ease-in-out_infinite]" />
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
                    <div className="absolute inset-0 bg-[linear-gradient(to_bottom,transparent_50%,rgba(0,255,0,0.02)_50%)] bg-[length:100%_4px]" />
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
            <div className={cn("absolute inset-0 transition-opacity duration-1000", comboCount >= 6 ? "bg-[radial-gradient(ellipse_at_center,rgba(232,121,249,0.05)_0%,rgba(0,0,0,0)_80%)] opacity-100" : comboCount >= 3 ? "bg-[radial-gradient(ellipse_at_center,rgba(0,240,255,0.05)_0%,rgba(0,0,0,0)_80%)] opacity-100" : "bg-[radial-gradient(ellipse_at_center,rgba(0,120,255,0.03)_0%,rgba(0,0,0,0)_80%)] opacity-50")} />
            
            {/* Danger overlay (almost full) */}
            {gameMode !== 'zen' && (
            <div className={cn(
                "absolute inset-0 pointer-events-none z-0 transition-all duration-300",
                (almostFullLines.rows.length > 0 || almostFullLines.cols.length > 0) && !isGameOver 
                ? "border-[4px] border-red-500/30 shadow-[inset_0_0_50px_rgba(239,68,68,0.2)] bg-red-500/5 animate-pulse" 
                : "border-[0px] border-transparent"
            )} />
            )}

            {/* Line Clear Particle Bursts & Shine (Suppressed in Battery Saver / Reduced Flashing / Reduce Motion) */}
            {!settings.batterySaver && !settings.reducedFlashing && !settings.reduceMotion && (
            <div className="absolute inset-0 pointer-events-none z-[100] flex items-center justify-center">
                <div className="w-full max-w-[360px] sm:max-w-[420px] aspect-square relative">
                    {lastClearData.rows.map(r => (
                        <React.Fragment key={`row-group-${r}`}>
                            <LineClearParticles r={r} gridSize={gridSize} colorClass="bg-nx-cyan" />
                            <ClearShine r={r} gridSize={gridSize} />
                        </React.Fragment>
                    ))}
                    {lastClearData.cols.map(c => (
                        <React.Fragment key={`col-group-${c}`}>
                            <LineClearParticles c={c} gridSize={gridSize} colorClass="bg-fuchsia-400" />
                            <ClearShine c={c} gridSize={gridSize} />
                        </React.Fragment>
                    ))}
                </div>
            </div>
            )}

            {/* Classic Mode Overlays */}
            {gameMode === 'classic' && momentum >= 90 && !isGameOver && (
               <div className="absolute inset-0 border-[3px] border-emerald-400/60 shadow-[inset_0_0_80px_rgba(16,185,129,0.4)] pointer-events-none z-50 rounded-[inherit] mix-blend-screen transition-all duration-500 animate-[pulse_2s_ease-in-out_infinite]" />
            )}
            {gameMode === 'classic' && momentum <= 20 && momentum > 0 && score > 0 && !isGameOver && (
               <div className="absolute inset-0 border-[3px] border-red-500/50 shadow-[inset_0_0_80px_rgba(239,68,68,0.4)] pointer-events-none z-50 rounded-[inherit] transition-all duration-300 animate-[pulse_0.4s_ease-in-out_infinite]" />
            )}
            
            {/* Survival Intense Overlay */}
            {gameMode === 'survival' && pressure > 70 && !isGameOver && (
               <div className={cn("absolute inset-0 pointer-events-none z-0 mix-blend-overlay transition-opacity duration-300", pressure > 90 ? "bg-red-500/30 animate-pulse" : "bg-red-500/10")} />
            )}
            {gameMode === 'survival' && pressure > 90 && !isGameOver && (
                <div className="absolute inset-0 animate-shake border-[4px] border-red-500/50 shadow-[inset_0_0_100px_rgba(239,68,68,0.5)] pointer-events-none z-50 rounded-[inherit]" />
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
                                className="absolute left-0 right-0 bg-white shadow-[0_0_32px_rgba(255,255,255,1),inset_0_0_10px_currentColor] mix-blend-screen" 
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
                                className="absolute top-0 bottom-0 bg-white shadow-[0_0_32px_rgba(255,255,255,1),inset_0_0_10px_currentColor] mix-blend-screen" 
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
                   "w-full max-w-lg mx-auto flex items-start justify-between p-4 sm:p-6 pointer-events-auto relative z-20 transition-opacity duration-300", 
                   draggingBlock ? "opacity-30" : "opacity-100",
                   settings.leftHanded && "flex-row-reverse"
               )}
            >
                {/* Left: Controls & Context */}
                <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                        <button onClick={() => setIsPaused(true)} aria-label="Pause Game" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] bg-white/10 border border-white/15 flex items-center justify-center hover:bg-white/15 transition-all shadow-[0_4px_12px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.1)] active:scale-95 group backdrop-blur-md">
                            <Pause className="w-5 h-5 sm:w-6 sm:h-6 text-white/90 group-hover:text-white transition-colors" />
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
                                "min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] border flex items-center justify-center transition-all shadow-[0_4px_12px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.1)] active:scale-95 group backdrop-blur-md",
                                isAudioMuted
                                    ? "bg-red-500/20 border-red-400/50 text-red-300 hover:bg-red-500/30"
                                    : "bg-white/10 border-white/15 text-white/90 hover:bg-white/15 hover:text-white"
                            )}
                        >
                            {isAudioMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                        </button>
                        {onOpenSettings && (
                            <button onClick={onOpenSettings} aria-label="Open Settings" className="min-w-[44px] min-h-[44px] w-11 h-11 sm:w-12 sm:h-12 rounded-[1.2rem] bg-white/10 border border-white/15 flex items-center justify-center hover:bg-white/15 transition-all shadow-[0_4px_12px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.1)] active:scale-95 hidden sm:flex group backdrop-blur-md">
                                <Settings className="w-5 h-5 sm:w-6 sm:h-6 text-white/90 group-hover:text-white transition-transform group-hover:rotate-45" />
                            </button>
                        )}
                    </div>
                    {/* Level Tracker (Hidden in Zen) */}
                    {gameMode !== 'zen' && (
                        <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-full px-2.5 py-1 w-max backdrop-blur-md shadow-[0_0_10px_rgba(0,0,0,0.5)]">
                        <Flame className="w-3 h-3 text-orange-400 drop-shadow-[0_0_5px_rgba(249,115,22,0.8)]" />
                        <div className="flex flex-col ml-1">
                             <span className="text-[8px] font-black uppercase tracking-widest text-white/50 leading-none">Level {Math.floor(score / 2000) + 1}</span>
                             <div className="w-16 h-1 mt-0.5 bg-white/10 rounded-full overflow-hidden">
                                 <div 
                                      className="h-full bg-gradient-to-r from-orange-500 to-yellow-400 transition-all duration-500" 
                                      style={{ width: `${(score % 2000) / 20}%` }}
                                 />
                             </div>
                        </div>
                    </div>
                    )}
                </div>
                
                {/* Center: Score Area */}
                <div className={cn("flex flex-col items-center transition-all duration-1000", gameMode === 'zen' && "opacity-30 hover:opacity-100")}>
                    <div className="bg-black/40 backdrop-blur-md border border-white/10 px-6 py-2 rounded-[2rem] flex flex-col items-center shadow-[0_10px_30px_rgba(0,0,0,0.8)] relative group overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />
                        
                        {/* Dynamic glow under score when combo is high */}
                        <motion.div 
                           className={cn(
                             "absolute inset-0 blur-xl z-0 pointer-events-none transition-colors duration-500",
                             isScoreGlowing ? "bg-white/40" : "bg-nx-cyan/20"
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
                                <Trophy className="w-3 h-3 text-yellow-400 drop-shadow-[0_0_2px_rgba(250,204,21,0.5)]" />
                                <span className="text-white/60 text-[9px] font-bold tracking-widest uppercase">Best <AnimatedCounter value={bestScore} /></span>
                            </div>
                            ) : (
                                <div className="flex items-center gap-2 mb-0.5 opacity-80">
                                    <Sparkles className="w-3 h-3 text-emerald-400" />
                                    <span className="text-emerald-400/80 text-[9px] font-bold tracking-widest uppercase">{Math.floor(sessionTime / 60)}m {(sessionTime % 60).toString().padStart(2, '0')}s</span>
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
                                                "flex items-center gap-2 px-6 py-2 rounded-full border-2 text-white font-display font-black tracking-tighter uppercase whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.5)]",
                                                comboCount >= 8 ? "bg-fuchsia-600 border-fuchsia-300 text-3xl italic animate-shake-intense" :
                                                comboCount >= 4 ? "bg-orange-600 border-orange-300 text-2xl" :
                                                "bg-[#00f0ff]/80 backdrop-blur-md border-[#00f0ff] text-black text-xl"
                                            )}>
                                                {comboCount >= 8 ? (
                                                    <>UNSTOPPABLE!</>
                                                ) : comboCount >= 5 ? (
                                                    <>MASTER COMBO!</>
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
                                        "text-4xl sm:text-5xl font-display font-black tracking-tighter drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)] transition-all duration-300 block",
                                        isScoreGlowing ? "text-white" :
                                        comboCount >= 5 ? "text-transparent bg-clip-text bg-gradient-to-b from-white to-fuchsia-300" :
                                        comboCount >= 3 ? "text-transparent bg-clip-text bg-gradient-to-b from-white to-nx-cyan" : "text-white"
                                    )}
                                >
                                    <AnimatedCounter value={score} />
                                </motion.span>
                                
                                {/* Rank Badge */}
                                {gameMode !== 'zen' && (
                                <div className={cn(
                                    "absolute -right-6 -top-2 sm:-right-8 sm:-top-1 px-2 py-0.5 rounded border text-[8px] sm:text-[9px] font-black uppercase tracking-widest flex items-center shadow-sm cursor-default backdrop-blur-md", 
                                    rank.bg, rank.color, rank.glow, `border-current`
                                )}>
                                    {rank.name}
                                </div>
                                )}
                            </div>
                            
                            {/* Blitz 3:00 / Weekly Countdown Timer */}
                            {isCountdownMode(gameMode) && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className={cn("flex justify-between w-full items-center", sessionTime <= 15 && "animate-pulse")}>
                                    <span className={cn("text-[10px] font-black uppercase tracking-widest flex items-center gap-1", sessionTime <= 15 ? "text-red-400" : "text-amber-400")}>
                                        <Timer className="w-3 h-3" /> {gameMode === 'time_attack' ? 'BLITZ CLOCK' : 'TOURNAMENT'}
                                    </span>
                                    <span className={cn("text-xs font-mono font-black tracking-widest", sessionTime <= 15 ? "text-red-400" : "text-white")}>
                                        {formatTime(sessionTime)}
                                    </span>
                                </div>
                            </div>
                            )}

                            {/* Campaign Target Progress */}
                            {(gameMode === 'level' || gameMode === 'campaign') && (
                            <div className="w-[125%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className="flex justify-between w-full items-center text-[9px] font-black uppercase tracking-widest">
                                    <span className="text-blue-400 flex items-center gap-1"><Target className="w-3 h-3" /> STAGE {campaignConfig.stage}</span>
                                    <span className="text-white font-mono">{Math.min(score, campaignConfig.targetScore).toLocaleString()} / {campaignConfig.targetScore.toLocaleString()}</span>
                                </div>
                                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden border border-blue-500/30">
                                    <div
                                        className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-300"
                                        style={{ width: `${Math.min(100, (score / Math.max(1, campaignConfig.targetScore)) * 100)}%` }}
                                    />
                                </div>
                            </div>
                            )}

                            {/* Puzzle Lab Move Budget */}
                            {gameMode === 'puzzle' && (
                            <div className="w-[125%] flex flex-col gap-1 mt-2 relative mb-1">
                                <div className="flex justify-between w-full items-center text-[9px] font-black uppercase tracking-widest">
                                    <span className="text-teal-400">PUZZLE #{puzzleDef.stage}</span>
                                    <span className="text-white font-mono">{puzzleMovesLeft} MOVES LEFT</span>
                                </div>
                                <div className="text-[8px] text-teal-200/80 font-bold uppercase tracking-wider text-center">
                                    Goal: Clear {puzzleDef.targetLines}+ Line (Cleared: {stats.linesCleared})
                                </div>
                            </div>
                            )}

                            {/* Survival UI Stats */}
                            {gameMode === 'survival' && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-2">
                                <div className="flex justify-between w-full opacity-80 items-center">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-red-400 flex flex-row items-center gap-1">SURVIVED</span>
                                    <span className="text-xs font-mono font-bold text-white tracking-widest">{Math.floor(sessionTime / 60).toString().padStart(2, '0')}:{(sessionTime % 60).toString().padStart(2, '0')}</span>
                                </div>
                            </div>
                            )}

                            {/* Pressure Progress Bar (Survival Only) */}
                            {gameMode === 'survival' && (
                            <div className="w-[120%] flex flex-col gap-1 mt-0 relative mb-2">
                                <div className="flex justify-between w-full opacity-80">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-red-500 flex flex-row items-center gap-1"><Flame className="w-3 h-3" /> PRESSURE</span>
                                    <span className="text-[10px] font-bold text-white">{pressure}%</span>
                                </div>
                                <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden relative shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] border border-red-900/30">
                                    <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-300", pressure >= 80 ? 'bg-gradient-to-r from-red-600 to-red-400 animate-pulse' : 'bg-gradient-to-r from-orange-600 to-red-500')} style={{ width: `${pressure}%` }} />
                                </div>
                            </div>
                            )}
                            
                            {/* Fatal Draining Momentum Bar (Hardcore Only) */}
                            {doesModeDrainMomentumFatal(gameMode) && (
                            <div className="w-[120%] flex flex-col gap-1 mt-2 relative mb-2">
                                <div className={cn("flex justify-between w-full opacity-80", momentum < 30 && "animate-pulse")}>
                                    <span className={cn("text-[10px] font-black uppercase tracking-widest flex flex-row items-center gap-1", momentum < 30 ? "text-red-400" : "text-rose-400")}><Skull className="w-3 h-3" /> {momentum < 30 ? "CRITICAL" : "MOMENTUM"}</span>
                                    <span className="text-[10px] font-bold text-white">{Math.ceil(momentum)}%</span>
                                </div>
                                <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden relative shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] border border-rose-900/30">
                                    <div className={cn("absolute inset-y-0 left-0 rounded-full transition-all duration-500", momentum < 30 ? 'bg-gradient-to-r from-red-600 to-red-400' : 'bg-gradient-to-r from-rose-600 to-orange-400')} style={{ width: `${momentum}%` }} />
                                </div>
                            </div>
                            )}
                        </div>
                    </div>

                    {/* Active Combos/Multipliers & Freeze / Targeting Status */}
                    <div className="flex items-center gap-2 mt-2 h-6">
                        <AnimatePresence>
                            {multiplier.active && (
                                <motion.span 
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0, opacity: 0 }}
                                    className="bg-blue-500/20 text-blue-400 border border-blue-500/50 rounded-full px-2.5 py-0.5 text-[9px] font-bold shadow-[0_0_10px_rgba(59,130,246,0.5)] flex items-center gap-1"
                                >
                                    <Zap className="w-2.5 h-2.5" /> 2X MULTI ({multiplier.duration})
                                </motion.span>
                            )}
                            {freezeTimeRemaining > 0 && (
                                <motion.span
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0, opacity: 0 }}
                                    className="bg-cyan-500/20 text-cyan-300 border border-cyan-400/50 rounded-full px-2.5 py-0.5 text-[9px] font-bold flex items-center gap-1"
                                >
                                    FROZEN ({freezeTimeRemaining}s)
                                </motion.span>
                            )}
                            {activeTargetPowerUp && (
                                <motion.div
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.9, opacity: 0 }}
                                    className="bg-amber-500/25 text-amber-200 border border-amber-400/80 rounded-full pl-3 pr-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider flex items-center gap-2 shadow-[0_0_15px_rgba(245,158,11,0.4)]"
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
                                        className="min-h-[36px] sm:min-h-[44px] px-3 py-1 rounded-full bg-black/60 hover:bg-black/80 text-white text-[10px] font-bold border border-white/25 transition-colors flex items-center justify-center"
                                    >
                                        CANCEL
                                    </button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* Right: Live Meta & Sync */}
                <div className="flex flex-col items-end gap-2">
                    {gameMode === 'zen' ? (
                        <div className="flex items-center gap-1.5 bg-white/5 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.5)] transition-all">
                            <Sparkles className="w-4 h-4 animate-pulse text-purple-400 drop-shadow-[0_0_5px_rgba(192,132,252,0.8)]" />
                            <span className="text-[10px] font-black uppercase text-purple-300 tracking-widest">
                                ZEN STATE
                            </span>
                        </div>
                    ) : gameMode === 'daily' ? (
                        <div className="flex items-center gap-1.5 bg-white/5 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(234,179,8,0.4)] transition-all">
                            <Crown className="w-4 h-4 animate-pulse text-yellow-400 drop-shadow-[0_0_5px_rgba(234,179,8,0.8)]" />
                            <span className="text-[10px] font-black uppercase text-yellow-400 tracking-widest">
                                DAILY SEED
                            </span>
                        </div>
                    ) : gameMode === 'weekly' ? (
                        <div className="flex items-center gap-1.5 bg-white/5 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(37,99,235,0.4)] transition-all">
                            <Trophy className="w-4 h-4 animate-pulse text-blue-400 drop-shadow-[0_0_5px_rgba(37,99,235,0.8)]" />
                            <span className="text-[10px] font-black uppercase text-blue-400 tracking-widest">
                                TOURNAMENT
                            </span>
                        </div>
                    ) : gameMode === 'ghost' ? (
                        (() => {
                            const ghostScore = computeSimulatedGhostScore(sessionTime, turnsPlayed, gridSize);
                            const diff = score - ghostScore;
                            return (
                                <div className="flex flex-col items-end bg-purple-950/60 backdrop-blur-md border border-purple-500/40 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(168,85,247,0.3)]">
                                    <div className="flex items-center gap-1">
                                        <Ghost className="w-3.5 h-3.5 text-purple-300" />
                                        <span className="text-[9px] font-black uppercase text-purple-300 tracking-widest">SIMULATED GHOST</span>
                                    </div>
                                    <div className="text-xs font-mono font-black text-white">
                                        {ghostScore.toLocaleString()} <span className={cn("text-[10px]", diff >= 0 ? "text-emerald-400" : "text-red-400")}>({diff >= 0 ? `+${diff}` : diff})</span>
                                    </div>
                                </div>
                            );
                        })()
                    ) : gameMode === 'dna' ? (
                        <div className="flex items-center gap-1.5 bg-lime-950/60 backdrop-blur-md border border-lime-500/40 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(132,204,22,0.3)]">
                            <Dna className="w-4 h-4 text-lime-400" />
                            <span className="text-[9px] font-black uppercase text-lime-300 tracking-widest">
                                {DNA_MUTATIONS[dnaMutation]?.name || 'DNA LAB'}
                            </span>
                        </div>
                    ) : gameMode === 'event' ? (
                        <div className="flex flex-col items-end bg-pink-950/60 backdrop-blur-md border border-pink-500/40 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(236,72,153,0.3)]">
                            <span className="text-[9px] font-black uppercase text-pink-300 tracking-widest">NEON CLASH</span>
                            <span className="text-[10px] font-mono font-bold text-white">+{matchEventTokens}/{MAX_EVENT_TOKENS_PER_MATCH} TOKENS</span>
                        </div>
                    ) : gameMode === 'hardcore' ? (
                        <div className="flex items-center gap-1.5 bg-rose-950/60 backdrop-blur-md border border-rose-500/50 rounded-xl px-3 py-1.5 shadow-[0_0_15px_rgba(244,63,94,0.4)]">
                            <Skull className="w-4 h-4 text-rose-400 animate-pulse" />
                            <span className="text-[9px] font-black uppercase text-rose-300 tracking-widest">HARDCORE 2X</span>
                        </div>
                    ) : (
                    <div className={cn(
                        "flex items-center gap-1.5 bg-black/40 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.5)] transition-all",
                        gameMode === 'survival' && pressure > 80 ? "border-red-500 shadow-[0_0_15px_rgba(239,68,68,0.6)] animate-pulse" : ""
                    )}>
                        <Flame className={cn("w-4 h-4 animate-pulse drop-shadow-[0_0_5px_rgba(249,115,22,0.8)]", 
                            gameMode === 'survival' && pressure > 80 ? "text-red-500" : "text-orange-500")} />
                        <span className="text-[10px] font-black uppercase text-white tracking-widest">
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
                                className="flex items-center gap-1.5 bg-emerald-500/10 backdrop-blur-md rounded-full px-2 py-1 border border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                            >
                                <Cloud className="w-3 h-3 text-emerald-400" />
                                <span className="text-[8px] font-bold uppercase text-emerald-400 tracking-widest">Sync</span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>

            {/* COMBO CINEMATIC TEXT OVERLAYS REMOVED FOR CLEANER UX */}

            {/* PRO ARCADE ARENA (Mobile: Compact Vertical Stack | Desktop lg+: 3-Zone Tactical Layout) */}
            <div className="flex-1 w-full max-w-[1060px] mx-auto flex flex-col lg:grid lg:grid-cols-[240px_minmax(0,480px)_240px] lg:items-center lg:gap-6 px-3 sm:px-4 relative z-10">

                {/* DESKTOP LEFT TACTICAL PANEL: Overdrive, Mode Intel & Shortcuts */}
                <aside aria-label="Tactical Status" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-300", (isPaused || isGameOver) && "opacity-25 pointer-events-none")}>
                    {gameMode !== 'zen' && (
                        <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 backdrop-blur-md">
                            <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} />
                            <p className="text-[10px] text-slate-400 mt-2 leading-relaxed">
                                {overdriveBoostAllowed
                                    ? 'Clear lines to charge Forge Overdrive. At 100%, earn 1.5× score for 3 moves (multi-clears extend).'
                                    : 'Clear lines to enter Flow Surge. Competitive rules keep scoring normalized.'}
                            </p>
                        </div>
                    )}

                    <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 backdrop-blur-md space-y-2.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Arena Config</span>
                            <span className="text-[10px] font-mono font-black uppercase text-nx-cyan">{gridSize}×{gridSize}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Mode</span>
                            <span className="font-bold text-white uppercase">{gameMode.replace('_', ' ')}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Magnetic Snap</span>
                            <span className={cn("font-mono text-[10px] font-bold flex items-center gap-1", canShowGhostPreview(gameMode) ? "text-emerald-400" : "text-rose-400")}>
                                <Magnet className="w-3 h-3" /> {canShowGhostPreview(gameMode) ? 'ACTIVE' : 'OFF'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400">Turns Played</span>
                            <span className="font-mono font-bold text-white tabular-nums">{turnsPlayed}</span>
                        </div>
                    </div>

                    <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 backdrop-blur-md">
                        <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 mb-2">
                            <Keyboard className="w-3.5 h-3.5 text-nx-cyan" /> Pro Controls
                        </div>
                        <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[10px] font-mono text-slate-300">
                            <span><kbd className="px-1 py-0.5 rounded bg-white/10 text-white">1-3</kbd> Pick</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-white/10 text-white">H</kbd> Hold</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-white/10 text-white">←↑↓→</kbd> Aim</span>
                            <span><kbd className="px-1 py-0.5 rounded bg-white/10 text-white">↵</kbd> Place</span>
                        </div>
                    </div>
                </aside>

                {/* CENTER ARENA: Board + Mobile Overdrive/Loadout + Tray */}
                <div className="flex-1 flex flex-col items-center w-full">

                    {/* Mobile-only Compact Forge Overdrive Gauge */}
                    {gameMode !== 'zen' && (
                        <div className={cn("w-full max-w-[360px] sm:max-w-[420px] mb-2 lg:hidden transition-opacity duration-300", (isPaused || isGameOver) && "opacity-20 pointer-events-none")}>
                            <OverdriveMeterBar overdrive={overdrive} boostAllowed={overdriveBoostAllowed} compact />
                        </div>
                    )}

                    {/* GAME BOARD */}
                    <div className={cn("flex-1 flex flex-col items-center w-full relative z-10 transition-all duration-500", (settings.oneHandMode ? "justify-end pb-6" : "justify-center"), isPaused && "opacity-40 pointer-events-none blur-sm")}>
                        {isGameOver && (
                            <motion.div 
                                initial={{ opacity: 0, scale: 0 }}
                                animate={{ opacity: [0, 1, 0], scale: [1, 2, 3] }}
                                transition={{ duration: 1, ease: "easeOut" }}
                                className="absolute inset-0 bg-red-500/20 mix-blend-screen pointer-events-none z-50 rounded-full blur-3xl"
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
                                "w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[464px] aspect-square rounded-xl sm:rounded-2xl p-2 sm:p-3 relative group transition-all duration-500 board-container shadow-[0_20px_50px_rgba(0,0,0,0.9)]",
                                overdrive.activeMovesLeft > 0 ? "bg-[#09070f]/95 border-2 border-amber-300/85 shadow-[0_0_55px_rgba(251,191,36,0.45)] saturate-125" :
                                comboCount >= 6 ? "bg-[#050508]/95 border-2 border-fuchsia-500 shadow-[0_0_60px_rgba(232,121,249,0.5)] saturate-150" :
                                comboCount >= 3 ? "bg-[#0a0a0f]/95 border border-nx-cyan shadow-[0_0_40px_rgba(0,240,255,0.4)] saturate-125" : 
                                `${activeTheme.boardBg} ${settings.gridContrast ? 'bg-black/95' : 'bg-black/80'} border border-white/20`
                            )}
                        >
                            <div className="absolute inset-0 rounded-xl sm:rounded-2xl backdrop-blur-md pointer-events-none -z-10" />
                            {!settings.batterySaver && (
                                <motion.div 
                                    className="absolute inset-x-0 -top-px h-px bg-gradient-to-r from-transparent via-white/50 to-transparent pointer-events-none"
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
                                {Array.from({ length: gridSize }).map((_, r) => 
                                    Array.from({ length: gridSize }).map((_, c) => renderCell(r, c))
                                )}
                            </div>
                        </motion.div>
                    </div>

                    {/* MOBILE IN-MATCH LOADOUT + HOLD POCKET BAR (Desktop renders this in Right Panel) */}
                    {arePowerUpsAllowedInMode(gameMode) ? (
                    <div className={cn("lg:hidden w-full max-w-[360px] sm:max-w-[420px] mx-auto flex items-center justify-between px-1 mt-2 sm:mt-3 mb-1 pointer-events-auto z-10 transition-all duration-500", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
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
                                             className="w-12 h-12 rounded-2xl border border-dashed border-white/10 bg-white/5 flex items-center justify-center text-[9px] font-bold text-white/30 uppercase"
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
                                                 ? "bg-amber-500/40 border-2 border-amber-300 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.8)] animate-pulse"
                                                 : isAvailable
                                                     ? "bg-slate-900/80 border border-white/20 hover:border-cyan-400/50 text-white shadow-[0_8px_16px_rgba(0,0,0,0.5)]"
                                                     : "bg-white/5 border border-white/5 text-white/40 opacity-50 cursor-not-allowed grayscale"
                                         )}
                                         title={`${pMeta?.title || slotId}: ${pMeta?.description || ''}`}
                                     >
                                         <div className="absolute -top-1.5 -right-1.5 bg-gradient-to-br from-cyan-400 to-blue-600 text-black text-[9px] font-black px-1.5 h-4 flex items-center justify-center rounded-full z-10 shadow">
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
                             title={gameMode === 'survival' ? 'Purge Pressure (-1,000 Score)' : 'Tactical Hint: Spotlight best placement'}
                             onClick={handleTacticalHintOrPurge}
                             className={cn(
                                 "w-12 h-12 rounded-2xl flex items-center justify-center transition-all active:scale-95 shadow-[0_8px_16px_rgba(0,0,0,0.5)] group relative border",
                                 tacticalHint && gameMode !== 'survival'
                                     ? "bg-nx-cyan/25 border-nx-cyan text-nx-cyan shadow-[0_0_18px_rgba(0,240,255,0.45)]"
                                     : "border-white/15 bg-white/5 hover:bg-white/10"
                             )}
                         >
                             {gameMode === 'survival' ? (
                                 <Zap className="w-5 h-5 text-red-400 opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-all drop-shadow-[0_0_8px_rgba(239,68,68,0.6)]" />
                             ) : (
                                 <Lightbulb className="w-5 h-5 text-nx-cyan opacity-90 group-hover:opacity-100 group-hover:scale-110 transition-all drop-shadow-[0_0_8px_rgba(0,240,255,0.6)]" />
                             )}
                             {gameMode === 'survival' ? (
                                 <div className="absolute -top-1.5 -right-1.5 bg-gradient-to-br from-red-600 to-red-400 text-white text-[8px] font-black px-1.5 h-4 flex items-center justify-center rounded z-10 shadow-[0_0_10px_rgba(239,68,68,0.8)] leading-none pt-0.5">-1k</div>
                             ) : (
                                 <div className="absolute -top-1.5 -right-1.5 bg-slate-900 border border-nx-cyan/60 text-nx-cyan text-[7px] font-black px-1 h-4 flex items-center justify-center rounded z-10 uppercase tracking-tighter">HINT</div>
                             )}
                             <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/5 rounded-2xl pointer-events-none" />
                         </button>
                         )}
                    </div>
                    ) : (
                    <div className="lg:hidden w-full max-w-[360px] sm:max-w-[420px] mx-auto flex items-center justify-center px-4 mt-2 mb-1">
                        <div className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                            <Lock className="w-3 h-3 text-rose-400" />
                            {gameMode === 'hardcore' ? 'HARDCORE MODE: POWER-UPS & PREVIEWS DISABLED' : 'COMPETITIVE MODE: POWER-UPS LOCKED'}
                        </div>
                    </div>
                    )}

                    {/* TRAY */}
                    <div className={cn("w-full max-w-[360px] sm:max-w-[420px] lg:max-w-[464px] mx-auto mt-2 sm:mt-3 mb-4 relative z-20 pointer-events-auto transition-all duration-500", (isPaused || isGameOver) && "opacity-20 pointer-events-none blur-sm")}>
                    
                       {/* Live Tactical Telemetry, Clear Preview & Projected Points Bar */}
                       <div className="flex justify-between items-center px-2 mb-2 min-h-[22px] gap-2">
                          {(() => {
                              const pendingClearCount = potentialClears.rows.length + potentialClears.cols.length;
                              if (canShowGhostPreview(gameMode) && draggingBlock && pendingClearCount > 0) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-amber-300 font-display font-black text-[10px] uppercase tracking-widest">
                                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                          <span>
                                              {pendingClearCount >= 3
                                                  ? `MEGA CLEAR! (${pendingClearCount} LINES)`
                                                  : pendingClearCount === 2
                                                      ? 'DOUBLE LINE CLEAR READY!'
                                                      : '+1 LINE CLEAR READY'}
                                          </span>
                                          {hoverPreviewPoints !== null && (
                                              <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/50 text-white font-mono text-[9px] tabular-nums">
                                                  +{hoverPreviewPoints}
                                              </span>
                                          )}
                                      </div>
                                  );
                              }
                              if (canShowGhostPreview(gameMode) && draggingBlock && hoverPreviewPoints !== null) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-nx-cyan font-mono font-bold text-[10px] uppercase tracking-wider tabular-nums">
                                          <Zap className="w-3.5 h-3.5 text-nx-cyan" />
                                          <span>PROJECTED +{hoverPreviewPoints} PTS</span>
                                      </div>
                                  );
                              }
                              if (tacticalHint) {
                                  return (
                                      <div className="flex items-center gap-1.5 text-nx-cyan font-mono font-bold text-[10px] uppercase tracking-wider">
                                          <Lightbulb className="w-3.5 h-3.5 text-nx-cyan" />
                                          <span>
                                              HINT: PIECE #{tacticalHint.trayIndex + 1}
                                              {tacticalHint.linesCleared > 0 ? ` (+${tacticalHint.linesCleared} LINE${tacticalHint.linesCleared > 1 ? 'S' : ''})` : ''}
                                          </span>
                                      </div>
                                  );
                              }
                              return (
                                  <div className="flex items-center gap-1.5">
                                      <Sparkles className="w-3 h-3 text-fuchsia-400 drop-shadow-[0_0_5px_rgba(232,121,249,0.8)]" />
                                      <span className="text-[9px] text-white/60 uppercase tracking-[0.18em] font-bold">
                                          {boardTelemetry.playableCount > 0
                                              ? `${boardTelemetry.playableCount} Playable Piece${boardTelemetry.playableCount === 1 ? '' : 's'}`
                                              : 'No Direct Fit'}
                                      </span>
                                  </div>
                              );
                          })()}
                          <div className={cn(
                              "flex items-center gap-1.5 px-2 py-0.5 rounded border text-[9px] font-mono font-bold uppercase tracking-wider tabular-nums shadow-[0_2px_8px_rgba(0,0,0,0.45)]",
                              boardTelemetry.occupancyPct >= 85
                                  ? "bg-red-500/15 border-red-400/40 text-red-300"
                                  : boardTelemetry.occupancyPct >= 68
                                      ? "bg-amber-500/15 border-amber-400/35 text-amber-300"
                                      : "bg-white/5 border-white/10 text-slate-300"
                          )}>
                              <span>{boardTelemetry.occupancyPct}% FULL</span>
                              <span className="text-white/25">•</span>
                              <span>{boardTelemetry.emptyCells} OPEN</span>
                          </div>
                       </div>
               
               <div className="h-24 sm:h-32 flex items-center justify-center gap-4 sm:gap-8 bg-zinc-950/90 backdrop-blur-xl rounded-2xl border border-white/30 shadow-[0_15px_40px_rgba(0,0,0,0.9),inset_0_0_20px_rgba(255,255,255,0.05)] p-2 ring-1 ring-white/10">
                {blocksInTray.map((block, idx) => {
                    if (!block) return <div key={idx} className="w-20 h-20 sm:w-24 sm:h-24" />;

                    const isPlayable = boardTelemetry.playableTrayIndices[idx] !== false;
                    const isHintedPiece = tacticalHint?.trayIndex === idx;

                    return (
                        <div key={idx} className={cn(
                            "w-20 h-20 sm:w-24 sm:h-24 flex flex-col items-center justify-center relative touch-none group rounded-xl transition-all",
                            isHintedPiece && "ring-2 ring-nx-cyan bg-nx-cyan/10 shadow-[0_0_20px_rgba(0,240,255,0.4)]",
                            !isPlayable && "opacity-45 grayscale-[35%]",
                            // Rarity backdrop glow
                            block.rarity === 'rare' && "after:absolute after:inset-0 after:bg-nx-cyan/10 after:blur-xl after:-z-10",
                            block.rarity === 'epic' && "after:absolute after:inset-0 after:bg-purple-500/20 after:blur-2xl after:animate-pulse after:-z-10",
                            block.rarity === 'legendary' && "after:absolute after:inset-0 after:bg-yellow-500/20 after:blur-3xl after:-z-10"
                        )}>
                            {/* Unplaceable indicator */}
                            {!isPlayable && (
                                <span className="absolute -top-2.5 right-0 z-20 px-1.5 py-0.5 rounded bg-red-950/90 border border-red-400/60 text-red-300 text-[7px] font-mono font-black uppercase tracking-wider">
                                    NO FIT
                                </span>
                            )}
                            {/* Rarity Label */}
                            {block.rarity !== 'common' && (
                                <span className={cn(
                                    "absolute -bottom-4 text-[8px] font-black uppercase tracking-widest px-2 py-[1px] rounded-full sm:-bottom-6",
                                    block.rarity === 'rare' && "text-nx-cyan border border-nx-cyan/30",
                                    block.rarity === 'epic' && "text-purple-400 border border-purple-400/50 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]",
                                    block.rarity === 'legendary' && "bg-gradient-to-r from-yellow-500 to-amber-500 text-black border border-yellow-200 shadow-lg scale-110 drop-shadow-[0_0_15px_rgba(250,204,21,1)]"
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
                                            "absolute -top-3 left-1/2 -translate-x-1/2 z-20 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border shadow",
                                            block.type === 'bomb' ? "bg-red-600 text-white border-red-300" :
                                            block.type === 'gold' ? "bg-yellow-400 text-black border-white" :
                                            "bg-indigo-600 text-white border-cyan-300"
                                        )}>
                                            {block.type === 'bomb' ? 'BOMB' : block.type === 'gold' ? 'GOLD' : '2×'}
                                        </span>
                                    )}
                                    <div 
                                       className={cn(
                                           "grid gap-[2px]",
                                           block.type !== 'standard' && "animate-pulse drop-shadow-2xl"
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
                                                        "sm:rounded-sm transition-all block-pop brightness-125 saturate-125", 
                                                        getBlockColor(block.color) + " border border-white/40 shadow-[0_4px_15px_rgba(0,0,0,0.7),inset_0_2px_4px_rgba(255,255,255,0.5)]"
                                                   )}
   style={{ 
        gridColumn: c + 1, 
        gridRow: r + 1, 
        width: Math.max(block.grid.length, block.grid[0].length) > 5 ? 14 : Math.max(block.grid.length, block.grid[0].length) > 4 ? 18 : 26,
        height: Math.max(block.grid.length, block.grid[0].length) > 5 ? 14 : Math.max(block.grid.length, block.grid[0].length) > 4 ? 18 : 26,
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

                {/* DESKTOP RIGHT TACTICAL PANEL: Hold Pocket + Power-Up Loadout + Board Telemetry */}
                <aside aria-label="Hold Pocket and Power-Ups" className={cn("hidden lg:flex flex-col gap-3 transition-opacity duration-300", (isPaused || isGameOver) && "opacity-25 pointer-events-none")}>
                    <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 backdrop-blur-md">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Hold Pocket</span>
                            <span className="text-[9px] font-mono font-bold uppercase text-nx-cyan">
                                {!holdAllowed ? 'LOCKED' : holdUsedThisTurn ? 'USED' : 'READY'}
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

                    <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 backdrop-blur-md">
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Tactical Armory</span>
                            <span className="text-[9px] font-mono font-bold text-slate-400 uppercase">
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
                                                    className="w-12 h-12 rounded-xl border border-dashed border-white/10 bg-white/5 flex items-center justify-center text-[9px] font-bold text-white/30 uppercase"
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
                                                        ? "bg-amber-500/40 border-2 border-amber-300 text-amber-300 animate-pulse"
                                                        : isAvailable
                                                            ? "bg-slate-900/90 border border-white/20 hover:border-nx-cyan/60 text-white"
                                                            : "bg-white/5 border border-white/5 text-white/40 opacity-50 cursor-not-allowed grayscale"
                                                )}
                                            >
                                                <div className="absolute -top-1.5 -right-1.5 bg-gradient-to-br from-cyan-400 to-blue-600 text-black text-[9px] font-black px-1.5 h-4 flex items-center justify-center rounded-full z-10 shadow">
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
                                            "w-full min-h-[44px] px-3 py-2 rounded-xl border text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95",
                                            gameMode === 'survival'
                                                ? "bg-red-500/15 border-red-400/40 text-red-300 hover:bg-red-500/25"
                                                : tacticalHint
                                                    ? "bg-nx-cyan/25 border-nx-cyan text-nx-cyan"
                                                    : "bg-white/5 border-white/15 text-slate-200 hover:border-nx-cyan/50 hover:text-nx-cyan"
                                        )}
                                    >
                                        {gameMode === 'survival' ? (
                                            <>
                                                <Zap className="w-4 h-4 text-red-400" />
                                                Purge Pressure (-1k)
                                            </>
                                        ) : (
                                            <>
                                                <Lightbulb className="w-4 h-4 text-nx-cyan" />
                                                Tactical Hint
                                            </>
                                        )}
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="text-[11px] text-slate-400 flex items-center gap-2 py-2">
                                <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                                <span>{gameMode === 'hardcore' ? 'Disabled in Hardcore' : 'Locked in Competitive'}</span>
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl bg-black/45 border border-white/10 p-3.5 backdrop-blur-md space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                            <span className="text-slate-400">Board Density</span>
                            <span className={cn("tabular-nums", boardTelemetry.occupancyPct >= 85 ? "text-red-400" : boardTelemetry.occupancyPct >= 68 ? "text-amber-300" : "text-nx-cyan")}>
                                {boardTelemetry.occupancyPct}%
                            </span>
                        </div>
                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div
                                className={cn("h-full rounded-full transition-all duration-200", boardTelemetry.occupancyPct >= 85 ? "bg-red-500" : boardTelemetry.occupancyPct >= 68 ? "bg-amber-400" : "bg-nx-cyan")}
                                style={{ width: `${boardTelemetry.occupancyPct}%` }}
                            />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums pt-0.5">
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
                                  className="grid gap-[3px] filter drop-shadow-[0_20px_20px_rgba(0,0,0,0.8)]" 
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
                                                   getBlockColor(draggingBlock.block.color) + " shadow-[inset_0_2px_8px_rgba(255,255,255,0.4)]" + (draggingBlock.block.rarity === 'legendary' ? " border-yellow-200" : " border-white/40"),
                                                   draggingBlock.block.type !== 'standard' && "animate-pulse"
                                               )}
                                               style={{ width: pSize, height: pSize, gridColumn: c + 1, gridRow: r + 1 }}
                                           >
                                               <div className="absolute inset-0 bg-gradient-to-br from-white/30 to-transparent rounded-[4px] pointer-events-none" />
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
