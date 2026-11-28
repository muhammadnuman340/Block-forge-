import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Flame, Clock, CalendarDays, Gift, Zap, 
  Trophy, Star, Coins, ArrowRight, Lock, Shield, 
  Snowflake, Sun, Timer, AlertCircle, ChevronRight,
  Package, Crown, Award, Target, LayoutDashboard
} from 'lucide-react';
import { audio } from './AudioEngine';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type EventType = 'flash' | 'weekend' | 'seasonal' | 'competitive' | 'collection';
type EventState = 'active' | 'upcoming' | 'ended';

interface EventReward {
  type: 'coins' | 'badge' | 'skin' | 'shards' | 'chests';
  amount: number;
  name?: string;
  icon?: any;
}

interface GameEvent {
  id: string;
  title: string;
  description: string;
  type: EventType;
  state: EventState;
  startTime: number;
  endTime: number;
  imageColor: string;
  rewards: EventReward[];
  progress?: number;
  target?: number;
  participationCount?: number;
  featuredIcon: any;
  isParticipating?: boolean;
}

const NEXT_WEEK = Date.now() + 7 * 24 * 60 * 60 * 1000;
const TOMORROW = Date.now() + 24 * 60 * 60 * 1000;
const IN_DHOURS = Date.now() + 4 * 60 * 60 * 1000;

const INITIAL_EVENTS: GameEvent[] = [
  {
    id: 'e1',
    title: 'Neon Nights Festival',
    description: 'A 2-week celebration of arcade classics. Collect neon tokens to unlock retro synthwave themes and exclusive avatars. Daily global leaderboards active!',
    type: 'seasonal',
    state: 'active',
    startTime: Date.now() - 3 * 24 * 60 * 60 * 1000,
    endTime: NEXT_WEEK,
    imageColor: '',
    rewards: [
      { type: 'skin', amount: 1, name: 'Cyber Grid' },
      { type: 'coins', amount: 15000 },
      { type: 'badge', amount: 1, name: 'Neon Legend' }
    ],
    progress: 2450,
    target: 5000,
    participationCount: 1450230,
    featuredIcon: Star,
    isParticipating: true
  },
  {
    id: 'e2',
    title: 'Double Coins Rush',
    description: 'All base score coin conversions are doubled for the next 4 hours! Take advantage of the boost right now.',
    type: 'flash',
    state: 'active',
    startTime: Date.now() - 1 * 60 * 60 * 1000,
    endTime: IN_DHOURS,
    imageColor: '',
    rewards: [
      { type: 'coins', amount: 0, name: '2X Base Coins' }
    ],
    participationCount: 542000,
    featuredIcon: Zap,
    isParticipating: false
  },
  {
    id: 'e3',
    title: 'Titan Grid Survival',
    description: 'Survive in an expanded 12x12 grid with dropping obstacles. Last the longest to win weekend exclusivity rewards.',
    type: 'weekend',
    state: 'upcoming',
    startTime: TOMORROW,
    endTime: TOMORROW + 2 * 24 * 60 * 60 * 1000,
    imageColor: '',
    rewards: [
      { type: 'chests', amount: 5, name: 'Titan Chests' },
      { type: 'shards', amount: 250 }
    ],
    featuredIcon: Shield
  },
  {
    id: 'e4',
    title: 'Global Combos Marathon',
    description: 'Community Event: Reach 10 Million total combos as a community to unlock a free legendary theme for everyone.',
    type: 'collection',
    state: 'active',
    startTime: Date.now() - 5 * 24 * 60 * 60 * 1000,
    endTime: TOMORROW,
    imageColor: '',
    rewards: [
      { type: 'skin', amount: 1, name: 'Community Spark' }
    ],
    progress: 8400000,
    target: 10000000,
    participationCount: 3105000,
    featuredIcon: Target,
    isParticipating: true
  }
];

function formatTimeLeft(endTime: number) {
  const diff = endTime - Date.now();
  if (diff <= 0) return 'Ended';
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / 1000 / 60) % 60);

  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

function getEventBadge(type: EventType) {
  switch(type) {
    case 'flash': return { text: 'FLASH', color: 'bg-accent', icon: Zap };
    case 'weekend': return { text: 'WEEKEND', color: 'bg-success', icon: CalendarDays };
    case 'seasonal': return { text: 'FESTIVAL', color: 'bg-ink', icon: Sparkles };
    case 'competitive': return { text: 'COMPETITIVE', color: 'bg-danger', icon: Trophy };
    case 'collection': return { text: 'COMMUNITY', color: 'bg-ink', icon: Users };
    default: return { text: 'EVENT', color: 'bg-ink', icon: Flame };
  }
}

