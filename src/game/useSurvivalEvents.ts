import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import {
    findBrokenObstacles, countObstaclesCleared, countObstacles, movesBackFor, advanceCampaignObstacles,
    obstacleKind, CRATE_COINS, type BrokenKind, type CampaignStageConfig,
} from '../GameEngine';
import { addCoins } from '../EconomyManager';
import { audio } from '../AudioEngine';
import { nextObstacleIntro, markObstacleSeen, type NewObstacle } from './ObstacleArt';
import type { FloatingCallout, GameSettings } from './GameTypes';
import type { TimeoutTracker } from './useTrackedTimeouts';

/** What the Campaign obstacle events need from the game screen. */
export interface SurvivalEventsInput {
    gameMode: string;
    campaignConfig: CampaignStageConfig;
    grid: number[][];
    settings: Pick<GameSettings, 'reduceMotion' | 'batterySaver'>;
    setFloatingTexts: Dispatch<SetStateAction<FloatingCallout[]>>;
    setShakeIntensity: Dispatch<SetStateAction<number>>;
    setSrAnnouncement: Dispatch<SetStateAction<string>>;
    /** Effect timers, cancelled when the game screen closes. */
    timers: TimeoutTracker;
}

/**
 * Campaign obstacle events, split out of GameBoard: obstacles breaking (sounds, coins from
 * crates, hourglass moves back, "+N" pops, flying pieces, shakes, voice lines), bombs ticking
 * and bursting, vines growing, the one-time obstacle card, and the stage counters these feed
 * (vine moves, moves back, power-up moves, obstacles broken).
 */
export function useSurvivalEvents({
    gameMode, campaignConfig, grid, settings,
    setFloatingTexts, setShakeIntensity, setSrAnnouncement, timers,
}: SurvivalEventsInput) {
    // Campaign obstacles that broke this move: chips of stone, shards of ice, splinters of crate,
    // leaves of vine or sparks of a defused bomb fly off them, and "+12" rises from each square
    const [obstacleBursts, setObstacleBursts] = useState<{ batch: number; r: number; c: number; kind: BrokenKind }[]>([]);
    const [obstaclePops, setObstaclePops] = useState<{ batch: number; r: number; c: number; points: number; coins: number; kind: BrokenKind }[]>([]);
    // Campaign: obstacle voice lines already said this stage ("Ice cracked!" and the like come once)
    const obstacleSaidRef = useRef(new Set<string>());
    useEffect(() => { obstacleSaidRef.current = new Set(); }, [campaignConfig]);
    // Bombs that just burst: a wide ring over the 3x3 they turn to stone
    const [blasts, setBlasts] = useState<{ batch: number; r: number; c: number }[]>([]);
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
            timers.schedule(() => setObstaclePops(prev => prev.filter(p => p.batch !== batch)), 900);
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
            timers.schedule(() => setShakeIntensity(0), scored.length >= 3 ? 340 : 240);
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
        timers.schedule(() => setObstacleBursts(prev => prev.filter(b => b.batch !== batch)), 900);
        return broken;
    }, [gameMode, settings.reduceMotion, settings.batterySaver]);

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
            timers.schedule(() => setFreshCells(prev => prev.filter(f => f.batch !== batch)), 600);
        }
        if (tick.burst.length > 0) {
            timers.schedule(() => audio.playBombBurst(), 240);
            if (!settings.reduceMotion && !settings.batterySaver) {
                timers.schedule(() => { setShakeIntensity(2.6); timers.schedule(() => setShakeIntensity(0), 420); }, 240);
                timers.schedule(() => {
                    setBlasts(prev => [...prev, ...tick.burst.map(b => ({ ...b, batch }))]);
                    timers.schedule(() => setBlasts(prev => prev.filter(b => b.batch !== batch)), 900);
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
            timers.schedule(() => audio.playVineGrow(), 240);
            if (!obstacleSaidRef.current.has('vine')) { obstacleSaidRef.current.add('vine'); audio.announceNext('The vines are growing.'); }
            setSrAnnouncement('A vine grew into the square next to it.');
        } else if (tick.bombWarning) {
            timers.schedule(() => audio.playBombWarning(), 240);
            audio.announceNext('Watch the bomb!');
            setSrAnnouncement('A bomb has 3 moves left.');
        }
        return tick.grid;
    };

    return {
        obstacleBursts, obstaclePops, blasts, freshCells,
        vineMoves, setVineMoves, movesBack, setMovesBack,
        powerUpMoves, setPowerUpMoves, obstaclesBroken, setObstaclesBroken,
        obstacleIntro, closeObstacleIntro,
        burstObstacles, tickObstacles,
    };
}
