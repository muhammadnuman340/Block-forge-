import React, { useState, useEffect } from 'react';
import { safeSetItem } from './safeStorage';
import { 
    Palette, CheckCircle2, Gem, Crown, Flame, Coins, ChevronLeft,
    Zap, Leaf, Grid, Layers, Sparkles
} from 'lucide-react';
import { audio } from './AudioEngine';
import { getCoins, getGems, getEffectiveShopPrice, spendCoins, spendGems } from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { TabIndicator } from './ui/TabIndicator';

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// ----------------------------------------------------------------------------
// DATA MODELS
// ----------------------------------------------------------------------------

export type ThemeCategory = 'classic' | 'nature' | 'scifi' | 'luxury' | 'seasonal' | 'animated' | 'collab' | 'legendary';

export interface ThemeProps {
    id: string;
    title: string;
    description: string;
    category: ThemeCategory;
    rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
    designer: string;

    // Visuals setup
    coverGradient: string;
    coverBorder: string;
    icon: any;
    iconColor: string;
    
    // Board Preview colors
    boardBg: string;
    globalBgColor?: string;
    globalBgImage?: string;
    gridLine: string;
    blockColors: string[];
    /** Empty squares; defaults to the white well. Dark boards use a dark well. */
    cellWell?: string;
    
    // Custom Assets (User provided)
    backgroundImageUrl?: string; // e.g., '/assets/theme_bg.png'
    blockTextureUrl?: string;    // e.g., '/assets/block_texture.png'
    overlayTextureUrl?: string;  // e.g., '/assets/overlay.png'
    musicTrackUrl?: string;      // e.g., '/assets/theme_music.mp3'

    // Optional status
    isOwned: boolean;
    isEquipped: boolean;
    price?: number;
    currencyType?: 'coins' | 'gems' | 'event' | 'pass';
    lockedReason?: string;
    animated?: boolean;
}

