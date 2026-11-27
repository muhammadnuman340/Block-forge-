import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
    Palette, CheckCircle2, Lock, Gem, Crown, Flame, 
    Star, StarHalf, Zap, Sun, Moon, Leaf, Grid, Layers, Sparkles
} from 'lucide-react';
import { audio } from './AudioEngine';
import { getCoins, getGems, getEffectiveShopPrice, spendCoins, spendGems } from './EconomyManager';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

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
        title: 'Original Mix (Default)',
        description: 'The iconic default experience. Bright shapes, deep pink surfaces, and clean borders.',
        category: 'classic',
        rarity: 'Common',
        designer: 'NumanX Studios',
        coverGradient: 'from-[#ff9bb3] to-[#ff7e9e]',
        coverBorder: 'border-pink-500/30',
        icon: Palette,
        iconColor: 'text-pink-400',
        boardBg: 'bg-[#D1768F]/90 backdrop-blur-md',
        gridLine: 'border-[#ad576f]',
        blockColors: [
    'bg-[#ff1b7a] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff1b7a]/80',
    'bg-[#ff559f] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff559f]/80',
    'bg-[#ff2d87] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff2d87]/80',
    'bg-[#ff4da6] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff4da6]/80',
    'bg-[#ff7eb3] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ff7eb3]/80',
    'bg-[#ffa6c9] shadow-[inset_3px_3px_rgba(255,255,255,0.5),inset_-3px_-3px_rgba(0,0,0,0.2),1px_1px_2px_rgba(0,0,0,0.3)] border border-[#ffa6c9]/80',
  ], globalBgColor: '#ff9bb3', globalBgImage: 'linear-gradient(135deg, rgba(255, 255, 255, 0.2) 0%, rgba(255, 155, 179, 0.8) 100%)',
        isOwned: true,
        isEquipped: true,
    },
    {
        id: 'theme_peach',
        title: 'Peachy Keen',
        description: 'Warm pastel oranges and peaches with soft lighting and bubbly borders.',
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
        title: 'Minty Fresh',
        description: 'Cool pastel greens and soft teals for a relaxing geometric experience.',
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
        title: 'Cotton Candy',
        description: 'Fluffy pinks and pale blues mixed with glossy highlights.',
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
        title: 'Lemon Drop',
        description: 'Bright citrus vibes with soft yellows and creamy accents.',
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
        title: 'Retro Arcade',
        description: 'Pixel art style grids with 8-bit color palettes and chunky block shadows.',
        category: 'classic',
        rarity: 'Rare',
        designer: 'NumanX Retro Team',
        coverGradient: 'from-purple-900/30 to-black',
        coverBorder: 'border-purple-500/20',
        icon: Zap,
        iconColor: 'text-purple-400',
        boardBg: 'bg-[#111]',
        gridLine: 'border-purple-500/20',
        blockColors: ['bg-[#ff00ff]', 'bg-[#00ffff]', 'bg-[#ffff00]', 'bg-[#ff00ff]/80', 'bg-[#00ffff]/80', 'bg-[#ffff00]/80'],
        isOwned: true,
        isEquipped: false,
    },
    // NATURE
    {
        id: 'theme_forest',
        title: 'Enchanted Forest',
        description: 'Wooden textured blocks on a mossy grid with falling leaf particles.',
        category: 'nature',
        rarity: 'Epic',
        designer: 'Elara Designs',
        coverGradient: 'from-emerald-900/40 to-green-950/40',
        coverBorder: 'border-emerald-500/20',
        icon: Leaf,
        iconColor: 'text-emerald-400',
        boardBg: 'bg-[#0f1f14]',
        gridLine: 'border-emerald-500/10',
        blockColors: ['bg-amber-700', 'bg-green-600', 'bg-lime-500', 'bg-amber-600', 'bg-green-500', 'bg-lime-300'],
        isOwned: false,
        isEquipped: false,
        price: 800,
        currencyType: 'gems'
    },
    {
        id: 'theme_ocean',
        title: 'Deep Ocean',
        description: 'Bioluminescent blocks over a dark animated water background.',
        category: 'nature',
        rarity: 'Epic',
        designer: 'Aqva',
        coverGradient: 'from-cyan-900/40 to-blue-950/40',
        coverBorder: 'border-cyan-500/20',
        icon: Layers,
        iconColor: 'text-cyan-400',
        boardBg: 'bg-[#001020]',
        gridLine: 'border-cyan-500/10',
        blockColors: ['bg-cyan-400', 'bg-blue-500', 'bg-indigo-500', 'bg-cyan-300', 'bg-blue-300', 'bg-indigo-300'],
        isOwned: false,
        isEquipped: false,
        price: 5000,
        currencyType: 'coins'
    },
    // SCIFI
    {
        id: 'theme_neon_nexus',
        title: 'Neon Nexus',
        description: 'Cyberpunk cityscape with high-energy neon blocks and glowing energy cores.',
        category: 'scifi',
        rarity: 'Legendary',
        designer: 'You',
        coverGradient: 'from-blue-900/40 to-purple-900/40',
        coverBorder: 'border-fuchsia-500/40',
        icon: Zap,
        iconColor: 'text-fuchsia-400',
        boardBg: 'bg-[#050510]',
        gridLine: 'border-blue-500/20',
        blockColors: ['bg-cyan-400', 'bg-purple-500', 'bg-blue-600', 'bg-cyan-300', 'bg-purple-300', 'bg-blue-500'],
        backgroundImageUrl: '/assets/neon_nexus.jpg',
        isOwned: true,
        isEquipped: false,
    },
    {
        id: 'theme_matrix',
        title: 'Data Stream',
        description: 'High-contrast green terminal blocks raining down over a black grid.',
        category: 'scifi',
        rarity: 'Epic',
        designer: 'NumanX Tech',
        coverGradient: 'from-green-900/40 to-black',
        coverBorder: 'border-green-500/30',
        icon: Grid,
        iconColor: 'text-green-500',
        boardBg: 'bg-black',
        gridLine: 'border-green-500/20',
        blockColors: ['bg-green-400', 'bg-green-600', 'bg-emerald-300', 'bg-green-300', 'bg-green-500', 'bg-emerald-300/80'],
        isOwned: false,
        isEquipped: false,
        price: 1200,
        currencyType: 'gems'
    },
    // LUXURY
    {
        id: 'theme_royal',
        title: 'Obsidian & Gold',
        description: 'Ultimate prestige. Matte black blocks trimmed with polished gold.',
        category: 'luxury',
        rarity: 'Legendary',
        designer: 'Maison NumanX',
        coverGradient: 'from-amber-900/30 to-black',
        coverBorder: 'border-amber-500/40',
        icon: Crown,
        iconColor: 'text-amber-400',
        boardBg: 'bg-[#0a0a0a]',
        gridLine: 'border-amber-500/10',
        blockColors: ['bg-amber-400', 'bg-zinc-800', 'bg-yellow-200', 'bg-amber-300', 'bg-zinc-800/80', 'bg-yellow-200/80'],
        isOwned: false,
        isEquipped: false,
        lockedReason: 'VIP Rank 5 Required'
    },
    // SEASONAL
    {
        id: 'theme_winter',
        title: 'Frost Peak',
        description: 'Ice blocks that shatter on clears, with a gentle snow ambient effect.',
        category: 'seasonal',
        rarity: 'Rare',
        designer: 'Winter Event 2026',
        coverGradient: 'from-sky-900/40 to-white/5',
        coverBorder: 'border-sky-300/30',
        icon: Sparkles,
        iconColor: 'text-sky-300',
        boardBg: 'bg-[#0c1620]',
        gridLine: 'border-sky-300/10',
        blockColors: ['bg-sky-200', 'bg-blue-300', 'bg-white', 'bg-sky-200/80', 'bg-blue-300/80', 'bg-white/80'],
        isOwned: false,
        isEquipped: false,
        lockedReason: 'Requires Frost Pass'
    },
    // ANIMATED
    {
        id: 'theme_nebula',
        title: 'Infinity Nebula',
        description: 'Blocks contain shifting galaxies. Grid is drawn from starlight.',
        category: 'animated',
        rarity: 'Mythic',
        designer: 'NumanX Mastercraft',
        coverGradient: 'from-fuchsia-900/40 to-indigo-950/40',
        coverBorder: 'border-fuchsia-500/40',
        icon: Flame,
        iconColor: 'text-fuchsia-400',
        boardBg: 'bg-[#050010]',
        gridLine: 'border-fuchsia-500/10',
        blockColors: ['bg-fuchsia-500', 'bg-indigo-500', 'bg-rose-400', 'bg-fuchsia-300', 'bg-indigo-300', 'bg-rose-300'],
        isOwned: false,
        isEquipped: false,
        price: 2500,
        currencyType: 'gems',
        animated: true
    },
    // COLLAB / CUSTOM
    {
        id: 'theme_custom',
        title: 'Creator Studio',
        description: 'Fully customizable theme. Uses assets you provide for maximum expression.',
        category: 'collab',
        rarity: 'Legendary',
        designer: 'You',
        coverGradient: 'from-zinc-900/40 to-slate-950/40',
        coverBorder: 'border-white/40',
        icon: Palette,
        iconColor: 'text-white',
        boardBg: 'bg-[#111]',
        gridLine: 'border-white/20',
        blockColors: ['bg-white', 'bg-gray-300', 'bg-gray-500', 'bg-white/80', 'bg-gray-300/80', 'bg-gray-300'],
        backgroundImageUrl: '', // To be filled by user input
        blockTextureUrl: '',    // To be filled by user input
        isOwned: true,
        isEquipped: false,
    }
];

