import { getDailySeed } from './PRNG';
import { CampaignMap } from './game/CampaignMap';
import { dailyInProgressSize } from './game/dailyResume';
import { nextCampaignStageToPlay, pickNextPuzzle, PUZZLE_HINT_AFTER_FAILS } from './levelPicker';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Trophy, Timer, Infinity as InfinityIcon, Zap, Brain, Users, Sparkles, Heart, Shield, Skull, Ghost, Calendar, Flame, ArrowRight, ArrowLeft, LayoutGrid, Clock, Star, Medal, Cpu, Atom, ChevronLeft, Settings, CheckCircle2, AlertTriangle, TrendingUp, BarChart2, Coins, Ticket, Crosshair, ArrowDownCircle, ArrowUpCircle, Info } from 'lucide-react';
import { audio } from './AudioEngine';
import { formatTimeLeft, msUntilNextUtcDay, msUntilNextUtcMonday } from './EventsSystem';
import {
  DNA_MUTATIONS,
  DnaMutationId,
  getSelectedDnaMutation,
  setSelectedDnaMutation,
  getEventTokens,
  spendTickets,
  getModeBestScore,
  hasUsedDailyTry,
  isPuzzleStageCompleted,
  getRecentDailyScores,
} from './EconomyManager';
import { createPuzzleDefinition, PUZZLE_COUNT, PUZZLE_TIERS, getPuzzleTier, CAMPAIGN_STAGE_COUNT } from './GameEngine';
import { getRecentGames } from './lifetimeStats';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { NX_DURATION, NX_EASE, nxStagger } from './designTokens';
import { useFirstOpen } from './ui/Reveal';
import { useBoardSize } from './ui/boardSize';
import { BoardSizeSwitch } from './ui/BoardSizeSwitch';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ModeCategory = 'casual' | 'challenge' | 'competitive' | 'other';

export interface ModeCategorySection {
    id: ModeCategory;
    title: string;
    subtitle: string;
    badge: string;
    isFeaturedSection: boolean;
    accentColor: string;
    borderColor: string;
    modeIds: readonly string[];
}

export const FEATURED_MODE_IDS = [
    'classic',
    'endless',
    'zen',
    'time_attack',
    'survival',
    'level',
    'ghost',
    'event',
    'weekly',
] as const;

export const OTHER_MODE_IDS = [
    'daily',
    'puzzle',
    'dna',
    'hardcore',
] as const;

// Shown first on the modes screen: the simplest way in, a daily habit, and progression.
export const START_HERE_MODE_IDS = ['classic', 'daily', 'level'] as const;

/**
 * What the Game modes screen shows: six modes in three colour groups (decided 7 Dec 2026, players found
 * 13 modes confusing). The full catalogue below (ALL_MODES, MODE_CATEGORY_SECTIONS) stays, so saved games,
 * the leaderboard and Events keep working; the other seven modes are just not listed here.
 * Colours are the design repo's theme accents: fresh green, cafe tangerine, clinic teal.
 */
export type MenuGroupId = 'relax' | 'challenge' | 'daily';
export interface MenuModeGroup {
    id: MenuGroupId;
    title: string;
    subtitle: string;
    modes: readonly { id: string; tagline: string }[];
}
export const MENU_MODE_GROUPS: readonly MenuModeGroup[] = [
    {
        id: 'relax',
        title: 'Relax',
        subtitle: 'No timer',
        modes: [
            { id: 'classic', tagline: 'No timer. Beat your best.' },
            { id: 'zen', tagline: 'No game over. Just relax.' },
        ],
    },
    {
        id: 'challenge',
        title: 'Challenge',
        subtitle: 'Beat the clock or clear stages',
        modes: [
            { id: 'time_attack', tagline: '3 minutes. Score fast.' },
            { id: 'level', tagline: 'Clear stages one by one.' },
        ],
    },
    {
        id: 'daily',
        title: 'Daily and puzzles',
        subtitle: 'Something new to solve',
        modes: [
            { id: 'daily', tagline: 'Same pieces for everyone today.' },
            { id: 'puzzle', tagline: `${PUZZLE_COUNT} puzzles in ${PUZZLE_TIERS.length} tiers.` },
        ],
    },
] as const;
export const MENU_MODE_IDS: readonly string[] = MENU_MODE_GROUPS.flatMap(g => g.modes.map(m => m.id));
/** Which colour group a mode belongs to on the menu (and on its detail screen). */
export function menuGroupOf(modeId: string): MenuGroupId | null {
    return MENU_MODE_GROUPS.find(g => g.modes.some(m => m.id === modeId))?.id ?? null;
}

export const MODE_CATEGORY_SECTIONS: readonly ModeCategorySection[] = [
    {
        id: 'casual',
        title: 'Casual',
        subtitle: 'No timer. Play at your own pace.',
        badge: '3 modes',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['classic', 'endless', 'zen'],
    },
    {
        id: 'challenge',
        title: 'Challenge',
        subtitle: `A clock, rising pressure, or ${CAMPAIGN_STAGE_COUNT} campaign stages.`,
        badge: '3 modes',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['time_attack', 'survival', 'level'],
    },
    {
        id: 'competitive',
        title: 'Competitive and events',
        subtitle: 'A simulated rival, a token hunt and a weekly run.',
        badge: '3 modes',
        isFeaturedSection: true,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['ghost', 'event', 'weekly'],
    },
    {
        id: 'other',
        title: 'Other modes',
        subtitle: `A daily run, ${PUZZLE_COUNT} puzzles, rule changes and Hardcore.`,
        badge: '4 modes',
        isFeaturedSection: false,
        accentColor: 'text-ink',
        borderColor: 'border-line',
        modeIds: ['daily', 'puzzle', 'dna', 'hardcore'],
    },
] as const;