export const ALL_THEMES: ThemeProps[] = [
    // CLASSIC
    {
        id: 'theme_default',
        title: 'NumanX colour',
        description: 'White board with six bright block colours, each with an ink outline and a raised, glossy bevel. Green, purple and orange also carry a pattern.',
        category: 'classic',
        rarity: 'Common',
        designer: 'NumanX Studio',
        coverGradient: 'from-[#ffd447] to-[#ffbf00]',
        coverBorder: 'border-[#111111]',
        icon: Palette,
        iconColor: 'text-[#111111]',
        boardBg: 'bg-[#e9e8e2]',
        gridLine: 'border-[#ececea]',
        blockColors: [
    'bg-[#ffc414] border-2 border-[#111111]',
    'bg-[#ff5a4e] border-2 border-[#111111]',
    'bg-[#3b82f6] border-2 border-[#111111]',
    'bg-[#22c55e] nx-block-grid border-2 border-[#111111]',
    'bg-[#8b5cf6] nx-block-stripes-light border-2 border-[#111111]',
    'bg-[#ff9f1c] nx-block-lines border-2 border-[#111111]',
  ], globalBgColor: '#ffffff',
        isOwned: true,
        isEquipped: true,
    },
    {
        id: 'theme_night',
        title: 'Night board',
        description: 'The six NumanX block colours and patterns on a dark board with dark empty squares.',
        category: 'classic',
        rarity: 'Common',
        designer: 'NumanX Studio',
        coverGradient: '',
        coverBorder: '',
        icon: Palette,
        iconColor: 'text-ink',
        boardBg: 'bg-[#1b1d24]',
        gridLine: 'border-[#2a2d36]',
        cellWell: 'bg-[#23262f] border-[#30343e]',
        blockColors: [
            'bg-[#ffc414] border-2 border-[#111111]',
            'bg-[#ff5a4e] border-2 border-[#111111]',
            'bg-[#3b82f6] border-2 border-[#111111]',
            'bg-[#22c55e] nx-block-grid border-2 border-[#111111]',
            'bg-[#8b5cf6] nx-block-stripes-light border-2 border-[#111111]',
            'bg-[#ff9f1c] nx-block-lines border-2 border-[#111111]',
        ],
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_raised',
        title: 'Soft raised',
        description: 'The six NumanX block colours with a light top edge and a soft shadow at the bottom, so blocks look raised. White board.',
        category: 'classic',
        rarity: 'Common',
        designer: 'NumanX Studio',
        coverGradient: '',
        coverBorder: '',
        icon: Palette,
        iconColor: 'text-ink',
        boardBg: 'bg-[#e9e8e2]',
        gridLine: 'border-[#ececea]',
        blockColors: [
            'bg-[#ffc414] border-2 border-[#111111] block-raised',
            'bg-[#ff5a4e] border-2 border-[#111111] block-raised',
            'bg-[#3b82f6] border-2 border-[#111111] block-raised',
            'bg-[#22c55e] nx-block-grid border-2 border-[#111111] block-raised',
            'bg-[#8b5cf6] nx-block-stripes-light border-2 border-[#111111] block-raised',
            'bg-[#ff9f1c] nx-block-lines border-2 border-[#111111] block-raised',
        ],
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_numanx_mono',
        title: 'NumanX mono',
        description: 'Yellow, ink and white blocks only, with grid and stripe patterns. Calm and high contrast.',
        category: 'classic',
        rarity: 'Common',
        designer: 'NumanX Studio',
        coverGradient: 'from-[#ffd447] to-[#ffbf00]',
        coverBorder: 'border-[#111111]',
        icon: Palette,
        iconColor: 'text-[#111111]',
        boardBg: 'bg-[#e9e8e2]',
        gridLine: 'border-[#ececea]',
        blockColors: [
    'bg-[#ffc414] border-2 border-[#111111]',
    'bg-[#111111] border-2 border-[#111111]',
    'bg-white border-2 border-[#111111]',
    'bg-[#ffc414] nx-block-grid border-2 border-[#111111]',
    'bg-[#fff3c4] border-2 border-[#111111]',
    'bg-white nx-block-stripes border-2 border-[#111111]',
  ], globalBgColor: '#ffffff',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_peach',
        title: 'Peach',
        description: 'Peach and orange pastel blocks with a soft raised edge, on a light peach board.',
        category: 'classic',
        rarity: 'Rare',
        designer: 'NumanX Studios',
        coverGradient: 'from-orange-200 to-rose-200',
        coverBorder: 'border-orange-300/50',
        icon: Palette,
        iconColor: 'text-orange-400',
        boardBg: 'bg-[#ffebd6]/90 backdrop-blur-md',
        gridLine: 'border-[#ffcfb3]',
        blockColors: [
    'bg-[#ff9e7a] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff9e7a]/80',
    'bg-[#ffb088] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ffb088]/80',
    'bg-[#ff8a66] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff8a66]/80',
    'bg-[#ffc299] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ffc299]/80',
    'bg-[#ff754d] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff754d]/80',
    'bg-[#ffd6b3] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ffd6b3]/80',
  ], globalBgColor: '#ffcfb3', globalBgImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 180, 150, 0.8) 100%)',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_mint',
        title: 'Mint',
        description: 'Green and teal pastel blocks with a soft raised edge, on a pale mint board.',
        category: 'classic',
        rarity: 'Epic',
        designer: 'NumanX Studios',
        coverGradient: 'from-teal-200 to-emerald-200',
        coverBorder: 'border-teal-300/50',
        icon: Palette,
        iconColor: 'text-teal-500',
        boardBg: 'bg-[#d6fff5]/90 backdrop-blur-md',
        gridLine: 'border-[#b3ffe8]',
        blockColors: [
    'bg-[#4ade80] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#4ade80]/80',
    'bg-[#2dd4bf] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#2dd4bf]/80',
    'bg-[#34d399] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#34d399]/80',
    'bg-[#6ee7b7] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#6ee7b7]/80',
    'bg-[#10b981] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#10b981]/80',
    'bg-[#5eead4] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#5eead4]/80',
  ], globalBgColor: '#b3ffe8', globalBgImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.4) 0%, rgba(150, 255, 200, 0.8) 100%)',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_cotton',
        title: 'Cotton candy',
        description: 'Purple, lilac and pink pastel blocks with a soft raised edge, on a pale pink board.',
        category: 'classic',
        rarity: 'Legendary',
        designer: 'NumanX Studios',
        coverGradient: 'from-fuchsia-200 to-cyan-200',
        coverBorder: 'border-fuchsia-300/50',
        icon: Palette,
        iconColor: 'text-fuchsia-400',
        boardBg: 'bg-[#fce7f3]/90 backdrop-blur-md',
        gridLine: 'border-[#fbcfe8]',
        blockColors: [
    'bg-[#c084fc] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#c084fc]/80',
    'bg-[#818cf8] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#818cf8]/80',
    'bg-[#e879f9] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#e879f9]/80',
    'bg-[#a78bfa] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#a78bfa]/80',
    'bg-[#f472b6] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#f472b6]/80',
    'bg-[#a855f7] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#a855f7]/80',
  ], globalBgColor: '#fbcfe8', globalBgImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.3) 0%, rgba(240, 180, 255, 0.8) 100%)',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_lemon',
        title: 'Lemon',
        description: 'Yellow and amber pastel blocks with a soft raised edge, on a cream board.',
        category: 'classic',
        rarity: 'Rare',
        designer: 'NumanX Studios',
        coverGradient: 'from-yellow-100 to-amber-200',
        coverBorder: 'border-yellow-300/50',
        icon: Palette,
        iconColor: 'text-yellow-500',
        boardBg: 'bg-[#fefce8]/90 backdrop-blur-md',
        gridLine: 'border-[#fef08a]',
        blockColors: [
    'bg-[#fbbf24] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#fbbf24]/80',
    'bg-[#fcd34d] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#fcd34d]/80',
    'bg-[#f59e0b] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#f59e0b]/80',
    'bg-[#fde68a] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#fde68a]/80',
    'bg-[#facc15] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#facc15]/80',
    'bg-[#d97706] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#d97706]/80',
  ], globalBgColor: '#fef08a', globalBgImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.4) 0%, rgba(250, 220, 120, 0.8) 100%)',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_retro',
        title: 'Retro arcade',
        description: 'Flat magenta, cyan and yellow blocks on a near-black board.',
        category: 'classic',
        rarity: 'Rare',
        designer: 'NumanX Retro Team',
        coverGradient: 'from-purple-900/30 to-black',
        coverBorder: 'border-purple-500/20',
        icon: Zap,
        iconColor: 'text-purple-400',
        boardBg: 'bg-[#111]',
        gridLine: 'border-purple-500/20',
        cellWell: 'bg-white/[0.06] border-white/10',
        blockColors: ['bg-[#ff00ff]', 'bg-[#00ffff]', 'bg-[#ffff00]', 'bg-[#ff00ff]/80', 'bg-[#00ffff]/80', 'bg-[#ffff00]/80'],
        isOwned: true,
        isEquipped: false,
    },
    // NATURE
    {
        id: 'theme_forest',
        title: 'Forest',
        description: 'Brown, green and lime blocks on a dark green board.',
        category: 'nature',
        rarity: 'Epic',
        designer: 'Elara Designs',
        coverGradient: 'from-emerald-900/40 to-green-950/40',
        coverBorder: 'border-emerald-500/20',
        icon: Leaf,
        iconColor: 'text-emerald-400',
        boardBg: 'bg-[#0f1f14]',
        gridLine: 'border-emerald-500/10',
        cellWell: 'bg-black/25 border-white/10',
        blockColors: ['bg-amber-700', 'bg-green-600', 'bg-lime-500', 'bg-amber-600', 'bg-green-500', 'bg-lime-300'],
        isOwned: false,
        isEquipped: false,
        price: 800,
        currencyType: 'gems'
    },
    {
        id: 'theme_ocean',
        title: 'Deep ocean',
        description: 'Cyan, blue and indigo blocks on a dark navy board.',
        category: 'nature',
        rarity: 'Epic',
        designer: 'Aqva',
        coverGradient: 'from-cyan-900/40 to-blue-950/40',
        coverBorder: 'border-cyan-500/20',
        icon: Layers,
        iconColor: 'text-cyan-400',
        boardBg: 'bg-[#001020]',
        gridLine: 'border-cyan-500/10',
        cellWell: 'bg-black/25 border-white/10',
        blockColors: ['bg-cyan-400', 'bg-blue-500', 'bg-indigo-500', 'bg-cyan-300', 'bg-blue-300', 'bg-indigo-300'],
        isOwned: false,
        isEquipped: false,
        price: 5000,
        currencyType: 'coins'
    },
    // SCIFI
    {
        id: 'theme_neon_nexus',
        title: 'Neon',
        description: 'Bright cyan, purple and blue blocks on a near-black board.',
        category: 'scifi',
        rarity: 'Legendary',
        designer: 'You',
        coverGradient: 'from-blue-900/40 to-purple-900/40',
        coverBorder: 'border-fuchsia-500/40',
        icon: Zap,
        iconColor: 'text-fuchsia-400',
        boardBg: 'bg-[#050510]',
        gridLine: 'border-blue-500/20',
        cellWell: 'bg-white/[0.05] border-white/10',
        blockColors: ['bg-cyan-400', 'bg-purple-500', 'bg-blue-600', 'bg-cyan-300', 'bg-purple-300', 'bg-blue-500'],
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_matrix',
        title: 'Terminal',
        description: 'Green blocks in five shades on a black board.',
        category: 'scifi',
        rarity: 'Epic',
        designer: 'NumanX Tech',
        coverGradient: 'from-green-900/40 to-black',
        coverBorder: 'border-green-500/30',
        icon: Grid,
        iconColor: 'text-green-500',
        boardBg: 'bg-black',
        gridLine: 'border-green-500/20',
        cellWell: 'bg-white/[0.05] border-green-500/20',
        blockColors: ['bg-green-400', 'bg-green-600', 'bg-emerald-300', 'bg-green-300', 'bg-green-500', 'bg-emerald-300/80'],
        isOwned: false,
        isEquipped: false,
        price: 1200,
        currencyType: 'gems'
    },
    // LUXURY
    {
        id: 'theme_royal',
        title: 'Obsidian and gold',
        description: 'Gold, pale yellow and dark grey blocks on a black board.',
        category: 'luxury',
        rarity: 'Legendary',
        designer: 'Maison NumanX',
        coverGradient: 'from-amber-900/30 to-black',
        coverBorder: 'border-amber-500/40',
        icon: Crown,
        iconColor: 'text-amber-400',
        boardBg: 'bg-[#0a0a0a]',
        gridLine: 'border-amber-500/10',
        cellWell: 'bg-white/[0.05] border-white/10',
        blockColors: ['bg-amber-400', 'bg-zinc-800', 'bg-yellow-200', 'bg-amber-300', 'bg-zinc-800/80', 'bg-yellow-200/80'],
        isOwned: false,
        isEquipped: false,
        price: 1500,
        currencyType: 'gems'
    },
    // SEASONAL
    {
        id: 'theme_winter',
        title: 'Frost',
        description: 'Pale blue, blue and white blocks on a dark blue board.',
        category: 'seasonal',
        rarity: 'Rare',
        designer: 'Winter Event 2026',
        coverGradient: 'from-sky-900/40 to-white/5',
        coverBorder: 'border-sky-300/30',
        icon: Sparkles,
        iconColor: 'text-sky-300',
        boardBg: 'bg-[#0c1620]',
        gridLine: 'border-sky-300/10',
        cellWell: 'bg-white/[0.06] border-white/10',
        blockColors: ['bg-sky-200', 'bg-blue-300', 'bg-white', 'bg-sky-200/80', 'bg-blue-300/80', 'bg-white/80'],
        isOwned: false,
        isEquipped: false,
        price: 4000,
        currencyType: 'coins'
    },
    // ANIMATED
    {
        id: 'theme_nebula',
        title: 'Nebula',
        description: 'Magenta, indigo and rose blocks on a deep purple board.',
        category: 'scifi',
        rarity: 'Mythic',
        designer: 'NumanX Mastercraft',
        coverGradient: 'from-fuchsia-900/40 to-indigo-950/40',
        coverBorder: 'border-fuchsia-500/40',
        icon: Flame,
        iconColor: 'text-fuchsia-400',
        boardBg: 'bg-[#050010]',
        gridLine: 'border-fuchsia-500/10',
        cellWell: 'bg-white/[0.05] border-white/10',
        blockColors: ['bg-fuchsia-500', 'bg-indigo-500', 'bg-rose-400', 'bg-fuchsia-300', 'bg-indigo-300', 'bg-rose-300'],
        isOwned: false,
        isEquipped: false,
        price: 2500,
        currencyType: 'gems'
    }
];