export function purchaseThemeById(themeId: string): { success: boolean; error?: string } {
    const detailTheme = ALL_THEMES.find(t => t.id === themeId);
    if (!detailTheme) {
        return { success: false, error: 'Theme not found.' };
    }
    if (detailTheme.isOwned || (typeof localStorage !== 'undefined' && localStorage.getItem(`nx_theme_owned_${detailTheme.id}`) === 'true')) {
        return { success: true };
    }
    const basePrice = detailTheme.price || 0;
    if (detailTheme.lockedReason && basePrice <= 0) {
        return { success: false, error: detailTheme.lockedReason };
    }
    if (basePrice > 0) {
        if (detailTheme.currencyType === 'gems') {
            if (!spendGems(basePrice)) {
                return {
                    success: false,
                    error: `Insufficient Gems! Need ${basePrice.toLocaleString()} Gems (Current: ${getGems().toLocaleString()}).`,
                };
            }
        } else {
            const effectiveCoins = getEffectiveShopPrice(basePrice);
            if (!spendCoins(effectiveCoins)) {
                return {
                    success: false,
                    error: `Insufficient Coins! Need ${effectiveCoins.toLocaleString()} Coins (Current: ${getCoins().toLocaleString()}).`,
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

export default function ThemesSystem() {
    const [activeCategory, setActiveCategory] = useState<ThemeCategory | 'all'>('all');
    const [detailTheme, setDetailTheme] = useState<ThemeProps | null>(null);
    const [ownedThemes, setOwnedThemes] = useState<Set<string>>(new Set());
    const [purchaseError, setPurchaseError] = useState<string | null>(null);

    useEffect(() => {
        const owned = new Set<string>();
        
        // Load Custom Theme Assets from storage
        const customTheme = ALL_THEMES.find(t => t.id === 'theme_custom');
        if (customTheme) {
            customTheme.backgroundImageUrl = localStorage.getItem('nx_theme_custom_bg') || '';
            customTheme.blockTextureUrl = localStorage.getItem('nx_theme_custom_block') || '';
        }

        ALL_THEMES.forEach(t => {
            if (t.isOwned || localStorage.getItem(`nx_theme_owned_${t.id}`) === 'true') {
                owned.add(t.id);
            }
        });
        const active = localStorage.getItem('nx_active_theme') || 'theme_default';
        ALL_THEMES.forEach(t => t.isEquipped = t.id === active);
        setOwnedThemes(owned);
    }, []);

    const isThemeOwned = (theme: ThemeProps) => ownedThemes.has(theme.id);

    const categories: { id: ThemeCategory | 'all', label: string }[] = [
        { id: 'all', label: 'All Themes' },
        { id: 'classic', label: 'Classic' },
        { id: 'collab', label: 'Custom' },
        { id: 'nature', label: 'Nature' },
        { id: 'scifi', label: 'Sci-Fi' },
        { id: 'luxury', label: 'Luxury' },
        { id: 'animated', label: 'Animated' },
        { id: 'seasonal', label: 'Seasonal' },
    ];

    const displayedThemes = activeCategory === 'all' 
        ? ALL_THEMES 
        : ALL_THEMES.filter(t => t.category === activeCategory);

    const getRarityColor = (rarity: string) => {
        switch(rarity) {
            case 'Common': return 'text-slate-400 bg-slate-400/10 border-slate-400/20';
            case 'Rare': return 'text-blue-400 bg-blue-400/10 border-blue-400/20';
            case 'Epic': return 'text-purple-400 bg-purple-400/10 border-purple-400/20';
            case 'Legendary': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20';
            case 'Mythic': return 'text-rose-400 bg-rose-400/10 border-rose-400/20';
            default: return 'text-white/50 bg-white/5 border-white/10';
        }
    };

    const handleThemeClick = (theme: ThemeProps) => {
        audio.playTap();
        setPurchaseError(null);
        setDetailTheme(theme);
    };

    const handleEquip = () => {
        audio.playTap();
        // Save the chosen theme
        if (detailTheme?.id) {
           localStorage.setItem('nx_active_theme', detailTheme.id);
           window.dispatchEvent(new Event('theme_changed'));
           
           // Immediate update in UI
           ALL_THEMES.forEach(t => t.isEquipped = t.id === detailTheme.id);
        }
        setPurchaseError(null);
        setDetailTheme(null);
    };

    const handlePurchase = () => {
        if (!detailTheme) return;
        const result = purchaseThemeById(detailTheme.id);
        if (!result.success) {
            audio.playInvalid();
            setPurchaseError(result.error || 'Unable to complete purchase.');
            return;
        }
        audio.playReward();
        setPurchaseError(null);
        setOwnedThemes(prev => new Set([...prev, detailTheme.id]));
        setDetailTheme(null);
    };

    if (detailTheme) {
        return (
            <div className="flex flex-col h-full w-full">
                {/* Back Button & Header Area */}
                <div className={cn("px-6 py-6 pb-20 sm:pb-32 relative border-b border-white/5 shrink-0 transition-colors duration-500 bg-gradient-to-br", detailTheme.coverGradient)}>
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
                    
                    <div className="relative z-10 flex items-center justify-between mb-8">
                        <button 
                            onClick={() => { audio.playTap(); setDetailTheme(null); }}
                            className="flex items-center gap-2 text-white/50 hover:text-white uppercase tracking-widest text-[10px] font-bold px-3 py-1.5 rounded-lg bg-black/40 border border-white/10"
                        >
                            Back To Collection
                        </button>
                        
                        <div className={cn("px-3 py-1 rounded border text-[10px] uppercase font-black tracking-widest", getRarityColor(detailTheme.rarity))}>
                            {detailTheme.rarity}
                        </div>
                    </div>

                    <div className="relative z-10 flex flex-col sm:flex-row gap-6 items-start sm:items-end">
                        <div className={cn("w-20 h-20 sm:w-28 sm:h-28 rounded-2xl flex items-center justify-center shrink-0 border bg-black/50 shadow-2xl backdrop-blur-md", detailTheme.coverBorder)}>
                             <detailTheme.icon className={cn("w-10 h-10 sm:w-12 sm:h-12", detailTheme.iconColor, "drop-shadow-lg")} />
                        </div>
                        <div>
                            <h2 className="text-3xl sm:text-4xl font-black italic tracking-widest uppercase drop-shadow-md text-white mb-2">
                                {detailTheme.title}
                            </h2>
                            <p className="text-white/40 uppercase tracking-widest text-[10px] font-bold flex items-center gap-2">
                                Designed by <span className="text-white">{detailTheme.designer}</span>
                                {detailTheme.animated && <span className="bg-rose-500/20 text-rose-400 border border-rose-500/30 px-1.5 py-0.5 rounded text-[8px]">ANIMATED</span>}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Content Area */}
                <div className="flex-1 p-6 relative overflow-y-auto">
                    {/* The Board Preview Preview (Overlaps header) */}
                    <div className="absolute top-[-50px] sm:top-[-80px] right-6 w-32 sm:w-64 aspect-square rounded-xl shadow-2xl border flex flex-col overflow-hidden transform rotate-2 sm:rotate-3 transition-transform hover:rotate-0 duration-500"
                         style={{ backgroundColor: '#000', borderColor: 'rgba(255,255,255,0.1)' }}
                    >
                        <div className={cn("absolute inset-0", detailTheme.boardBg)} />
                        {/* Grid Lines */}
                        <div className="absolute inset-0 flex flex-wrap" style={{ gap: '1px' }}>
                            {Array.from({length: 64}).map((_, i) => (
                                <div key={i} className={cn("w-[calc(12.5%-1px)] h-[calc(12.5%-1px)] border-[0.5px]", detailTheme.gridLine)} />
                            ))}
                        </div>
                        {/* Blocks Overlay */}
                        <div className="absolute inset-0 p-4 sm:p-8 flex items-center justify-center">
                            <div className="grid grid-cols-3 gap-1">
                                {detailTheme.blockColors.map((color, i) => (
                                    <div key={i} className={cn("w-6 h-6 sm:w-10 sm:h-10 rounded shadow-md border border-white/20", color)} />
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="max-w-md sm:max-w-xl pr-36 sm:pr-0 mt-4 sm:mt-12">
                        <p className="text-sm sm:text-base text-white/80 leading-relaxed font-medium mb-8">
                            {detailTheme.description}
                        </p>

                        <div className="bg-[#12121a] border border-white/5 rounded-2xl p-6">
                            {isThemeOwned(detailTheme) ? (
                                <div className="flex flex-col gap-4">
                                    <div className="flex items-center gap-3 bg-white/5 p-3 rounded-lg border border-white/5">
                                        <CheckCircle2 className="w-5 h-5 text-nx-cyan" />
                                        <span className="text-sm font-bold text-white uppercase tracking-wider">Already Owned</span>
                                    </div>
                                    
                                    {detailTheme.id === 'theme_custom' && (
                                        <div className="flex flex-col gap-3 my-2 p-4 bg-black/40 border border-white/10 rounded-xl">
                                            <h4 className="text-xs font-bold text-white uppercase tracking-widest mb-1">Asset URLs</h4>
                                            
                                            <input 
                                                type="text" 
                                                placeholder="Background Image URL"
                                                defaultValue={detailTheme.backgroundImageUrl}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    detailTheme.backgroundImageUrl = val;
                                                    localStorage.setItem('nx_theme_custom_bg', val);
                                                    if (detailTheme.isEquipped) {
                                                        window.dispatchEvent(new Event('theme_changed'));
                                                    }
                                                }}
                                                className="w-full bg-white/5 border border-white/10 text-white text-xs p-2 rounded focus:outline-none focus:border-nx-cyan"
                                            />
                                            
                                            <input 
                                                type="text" 
                                                placeholder="Block Texture Image URL"
                                                defaultValue={detailTheme.blockTextureUrl}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    detailTheme.blockTextureUrl = val;
                                                    localStorage.setItem('nx_theme_custom_block', val);
                                                    if (detailTheme.isEquipped) {
                                                        window.dispatchEvent(new Event('theme_changed'));
                                                    }
                                                }}
                                                className="w-full bg-white/5 border border-white/10 text-white text-xs p-2 rounded focus:outline-none focus:border-nx-cyan"
                                            />
                                            
                                            <p className="text-[9px] text-white/50 leading-tight mt-1">Provide direct image URLs (.png, .jpg) to customize your board and blocks.</p>
                                        </div>
                                    )}

                                    <button 
                                        onClick={handleEquip}
                                        className={cn(
                                            "w-full py-4 rounded-xl font-black uppercase tracking-widest transition-all",
                                            detailTheme.isEquipped 
                                                ? "bg-white/10 text-white/50 cursor-default border border-white/5" 
                                                : "bg-nx-cyan text-black hover:bg-[#00d0e0] border border-nx-cyan/50 shadow-[0_0_20px_rgba(0,240,255,0.3)]"
                                        )}
                                        disabled={detailTheme.isEquipped}
                                    >
                                        {detailTheme.isEquipped ? 'Equipped Active' : 'Equip Theme'}
                                    </button>
                                </div>
                            ) : detailTheme.lockedReason ? (
                                <div className="flex flex-col gap-4">
                                    <div className="flex items-center gap-3 bg-red-500/10 p-3 rounded-lg border border-red-500/20">
                                        <Lock className="w-5 h-5 text-red-400" />
                                        <span className="text-sm font-bold text-red-400 uppercase tracking-wider">Locked</span>
                                    </div>
                                    <p className="text-xs text-white/50 text-center uppercase tracking-widest font-bold">
                                        {detailTheme.lockedReason}
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-6">
                                    <div className="flex items-center justify-between px-2">
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">Unlock Price</span>
                                        <div className="flex items-center gap-2">
                                            {detailTheme.currencyType === 'gems' ? (
                                                <Gem className="w-5 h-5 text-fuchsia-400" />
                                            ) : (
                                                <div className="w-5 h-5 bg-yellow-400 rounded-full flex items-center justify-center border border-yellow-200">
                                                    <span className="text-black text-[10px] font-black">C</span>
                                                </div>
                                            )}
                                            <span className="text-2xl font-black text-white">{detailTheme.price?.toLocaleString()}</span>
                                        </div>
                                    </div>
                                    {purchaseError && (
                                        <div role="alert" className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-bold text-center">
                                            {purchaseError}
                                        </div>
                                    )}
                                    <button 
                                        onClick={handlePurchase}
                                        className="w-full py-4 rounded-xl bg-white text-black font-black uppercase tracking-widest hover:bg-gray-200 transition-colors shadow-[0_0_20px_rgba(255,255,255,0.2)]"
                                    >
                                        Purchase Theme
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full w-full pb-8 sm:pb-0">
             {/* Category Tabs */}
             <div className="px-4 py-4 border-b border-white/5 overflow-x-auto no-scrollbar scroll-smooth flex shrink-0">
                <div className="flex gap-2 min-w-max mx-auto sm:mx-0">
                    {categories.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => { audio.playTap(); setActiveCategory(cat.id); }}
                            className={cn(
                                "px-4 py-2 rounded-full text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all duration-300",
                                activeCategory === cat.id 
                                    ? "bg-white text-black shadow-[0_0_15px_rgba(255,255,255,0.4)]" 
                                    : "bg-black/40 text-white/50 hover:bg-white/10 hover:text-white border border-white/5"
                            )}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Grid */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <AnimatePresence mode="popLayout">
                        {displayedThemes.map((theme, idx) => (
                            <motion.div
                                key={theme.id}
                                layout
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ delay: idx * 0.05 }}
                                onClick={() => handleThemeClick(theme)}
                                className={cn(
                                    "relative overflow-hidden rounded-2xl border p-4 flex flex-col gap-4 cursor-pointer group transition-all duration-300",
                                    "bg-black/40 hover:bg-black/60",
                                    theme.isEquipped ? "border-nx-cyan/50 shadow-[0_0_15px_rgba(0,240,255,0.15)]" : "border-white/5 hover:border-white/20",
                                    !isThemeOwned(theme) && "opacity-80 grayscale-[30%]"
                                )}
                            >
                                {/* Header / Cover */}
                                <div className={cn("h-24 sm:h-28 rounded-xl relative overflow-hidden flex items-center justify-center border transition-all duration-500 bg-gradient-to-br group-hover:scale-[1.02]", theme.coverGradient, theme.coverBorder)}>
                                     <div className="absolute inset-0 bg-black/20" />
                                     <theme.icon className={cn("relative z-10 w-10 h-10 opacity-80", theme.iconColor)} />
                                     
                                     {/* Mini Blocks Preview in Background */}
                                     {theme.animated && <div className="absolute inset-0 animate-pulse bg-white/5" />}
                                     <div className="absolute right-0 bottom-0 opacity-40 translate-x-1/4 translate-y-1/4 rotate-12 flex gap-1 p-2 border border-white/10 rounded-lg backdrop-blur-sm bg-black/50">
                                         {theme.blockColors.slice(0, 2).map((c, i) => <div key={i} className={cn("w-6 h-6 rounded-sm", c)} />)}
                                     </div>
                                </div>

                                {/* Details */}
                                <div>
                                    <div className="flex justify-between items-start mb-1">
                                        <h3 className="font-bold text-white uppercase tracking-wide truncate pr-2">{theme.title}</h3>
                                        {theme.isEquipped && (
                                            <span className="bg-nx-cyan text-black px-1.5 py-0.5 rounded text-[8px] font-black uppercase shrink-0">
                                                Active
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[10px] text-white/50 uppercase tracking-widest">{theme.category} • {theme.rarity}</p>
                                </div>

                                {/* Status Footer */}
                                <div className="mt-auto pt-3 border-t border-white/5 flex items-center justify-between">
                                    {isThemeOwned(theme) ? (
                                        <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Owned
                                        </div>
                                    ) : theme.lockedReason ? (
                                        <div className="flex items-center gap-1.5 text-[10px] text-red-400 font-bold uppercase tracking-widest">
                                            <Lock className="w-3.5 h-3.5" /> Locked
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-1 text-white font-bold">
                                            {theme.currencyType === 'gems' ? (
                                                <Gem className="w-3 h-3 text-fuchsia-400" />
                                            ) : (
                                                <div className="w-3 h-3 bg-yellow-400 rounded-full border border-yellow-200" />
                                            )}
                                            <span className="text-[12px]">{theme.price?.toLocaleString()}</span>
                                        </div>
                                    )}

                                    <div className="text-[9px] uppercase tracking-widest font-bold text-white/30 group-hover:text-white/70 transition-colors">
                                        View Detail
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