export interface ModeProps {
    id: string;
    title: string;
    description: string;
    fullDescription: string;
    icon: any;
    color: string;
    bgGradient: string;
    category: ModeCategory;
    playTime?: string;
    difficulty: number; // 1-5
    tags?: string[];
    featured?: boolean;
    rewards?: { icon: any, label: string, color: string }[];
    onPlay?: () => void;
    // Deep Systems
    rules: string[];
    systems: string[];
    targetAudience?: string;
    entryCost?: { type: 'coins' | 'tickets' | 'free', amount: number };
    boostsAvailable?: { name: string, cost: number }[];
    progression: string[];
    bestScore?: string;
    rank?: string;
}

export const ALL_MODES: ModeProps[] = [
    // Category 1 — Casual (3 Featured Modes: Classic, Endless, Zen)
    {
        id: 'classic',
        title: 'Classic',
        description: 'Place pieces, clear lines, beat your best score. No timer.',
        fullDescription: "Place pieces, clear full rows and columns, and beat your best score. No timer.",
        icon: LayoutGrid,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'casual',
        difficulty: 3,
        tags: ["No timer", "Power-ups"],
        featured: true,
        rules: ["Fill a row or column to clear it", "The game ends when no piece fits", "Clear lines on back-to-back moves for a combo"],
        systems: ["Power meter: fill it by clearing, then score ×1.5 for 3 moves", "Quick moves fill the Speed meter; it drains when you pause, and from 90% points count ×1.5", "Hold one piece, a free hint, and your power-ups"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point, and daily missions"],
        entryCost: { type: 'free', amount: 0 },
    },
    {
        id: 'endless',
        title: 'Endless',
        description: 'Classic rules with standard pieces only.',
        fullDescription: "Classic rules with standard pieces only: no bomb, gold or ×2 blocks.",
        icon: InfinityIcon,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'casual',
        difficulty: 3,
        tags: ["Standard pieces", "Saved"],
        featured: true,
        rules: ["Standard pieces only", "The game ends when no piece fits", "Your game is saved if you leave"],
        systems: ["Combos", "Hold one piece, a free hint, and your power-ups"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'zen',
        title: 'Zen',
        description: 'No timer and no game over. Play at your own pace.',
        fullDescription: "No timer and no game over. When no piece fits, the board empties and you keep going.",
        icon: Sparkles,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'casual',
        difficulty: 1,
        tags: ["Relax", "Unlimited undo"],
        featured: true,
        rules: ["No game over: when no piece fits, the board empties", "Every 15 seconds, if the board is over half full, 3 blocks fade away", "Unlimited power-ups and undo"],
        systems: ["Calmer music", "Standard pieces only"],
        progression: ["Best score for each board size", "50 coins for each minute you keep placing pieces, up to 500 a game"],
        entryCost: { type: 'free', amount: 0 }
    },

    // Category 2 — Challenge (3 Featured Modes: Blitz, Survival, Campaign)
    {
        id: 'time_attack',
        title: 'Blitz',
        description: 'Score as much as you can in 3 minutes.',
        fullDescription: "Score as much as you can before the 3-minute clock runs out.",
        icon: Timer,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'challenge',
        difficulty: 4,
        tags: ["3 minutes"],
        featured: true,
        rules: ["3-minute clock", "The game ends at 0:00 or when no piece fits", "Combos score more"],
        systems: ["Power-ups allowed; Freeze stops the clock", "Hold one piece for later"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 15", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 },
    },
    {
        id: 'survival',
        title: 'Survival',
        description: 'Pressure rises all the time. Clear lines to hold it back.',
        fullDescription: "Pressure rises every few seconds once you score. Clear lines to lower it. At 100% the game ends.",
        icon: Shield,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'challenge',
        difficulty: 5,
        tags: ["Pressure", "Virus blocks"],
        featured: true,
        rules: ["Pressure rises 2% every 1.5 seconds; the game ends at 100%", "Clearing lines lowers it; clearing a virus block scores 500", "Above 40% pressure, virus blocks appear and spread; your pieces may swap or turn"],
        systems: ["Purge button: pressure −50% for 100 points", "Above 80% pressure, points count ×1.5"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'level',
        title: 'Campaign',
        description: 'Stages with targets and obstacles. Clear one to unlock the next.',
        fullDescription: "400 stages in 40 worlds. Each stage has its own goal: a score, a number of lines, lines in a row, or breaking every obstacle. Some give you a set number of moves. Clear it in fewer moves for up to 3 stars.",
        icon: Star,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'challenge',
        difficulty: 4,
        tags: ["400 stages", "Stars"],
        featured: true,
        rules: ["Meet the stage goal shown on the map and at the top of the board", "Stages with a move limit end when the moves run out", "Stone breaks with one clear. Ice cracks on the first clear (that counts as broken) and goes on the second. Each scores 12 when it breaks", "From world 3, crates: one clear opens a crate for 10 coins. From world 7, bombs: clear one before its number reaches 0, or the 8 squares around it turn to stone. From world 11, vines: one grows after 3 moves without clearing a vine", "From world 15, balloons: place a piece next to one to pop it. From world 19, steel: it takes 3 clears, and its lights show how many are left", "Clear a stage to unlock the next"],
        systems: ["40 worlds of 10 stages; stage 10 of each world is a boss", "Every stage has its own obstacle shape and twist; goals grow over all 400", "Up to 3 stars per stage, for clearing it in few moves"],
        progression: ["Coins the first time you clear a stage: 135 at stage 1, 15 more each stage, double on bosses", "250 XP each time you clear a stage, 400 on bosses"],
        entryCost: { type: 'free', amount: 0 }
    },

    // Category 3 — Competitive & Events (3 Featured Modes: Ghost Rival, Token hunt, Tournaments)
    {
        id: 'ghost',
        title: 'Ghost rival',
        description: 'Race a simulated pace rival. Beat the target score.',
        fullDescription: "Race a pace rival that runs on this device. Its score grows with time and turns. It is not a real player.",
        icon: Ghost,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'competitive',
        difficulty: 4,
        tags: ["Simulated rival"],
        featured: true,
        rules: ["Beat the rival’s score", "The top bar shows if you are ahead or behind", "The game ends when no piece fits"],
        systems: ["The rival gains points for every second and every move: it is a formula, not a person"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'event',
        title: 'Token hunt',
        description: 'Clear lines through marked squares for event tokens.',
        fullDescription: "Some squares on the board are marked. Clear a line through a marked square for 150 extra points and 5 event tokens.",
        icon: Flame,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'competitive',
        difficulty: 4,
        tags: ["Always on", "Tokens"],
        featured: true,
        rules: ["Marked squares move after you clear them", "5 tokens for each marked square you clear", "Up to 50 tokens a game"],
        systems: ["Spend tokens in the Store, under Token shop"],
        progression: ["Event tokens", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 },
    },
    {
        id: 'weekly',
        title: 'Weekly tournament',
        description: 'A weekly score challenge. Entry uses tournament tickets.',
        fullDescription: "A 3-minute run on this week's pieces. Everyone on this version of the game gets the same pieces. Entry costs 1 ticket.",
        icon: Trophy,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'competitive',
        difficulty: 5,
        entryCost: { type: 'tickets', amount: 1 },
        tags: ["Weekly", "1 ticket"],
        featured: true,
        rules: ["Costs 1 ticket", "3-minute clock", "Same piece order all week, new on Monday 00:00 UTC"],
        systems: ["Power-ups allowed, no Hold. A shuffle draws the next pieces early", "Your best is saved on this device; there is no online bracket"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 15", "XP: 10 for each point"],
    },

    // Category 4 — Other Modes (4 Modes: Daily Seed, Puzzle Lab, DNA Lab, Hardcore)
    {
        id: 'daily',
        title: 'Daily challenge',
        description: 'Same pieces for everyone today. One try per day.',
        fullDescription: "Today's pieces come in the same order for everyone, however they play. You get one try: it starts with your first move. New pieces at 00:00 UTC.",
        icon: Calendar,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'other',
        difficulty: 4,
        tags: ["Daily", "One try"],
        featured: false,
        rules: ["Same pieces, in the same order, for everyone today", "One try per day: leaving the game uses it", "No power-ups, hold or hints"],
        systems: ["The game ends when no piece fits"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 },
    },
    {
        id: 'puzzle',
        title: 'Puzzle lab',
        description: `${PUZZLE_COUNT} puzzles. Clear the target lines with 3 pieces.`,
        fullDescription: `${PUZZLE_COUNT} puzzles in ${PUZZLE_TIERS.length} tiers, each with a set board and 3 pieces. Clear the target lines to solve it. Solve one to open the next.`,
        icon: Brain,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'other',
        difficulty: 4,
        tags: [`${PUZZLE_COUNT} puzzles`, "3 moves"],
        featured: false,
        rules: ["Use only the 3 pieces you are given", "Clear the target lines to solve it", "The order of the pieces matters in many puzzles, and in every one from Master on"],
        systems: ["Reset a puzzle at any time", `Tiers: ${PUZZLE_TIERS.map(t => t.name).join(', ')}`, "Replay any puzzle you have solved"],
        progression: ["120 coins and 180 XP the first time you solve each puzzle"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'dna',
        title: 'DNA lab',
        description: 'Pick one of 3 rule changes and play with it.',
        fullDescription: "Pick one of 3 rule changes before you start: explosive combos, double gold or falling blocks.",
        icon: Atom,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'other',
        difficulty: 4,
        tags: ["3 rule changes"],
        featured: false,
        rules: ["Choose a rule change below", "The game ends when no piece fits"],
        systems: ["Each rule changes how clears score and what they do to the board"],
        progression: ["One best score for each board size, whichever rule you pick", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'hardcore',
        title: 'Hardcore',
        description: 'No undo, no hold, no power-ups. Double score.',
        fullDescription: "No undo, hold, power-ups or placement preview. A meter drains every second and the game ends when it is empty. Every point counts double.",
        icon: Skull,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'other',
        difficulty: 5,
        tags: ["Double score", "No help"],
        featured: false,
        rules: ["No undo, hold, hints or power-ups", "No placement preview", "Double points"],
        systems: ["The meter drains once you score, faster every 200 points; every move refills it a little, clears refill more", "The game ends when no piece fits or the meter is empty", "A heartbeat warns below 30%"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 10 points, plus 10", "XP: 10 for each point"],
        entryCost: { type: 'free', amount: 0 }
    }
];

export function getModesByCategory(category: ModeCategory): ModeProps[] {
    const section = MODE_CATEGORY_SECTIONS.find(s => s.id === category);
    if (!section) return [];
    return section.modeIds
        .map(id => ALL_MODES.find(m => m.id === id))
        .filter((m): m is ModeProps => Boolean(m));
}

/** Category tint for mode icons: casual mint, challenge coral, competitive violet, other sky. */
export const CATEGORY_TILE: Record<ModeCategory, string> = {
    casual: 'bg-mint-soft text-mint-ink',
    challenge: 'bg-coral-soft text-coral-ink',
    competitive: 'bg-violet-soft text-violet-ink',
    other: 'bg-sky-soft text-sky-ink',
} as Record<ModeCategory, string>;

export function getCategoryTitle(category: ModeCategory): string {
    return MODE_CATEGORY_SECTIONS.find(s => s.id === category)?.title || category;
}

export default function GameModesSystem({ onPlayGame, onClose, mapWorld }: {
    onPlayGame?: (size: number, mode?: string) => void;
    onClose?: () => void;
    /** Open straight on the Campaign map at this world (Home's star chest hint). */
    mapWorld?: number;
}) {
    // Board size for a tile tap: shared with the home screen (src/ui/boardSize.ts) and picked with
    // the switch at the top of this screen, so it is never more than a glance away
    const [selectedGridSize] = useBoardSize();
    const [detailMode, setDetailMode] = useState<ModeProps | null>(() => (mapWorld ? ALL_MODES.find(m => m.id === 'level') ?? null : null));
    const [selectedDna, setSelectedDna] = useState<DnaMutationId>(() => getSelectedDnaMutation());
    // The game picks the stage and the puzzle (no picker). Re-read when progress changes.
    const [, setProgressTick] = useState(0);
    const nextCampaign = nextCampaignStageToPlay(selectedGridSize);
    const campaignStage = nextCampaign.stage;
    const puzzleStage = pickNextPuzzle();
    const [eventTokens, setEventTokensState] = useState<number>(() => getEventTokens());
    // Cards stagger in the first time the screen opens this session, then appear at once
    const firstOpen = useFirstOpen('game-modes');
    const [reduceMotion, setReduceMotion] = useState<boolean>(() => {
        if (typeof localStorage === 'undefined') return false;
        return (
            localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
            localStorage.getItem('nx_opt_batterySaver') === 'true' ||
            (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'))
        );
    });

    React.useEffect(() => {
        const sync = () => {
            setSelectedDna(getSelectedDnaMutation());
            setProgressTick(t => t + 1);
            setEventTokensState(getEventTokens());
            if (typeof localStorage !== 'undefined') {
                setReduceMotion(
                    localStorage.getItem('nx_opt_reduceMotion') === 'true' ||
                    localStorage.getItem('nx_opt_batterySaver') === 'true' ||
                    (typeof document !== 'undefined' && document.documentElement.classList.contains('reduce-motion'))
                );
            }
        };
        window.addEventListener('nx_economy_updated', sync);
        window.addEventListener('nx_settings_updated', sync);
        return () => {
            window.removeEventListener('nx_economy_updated', sync);
            window.removeEventListener('nx_settings_updated', sync);
        };
    }, []);

    const [ticketError, setTicketError] = useState<string | null>(null);

    /** Board size of today's Daily when a run was left part-way (it can be carried on), else null. */
    const dailyResumeSize = (): number | null => {
        try {
            return dailyInProgressSize(typeof localStorage !== 'undefined' ? localStorage : null, getDailySeed());
        } catch {
            return null;
        }
    };
    const dailyDone = () => hasUsedDailyTry(getDailySeed()) && dailyResumeSize() === null;

    /** Opens a mode's detail screen (rules, board size, stage). */
    const openDetails = (mode: ModeProps) => {
        audio.playTap();
        setTicketError(null);
        setDetailMode(mode);
    };

    /** Starts a mode straight away. Campaign and Puzzle lab start at the stage they remember. */
    const startMode = (mode: ModeProps) => {
        if (mode.id === 'daily' && dailyDone()) return;
        if (mode.id === 'weekly' && !spendTickets(1)) {
            audio.playInvalid();
            setTicketError('You need 1 ticket. Tickets are in the Store, under Power-ups.');
            setDetailMode(mode);
            return;
        }
        audio.playTap();
        // A Daily left part-way carries on at the board size it was started on
        if (onPlayGame) onPlayGame(mode.id === 'daily' ? (dailyResumeSize() ?? selectedGridSize) : selectedGridSize, mode.id);
    };

    /** A tile tap plays; Campaign opens its map, and a daily already played opens its details. */
    const handleModeClick = (mode: ModeProps) => {
        if (mode.id === 'level') openDetails(mode); // the Campaign tile opens the map (the home card plays)
        else if (mode.id === 'daily' && dailyDone()) openDetails(mode);
        else startMode(mode);
    };

    // Campaign opens its map, a screen of its own (back returns to the modes)
    if (detailMode?.id === 'level') {
        const level = detailMode;
        return (
            <CampaignMap
                next={campaignStage}
                easier={nextCampaign.easier}
                gridSize={selectedGridSize}
                startWorld={mapWorld}
                onBack={() => { audio.playTap(); setDetailMode(null); }}
                onPlay={() => startMode(level)}
            />
        );
    }

    if (detailMode) {
        return (
            <div className="flex flex-col h-full w-full bg-surface text-ink overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))]">
                {/* Detail Header */}
                <div className={cn("px-4 sm:px-8 pt-4 pb-6 sm:py-10 border-b border-line shrink-0 flex flex-col relative overflow-hidden", detailMode.bgGradient)}>
                    <div className="absolute inset-0 bg-surface-soft" />
                    
                    <div className="relative z-10">
                        <button 
                            onClick={() => { audio.playTap(); setDetailMode(null); }}
                            type="button"
                            className="flex items-center gap-1.5 text-ink mb-5 text-[15px] font-semibold w-fit px-3 -ml-1 min-h-[44px] rounded-btn hover:bg-surface"
                        >
                            <ChevronLeft className="w-5 h-5" aria-hidden="true" /> All modes
                        </button>

                        <div className="flex items-center gap-4 sm:gap-6 mb-4">
                            <div className={cn(
                                "w-16 h-16 sm:w-24 sm:h-24 rounded-card flex items-center justify-center shrink-0",
                                menuGroupOf(detailMode.id)
                                    ? cn('nx-mode-icon', `nx-grp-${menuGroupOf(detailMode.id)}`)
                                    : CATEGORY_TILE[detailMode.category] ?? 'bg-accent text-ink'
                            )}>
                                <detailMode.icon className="w-8 h-8 sm:w-12 sm:h-12" />
                            </div>
                            <div>
                                <h1 className="font-display text-3xl sm:text-4xl font-black text-ink leading-none">
                                    {detailMode.title}
                                </h1>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-nx-sm border border-line">
                                        {MENU_MODE_GROUPS.find(g => g.id === menuGroupOf(detailMode.id))?.title ?? getCategoryTitle(detailMode.category)}
                                    </span>
                                    {(detailMode.id === 'daily' || detailMode.id === 'weekly') && (
                                        <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-nx-sm border border-line flex items-center gap-1.5">
                                            <Timer className="w-3 h-3" aria-hidden="true" /> New pieces in {formatTimeLeft(detailMode.id === 'daily' ? msUntilNextUtcDay() : msUntilNextUtcMonday()).replace(' left', '')}
                                        </span>
                                    )}
                                    {detailMode.playTime && (
                                        <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-nx-sm border border-line flex items-center gap-1.5">
                                            <Clock className="w-3 h-3" /> {detailMode.playTime}
                                        </span>
                                    )}
                                    <div className="flex items-center gap-1 text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-nx-sm border border-line">
                                        <span className="mr-1">Difficulty</span>
                                        <div className="flex gap-0.5">
                                            {[1,2,3,4,5].map(d => (
                                                <div key={d} className={cn("w-1.5 h-2.5 rounded-cell", d <= detailMode.difficulty ? "bg-ink" : "bg-line")} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <p className="text-ink text-[15px] sm:text-base max-w-2xl leading-relaxed mt-4 p-4 bg-surface rounded-btn border border-line">
                            {detailMode.fullDescription}
                        </p>

                        {/* Daily: your scores for the last 7 days, today last */}
                        {detailMode.id === 'daily' && (
                            <div className="mt-4" data-daily-week>
                                <p className="text-[13px] font-bold text-ink-muted mb-1.5">Your last 7 days</p>
                                <ol className="grid grid-cols-7 gap-1">
                                    {getRecentDailyScores().map(d => (
                                        <li
                                            key={d.seed}
                                            aria-label={`${d.day}: ${d.score === null ? 'not played' : `${d.score.toLocaleString()} points`}`}
                                            className={cn("rounded-nx-sm border py-1.5 text-center min-w-0", d.day === 'Today' ? "border-ink" : "border-line", d.score === null ? "bg-surface-soft" : "bg-surface")}
                                        >
                                            <span className="block text-[13px] leading-tight text-ink-muted" aria-hidden="true">{d.day === 'Today' ? 'Today' : d.day.slice(0, 2)}</span>
                                            <span className="block text-[13px] leading-tight font-bold text-ink tabular-nums" aria-hidden="true">
                                                {d.score === null ? '–' : d.score >= 1000 ? `${(d.score / 1000).toFixed(d.score >= 10000 ? 0 : 1)}k` : d.score}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        )}

                        {/* Play right away: no scrolling to find the button */}
                        <button
                            type="button"
                            data-testid="detail-play-top"
                            disabled={detailMode.id === 'daily' && dailyDone()}
                            onClick={() => startMode(detailMode)}
                            className="nx-raise mt-4 w-full min-h-[56px] rounded-btn flex items-center justify-center gap-2 bg-ink text-on-ink font-display text-[17px] font-bold disabled:bg-surface-soft disabled:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                        >
                            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                            {detailMode.id === 'daily' && dailyDone()
                                ? 'Played today'
                                : detailMode.id === 'daily' && dailyResumeSize() !== null
                                    ? "Resume today's Daily"
                                : detailMode.id === 'weekly'
                                    ? 'Enter (1 ticket)'
                                    : detailMode.id === 'level'
                                        ? `${nextCampaign.resumed ? 'Resume' : 'Play'} stage ${campaignStage}`
                                        : detailMode.id === 'puzzle'
                                            ? `Play puzzle ${puzzleStage}`
                                            : `Play ${selectedGridSize}×${selectedGridSize}`}
                        </button>
                        {/* Board size right under Play, not at the bottom of the page */}
                        <BoardSizeSwitch className="mt-2.5" />
                    </div>
                </div>

                {/* Grid Size & Mode Details */}
                <div className="p-4 sm:p-8 flex flex-col sm:flex-row gap-8">
                    
                    {/* Left Column: Systems */}
                    <div className="flex-1 space-y-8 cursor-default">
                        
                        {(() => {
                            const best = getModeBestScore(detailMode.id, selectedGridSize);
                            const recent = getRecentGames().filter(g => g.mode === detailMode.id || (detailMode.id === 'level' && g.mode === 'campaign'));
                            return (
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-surface rounded-card border border-line p-4 flex flex-col gap-1">
                                        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted">
                                            <Trophy className="w-4 h-4 text-ink" aria-hidden="true" /> Your best ({selectedGridSize}×{selectedGridSize})
                                        </span>
                                        <span className="font-display text-2xl font-black text-ink tabular-nums">{best > 0 ? best.toLocaleString() : '—'}</span>
                                    </div>
                                    <div className="bg-surface rounded-card border border-line p-4 flex flex-col gap-1">
                                        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted">
                                            <TrendingUp className="w-4 h-4 text-ink" aria-hidden="true" /> Recent games
                                        </span>
                                        <span className="font-display text-2xl font-black text-ink tabular-nums">{recent.length}</span>
                                    </div>
                                </div>
                            );
                        })()}

                        {/* Rules & Mechanics */}
                        <div className="space-y-4">
                            <h3 className="font-display text-[15px] font-bold text-ink flex items-center gap-2">
                                <Settings className="w-4 h-4" aria-hidden="true" /> How it works
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {detailMode.rules.map((rule, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-surface hover:bg-surface-soft p-3 sm:p-4 rounded-btn border border-line transition-colors">
                                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
                                        <span className="text-[14px] text-ink font-medium leading-snug">{rule}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Systems */}
                        <div className="space-y-4">
                            <h3 className="font-display text-[15px] font-bold text-ink flex items-center gap-2">
                                <Cpu className="w-4 h-4" aria-hidden="true" /> Features
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {detailMode.systems.map((sys, i) => (
                                    <div key={i} className="group flex items-start gap-3 bg-surface hover:bg-surface-soft p-3 sm:p-4 rounded-btn border border-line transition-colors">
                                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-ink" aria-hidden="true" />
                                        <span className="text-[14px] text-ink font-medium leading-snug">{sys}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                        
                        {/* Progression */}
                        <div className="space-y-4">
                            <h3 className="font-display text-[15px] font-bold text-ink flex items-center gap-2">
                                <Medal className="w-4 h-4" aria-hidden="true" /> Progress and rewards
                            </h3>
                            <div className="flex flex-wrap gap-2">
                                {detailMode.progression.map((prog, i) => (
                                    <span key={i} className="bg-surface border border-line px-3 min-h-[32px] inline-flex items-center rounded-full text-[13px] font-semibold text-ink">
                                        {prog}
                                    </span>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Pre-game Setup & Start */}
                    <div className="w-full sm:w-[340px] shrink-0 flex flex-col gap-6">
                        
                        <div className="bg-surface border border-line rounded-card p-6 flex flex-col gap-6 sticky top-8">
                            
                            {/* Mode-Specific Pre-Match Setup (Phase 2) */}
                            {detailMode.id === 'dna' && (
                                <div className="space-y-2.5 bg-surface-soft p-3.5 rounded-btn border border-line">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-[13px] font-bold text-ink">Pick a rule</h3>
                                                                            </div>
                                    <div className="flex flex-col gap-2">
                                        {(Object.keys(DNA_MUTATIONS) as DnaMutationId[]).map(mutId => {
                                            const mut = DNA_MUTATIONS[mutId];
                                            const active = selectedDna === mutId;
                                            return (
                                                <button
                                                    key={mutId}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => {
                                                        audio.playTap();
                                                        setSelectedDnaMutation(mutId);
                                                        setSelectedDna(mutId);
                                                    }}
                                                    className={cn(
                                                        "text-left p-2.5 rounded-btn border transition-all",
                                                        active
                                                            ? "bg-accent border-ink border-[1.5px] text-ink"
                                                            : "bg-surface border-line text-ink hover:bg-accent-soft"
                                                    )}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-[14px] font-black text-ink">{mut.name}</span>
                                                        <span className="text-[13px] font-bold text-ink">×{mut.scoreMultiplier} points</span>
                                                    </div>
                                                    <p className="text-[13px] text-ink mt-0.5 leading-snug">{mut.tagline}</p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {detailMode.id === 'puzzle' && (() => {
                                // Progress view only: the game picks the puzzle (the first unsolved one)
                                const solved = Array.from({ length: PUZZLE_COUNT }, (_, i) => isPuzzleStageCompleted(i + 1));
                                const solvedCount = solved.filter(Boolean).length;
                                const def = createPuzzleDefinition(puzzleStage, selectedGridSize);
                                return (
                                <div className="space-y-2 bg-surface-soft p-3.5 rounded-btn border border-line" data-puzzle-progress>
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="text-[14px] font-bold text-ink">Next: puzzle {puzzleStage}, {def.name}</span>
                                        <span className="text-[13px] text-ink-muted tabular-nums whitespace-nowrap">{solvedCount} of {PUZZLE_COUNT} solved</span>
                                    </div>
                                    <p className="text-[13px] text-ink">
                                        {def.name !== getPuzzleTier(puzzleStage).name && <><span className="font-bold">{getPuzzleTier(puzzleStage).name}.</span>{' '}</>}{def.description} Clear {def.targetLines} lines with 3 pieces.
                                    </p>
                                    <p className="text-[13px] text-ink-muted leading-snug">
                                        {solvedCount === PUZZLE_COUNT
                                            ? 'All solved. The game plays them again in order.'
                                            : `The game picks the next puzzle. After ${PUZZLE_HINT_AFTER_FAILS} failed tries it shows where the first piece goes.`}
                                    </p>
                                    <ul className="space-y-2 pt-1">
                                        {PUZZLE_TIERS.map(tier => {
                                            const size = tier.last - tier.first + 1;
                                            const tierSolved = solved.slice(tier.first - 1, tier.last).filter(Boolean).length;
                                            return (
                                                <li key={tier.name} data-puzzle-tier={tier.name}>
                                                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                                                        <span className="font-black text-ink">{tier.name}</span>
                                                        <span className="text-ink-muted tabular-nums">{tier.first}–{tier.last} · {tierSolved} of {size} solved</span>
                                                    </div>
                                                    <div className="mt-1 h-1.5 bg-line rounded-full overflow-hidden" aria-hidden="true">
                                                        <div className="h-full bg-ink rounded-full" style={{ width: `${(tierSolved / size) * 100}%` }} />
                                                    </div>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </div>
                                );
                            })()}

                            {detailMode.id === 'ghost' && (
                                <div className="p-3.5 rounded-btn bg-surface-soft border border-line space-y-1">
                                    <div className="text-[13px] font-black text-ink flex items-center gap-1.5">
                                        <Ghost className="w-3.5 h-3.5" aria-hidden="true" /> Simulated rival
                                    </div>
                                    <p className="text-[13px] text-ink leading-snug">
                                        Race a pace bot on this device. The top bar shows whether you are ahead or behind.
                                    </p>
                                </div>
                            )}

                            {detailMode.id === 'event' && (
                                <div className="p-3.5 rounded-btn bg-surface-soft border border-line flex items-center justify-between">
                                    <div>
                                        <div className="text-[13px] font-bold text-ink">Event tokens</div>
                                        <div className="text-[13px] text-ink-muted">5 for each marked square you clear. Spend them in the Store.</div>
                                    </div>
                                    <div className="text-lg font-black text-ink">{eventTokens}</div>
                                </div>
                            )}

                            {detailMode.id === 'hardcore' && (
                                <div className="p-3.5 rounded-btn bg-surface-soft border border-line space-y-1">
                                    <div className="text-[13px] font-black text-ink flex items-center gap-1.5">
                                        <Skull className="w-3.5 h-3.5" aria-hidden="true" /> Hardcore rules
                                    </div>
                                    <p className="text-[13px] text-ink leading-snug">
                                        No placement preview, no power-ups, and scores count double. The meter drains: when it is empty the game ends.
                                    </p>
                                </div>
                            )}

                            {/* Entry Cost */}
                            <div className="flex items-center justify-between p-3 rounded-nx-sm bg-surface border border-line">
                                <span className="text-[13px] font-semibold text-ink-muted">Entry</span>
                                {!detailMode.entryCost || detailMode.entryCost.type === 'free' ? (
                                    <span className="text-[13px] font-bold text-ink">Free</span>
                                ) : (
                                    <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-nx-sm bg-surface-soft border border-line">
                                        <span className="text-[13px] font-bold text-ink">{detailMode.entryCost.amount}</span>
                                        {detailMode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5 text-ink" /> : <Ticket className="w-3.5 h-3.5 text-ink" />}
                                    </div>
                                )}
                            </div>

                            {/* Recommended Loadout / Hint */}
                            <div className="p-4 bg-accent-soft rounded-btn border border-line">
                                <h4 className="text-[13px] font-bold text-ink mb-1">Tip</h4>
                                <p className="text-[14px] text-ink leading-snug">
                                    {detailMode.category === 'casual' ? 'Take your time. Focus on building dense clusters before clearing.' : 
                                     detailMode.id === 'level' ? 'Clear the ice and stone early: each one is worth 12 points.' : detailMode.id === 'survival' ? 'Clear lines often. Save Purge for when pressure is above 80%.' : detailMode.category === 'challenge' ? 'Keep the center open so big pieces still fit when the clock is low.' :
                                     detailMode.id === 'weekly' ? 'You have 3 minutes. Quick, simple placements beat waiting for the perfect piece.' : detailMode.id === 'event' ? 'Aim your lines through the marked squares: each one pays 5 tokens.' : detailMode.id === 'ghost' ? 'Watch the top bar: it shows whether you are ahead of the rival.' : 
                                     detailMode.id === 'hardcore' ? 'Keep moving: every move refills the meter a little, and clears refill it more.' : 'Plan each placement carefully.'}
                                </p>
                            </div>

                            {ticketError && (
                                <div className="p-3 rounded-btn bg-danger/10 border border-line text-danger text-[13px] font-bold text-center">
                                    {ticketError}
                                </div>
                            )}

                            <button 
                                disabled={detailMode.id === 'daily' && dailyDone()}
                                onClick={() => startMode(detailMode)}
                                className="w-full min-h-[56px] rounded-btn flex items-center justify-center gap-2 bg-ink text-on-ink font-display hover:bg-ink/85 active:scale-[0.98] transition-[background-color,transform] disabled:bg-surface-soft disabled:text-ink-muted disabled:border disabled:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                            >
                                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                                {detailMode.id === 'daily' && dailyDone() ? (
                                     <span className="text-[17px] font-bold">Played today</span>
                                ) : detailMode.id === 'daily' && dailyResumeSize() !== null ? (
                                     <span className="text-[17px] font-bold">Resume today's Daily</span>
                                ) : detailMode.id === 'weekly' ? (
                                     <span className="text-[17px] font-bold">Enter (1 ticket)</span>
                                ) : (
                                     <span className="text-[17px] font-bold">Play {selectedGridSize}×{selectedGridSize}</span>
                                )}
                            </button>

                        </div>

                    </div>
                </div>
            </div>
        );
    }

    const renderModeTile = (mode: ModeProps, tagline: string, group: MenuGroupId, idx: number) => {
        const played = mode.id === 'daily' && dailyDone();
        const line = played ? 'Played today. See you tomorrow.' : mode.id === 'daily' && dailyResumeSize() !== null ? 'Your run is saved. Tap to carry on.' : tagline;
        return (
            <motion.div
                key={mode.id}
                data-mode-id={mode.id}
                data-mode-category={mode.category}
                data-mode-group={group}
                initial={reduceMotion || !firstOpen ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduceMotion ? { duration: 0 } : { duration: NX_DURATION.ui, ease: NX_EASE, delay: nxStagger(idx) }}
                className={cn('nx-mode-tile', `nx-grp-${group}`, 'relative rounded-card bg-surface')}
            >
                <button
                    type="button"
                    data-play-mode={mode.id}
                    aria-label={played ? `${mode.title}: played today. Open details` : `Play ${mode.title}: ${tagline}`}
                    onClick={() => handleModeClick(mode)}
                    className="w-full h-full p-3 pr-11 text-left flex flex-col gap-2 min-h-[118px] rounded-card cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                >
                    <span className="nx-mode-icon w-10 h-10 rounded-btn flex items-center justify-center shrink-0">
                        <mode.icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-[17px] font-extrabold text-ink leading-tight">{mode.title}</span>
                    <span className="text-[13px] text-ink-muted leading-snug">{line}</span>
                </button>
                <button
                    type="button"
                    data-mode-details={mode.id}
                    aria-label={`${mode.title} details and options`}
                    onClick={() => openDetails(mode)}
                    className="absolute top-1 right-1 w-11 h-11 rounded-full flex items-center justify-center text-ink-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                    <Info className="w-5 h-5" aria-hidden="true" />
                </button>
            </motion.div>
        );
    };

    return (
        <div className="flex flex-col h-full w-full bg-surface text-ink overflow-hidden">
            {onClose && (
                <header className="shrink-0 flex items-center gap-1 px-2 sm:px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 bg-surface">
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
            )}
            <div className="px-4 pt-3 pb-3 border-b border-line shrink-0 bg-surface flex flex-col gap-2.5">
                {/* Board size sits above the modes and never scrolls away */}
                <BoardSizeSwitch />
                <p className="text-[14px] text-ink-muted">Tap a mode to play {selectedGridSize}×{selectedGridSize}. ⓘ for rules.</p>
            </div>

            {/* Bottom room for the menu's bottom bar, which stays over this screen */}
            <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col gap-5">
                {MENU_MODE_GROUPS.map((group, g) => (
                    <section key={group.id} data-mode-group-section={group.id} aria-labelledby={`mode-group-${group.id}`} className="flex flex-col gap-2.5">
                        <div className={cn('flex items-baseline gap-2 px-0.5', `nx-grp-${group.id}`)}>
                            <span className="nx-grp-dot w-2.5 h-2.5 rounded-full self-center shrink-0" aria-hidden="true" />
                            <h2 id={`mode-group-${group.id}`} className="font-display text-[15px] font-bold text-ink">{group.title}</h2>
                            <span className="text-[13px] text-ink-muted">{group.subtitle}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3.5 pr-1 pb-1">
                            {group.modes.map((m, i) => {
                                const mode = ALL_MODES.find(x => x.id === m.id);
                                return mode ? renderModeTile(mode, m.tagline, group.id, g * 2 + i) : null;
                            })}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