/**
 * The board shown for a chosen theme. In the night UI the default "NumanX colour" board
 * (a light board) shows as "Night board": the same six colours and patterns on a dark board.
 * Every other theme is the player's choice and stays exactly as bought.
 */
export function themeForUi(theme: ThemeProps, nightUi: boolean): ThemeProps {
    if (!nightUi || theme.id !== 'theme_default') return theme;
    return ALL_THEMES.find(t => t.id === 'theme_night') ?? theme;
}

/** Buy a theme. `priceOverride` is the Store's theme-of-the-week price (already discounted). */
export function purchaseThemeById(themeId: string, priceOverride?: number): { success: boolean; error?: string } {
    const detailTheme = ALL_THEMES.find(t => t.id === themeId);
    if (!detailTheme) {
        return { success: false, error: 'Theme not found.' };
    }
    if (detailTheme.isOwned || (typeof localStorage !== 'undefined' && localStorage.getItem(`nx_theme_owned_${detailTheme.id}`) === 'true')) {
        return { success: true };
    }
    const basePrice = priceOverride !== undefined && priceOverride > 0 ? Math.floor(priceOverride) : (detailTheme.price || 0);
    if (detailTheme.lockedReason && basePrice <= 0) {
        return { success: false, error: detailTheme.lockedReason };
    }
    if (basePrice > 0) {
        if (detailTheme.currencyType === 'gems') {
            if (!spendGems(basePrice)) {
                return {
                    success: false,
                    error: `You need ${basePrice.toLocaleString()} gems. You have ${getGems().toLocaleString()}.`,
                };
            }
        } else {
            const effectiveCoins = priceOverride !== undefined ? basePrice : getEffectiveShopPrice(basePrice);
            if (!spendCoins(effectiveCoins)) {
                return {
                    success: false,
                    error: `You need ${effectiveCoins.toLocaleString()} coins. You have ${getCoins().toLocaleString()}.`,
                };
            }
        }
    }
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(`nx_theme_owned_${detailTheme.id}`, 'true');
        }
    } catch {}
    return { success: true };
}

