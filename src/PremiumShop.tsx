import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gem, Crown, Sparkles, Shield, Palette, Star, Clock, Info, 
  Check, X, Zap, Box, ShoppingCart, ShieldCheck, CreditCard,
  Ban, Gift, ChevronRight, Heart, Ticket, Infinity, Award, ArrowUp, Coins, Lock
} from 'lucide-react';
import { audio } from './AudioEngine';
import {
  getCoins,
  spendCoins,
  addCoins,
  getEventTokens,
  spendEventTokens,
  addPowerUp,
  addTickets,
  migrateStorageOnce,
  getEffectiveShopPrice,
} from './EconomyManager';

const FEATURED_OFFERS = [
  { id: 'f1', type: 'bundle', name: 'Starter Pack', price: '$2.99', oldPrice: '$9.99', save: '70%', coins: 5000, items: ['Neon Block Skin', '5x Hammer Pack'], color: 'from-orange-500 to-red-600', badge: 'New Player Offer' },
  { id: 'f2', type: 'bundle', name: 'Legendary Theme Drop', price: '$9.99', oldPrice: '$19.99', save: '50%', coins: 15000, items: ['Cyberpunk Board', 'Exclusive Avatar', 'VIP Badge'], color: 'from-fuchsia-600 to-purple-800', badge: 'Weekend Sale' }
];

const VIP_MEMBERSHIP = {
  id: 'vip1', name: 'NumanX VIP Club', price: '$4.99/mo', type: 'subscription', benefits: ['Daily Gem Drip', 'Bonus Daily Coins', 'Extra Mission Slot', 'Exclusive VIP Theme', 'Priority Support']
};

const BATTLE_PASS = {
  id: 'bp1', name: 'Season 1: Neon Forge', price: '$9.99', type: 'pass', benefits: ['Premium Rewards Track', 'Exclusive Animated Skins', '+20% XP Boost', 'VIP Mission Board', 'Prestige Title']
};

const EVENT_SHOP = [
  { id: 'e1', name: 'Festival Frame', type: 'Avatar Frame', price: '500 Event Tokens', color: 'bg-rose-500/20' },
  { id: 'e2', name: 'Glitch Effect', type: 'VFX', price: '1200 Event Tokens', color: 'bg-indigo-500/20' },
  { id: 'e3', name: 'Limited Title', type: 'Profile', price: '300 Event Tokens', color: 'bg-emerald-500/20' },
];

const COIN_PACKS = [
  { id: 'c1', name: 'Small Pack', coins: 1000, price: '$0.99', bonus: 0 },
  { id: 'c2', name: 'Medium Pack', coins: 5500, price: '$4.99', bonus: 10, badge: 'Popular' },
  { id: 'c3', name: 'Large Pack', coins: 12000, price: '$9.99', bonus: 20 },
  { id: 'c4', name: 'Mega Pack', coins: 26000, price: '$19.99', bonus: 30, badge: 'Best Value' },
  { id: 'c5', name: 'Ultimate Pack', coins: 75000, price: '$49.99', bonus: 50 },
];

const BUNDLES = [
  { id: 'b1', name: 'Pro Bundle', price: '$14.99', oldPrice: '$25.00', coins: 20000, items: ['Premium Skin', 'Pro Badge', '10x Shuffles'], color: 'from-blue-600 to-indigo-800' },
  { id: 'b2', name: 'Supporter Pack', price: '$4.99', oldPrice: null, items: ['Supporter Avatar Frame', '5x Line Blasters', 'Supporter Badge'], color: 'from-slate-700 to-slate-900' }
];

export const THEMES_STORE = [
  { id: 't1', themeId: 'theme_matrix', name: 'Retro 8-Bit', type: 'Animated Theme', price: '5000 Coins', color: 'bg-yellow-500/20' },
  { id: 't2', themeId: 'theme_ocean', name: 'Diamond Core', type: 'Premium Theme', price: '12000 Coins', color: 'bg-blue-400/20' },
  { id: 't3', themeId: 'theme_forest', name: 'Sakura Zen', type: 'Seasonal Theme', price: '8000 Coins', color: 'bg-pink-500/20' },
];

const COSMETICS_VAULT = [
  { id: 'cv1', name: 'Holographic Blocks', type: 'Mythic Skin', price: '20000 Coins', color: 'bg-nx-cyan/20' },
  { id: 'cv2', name: 'Dark Nebula', type: 'Legacy Background', price: '15000 Coins', color: 'bg-purple-900/40' },
  { id: 'cv3', name: 'Golden Edge', type: 'Founder Skin', price: 'Exclusive', color: 'bg-amber-500/20', locked: true },
];

const POWER_UPS_STORE = [
  { id: 'p1', name: 'Hammer Pack', desc: 'Break any block', qty: 5, price: '1000 Coins', icon: '🔨' },
  { id: 'p2', name: 'Shuffle Pack', desc: 'Reroll shapes', qty: 10, price: '1500 Coins', icon: '🎲' },
  { id: 'p3', name: 'Combo Booster', desc: 'Start at Combo x5', qty: 3, price: '2000 Coins', icon: '🔥' },
  { id: 'p4', name: 'Save Slot', desc: 'Hold an extra piece', qty: 1, price: '5000 Coins', icon: '💾' },
  { id: 'p5', name: 'Tournament Tickets', desc: 'Enter Elite weekly events', qty: 5, price: '1000 Coins', icon: '🎫' },
];

