import { getDailySeed } from './PRNG';
import { CampaignMap } from './game/CampaignMap';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Trophy, Timer, Infinity as InfinityIcon, Zap, 
  Brain, Users, Sparkles, Heart, Shield, Skull, Ghost, Calendar, Flame,
  ArrowRight, LayoutGrid, Clock, Star, Medal, Cpu, Atom, ChevronLeft,
  Settings, CheckCircle2, AlertTriangle, Lock, TrendingUp, BarChart2, Coins, Ticket, Crosshair, ArrowDownCircle, ArrowUpCircle
} from 'lucide-react';
import { audio } from './AudioEngine';
import { formatTimeLeft, msUntilNextUtcDay, msUntilNextUtcMonday } from './EventsSystem';
import {
  DNA_MUTATIONS,
  DnaMutationId,
  getSelectedDnaMutation,
  setSelectedDnaMutation,
  getCampaignStage,
  setCampaignStage,
  getPuzzleStage,
  setPuzzleStage,
  getEventTokens,
  spendTickets,
  getModeBestScore,
  hasUsedDailyTry,
  isPuzzleStageCompleted,
} from './EconomyManager';
import { createPuzzleDefinition, PUZZLE_COUNT } from './GameEngine';
import { getRecentGames } from './lifetimeStats';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { NX_DURATION, NX_EASE, nxStagger } from './designTokens';
import { useFirstOpen } from './ui/Reveal';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export type ModeCategory = 'casual' | 'challenge' | 'competitive' | 'other';
type CategoryFilter = 'all' | ModeCategory;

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
        subtitle: 'A clock, rising pressure, or 50 stages with targets.',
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
        subtitle: 'A daily run, 10 puzzles, rule changes and Hardcore.',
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
        systems: ["Power meter: fill it by clearing, then score ×1.5 for 3 moves", "Quick moves build momentum; at full momentum points count ×1.5", "Hold one piece, a free hint, and your power-ups"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score, and daily missions"],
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
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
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
        progression: ["Best score for each board size", "50 coins and 50 points for every minute played"],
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
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 15", "XP equal to your score"],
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
        systems: ["Purge button: pressure −50% for 1,000 points", "Above 80% pressure, points count ×1.5"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
        entryCost: { type: 'free', amount: 0 }
    },
    {
        id: 'level',
        title: 'Campaign',
        description: 'Stages with targets and obstacles. Clear one to unlock the next.',
        fullDescription: "50 stages, each with a target score. Reach it to clear the stage and unlock the next.",
        icon: Brain,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'challenge',
        difficulty: 4,
        tags: ["50 stages"],
        featured: true,
        rules: ["Reach the target score", "Every stage starts with ice and stone blocks: stone goes with one clear, ice needs two; each scores 120", "Clear a stage to unlock the next"],
        systems: ["Stage map with your progress", "Target: 800 points, plus 450 for each stage"],
        progression: ["Coins the first time you clear a stage: 145 at stage 1, 25 more each stage", "250 XP each time you clear a stage"],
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
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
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
        progression: ["Event tokens", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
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
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 15", "XP equal to your score"],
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
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
        entryCost: { type: 'free', amount: 0 },
    },
    {
        id: 'puzzle',
        title: 'Puzzle lab',
        description: '10 hand-made puzzles. Clear the target lines with 3 pieces.',
        fullDescription: "10 puzzles, each with a set board and 3 pieces. Clear the target lines to solve it. Solve one to open the next.",
        icon: Brain,
        color: 'text-ink',
        bgGradient: 'border-ink',
        category: 'other',
        difficulty: 4,
        tags: ["10 puzzles", "3 moves"],
        featured: false,
        rules: ["Use only the 3 pieces you are given", "Clear the target lines to solve it", "Order matters in some puzzles"],
        systems: ["Reset a puzzle at any time", "After puzzle 10 you can replay any you have solved"],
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
        progression: ["One best score for each board size, whichever rule you pick", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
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
        systems: ["The meter drains once you score, faster every 2,000 points; every move refills it a little, clears refill more", "The game ends when no piece fits or the meter is empty", "A heartbeat warns below 30%"],
        progression: ["Best score for each board size", "Coins at the end: 1 per 100 points, plus 10", "XP equal to your score"],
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

export default function GameModesSystem({ onPlayGame }: { onPlayGame?: (size: number, mode?: string) => void }) {
    const [activeTab, setActiveTab] = useState<CategoryFilter>('all');
    // Phone-first: three modes up front, the other ten behind 'More modes'
    const [showMoreModes, setShowMoreModes] = useState<boolean>(false);
    const [selectedGridSize, setSelectedGridSize] = useState<number>(8);
    const [detailMode, setDetailMode] = useState<ModeProps | null>(null);
    const [selectedDna, setSelectedDna] = useState<DnaMutationId>(() => getSelectedDnaMutation());
    const [campaignStage, setCampaignStageState] = useState<number>(() => getCampaignStage());
    const [puzzleStage, setPuzzleStageState] = useState<number>(() => getPuzzleStage());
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
            setCampaignStageState(getCampaignStage());
            setPuzzleStageState(getPuzzleStage());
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

    const visibleSections = activeTab === 'all'
        ? MODE_CATEGORY_SECTIONS
        : MODE_CATEGORY_SECTIONS.filter(section => section.id === activeTab);

    const featuredSections = visibleSections.filter(section => section.isFeaturedSection);
    const otherSection = visibleSections.find(section => !section.isFeaturedSection) || null;

    const categories: { id: CategoryFilter; label: string; count: number }[] = [
        { id: 'all', label: 'All', count: ALL_MODES.length },
        { id: 'casual', label: 'Casual', count: 3 },
        { id: 'challenge', label: 'Challenge', count: 3 },
        { id: 'competitive', label: 'Competitive', count: 3 },
        { id: 'other', label: 'Other', count: 4 },
    ];

    const GRID_OPTIONS = [
        { size: 6, label: "6×6", desc: "Fast" },
        { size: 8, label: "8×8", desc: "Classic" },
        { size: 10, label: "10×10", desc: "Strategic" },
    ];

    const [ticketError, setTicketError] = useState<string | null>(null);

    const handleModeClick = (mode: ModeProps) => {
        audio.playTap();
        setTicketError(null);
        setDetailMode(mode);
    };

    if (detailMode) {
        return (
            <div className="flex flex-col h-full w-full bg-surface text-ink overflow-y-auto">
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
                                CATEGORY_TILE[detailMode.category] ?? 'bg-accent text-ink'
                            )}>
                                <detailMode.icon className="w-8 h-8 sm:w-12 sm:h-12" />
                            </div>
                            <div>
                                <h1 className="font-display text-3xl sm:text-4xl font-black text-ink leading-none">
                                    {detailMode.title}
                                </h1>
                                <div className="flex flex-wrap gap-2 mt-2">
                                    <span className="text-[13px] font-bold text-ink bg-surface-soft px-2.5 py-1 rounded-nx-sm border border-line">
                                        {getCategoryTitle(detailMode.category)}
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
                            
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-[13px] font-semibold text-ink-muted">Board size</h3>
                                    <span className="text-[13px] font-bold text-ink">{selectedGridSize}×{selectedGridSize}</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                    {GRID_OPTIONS.map((opt) => (
                                        <button 
                                            key={opt.size}
                                            type="button"
                                            aria-pressed={selectedGridSize === opt.size}
                                            onClick={() => { audio.playTap(); setSelectedGridSize(opt.size); }}
                                            className={cn(
                                                "flex flex-col items-center justify-center min-h-[56px] px-2 rounded-btn border-[1.5px] transition-colors",
                                                selectedGridSize === opt.size 
                                                    ? "bg-accent border-ink text-ink" 
                                                    : "bg-surface border-line text-ink-muted hover:bg-accent-soft hover:text-ink"
                                            )}
                                        >
                                            <span className="text-[15px] font-black">{opt.label}</span>
                                            <span className="text-[13px] mt-0.5">{opt.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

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

                            {detailMode.id === 'level' && (
                                <CampaignMap
                                    selected={campaignStage}
                                    onSelect={(st) => {
                                        audio.playTap();
                                        setCampaignStage(st);
                                        setCampaignStageState(st);
                                    }}
                                />
                            )}

                            {detailMode.id === 'puzzle' && (() => {
                                const solved = Array.from({ length: PUZZLE_COUNT }, (_, i) => isPuzzleStageCompleted(i + 1));
                                const firstOpen = (solved.findIndex(x => !x) + 1) || PUZZLE_COUNT;
                                const def = createPuzzleDefinition(puzzleStage, selectedGridSize);
                                return (
                                <div className="space-y-2 bg-surface-soft p-3.5 rounded-btn border border-line">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <span className="text-[14px] font-bold text-ink">Puzzle {puzzleStage}: {def.name}</span>
                                        <span className="text-[13px] text-ink-muted tabular-nums whitespace-nowrap">{solved.filter(Boolean).length} of {PUZZLE_COUNT} solved</span>
                                    </div>
                                    <p className="text-[13px] text-ink">
                                        {def.description} Clear {def.targetLines} lines with 3 pieces.
                                    </p>
                                    <ol className="grid grid-cols-5 gap-1.5 pt-1" aria-label="Puzzles">
                                        {solved.map((done, i) => {
                                            const st = i + 1;
                                            const open = done || st === firstOpen;
                                            return (
                                            <li key={st}>
                                            <button
                                                type="button"
                                                disabled={!open}
                                                aria-pressed={puzzleStage === st}
                                                aria-label={`Puzzle ${st}${done ? ', solved' : open ? ', next' : ', locked'}`}
                                                onClick={() => {
                                                    audio.playTap();
                                                    setPuzzleStage(st);
                                                    setPuzzleStageState(st);
                                                }}
                                                className={cn(
                                                    "w-full min-h-[44px] rounded-nx-sm text-[14px] font-black border-[1.5px] transition-colors flex items-center justify-center",
                                                    puzzleStage === st
                                                        ? "bg-accent border-ink text-ink"
                                                        : done
                                                            ? "bg-ink border-ink text-on-ink"
                                                            : open
                                                                ? "bg-surface border-ink text-ink hover:bg-accent-soft"
                                                                : "bg-surface-soft border-line text-ink-muted cursor-not-allowed"
                                                )}
                                            >
                                                {open ? st : <Lock className="w-4 h-4" aria-hidden="true" />}
                                            </button>
                                            </li>
                                            );
                                        })}
                                    </ol>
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
                                     detailMode.id === 'level' ? 'Clear the ice and stone early: each one is worth 120 points.' : detailMode.id === 'survival' ? 'Clear lines often. Save Purge for when pressure is above 80%.' : detailMode.category === 'challenge' ? 'Keep the center open so big pieces still fit when the clock is low.' :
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
                                disabled={detailMode.id === 'daily' && hasUsedDailyTry(getDailySeed())}
                                onClick={() => {
                                    if (detailMode.id === 'daily' && hasUsedDailyTry(getDailySeed())) return;
                                    
                                    if (detailMode.id === 'weekly') {
                                         if (!spendTickets(1)) {
                                              audio.playInvalid();
                                              setTicketError('You need 1 ticket. Tickets are in the Store, under Power-ups.');
                                              return;
                                         }
                                    }
                                    
                                    audio.playTap();
                                    if (onPlayGame) onPlayGame(selectedGridSize, detailMode.id);
                                }}
                                className="w-full min-h-[56px] rounded-btn flex items-center justify-center gap-2 bg-ink text-on-ink font-display hover:bg-ink/85 active:scale-[0.98] transition-[background-color,transform] disabled:bg-surface-soft disabled:text-ink-muted disabled:border disabled:border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                            >
                                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                                {detailMode.id === 'daily' && hasUsedDailyTry(getDailySeed()) ? (
                                     <span className="text-[17px] font-bold">Played today</span>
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

    const renderModeCard = (mode: ModeProps, idx: number, isFeaturedSectionCard: boolean) => (
        <motion.div
            key={mode.id}
            data-mode-id={mode.id}
            data-mode-category={mode.category}
            role="button"
            tabIndex={0}
            aria-label={`${mode.title} (${getCategoryTitle(mode.category)}) — ${mode.description}`}
            initial={reduceMotion || !firstOpen ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
            transition={
                reduceMotion
                    ? { duration: 0 }
                    : { duration: NX_DURATION.ui, ease: NX_EASE, delay: nxStagger(idx) }
            }
            whileHover={
                reduceMotion
                    ? undefined
                    : {
                          scale: 1.01,
                          x: 4,
                          transition: { duration: NX_DURATION.press, ease: NX_EASE },
                      }
            }
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            onClick={() => handleModeClick(mode)}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleModeClick(mode);
                }
            }}
            className={cn(
                "relative overflow-hidden rounded-card border p-4 sm:p-5 flex flex-col sm:flex-row gap-4 transition-all duration-(--nx-ui) group cursor-pointer min-h-[88px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                "bg-surface border-line hover:border-ink"
            )}
        >

            {/* Icon Box */}
            <div className={cn(
                "w-14 h-14 sm:w-18 sm:h-18 rounded-btn flex items-center justify-center shrink-0 relative z-10",
                CATEGORY_TILE[mode.category] ?? 'bg-surface-soft text-ink'
            )}>
                <mode.icon className="w-7 h-7 sm:w-8 sm:h-8" aria-hidden="true" />
            </div>

            {/* Info */}
            <div className="flex-1 flex flex-col justify-center relative z-10 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                    <h3 className={cn(
                        "font-display text-lg sm:text-xl font-extrabold truncate",
                        "text-ink"
                    )}>
                        {mode.title}
                    </h3>
                </div>

                <p className={cn("text-[13px] sm:text-sm font-medium leading-relaxed max-w-lg mb-3 text-ink")}>
                    {mode.description}
                </p>

                {/* Tags & Difficulty */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mt-auto">
                    
                    {(
                        <div className="flex items-center gap-1 text-[13px] font-bold text-ink-muted bg-surface-soft px-2 py-1 rounded-nx-sm border border-line" title={`Difficulty: ${mode.difficulty}/5`}>
                            <span className="sr-only">Difficulty {mode.difficulty} of 5</span>
                            <div className="flex gap-0.5">
                                {[1, 2, 3, 4, 5].map(d => (
                                    <div key={d} className={cn("w-1.5 h-2.5 rounded-cell", d <= mode.difficulty ? "bg-ink" : "bg-line")} />
                                ))}
                            </div>
                        </div>
                    )}

                    {mode.entryCost && mode.entryCost.type !== 'free' && (
                        <div className="flex items-center gap-1 text-[13px] font-bold text-ink bg-accent-soft px-2 py-1 rounded-nx-sm border border-line">
                            {mode.entryCost.type === 'coins' ? <Coins className="w-3.5 h-3.5" /> : <Ticket className="w-3.5 h-3.5" />}
                            {mode.entryCost.amount}
                        </div>
                    )}
                    {mode.tags?.map(tag => (
                        <span key={tag} className="text-[13px] font-bold text-ink-muted border border-line bg-surface-soft px-2 py-1 rounded-nx-sm">
                            {tag}
                        </span>
                    ))}

                    <div className="flex items-center gap-1.5 border border-line bg-surface-soft px-2.5 py-1 rounded-nx-sm">
                        <span className="text-[13px] text-ink-muted font-semibold">Rewards</span>
                        <span className="text-[13px] font-bold text-ink">{mode.id === 'event' ? 'Coins, XP, tokens' : mode.id === 'zen' ? 'Coins' : 'Coins + XP'}</span>
                    </div>
                </div>
            </div>

            {/* Info Button Arrow (Desktop) */}
            {(
                <div className="hidden sm:flex items-center justify-center pl-4 relative z-10 w-16">
                    <div className={cn(
                        "w-12 h-12 rounded-full border-2 flex items-center justify-center transition-all duration-(--nx-ui)",
                        "group-hover:bg-surface group-hover:border-line-strong group-hover:scale-110 flex-col",
                        "border-line"
                    )}>
                        <ArrowRight className="w-5 h-5 text-ink" />
                    </div>
                </div>
            )}
        </motion.div>
    );

    return (
        <div className="flex flex-col h-full w-full bg-surface text-ink overflow-hidden pb-12 sm:pb-0">
            {/* Header */}
            <div className="px-4 py-4 sm:py-5 border-b border-line shrink-0 flex flex-col gap-2 relative overflow-hidden bg-surface">
                <div className="absolute top-0 right-0 w-64 h-64 bg-surface-soft hidden rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
                
                <div className="flex flex-wrap justify-between items-center gap-2 z-10">
                    <p className="text-[15px] text-ink-muted">Start with one of these. More modes are below.</p>
                </div>
            </div>

            {/* Category Filter Navigation (inside More modes) */}

            {showMoreModes && (

            <div

                role="navigation"
                aria-label="Mode categories"
                className="px-3 lg:px-4 py-2 sm:py-2.5 bg-surface border-b border-line shrink-0 overflow-x-auto no-scrollbar flex gap-2"
            >
                {categories.map(cat => (
                    <button
                        key={cat.id}
                        type="button"
                        aria-pressed={activeTab === cat.id}
                        aria-label={`Filter by ${cat.label} (${cat.count} modes)`}
                        onClick={() => { audio.playMenuHover(); setActiveTab(cat.id); }}
                        className="nx-tab shrink-0"
                    >
                        <span>{cat.label}</span>
                        <span className="tabular-nums">{cat.count}</span>
                    </button>
                ))}
            </div>
            )}

            {/* Structured 4-Category Modes List */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-7 relative z-0">
                {!showMoreModes && (
                    <section aria-labelledby="mode-start-here" className="flex flex-col gap-3">
                        <h2 id="mode-start-here" className="font-display text-[17px] font-bold text-ink px-1">Start here</h2>
                        <div className="flex flex-col gap-3">
                            {START_HERE_MODE_IDS.map(id => ALL_MODES.find(m => m.id === id)).filter((m): m is ModeProps => Boolean(m)).map((mode, idx) => renderModeCard(mode, idx, false))}
                        </div>
                    </section>
                )}

                <button
                    type="button"
                    aria-expanded={showMoreModes}
                    onClick={() => { audio.playMenuHover(); setShowMoreModes(v => !v); setActiveTab('all'); }}
                    className="w-full min-h-[52px] rounded-btn border-[1.5px] border-ink bg-surface text-ink font-display font-bold text-base flex items-center justify-center gap-2 hover:bg-surface-soft transition-colors"
                >
                    {showMoreModes ? 'Show fewer modes' : `More modes (${ALL_MODES.length - START_HERE_MODE_IDS.length})`}
                </button>

                {showMoreModes && (<>
                {/* Featured Categories (1. Casual, 2. Challenge, 3. Competitive & Events — 3 Featured Modes Each) */}
                {featuredSections.map((section) => {
                    const sectionModes = getModesByCategory(section.id);
                    return (
                        <section
                            key={section.id}
                            data-category-section={section.id}
                            aria-labelledby={`mode-category-heading-${section.id}`}
                            className="flex flex-col gap-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-line pb-2">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2
                                            id={`mode-category-heading-${section.id}`}
                                            className={cn("text-sm sm:text-base font-black", section.accentColor)}
                                        >
                                            {section.title}
                                        </h2>
                                        <span className={cn(
                                            "text-[13px] tabular-nums font-black px-2 py-0.5 rounded-full bg-surface-soft border",
                                            section.borderColor,
                                            section.accentColor
                                        )}>
                                            {section.badge}
                                        </span>
                                    </div>
                                    <p className="text-[13px] text-ink-muted font-medium mt-0.5">
                                        {section.subtitle}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col gap-3.5">
                                {sectionModes.map((mode, idx) => renderModeCard(mode, idx, true))}
                            </div>
                        </section>
                    );
                })}

                {/* Separate 4th Category Section — Other Modes (Daily Seed, Puzzle Lab, DNA Lab, Hardcore) */}
                {otherSection && (
                    <section
                        key={otherSection.id}
                        data-category-section={otherSection.id}
                        aria-labelledby="mode-category-heading-other"
                        className="flex flex-col gap-3 pt-4 border-t-2 border-line bg-surface-soft rounded-card p-3 sm:p-4"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1 border-b border-line pb-2.5">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2
                                        id="mode-category-heading-other"
                                        className="text-sm sm:text-base font-black text-ink"
                                    >
                                        {otherSection.title}
                                    </h2>
                                    <span className="text-[13px] tabular-nums font-black px-2 py-0.5 rounded-full bg-surface-soft border border-line text-ink">
                                        {otherSection.badge}
                                    </span>
                                </div>
                                <p className="text-[13px] text-ink-muted font-medium mt-0.5">
                                    {otherSection.subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3.5">
                            {getModesByCategory('other').map((mode, idx) => renderModeCard(mode, idx, false))}
                        </div>
                    </section>
                )}
                </>)}
            </div>
        </div>
    );
}