// ----------------------------------------------------------------------------
// COMPONENT
// ----------------------------------------------------------------------------

const CATEGORY_LABEL: { id: ThemeCategory | 'all'; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'classic', label: 'Classic' },
    { id: 'nature', label: 'Nature' },
    { id: 'scifi', label: 'Sci-fi' },
    { id: 'luxury', label: 'Luxury' },
    { id: 'seasonal', label: 'Seasonal' },
];

// A small board drawn with the theme's own board and block colours.
const PREVIEW = [
    '00000000', '00000000', '00011000', '00012200', '33000220', '34440000', '35556660', '33556616',
];
const ThemePreview = ({ theme, large = false }: { theme: ThemeProps; large?: boolean }) => (
    <div className={cn('grid grid-cols-8 gap-[2px] p-1.5 rounded-btn border border-line', theme.boardBg, large ? 'w-full max-w-[280px] mx-auto aspect-square' : 'w-16 h-16 shrink-0 nx-preview-small')} aria-hidden="true">
        {PREVIEW.join('').split('').map((ch, i) => {
            const n = Number(ch);
            return <div key={i} className={cn('rounded-cell border', n ? theme.blockColors[(n - 1) % theme.blockColors.length] : (theme.cellWell ?? 'bg-surface border-line'))} />;
        })}
    </div>
);