const DAILY_DEALS = [
  { id: 'd1', name: 'Flash Box', type: 'Surprise Chest', price: 'Free', isFree: true, color: 'from-emerald-500 to-teal-700' },
  { id: 'd2', name: 'Gold Rush Skin', type: 'Skin', price: '1500 Coins', oldPrice: '3000 Coins', save: '50%', color: 'from-yellow-500 to-amber-700' },
  { id: 'd3', name: '5x Hammers', type: 'Utility', price: '500 Coins', oldPrice: '1000 Coins', save: '50%', color: 'from-blue-500 to-indigo-700' }
];

export default function PremiumShop() {
  const [activeTab, setActiveTab] = useState<'featured' | 'daily' | 'season' | 'cosmetics' | 'powerups' | 'coins'>('featured');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [successItem, setSuccessItem] = useState<any>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState('11h 42m 09s');
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<any[]>([]);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);

  useEffect(() => {
    migrateStorageOnce();
  }, []);

  const tabs: {id: any, label: string, icon: any}[] = [
    { id: 'featured', label: 'Featured', icon: Star },
    { id: 'daily', label: 'Daily Deals', icon: Clock },
    { id: 'season', label: 'Season & VIP', icon: Crown },
    { id: 'cosmetics', label: 'Vault & Themes', icon: Palette },
    { id: 'powerups', label: 'Utility', icon: Zap },
    { id: 'coins', label: 'Currency', icon: Gem },
  ];

  const handlePurchase = (item: any) => {
    if (item.locked) {
        audio.playInvalid();
        return;
    }
    audio.playTap();
    setPurchaseError(null);
    setSelectedItem(item);
    setRecentlyViewed(prev => {
      const filtered = prev.filter(p => p.id !== item.id);
      return [item, ...filtered].slice(0, 5); // Keep last 5 viewed
    });
  };

  const toggleWishlist = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    audio.playTap();
    setWishlist(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]);
  };

  const confirmPurchase = () => {
    if (!selectedItem) return;

    // Block unverified real-money ($) IAP items in client-only mode
    if (typeof selectedItem.price === 'string' && selectedItem.price.trim().startsWith('$')) {
      audio.playInvalid();
      setPurchaseError(
        'Real-money billing is disabled in client-only demo mode. Use Coins/Gems earned in gameplay to unlock Utility and Vault items!'
      );
      return;
    }

    // Check if item needs coins or event tokens
    if (selectedItem?.price?.includes('Coins')) {
      const baseCost = parseInt(selectedItem.price.replace(/\D/g, ''), 10);
      const cost = getEffectiveShopPrice(baseCost);
      if (!spendCoins(cost)) {
        audio.playInvalid();
        setPurchaseError(`Insufficient balance! Need ${cost.toLocaleString()} Coins (Current: ${getCoins().toLocaleString()}).`);
        return;
      }
    } else if (selectedItem?.price?.includes('Tokens')) {
      const baseCost = parseInt(selectedItem.price.replace(/\D/g, ''), 10);
      const cost = getEffectiveShopPrice(baseCost);
      if (!spendEventTokens(cost)) {
        audio.playInvalid();
        setPurchaseError(`Insufficient Event Tokens! Need ${cost.toLocaleString()} Event Tokens (Current: ${getEventTokens().toLocaleString()}).`);
        return;
      }
    }

    // Free Daily Flash Box (once per day)
    if (selectedItem?.isFree) {
      const todayKey = `nx_free_flashbox_${new Date().toISOString().slice(0, 10)}`;
      if (localStorage.getItem(todayKey) === 'true') {
        audio.playInvalid();
        setPurchaseError('Daily Free Flash Box already claimed today! Check back tomorrow.');
        return;
      }
      localStorage.setItem(todayKey, 'true');
      addCoins(150);
      addPowerUp('hammer', 1);
    }

    // Save Theme unlocks using canonical ThemesSystem IDs
    if (selectedItem?.type?.includes('Theme')) {
        const canonicalThemeId = selectedItem.themeId || selectedItem.id;
        localStorage.setItem(`nx_theme_owned_${selectedItem.id}`, 'true');
        localStorage.setItem(`nx_theme_owned_${canonicalThemeId}`, 'true');
        localStorage.setItem('nx_active_theme', canonicalThemeId);
        window.dispatchEvent(new Event('theme_changed'));
    }
    
    // Save PowerUps via normalized EconomyManager keys
    if (selectedItem?.id === 'p1') {
        addPowerUp('hammer', selectedItem.qty);
    } else if (selectedItem?.id === 'p2') {
        addPowerUp('reroll', selectedItem.qty);
    } else if (selectedItem?.id === 'p3') {
        addPowerUp('combo_boost', selectedItem.qty);
    } else if (selectedItem?.id === 'p4') {
        addPowerUp('clone', selectedItem.qty);
    } else if (selectedItem?.id === 'd3') {
        addPowerUp('hammer', 5);
    }
    
    // Save Tickets
    if (selectedItem?.id === 'p5') {
        addTickets(selectedItem.qty);
    }

    audio.playChestOpen();
    setPurchaseError(null);
    setSelectedItem(null);
    setSuccessItem(selectedItem);
  };

  const renderFeatured = () => (
    <div className="space-y-8">
        {/* Hero Premium Offer */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#1a1a2f] to-[#0a0a0f] border border-white/10 shadow-[0_0_40px_rgba(0,0,0,0.5)] cursor-pointer group" onClick={() => handlePurchase(FEATURED_OFFERS[0])}>
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,240,255,0.15)_0%,rgba(0,0,0,0)_70%)] pointer-events-none group-hover:opacity-80 transition-opacity" />
            <div className="absolute top-0 right-0 bg-red-600 text-white text-[10px] sm:text-xs font-black px-8 py-1.5 rotate-45 translate-x-8 translate-y-4 shadow-lg uppercase tracking-widest z-10">
               {FEATURED_OFFERS[0].save} OFF
            </div>
            
            <div className="p-4 sm:p-8 relative z-10 flex flex-col md:flex-row gap-6 items-center flex-col sm:flex-row">
                <div className="w-24 h-24 sm:w-32 sm:h-32 flex-shrink-0 bg-black/40 rounded-2xl border border-white/10 flex items-center justify-center relative shadow-[0_0_20px_rgba(0,240,255,0.3)] group-hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] transition-shadow">
                    <Crown className="w-12 h-12 sm:w-16 sm:h-16 text-yellow-400" />
                    <Sparkles className="absolute top-2 right-2 w-4 h-4 sm:w-5 sm:h-5 text-fuchsia-400 animate-pulse" />
                </div>
                <div className="flex-1 text-center sm:text-left">
                    <span className="text-nx-cyan text-[10px] sm:text-xs font-bold uppercase tracking-widest bg-nx-cyan/10 px-2 py-1 rounded inline-block mb-2 border border-nx-cyan/20">
                       {FEATURED_OFFERS[0].badge}
                    </span>
                    <h2 className="text-xl sm:text-4xl font-black text-white italic tracking-wide">{FEATURED_OFFERS[0].name}</h2>
                    <div className="flex flex-wrap gap-2 mt-3 justify-center sm:justify-start">
                       <span className="bg-white/5 border border-white/10 px-2 py-1 rounded text-xs sm:text-sm text-yellow-400 font-bold flex items-center gap-1.5">
                          <Gem className="w-3 h-3 sm:w-4 sm:h-4"/> {FEATURED_OFFERS[0].coins.toLocaleString()} Coins
                       </span>
                       <span className="bg-white/5 border border-white/10 px-2 py-1 rounded text-xs sm:text-sm text-white/80 font-medium">Neon Skin</span>
                       <span className="bg-white/5 border border-white/10 px-2 py-1 rounded text-xs sm:text-sm text-white/80 font-medium whitespace-nowrap">5x Hammers</span>
                    </div>
                </div>
                <div className="flex flex-col items-center w-full sm:w-auto mt-4 sm:mt-0">
                    <button className="w-full sm:w-auto px-10 py-3 sm:py-4 bg-gradient-to-r from-nx-cyan to-blue-600 hover:from-[#00e0ff] hover:to-blue-500 text-black font-black uppercase tracking-widest text-lg sm:text-xl rounded-xl shadow-[0_0_20px_rgba(0,240,255,0.4)] hover:shadow-[0_0_30px_rgba(0,240,255,0.6)] transition-all pointer-events-none">
                       {FEATURED_OFFERS[0].price}
                    </button>
                    <span className="text-xs text-white/40 line-through mt-2">{FEATURED_OFFERS[0].oldPrice} Value</span>
                </div>
            </div>
        </div>

        {/* Secondary Bundles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {BUNDLES.map((bundle, idx) => (
                <div key={bundle.id} onClick={() => handlePurchase(bundle)} className={`relative p-5 rounded-3xl bg-gradient-to-br ${bundle.color} border border-white/10 hover:border-white/30 transition-all cursor-pointer overflow-hidden group shadow-lg`}>
                   <div className="absolute inset-0 bg-black/60 group-hover:bg-black/40 transition-colors" />
                   {idx === 0 && <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 group-hover:bg-white/10 transition-colors"></div>}
                   <div className="relative z-10 flex flex-col h-full justify-between min-h-[160px]">
                      <div>
                          <div className="flex justify-between items-start mb-2">
                             <h3 className="text-xl font-black text-white italic tracking-wide">{bundle.name}</h3>
                             <ShieldCheck className="w-6 h-6 text-emerald-400" />
                          </div>
                          <ul className="space-y-1.5 mt-4">
                             {bundle.items.map((item, i) => (
                                <li key={i} className="text-xs sm:text-sm text-white/80 flex items-center gap-2 font-medium">
                                   <Check className="w-4 h-4 text-nx-cyan opacity-70" /> {item}
                                </li>
                             ))}
                          </ul>
                      </div>
                      <div className="flex justify-between items-end mt-4">
                         <div className="flex flex-col">
                            {bundle.oldPrice && <span className="text-[10px] text-white/50 line-through mb-0.5">{bundle.oldPrice}</span>}
                            <span className="text-white font-black text-2xl">{bundle.price}</span>
                         </div>
                         <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm group-hover:bg-white/30 group-hover:scale-110 transition-all shadow-md">
                             <ShoppingCart className="w-5 h-5 text-white" />
                         </div>
                      </div>
                   </div>
                </div>
            ))}
        </div>
    </div>
  );

  const renderSeason = () => (
     <div className="space-y-8">
        {/* Battle Pass */}
        <div>
           <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl mb-4 flex items-center gap-2"><Ticket className="w-5 h-5 text-fuchsia-400"/> Seasonal Pass</h3>
           <div onClick={() => handlePurchase(BATTLE_PASS)} className="relative p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-fuchsia-900 to-purple-900 border border-fuchsia-500/30 overflow-hidden cursor-pointer group shadow-[0_0_30px_rgba(217,70,239,0.2)]">
               <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(232,121,249,0.28),transparent_65%)] opacity-60 group-hover:opacity-90 transition-opacity pointer-events-none" />
               <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
               
               <div className="relative z-10 flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
                  <div>
                      <span className="bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/30 text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full shadow-sm mb-3 inline-block">Season 1 Active</span>
                      <h2 className="text-3xl font-black text-white italic tracking-wide text-shadow-sm">{BATTLE_PASS.name}</h2>
                      <p className="text-fuchsia-200/70 text-sm mt-2 max-w-md">Unlock 50 tiers of exclusive rewards, animated skins, and premium currency.</p>
                      <div className="grid grid-cols-2 gap-2 mt-4 max-w-sm">
                         {BATTLE_PASS.benefits.map((b, i) => (
                             <div key={i} className="flex items-center gap-2 text-xs text-white/90"><Check className="w-3 h-3 text-fuchsia-400"/>{b}</div>
                         ))}
                      </div>
                  </div>
                  <div className="bg-black/50 backdrop-blur-md border border-fuchsia-500/30 p-4 rounded-2xl flex flex-col items-center w-full md:w-auto shadow-xl">
                      <span className="text-white font-black text-3xl mb-2">{BATTLE_PASS.price}</span>
                      <button className="w-full px-8 py-3 bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold uppercase tracking-widest rounded-xl transition-colors shadow-[0_0_15px_rgba(217,70,239,0.4)] pointer-events-none">Get Pass</button>
                  </div>
               </div>
           </div>
        </div>

        {/* VIP Membership */}
        <div>
           <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl mb-4 flex items-center gap-2"><Crown className="w-5 h-5 text-yellow-400"/> VIP Club</h3>
           <div onClick={() => handlePurchase(VIP_MEMBERSHIP)} className="relative p-6 rounded-3xl bg-gradient-to-br from-yellow-700 to-amber-900 border border-yellow-500/30 cursor-pointer group overflow-hidden">
               <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors" />
               <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                   <div className="flex items-center gap-4">
                       <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-amber-600 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(250,204,21,0.5)]">
                           <Crown className="w-8 h-8 text-black" />
                       </div>
                       <div>
                           <h3 className="text-2xl font-black text-white italic tracking-wide">{VIP_MEMBERSHIP.name}</h3>
                           <p className="text-yellow-200/70 text-sm">The ultimate supporter tier.</p>
                       </div>
                   </div>
                   <div className="flex flex-wrap md:flex-col gap-2 justify-center">
                        {VIP_MEMBERSHIP.benefits.slice(0, 3).map((b,i) => <span key={i} className="text-xs font-bold text-white/90 bg-white/5 border border-white/10 px-3 py-1 rounded-full">{b}</span>)}
                        <span className="text-xs font-bold text-yellow-400 text-center">+ {VIP_MEMBERSHIP.benefits.length - 3} more</span>
                   </div>
                   <div className="w-full md:w-auto text-center md:text-right">
                       <div className="text-white font-black text-2xl">{VIP_MEMBERSHIP.price}</div>
                       <div className="text-xs text-white/50 uppercase tracking-widest mt-1">Auto-renews</div>
                   </div>
               </div>
           </div>
        </div>
        
        {/* Event Shop */}
        <div>
            <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl mb-4 flex items-center gap-2"><Award className="w-5 h-5 text-nx-cyan"/> Event Shop</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
               {EVENT_SHOP.map(item => (
                  <div key={item.id} onClick={() => handlePurchase(item)} className={`bg-[#0a0a0f] border border-white/5 rounded-2xl overflow-hidden hover:border-nx-cyan/50 transition-colors cursor-pointer group relative`}>
                     <div className={`h-24 ${item.color} flex items-center justify-center relative overflow-hidden backdrop-blur-md`}>
                        <Award className="w-10 h-10 text-white/50 group-hover:scale-110 group-hover:text-white transition-all shadow-sm" />
                        <div className="absolute bottom-2 left-2 bg-black/60 px-2 py-0.5 rounded text-[10px] font-bold text-white/80 uppercase tracking-widest backdrop-blur-sm">{item.type}</div>
                     </div>
                     <div className="p-3 bg-black flex justify-between items-center border-t border-white/5">
                        <div className="flex-1">
                          <div className="text-sm font-bold text-white mb-1 truncate">{item.name}</div>
                          <div className="text-xs text-nx-cyan font-bold flex items-center gap-1.5"><Star className="w-3 h-3"/> {item.price}</div>
                        </div>
                     </div>
                  </div>
               ))}
            </div>
        </div>
     </div>
  );

  const renderCosmetics = () => (
     <div className="space-y-8">
        <div>
           <div className="flex items-center justify-between mb-4">
               <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl flex items-center gap-2"><Palette className="w-5 h-5 text-fuchsia-400"/> Themes Store</h3>
           </div>
           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {THEMES_STORE.map(theme => (
                  <div key={theme.id} onClick={() => handlePurchase(theme)} className="bg-[#0a0a0f] border border-white/10 rounded-2xl overflow-hidden hover:border-fuchsia-500/50 transition-all cursor-pointer group drop-shadow-lg">
                      <div className={`h-32 ${theme.color} relative overflow-hidden flex items-center justify-center group-hover:brightness-110 transition-all`}>
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent z-10" />
                          <Palette className="w-12 h-12 text-white/30 group-hover:scale-110 group-hover:text-white/50 transition-all z-0" />
                          <div className="absolute bottom-3 left-3 z-20">
                             <div className="bg-black/60 text-white text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded border border-white/10 mb-1 inline-block">{theme.type}</div>
                             <h4 className="text-lg font-black text-white drop-shadow-md">{theme.name}</h4>
                          </div>
                      </div>
                      <div className="bg-black p-3 px-4 flex justify-between items-center">
                          <span className="text-yellow-400 font-bold text-sm flex items-center gap-1.5"><Gem className="w-4 h-4"/> {theme.price}</span>
                          <button 
                             onClick={(e) => toggleWishlist(e, theme.id)}
                             className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                          >
                             <Heart className={`w-4 h-4 ${wishlist.includes(theme.id) ? 'fill-red-500 text-red-500' : 'text-white/50'}`} />
                          </button>
                      </div>
                  </div>
              ))}
           </div>
        </div>

        <div>
           <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl mb-4 flex items-center gap-2"><Lock className="w-5 h-5 text-gray-400"/> The Vault <span className="text-[10px] sm:text-xs font-sans normal-case font-normal text-white/50 ml-2">(Ultra Rare & Prestige)</span></h3>
           <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 opacity-90">
              {COSMETICS_VAULT.map(item => (
                 <div key={item.id} onClick={() => handlePurchase(item)} className="bg-[#0a0a0f] border border-white/5 rounded-2xl overflow-hidden hover:border-white/20 transition-colors cursor-pointer group relative">
                    {item.locked && (
                        <div className="absolute inset-0 bg-black/60 z-30 flex flex-col items-center justify-center backdrop-blur-sm">
                            <Lock className="w-8 h-8 text-white/40 mb-2" />
                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/40">Vault Closed</span>
                        </div>
                    )}
                    <div className={`h-24 sm:h-32 ${item.color} flex items-center justify-center relative overflow-hidden grayscale-[0.2]`}>
                       <Sparkles className="w-10 h-10 text-white/40 group-hover:scale-110 group-hover:text-white/60 transition-all shadow-sm" />
                       <div className="absolute bottom-2 left-2 bg-black/80 px-2 py-0.5 rounded text-[9px] sm:text-[10px] font-bold text-white/70 uppercase tracking-widest border border-white/10">{item.type}</div>
                    </div>
                    <div className="p-3 bg-black flex justify-between items-center border-t border-white/5">
                       <div className="flex-1 min-w-0 pr-2">
                         <div className="text-xs sm:text-sm font-bold text-white/90 mb-0.5 truncate">{item.name}</div>
                         <div className="text-[10px] sm:text-xs text-yellow-500/80 font-bold flex items-center gap-1"><Gem className="w-3 h-3"/> {item.price}</div>
                       </div>
                    </div>
                 </div>
              ))}
           </div>
        </div>
     </div>
  );

  const renderPowerUps = () => (
      <div className="space-y-6">
          <div className="bg-blue-900/20 border border-blue-500/20 rounded-2xl p-4 flex gap-4 items-center">
             <div className="w-12 h-12 bg-blue-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                 <Info className="w-6 h-6 text-blue-400" />
             </div>
             <div>
                <h3 className="text-sm font-bold text-white">Utility Items</h3>
                <p className="text-xs text-white/60 mt-1">Power-ups are optional tools to help break high scores. They are never required to play or win.</p>
             </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {POWER_UPS_STORE.map(pow => (
                  <div key={pow.id} onClick={() => handlePurchase(pow)} className="bg-[#0a0a0f] border border-white/10 rounded-2xl p-5 hover:border-nx-cyan/50 transition-colors cursor-pointer group flex flex-col h-full shadow-lg">
                      <div className="text-4xl mb-4 group-hover:scale-110 transition-transform origin-left">{pow.icon}</div>
                      <h4 className="text-lg font-black text-white tracking-wide">{pow.name}</h4>
                      <p className="text-xs text-white/50 mt-1 mb-4 flex-1">{pow.desc}</p>
                      <div className="flex items-center justify-between pt-4 border-t border-white/10 mt-auto">
                          <span className="text-xs font-bold text-white/80 bg-white/10 px-2 py-1 rounded">Qty: {pow.qty}</span>
                          <span className="text-sm font-bold text-yellow-400 flex items-center gap-1"><Gem className="w-4 h-4"/> {pow.price}</span>
                      </div>
                  </div>
              ))}
          </div>
      </div>
  );

  const renderCoins = () => (
    <div className="space-y-6">
        <h3 className="text-white font-black italic tracking-wide text-lg sm:text-xl">Top Up Balance</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">
          {COIN_PACKS.map((pack) => (
             <div key={pack.id} onClick={() => handlePurchase(pack)} className="relative bg-[#0a0a0f] border border-white/5 p-4 sm:p-5 rounded-3xl flex flex-col items-center hover:bg-white/5 transition-colors cursor-pointer group hover:border-white/20 shadow-lg">
                {pack.badge && (
                   <div className="absolute -top-3 bg-gradient-to-r from-yellow-500 to-orange-500 text-black text-[10px] font-black px-3 py-1 rounded-full shadow-[0_0_15px_rgba(250,204,21,0.5)] uppercase tracking-wider z-10 whitespace-nowrap">
                     {pack.badge}
                   </div>
                )}
                <div className="h-16 flex items-center justify-center mb-2">
                   <Gem className={`w-10 h-10 sm:w-12 sm:h-12 transition-transform group-hover:scale-110 ${pack.bonus > 20 ? 'text-fuchsia-400 drop-shadow-[0_0_10px_rgba(217,70,239,0.5)]' : 'text-nx-cyan drop-shadow-[0_0_10px_rgba(0,240,255,0.4)]'}`} />
                </div>
                <h3 className="text-white font-black text-lg sm:text-xl tracking-wide">{pack.coins.toLocaleString()}</h3>
                {pack.bonus > 0 ? (
                   <span className="text-nx-green text-[10px] sm:text-xs font-bold bg-nx-green/10 px-2 py-0.5 rounded mt-1 border border-nx-green/20">+{pack.bonus}% BONUS</span>
                ) : (
                   <span className="text-transparent text-[10px] sm:text-xs px-2 py-0.5 mt-1 select-none border border-transparent">-</span>
                )}
                <div className="w-full h-px bg-white/10 my-3 sm:my-4" />
                <span className="text-white/80 font-mono text-sm sm:text-base bg-white/5 px-2 sm:px-4 py-1.5 rounded-lg border border-white/5 w-full text-center group-hover:bg-white/20 transition-colors uppercase tracking-widest font-bold">{pack.price}</span>
             </div>
          ))}
        </div>
    </div>
  );

  const renderDaily = () => (
    <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-black/40 p-4 sm:p-5 border border-white/10 rounded-3xl gap-4 shadow-lg">
           <div className="flex items-center gap-3">
              <Clock className="w-6 h-6 sm:w-8 sm:h-8 text-nx-cyan animate-pulse" />
              <div>
                 <h3 className="text-white font-bold tracking-wide uppercase text-sm sm:text-base">Store Refresh</h3>
                 <p className="text-[10px] sm:text-xs text-white/50">Exclusive deals update every 24 hours.</p>
              </div>
           </div>
           <div className="text-lg sm:text-2xl font-mono text-nx-cyan font-bold tracking-widest bg-nx-cyan/10 px-4 py-1.5 rounded-xl border border-nx-cyan/20 text-center shadow-[0_0_15px_rgba(0,240,255,0.2)]">
              {timeLeft}
           </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DAILY_DEALS.map(deal => (
               <div key={deal.id} onClick={() => handlePurchase(deal)} className={`relative rounded-3xl overflow-hidden bg-gradient-to-br transition-all hover:-translate-y-1 cursor-pointer ${deal.color} border border-white/20 shadow-lg group`}>
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors pointer-events-none" />
                  <div className="p-5 sm:p-6 relative z-10 h-full flex flex-col justify-between min-h-[160px] sm:min-h-[180px]">
                     <div>
                         <div className="flex justify-between items-start">
                            <span className="bg-black/60 text-white text-[10px] sm:text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded border border-white/10 backdrop-blur-sm shadow-sm">{deal.type}</span>
                            {deal.save && <span className="bg-red-500 text-white text-[10px] sm:text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded shadow-sm">{deal.save} OFF</span>}
                         </div>
                         <h3 className="text-xl sm:text-2xl font-black text-white italic tracking-wide mt-4 drop-shadow-md">{deal.name}</h3>
                     </div>
                     <div className="flex items-center justify-between mt-6">
                         <div className="flex flex-col">
                             {deal.oldPrice && <span className="text-[10px] sm:text-xs text-white/60 line-through mb-0.5">{deal.oldPrice}</span>}
                             <span className="text-lg sm:text-xl font-black text-white drop-shadow-sm">{deal.price}</span>
                         </div>
                         <div className="w-10 h-10 sm:w-12 sm:h-12 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm group-hover:bg-white/30 transition-colors shadow-sm">
                             {deal.isFree ? <Gift className="w-5 h-5 sm:w-6 sm:h-6 text-white"/> : <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-white" />}
                         </div>
                     </div>
                  </div>
               </div>
            ))}
        </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full w-full relative sm:py-2">
      {/* --- Safe Navigation Tabs --- */}
      <div className="px-4 pt-2 pb-4 overflow-x-auto thin-scrollbar sticky top-0 z-20 bg-black/70 backdrop-blur-xl border-b border-white/10 shadow-lg">
         <div className="flex gap-2 sm:gap-3 min-w-max">
            {tabs.map((tab) => (
                <button 
                  key={tab.id}
                  onClick={() => { audio.playTap(); setActiveTab(tab.id as any); }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs sm:text-sm uppercase tracking-wider transition-all border ${activeTab === tab.id ? 'bg-white/15 border-white/30 text-white shadow-inner bg-gradient-to-b from-white/10 to-transparent' : 'bg-black/40 border-white/5 text-white/50 hover:text-white hover:bg-white/10'}`}
                >
                  <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-nx-cyan drop-shadow-[0_0_5px_rgba(0,240,255,0.8)]' : ''}`} />
                  {tab.label}
                </button>
            ))}
         </div>
      </div>

      {/* --- Main Scrolling Content --- */}
      <div className="flex-1 w-full p-4 sm:p-6 pb-20">
         <AnimatePresence mode="wait">
            <motion.div 
               key={activeTab}
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               exit={{ opacity: 0, y: -10 }}
               transition={{ duration: 0.2 }}
            >
               {activeTab === 'featured' && renderFeatured()}
               {activeTab === 'season' && renderSeason()}
               {activeTab === 'coins' && renderCoins()}
               {activeTab === 'cosmetics' && renderCosmetics()}
               {activeTab === 'powerups' && renderPowerUps()}
               {activeTab === 'daily' && renderDaily()}
            </motion.div>
         </AnimatePresence>

         {/* Recently Viewed Feature */}
         {recentlyViewed.length > 0 && (
           <div className="mt-12 mb-2">
              <h3 className="text-white/50 font-bold tracking-widest text-xs uppercase mb-4 ml-1">Recently Viewed</h3>
              <div className="flex gap-3 overflow-x-auto thin-scrollbar pb-2">
                 {recentlyViewed.map((item, idx) => (
                    <div key={idx} onClick={() => handlePurchase(item)} className="min-w-[120px] bg-black/40 border border-white/5 rounded-2xl p-3 flex flex-col items-center gap-2 cursor-pointer hover:bg-white/10 transition-colors flex-shrink-0 group">
                       <span className="text-white text-xs font-bold text-center truncate w-full group-hover:text-nx-cyan transition-colors">{item.name}</span>
                       <span className="text-white/60 text-[10px] font-mono">{item.price}</span>
                    </div>
                 ))}
              </div>
           </div>
         )}

         {/* Trust Elements Engine */}
         <div className="mt-16 flex flex-col items-center justify-center p-8 border border-white/5 bg-gradient-to-b from-black/20 to-black/60 rounded-3xl mx-auto max-w-2xl shadow-xl">
            <div className="flex gap-8 mb-6 opacity-80">
               <div className="flex flex-col items-center gap-2"><ShieldCheck className="w-6 h-6 text-nx-green drop-shadow-[0_0_10px_rgba(16,185,129,0.5)]" /><span className="text-[9px] uppercase tracking-widest text-white/60 font-bold">Secure Data</span></div>
               <div className="flex flex-col items-center gap-2"><CreditCard className="w-6 h-6 text-blue-400 drop-shadow-[0_0_10px_rgba(96,165,250,0.5)]" /><span className="text-[9px] uppercase tracking-widest text-white/60 font-bold">Verified Pay</span></div>
               <div className="flex flex-col items-center gap-2"><Info className="w-6 h-6 text-nx-cyan drop-shadow-[0_0_10px_rgba(0,240,255,0.5)]" /><span className="text-[9px] uppercase tracking-widest text-white/60 font-bold">Fair Pricing</span></div>
            </div>
            <p className="text-xs text-center text-white/40 max-w-[320px] leading-relaxed">
              In-game Coin, Gem, and Event Token unlocks are saved locally in your browser. Real-money ($) bundles are shown as non-billable demo previews.
            </p>
            <button
              className="text-nx-cyan text-[10px] sm:text-xs font-bold tracking-widest uppercase mt-6 hover:text-white transition-all hover:bg-nx-cyan/10 border border-nx-cyan/30 px-6 py-2 rounded-full shadow-sm"
              onClick={() => {
                audio.playTap();
                migrateStorageOnce();
                setRestoreNotice('Local purchases, themes, and inventory verified from device storage.');
              }}
            >
              Restore Purchases
            </button>
            {restoreNotice && (
              <p role="status" className="mt-3 text-[11px] font-bold text-emerald-400 text-center">
                {restoreNotice}
              </p>
            )}
         </div>
      </div>

      {/* --- Purchase Confirmation Modal --- */}
      <AnimatePresence>
        {selectedItem && (
           <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
           >
              <motion.div 
                 initial={{ scale: 0.95, y: 15, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} exit={{ scale: 0.95, y: 10, opacity: 0 }} transition={{ type: "spring", damping: 25 }}
                 className="bg-[#0f0f13] border border-white/10 max-w-sm w-full rounded-3xl overflow-hidden shadow-[0_0_80px_rgba(0,0,0,0.9)]"
              >
                  <div className="p-6 text-center border-b border-white/10 relative bg-gradient-to-b from-white/5 to-transparent">
                    <button className="absolute top-4 right-4 text-white/50 hover:text-white bg-black/50 rounded-full p-1.5 transition-colors hover:bg-white/10" onClick={() => { audio.playTap(); setSelectedItem(null); setPurchaseError(null); }}>
                       <X className="w-5 h-5" />
                    </button>
                    <div className="w-20 h-20 bg-black/40 rounded-full flex items-center justify-center mx-auto mb-4 border border-white/10 shadow-inner">
                        <ShoppingCart className="w-10 h-10 text-nx-cyan drop-shadow-[0_0_15px_rgba(0,240,255,0.6)]" />
                    </div>
                    <h2 className="text-2xl font-black text-white uppercase tracking-wide px-4">{selectedItem.name}</h2>
                    <div className="flex items-center justify-center gap-2 mt-2">
                      <p className="text-nx-cyan font-mono font-bold text-xl">{selectedItem.price}</p>
                      {typeof selectedItem.price === 'string' && selectedItem.price.trim().startsWith('$') && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-mono uppercase tracking-widest">
                          Demo Preview
                        </span>
                      )}
                    </div>
                 </div>
                 <div className="p-6 bg-black/60 space-y-6">
                     {/* Details List */}
                     <div className="space-y-3">
                        <div className="flex items-center gap-4 text-sm text-white/90 font-medium bg-white/5 p-3 rounded-xl border border-white/5 shadow-sm"><Check className="w-5 h-5 text-nx-green"/> Exact item granted instantly</div>
                        <div className="flex items-center gap-4 text-sm text-white/90 font-medium bg-white/5 p-3 rounded-xl border border-white/5 shadow-sm"><Shield className="w-5 h-5 text-nx-green"/> Validated Local Balance</div>
                        <div className="flex items-center gap-4 text-sm text-white/90 font-medium bg-white/5 p-3 rounded-xl border border-white/5 shadow-sm"><Crown className="w-5 h-5 text-yellow-400"/> Saved to Local Profile</div>
                     </div>

                     {purchaseError && (
                       <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-bold text-center leading-relaxed">
                         {purchaseError}
                       </div>
                     )}
                     
                     <button onClick={confirmPurchase} className="relative w-full py-4 bg-gradient-to-r from-nx-cyan to-blue-600 hover:from-[#00e0ff] hover:to-blue-500 text-black font-black uppercase tracking-widest text-lg rounded-2xl transition-all shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.6)] overflow-hidden group">
                        <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]" />
                        {typeof selectedItem.price === 'string' && selectedItem.price.trim().startsWith('$')
                          ? 'Preview Only (Demo Mode)'
                          : 'Confirm Purchase'}
                     </button>
                     <p className="text-center text-[10px] text-white/30 font-medium uppercase tracking-widest">Client-Side Economy • No Real-Money Billing</p>
                 </div>
              </motion.div>
           </motion.div>
        )}
      </AnimatePresence>

      {/* --- Success Modal --- */}
      <AnimatePresence>
        {successItem && (
           <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-xl p-4"
           >
              <motion.div 
                 initial={{ scale: 0.8, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ type: "spring", damping: 15 }}
                 className="flex flex-col items-center text-center relative max-w-sm w-full"
              >
                 <motion.div 
                    animate={{ rotate: 360 }} transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
                    className="absolute inset-[0px] bg-[conic-gradient(from_0deg,transparent,rgba(0,240,255,0.4),transparent)] rounded-full blur-[40px] -z-10 pointer-events-none scale-150"
                 />
                 <div className="w-28 h-28 sm:w-32 sm:h-32 bg-gradient-to-br from-nx-cyan to-blue-600 rounded-full flex items-center justify-center shadow-[0_0_60px_rgba(0,240,255,0.8)] mb-8 ring-8 ring-white/10 relative overflow-hidden">
                     <div className="absolute inset-0 bg-white/20 animate-pulse pointer-events-none" />
                     <Check className="w-14 h-14 sm:w-16 sm:h-16 text-white drop-shadow-xl relative z-10" />
                 </div>
                 <h2 className="text-4xl sm:text-5xl font-black text-white italic tracking-widest drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] mb-2">SUCCESS!</h2>
                 <p className="text-nx-cyan mt-4 text-xl font-bold bg-nx-cyan/10 px-6 py-2 rounded-2xl border border-nx-cyan/20 shadow-lg">
                    "{successItem.name}" Acquired
                 </p>
                 
                 <button onClick={() => { audio.playTap(); setSuccessItem(null); }} className="mt-12 w-full py-4 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black uppercase tracking-widest text-base rounded-2xl transition-all shadow-xl hover:shadow-white/10 backdrop-blur-md">
                    Return to Store
                 </button>
              </motion.div>
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
