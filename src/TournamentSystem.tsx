import React, { useState } from 'react';
import { PracticeNotice } from './PracticeNotice';
import { motion } from 'motion/react';
import { 
  Trophy, Clock, Gift, Users, Ticket, Play, Medal, ShieldAlert,
  Flame, Crown, ChevronRight, CheckCircle2, LocateFixed
} from 'lucide-react';
import { audio } from './AudioEngine';
import { getTickets, spendTickets } from './EconomyManager';

interface TournamentProps {
    onPlayGame?: (size: number, mode?: string) => void;
}

export default function TournamentSystem({ onPlayGame }: TournamentProps) {
    const [tab, setTab] = useState<'active' | 'standings' | 'rewards'>('active');
    const [ticketNotice, setTicketNotice] = useState<string | null>(null);
    const myScore = parseInt(localStorage.getItem('nx_weekly_played') || '0', 10);
    const [tickets, setTicketsState] = useState(() => getTickets());

    const handlePlay = () => {
        if (!spendTickets(1)) {
            audio.playInvalid();
            setTicketNotice('Not enough tickets! Visit the Utility Shop to acquire Tournament Tickets with Coins.');
            return;
        }
        setTicketNotice(null);
        setTicketsState(getTickets());
        audio.playTap();
        if (onPlayGame) onPlayGame(8, 'weekly');
    };

    return (
        <div className="flex flex-col h-full w-full bg-surface text-ink">
            <div className="px-6 py-6 border-b border-line relative overflow-hidden bg-surface-soft">
                <div className="absolute top-0 right-0 w-64 h-64 bg-surface-soft hidden rounded-full pointer-events-none" />
                <div className="flex items-center justify-between gap-2 relative z-10 flex-wrap">
                    <h1 className="text-3xl font-black flex items-center gap-3">
                        <Trophy className="w-8 h-8 text-ink" />
                        Tournaments
                    </h1>
                    <span className="px-2.5 py-1 rounded-full bg-surface-soft border border-line text-ink text-[11px] tabular-nums">
                        Weekly Seed • Simulated Bracket
                    </span>
                </div>
                <p className="text-ink font-bold text-sm mt-1 relative z-10">Elite competitive arena</p>
                <div className="flex gap-2 mt-6 relative z-10">
                    {['active', 'standings', 'rewards'].map(t => (
                        <button
                            key={t}
                            onClick={() => { audio.playMenuHover(); setTab(t as any); }}
                            className={`px-4 py-2 rounded-lg font-bold text-xs transition-all ${tab === t ? 'bg-ink border border-ink text-white' : 'bg-surface-soft border border-transparent text-ink-muted hover:bg-surface-soft hover:text-ink'}`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </div>
            <PracticeNotice className="mx-4 mt-3" />

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 space-y-6">
                {tab === 'active' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                        <div className="rounded-3xl border border-line p-6 relative overflow-hidden bg-surface-soft">
                             <div className="absolute top-0 right-0 px-4 py-1 bg-danger text-white text-[11px] font-black rounded-bl-xl">Live Ending Soon</div>
                             <h2 className="text-2xl font-black text-ink mb-2">Weekly gauntlet</h2>
                             <p className="text-ink text-sm mb-4 max-w-md">Prove your mastery on this week's deterministic seed. High-speed, high-pressure, fixed 3-minute burst mode.</p>
                             
                             <div className="grid grid-cols-2 gap-4 mb-6">
                                 <div className="bg-surface-soft p-3 rounded-xl border border-line flex flex-col items-center">
                                     <Clock className="w-5 h-5 text-ink mb-1" />
                                     <span className="text-xs text-ink-muted font-bold mb-0.5">Time Left</span>
                                     <span className="tabular-nums text-lg text-ink font-black">2d 14h</span>
                                 </div>
                                 <div className="bg-surface-soft p-3 rounded-xl border border-line flex flex-col items-center">
                                     <Users className="w-5 h-5 text-ink mb-1" />
                                     <span className="text-xs text-ink-muted font-bold mb-0.5">Bracket Mode</span>
                                     <span className="tabular-nums text-sm text-ink font-black">Simulated Pace</span>
                                 </div>
                             </div>

                             <div className="bg-surface-soft p-4 rounded-xl border border-line mb-6 flex justify-between items-center">
                                 <div>
                                     <span className="text-xs text-ink font-bold block mb-1">Your Best Score</span>
                                     <span className="text-3xl font-black text-ink tracking-tight">{myScore > 0 ? myScore.toLocaleString() : '---'}</span>
                                 </div>
                                 {myScore > 0 && (
                                     <div className="text-right">
                                         <span className="text-xs text-ink font-bold block mb-1">Current Tier</span>
                                         <span className="flex items-center gap-1 font-bold text-ink">
                                             <Crown className="w-4 h-4" /> Gold III
                                         </span>
                                     </div>
                                 )}
                             </div>

                             {ticketNotice && (
                                 <div role="status" className="mb-4 p-3 rounded-xl bg-accent-soft border border-line text-ink text-xs font-bold text-center">
                                     {ticketNotice}
                                 </div>
                             )}

                             <button 
                                 onClick={handlePlay}
                                 className="w-full relative h-16 rounded-xl flex items-center justify-center gap-3 overflow-hidden group border-b-4 border-ink transition-all active:translate-y-1 active:border-b-0 bg-ink"
                             >
                                 <div className="absolute inset-0 bg-surface-soft translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                                 <Play className="w-6 h-6 fill-current text-ink relative z-10" />
                                 <span className="font-black text-lg text-ink relative z-10">Enter (1 ticket)</span>
                             </button>
                             <div className="mt-3 text-center text-xs text-ink-muted font-bold">Balance: {tickets} Tickets</div>
                        </div>
                    </motion.div>
                )}

                {tab === 'standings' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                         <div className="bg-surface-soft p-4 rounded-2xl border border-line flex justify-between items-center">
                             <div className="flex items-center gap-3">
                                 <div className="w-10 h-10 bg-surface-soft rounded-full flex items-center justify-center border border-ink">
                                     <LocateFixed className="w-5 h-5 text-ink" />
                                 </div>
                                 <div>
                                     <span className="text-xs text-ink-muted font-bold block">Your Standing</span>
                                     <span className="text-lg font-black text-ink">{myScore > 0 ? '#42,105' : 'Unranked'}</span>
                                 </div>
                             </div>
                             <div className="text-right">
                                 <span className="text-[11px] text-success font-bold px-2 py-1 bg-success/10 rounded-full border border-line">Top 12%</span>
                             </div>
                         </div>
                         
                         <div className="bg-surface-soft rounded-2xl border border-line overflow-hidden">
                             <div className="p-3 bg-surface-soft border-b border-line text-[11px] font-black text-ink-muted flex">
                                 <span className="w-12 text-center">Rank</span>
                                 <span className="flex-1">Player</span>
                                 <span className="text-right pr-4">Score</span>
                             </div>
                             {[
                                 { rank: 1, name: 'T1_Faker', score: 2450100, isMe: false, near: false },
                                 { rank: 2, name: 'Nexus_X', score: 2380500, isMe: false, near: false },
                                 { rank: 3, name: 'ViperKing', score: 2200100, isMe: false, near: false },
                                 { rank: 42104, name: 'Ghost_x9', score: myScore + 100, isMe: false, near: true },
                                 { rank: 42105, name: localStorage.getItem('nx_opt_username') || 'You', score: myScore, isMe: true, near: true },
                                 { rank: 42106, name: 'Challenger', score: Math.max(0, myScore - 50), isMe: false, near: true }
                             ].filter(p => p.score > 0 || p.isMe).map((p, i) => (
                                 <div key={i}>
                                     {p.near && i === 3 && <div className="py-2 text-center text-ink-muted">...</div>}
                                     <div className={`p-3 flex items-center border-b border-line ${p.isMe ? 'bg-surface-soft border-line relative' : 'hover:bg-surface-soft'}`}>
                                         {p.isMe && <div className="absolute left-0 top-0 bottom-0 w-1 bg-ink" />}
                                         <span className={`w-12 text-center font-black ${p.rank <= 3 ? 'text-ink' : 'text-ink-muted'}`}>#{p.rank}</span>
                                         <span className={`flex-1 font-bold ${p.isMe ? 'text-ink' : 'text-ink'}`}>{p.name}</span>
                                         <span className="text-right pr-4 tabular-nums font-black text-ink">{p.score.toLocaleString()}</span>
                                     </div>
                                 </div>
                             ))}
                         </div>
                    </motion.div>
                )}

                {tab === 'rewards' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                        <p className="text-xs text-ink-muted text-center mb-4">Final placements determine payout at end of week.</p>
                        <div className="grid gap-3">
                            {[
                                { tier: 'Top 1%', desc: 'Legendary Badge + 10,000 Gems', icon: Crown, color: 'text-ink bg-surface-soft border-line' },
                                { tier: 'Top 10%', desc: 'Epic Title + 2,500 Gems', icon: Medal, color: 'text-ink bg-accent-soft border-line' },
                                { tier: 'Top 50%', desc: 'Silver Border + 500 Gems', icon: ShieldAlert, color: 'text-ink bg-surface-soft border-line-strong' },
                                { tier: 'Participation', desc: '5 Tickets', icon: Ticket, color: 'text-ink bg-surface-soft border-line' }
                            ].map((r, i) => (
                                <div key={i} className={`p-4 rounded-2xl border ${r.color} flex items-center gap-4`}>
                                    <r.icon className="w-8 h-8" />
                                    <div>
                                        <h3 className="font-black mb-1">{r.tier}</h3>
                                        <p className="text-xs font-bold opacity-80">{r.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
}