const Price = ({ theme }: { theme: ThemeProps }) =>
    theme.currencyType === 'gems' ? (
        <span className="inline-flex items-center gap-1 tabular-nums"><Gem className="w-4 h-4 text-sky-ink" aria-hidden="true" />{(theme.price ?? 0).toLocaleString()} gems</span>
    ) : (
        <span className="inline-flex items-center gap-1 tabular-nums"><Coins className="w-4 h-4 text-tangerine-ink" aria-hidden="true" />{(theme.price ?? 0).toLocaleString()} coins</span>
    );

export default function ThemesSystem() {
    const [activeCategory, setActiveCategory] = useState<ThemeCategory | 'all'>('all');
    const [detailTheme, setDetailTheme] = useState<ThemeProps | null>(null);
    const [ownedThemes, setOwnedThemes] = useState<Set<string>>(new Set());
    const [activeId, setActiveId] = useState<string>('theme_default');
    const [purchaseError, setPurchaseError] = useState<string | null>(null);

    useEffect(() => {
        const owned = new Set<string>();
        ALL_THEMES.forEach(t => {
            if (t.isOwned || localStorage.getItem(`nx_theme_owned_${t.id}`) === 'true') owned.add(t.id);
        });
        const active = localStorage.getItem('nx_active_theme') || 'theme_default';
        const valid = ALL_THEMES.some(t => t.id === active) ? active : 'theme_default';
        ALL_THEMES.forEach(t => (t.isEquipped = t.id === valid));
        setActiveId(valid);
        setOwnedThemes(owned);
    }, []);

    const displayedThemes = activeCategory === 'all' ? ALL_THEMES : ALL_THEMES.filter(t => t.category === activeCategory);

    const handleEquip = (theme: ThemeProps) => {
        audio.playTap();
        safeSetItem('nx_active_theme', theme.id);
        window.dispatchEvent(new Event('theme_changed'));
        ALL_THEMES.forEach(t => (t.isEquipped = t.id === theme.id));
        setActiveId(theme.id);
        setPurchaseError(null);
    };

    const handlePurchase = (theme: ThemeProps) => {
        const result = purchaseThemeById(theme.id);
        if (!result.success) {
            audio.playInvalid();
            setPurchaseError(result.error || 'Could not buy this theme.');
            return;
        }
        audio.playReward();
        setPurchaseError(null);
        setOwnedThemes(prev => new Set([...prev, theme.id]));
    };

    if (detailTheme) {
        const owned = ownedThemes.has(detailTheme.id);
        const inUse = activeId === detailTheme.id;
        return (
            <div className="flex flex-col gap-4 p-4">
                <button
                    type="button"
                    onClick={() => { audio.playTap(); setPurchaseError(null); setDetailTheme(null); }}
                    className="self-start min-h-[44px] px-3 -ml-1 rounded-btn flex items-center gap-1.5 text-[15px] font-semibold text-ink hover:bg-surface-soft"
                >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" /> All themes
                </button>
                <ThemePreview theme={detailTheme} large />
                <div>
                    <h3 className="font-display text-[22px] font-black text-ink leading-tight">{detailTheme.title}</h3>
                    <p className="text-[15px] text-ink mt-1 leading-snug">{detailTheme.description}</p>
                    <p className="text-[13px] text-ink-muted mt-2">Only the look changes: the board, pieces and rules stay the same.</p>
                </div>
                {purchaseError && (
                    <p role="alert" className="p-3 rounded-btn bg-danger/10 text-danger text-[14px] font-semibold">{purchaseError}</p>
                )}
                {inUse ? (
                    <p className="min-h-[52px] rounded-btn bg-accent border-[1.5px] border-ink flex items-center justify-center gap-2 font-display font-bold text-ink">
                        <CheckCircle2 className="w-5 h-5" aria-hidden="true" /> In use
                    </p>
                ) : owned ? (
                    <button type="button" onClick={() => handleEquip(detailTheme)} className="min-h-[52px] rounded-btn bg-ink text-on-ink font-display font-bold text-[16px] hover:bg-ink/85 transition-colors">
                        Use this theme
                    </button>
                ) : (
                    <>
                        <button type="button" onClick={() => handlePurchase(detailTheme)} className="min-h-[52px] rounded-btn bg-ink text-on-ink font-display font-bold text-[16px] hover:bg-ink/85 transition-colors flex items-center justify-center gap-2">
                            Buy for {(detailTheme.price ?? 0).toLocaleString()} {detailTheme.currencyType === 'gems' ? 'gems' : 'coins'}
                        </button>
                        <p className="text-[13px] text-ink-muted text-center tabular-nums">
                            You have {getCoins().toLocaleString()} coins and {getGems().toLocaleString()} gems.
                        </p>
                    </>
                )}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-4 p-4">
            <p className="text-[14px] text-ink-muted">Change how the blocks and board look. The rules stay the same.</p>
            <div className="nx-tabbar" role="group" aria-label="Filter themes">
              <TabIndicator />
                {CATEGORY_LABEL.filter(c => c.id === 'all' || ALL_THEMES.some(t => t.category === c.id)).map(c => (
                    <button key={c.id} type="button" aria-pressed={activeCategory === c.id} onClick={() => { audio.playTap(); setActiveCategory(c.id); }} className="nx-tab">
                        {c.label}
                    </button>
                ))}
            </div>
            <ul className="flex flex-col gap-2">
                {displayedThemes.map(theme => {
                    const owned = ownedThemes.has(theme.id);
                    const inUse = activeId === theme.id;
                    return (
                        <li key={theme.id}>
                            <button
                                type="button"
                                onClick={() => { audio.playTap(); setPurchaseError(null); setDetailTheme(theme); }}
                                className={cn('w-full flex items-center gap-3 p-3 rounded-card border text-left transition-colors', inUse ? 'border-ink border-[1.5px]' : 'border-line hover:border-ink')}
                            >
                                <ThemePreview theme={theme} />
                                <div className="min-w-0 flex-1">
                                    <div className="text-[15px] font-bold text-ink">{theme.title}</div>
                                    <div className="text-[13px] text-ink-muted leading-snug line-clamp-2">{theme.description}</div>
                                    <div className="mt-1 text-[13px] font-semibold text-ink">
                                        {inUse ? (
                                            <span className="inline-flex items-center gap-1 px-2 min-h-[24px] rounded-full bg-accent border border-ink">In use</span>
                                        ) : owned ? (
                                            'Owned'
                                        ) : (
                                            <Price theme={theme} />
                                        )}
                                    </div>
                                </div>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