// Additional specific icons
const Sparkles = (props: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>;
const Users = (props: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;


const EVENT_ICON_MAP: Record<string, any> = Object.fromEntries(
  INITIAL_EVENTS.map((e) => [e.id, e.featuredIcon])
);

export function rehydrateEvents(raw: string | null): GameEvent[] {
  if (!raw) return INITIAL_EVENTS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_EVENTS;
    const savedById = new Map<string, any>();
    for (const item of parsed) {
      if (item && typeof item.id === 'string') {
        savedById.set(item.id, item);
      }
    }
    return INITIAL_EVENTS.map((base) => {
      const saved = savedById.get(base.id);
      if (!saved) return base;
      return {
        ...base,
        isParticipating: typeof saved.isParticipating === 'boolean' ? saved.isParticipating : base.isParticipating,
        progress: typeof saved.progress === 'number' && Number.isFinite(saved.progress) ? saved.progress : base.progress,
        featuredIcon: EVENT_ICON_MAP[base.id] || Flame,
      };
    });
  } catch {
    return INITIAL_EVENTS;
  }
}

export default function EventsSystem() {
  const [activeTab, setActiveTab] = useState<'active' | 'upcoming'>('active');
  const [events, setEvents] = useState<GameEvent[]>(() =>
    rehydrateEvents(localStorage.getItem('nx_events_data'))
  );

  useEffect(() => {
    try {
      const serializable = events.map(({ featuredIcon, ...rest }) => rest);
      localStorage.setItem('nx_events_data', JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors
    }
  }, [events]);

  const displayedEvents = events.filter(e => e.state === activeTab);
  
  const handleParticipate = (id: string) => {
      audio.playTap();
      setEvents(events.map(e => e.id === id ? { ...e, isParticipating: true } : e));
  };

  return (
    <div className="flex flex-col h-full w-full bg-surface text-ink">
      {/* Header */}
      <div className="px-4 py-4 border-b border-line shrink-0 flex flex-col gap-4 relative overflow-hidden bg-surface">
         <div className="absolute top-0 right-0 w-64 h-64 bg-accent-soft hidden rounded-full pointer-events-none translate-x-1/2 -translate-y-1/2" />
         
         <div className="flex justify-between items-start z-10">
             <div>
                <h1 className="text-2xl font-black flex items-center gap-2">
                    <Flame className="w-6 h-6 text-ink" />
                    Live Events
                </h1>
                <p className="text-xs text-ink-muted mt-1">Limited-time challenges & festivals.</p>
             </div>
         </div>

         {/* Tabs */}
         <div className="flex bg-surface-soft p-1 rounded-xl w-full border border-line relative z-10">
             {[
               { id: 'active', label: 'Active Events' },
               { id: 'upcoming', label: 'Upcoming' },
             ].map(tab => (
                 <button 
                    key={tab.id}
                    onClick={() => { audio.playMenuHover(); setActiveTab(tab.id as any); }}
                    className={cn(
                        "flex-1 flex items-center justify-center py-2 text-xs font-bold rounded-lg transition-all",
                        activeTab === tab.id 
                            ? "bg-surface-soft text-ink border border-line" 
                            : "text-ink-muted hover:text-ink hover:bg-surface-soft border border-transparent"
                    )}
                 >
                     {tab.label}
                 </button>
             ))}
         </div>
      </div>

      {/* Event List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 pb-24 relative">
          <AnimatePresence mode="popLayout">
              {displayedEvents.map((evt, idx) => {
                  const badge = getEventBadge(evt.type);
                  const BadgeIcon = badge.icon;
                  const FeaturedIcon = typeof evt.featuredIcon === 'function' || (evt.featuredIcon && typeof evt.featuredIcon === 'object' && '$$typeof' in evt.featuredIcon) ? evt.featuredIcon : Flame;
                  const isEndingSoon = evt.state === 'active' && (evt.endTime - Date.now() < 24 * 60 * 60 * 1000);
                  
                  return (
                      <motion.div
                          key={evt.id}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ delay: idx * 0.05 }}
                          className="relative flex flex-col rounded-2xl border border-line bg-surface overflow-hidden group"
                      >
                          {/* Banner Image Area */}
                          <div className={cn("h-32 w-full relative overflow-hidden p-4 flex flex-col justify-between", evt.imageColor)}>
                              <div className="absolute inset-0 bg-surface-soft" />
                              <div className="absolute inset-0 [background-size:12px_12px] opacity-25" />
                              
                              <div className="absolute right-[-10%] top-[-20%] opacity-20 transform -rotate-12 group-hover:rotate-0 transition-transform duration-700">
                                  <FeaturedIcon className="w-48 h-48" />
                              </div>

                              <div className="relative z-10 flex justify-between items-start">
                                  {/* Type Badge */}
                                  <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border", badge.color, "border-line-strong text-ink")}>
                                      <BadgeIcon className="w-3 h-3" />
                                      {badge.text}
                                  </div>
                                  
                                  {/* Timer */}
                                  <div className={cn(
                                      "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border",
                                      isEndingSoon ? "bg-danger border-danger text-white" : "bg-surface border-line-strong text-ink"
                                  )}>
                                      <Timer className="w-3.5 h-3.5" />
                                      {evt.state === 'upcoming' ? 'Starts ' : 'Ends '}
                                      {formatTimeLeft(evt.state === 'upcoming' ? evt.startTime : evt.endTime)}
                                  </div>
                              </div>
                              
                              <div className="relative z-10">
                                  <h2 className="text-xl sm:text-2xl font-black text-ink">
                                      {evt.title}
                                  </h2>
                              </div>
                          </div>

                          {/* Event Content Area */}
                          <div className="p-4 flex flex-col gap-4">
                              <p className="text-xs sm:text-sm text-ink leading-relaxed font-medium">
                                  {evt.description}
                              </p>

                              {/* Progress for community / collection events */}
                              {evt.progress !== undefined && evt.target && (
                                  <div className="space-y-1.5 p-3 rounded-xl bg-surface-soft border border-line">
                                      <div className="flex justify-between items-end">
                                          <span className="text-[11px] font-bold text-ink-muted flex items-center gap-1">
                                              <Target className="w-3.5 h-3.5" /> Objective Progress
                                          </span>
                                          <span className="text-xs font-black text-ink">
                                              {evt.progress.toLocaleString()} <span className="text-[11px] text-ink-muted">/ {evt.target.toLocaleString()}</span>
                                          </span>
                                      </div>
                                      <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-line relative">
                                          <div className="absolute inset-0 bg-surface-soft" />
                                          <div 
                                              className="h-full bg-ink relative overflow-hidden"
                                              style={{ width: `${Math.min(100, (evt.progress / evt.target) * 100)}%` }}
                                          >
                                              <div className="absolute inset-0 bg-surface-soft w-1/2 -skew-x-12 -translate-x-full animate-[slide_2s_infinite]" />
                                          </div>
                                      </div>
                                  </div>
                              )}

                              {/* Participation / Rewards Row */}
                              <div className="flex items-center justify-between mt-2">
                                  <div className="flex flex-col gap-1.5">
                                      <span className="text-[11px] font-bold text-ink-muted">Event Rewards</span>
                                      <div className="flex items-center gap-2">
                                          {evt.rewards.map((rw, i) => (
                                              <div key={i} className="flex items-center gap-1.5 px-2 py-1 bg-surface-soft rounded border border-line" title={rw.name || `${rw.amount} ${rw.type}`}>
                                                  {rw.type === 'coins' && <Coins className="w-3.5 h-3.5 text-ink" />}
                                                  {rw.type === 'shards' && <div className="w-3.5 h-3.5 bg-ink rounded-sm rotate-45 scale-75" />}
                                                  {rw.type === 'chests' && <Package className="w-3.5 h-3.5 text-ink" />}
                                                  {rw.type === 'skin' && <LayoutDashboard className="w-3.5 h-3.5 text-ink" />}
                                                  {rw.type === 'badge' && <Shield className="w-3.5 h-3.5 text-success" />}
                                                  {rw.amount > 0 && <span className="text-[11px] font-bold text-ink">{rw.amount}</span>}
                                                  {rw.amount === 0 && rw.name && <span className="text-[11px] font-bold text-ink">{rw.name}</span>}
                                              </div>
                                          ))}
                                      </div>
                                  </div>
                                  
                                  <div className="flex flex-col items-end gap-2">
                                      {evt.participationCount && (
                                          <span className="text-[11px] text-ink-muted font-medium tracking-wide">
                                              {evt.participationCount.toLocaleString()} Playing
                                          </span>
                                      )}
                                      
                                      {evt.state === 'active' && evt.isParticipating && (
                                          <button className="px-5 py-2 bg-surface-soft text-ink text-xs font-black rounded-lg border border-line flex items-center gap-2 pointer-events-none opacity-80">
                                              <CheckCircle2 className="w-4 h-4 text-ink" /> Joined
                                          </button>
                                      )}
                                      {evt.state === 'active' && !evt.isParticipating && (
                                          <button 
                                              onClick={() => handleParticipate(evt.id)}
                                              className="px-5 py-2 bg-ink hover:bg-ink text-white text-xs font-black rounded-lg transition-all flex items-center gap-2 transform active:scale-95 hover:text-ink hover:text-white"
                                          >
                                              Join Event <ArrowRight className="w-4 h-4" />
                                          </button>
                                      )}
                                      {evt.state === 'upcoming' && (
                                          <button className="px-5 py-2 bg-surface-soft text-ink-muted text-xs font-black rounded-lg border border-line flex items-center gap-2 pointer-events-none">
                                              <Clock className="w-4 h-4" /> Waiting
                                          </button>
                                      )}
                                  </div>
                              </div>
                          </div>
                      </motion.div>
                  );
              })}
              
              {displayedEvents.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 text-center opacity-50">
                      <CalendarDays className="w-16 h-16 mb-4 text-ink-muted" />
                      <h3 className="text-xl font-bold">No Events Found</h3>
                      <p className="text-sm mt-2 max-w-xs mx-auto">Check back later for new limited-time festivals and challenges.</p>
                  </div>
              )}
          </AnimatePresence>
      </div>
    </div>
  );
}

// Needed icon component
const CheckCircle2 = (props: any) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>;
