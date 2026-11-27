import React, { useState } from 'react';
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
        <div className="flex flex-col h-full w-full bg-[#050508] text-white">
            <div className="px-6 py-6 bg-gradient-to-br from-indigo-900 to-[#050508] border-b border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/20 blur-[80px] rounded-full pointer-events-none" />
                <div className="flex items-center justify-between gap-2 relative z-10 flex-wrap">
                    <h1 className="text-3xl font-black italic tracking-widest uppercase flex items-center gap-3 drop-shadow-md">
                        <Trophy className="w-8 h-8 text-indigo-400" />
                        Tournaments
                    </h1>
                    <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[10px] font-mono uppercase tracking-widest">
                        Weekly Seed • Simulated Bracket
                    </span>
                </div>
                <p className="text-indigo-200/60 font-bold text-sm tracking-widest mt-1 relative z-10">ELITE COMPETITIVE ARENA</p>
                <div className="flex gap-2 mt-6 relative z-10">
                    {['active', 'standings', 'rewards'].map(t => (
                        <button
                            key={t}
                            onClick={() => { audio.playMenuHover(); setTab(t as any); }}
                            className={`px-4 py-2 rounded-lg font-bold text-xs uppercase tracking-wider transition-all ${tab === t ? 'bg-indigo-600 border border-indigo-500 text-white shadow-[0_0_15px_rgba(79,70,229,0.5)]' : 'bg-white/5 border border-transparent text-white/50 hover:bg-white/10 hover:text-white'}`}
                        >
                            {t}
                        </button>
                    ))}
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 space-y-6">
                {tab === 'active' && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                        <div className="bg-gradient-to-br from-indigo-900/50 to-slate-900 rounded-3xl border border-indigo-500/30 p-6 relative overflow-hidden shadow-2xl">
                             <div className="absolute top-0 right-0 px-4 py-1 bg-red-500 text-white text-[10px] font-black uppercase tracking-widest rounded-bl-xl shadow-[0_0_10px_rgba(239,68,68,0.8)]">Live Ending Soon</div>
                             <h2 className="text-2xl font-black text-white tracking-widest italic mb-2">WEEKLY GAUNTLET</h2>
                             <p className="text-indigo-200 text-sm mb-4 max-w-md">Prove your mastery on this week's deterministic seed. High-speed, high-pressure, fixed 3-minute burst mode.</p>
                             
                             <div className="grid grid-cols-2 gap-4 mb-6">
                                 <div className="bg-black/50 p-3 rounded-xl border border-white/5 shadow-inner flex flex-col items-center">
                                     <Clock className="w-5 h-5 text-indigo-400 mb-1" />
                                     <span className="text-xs text-white/50 font-bold uppercase tracking-wider mb-0.5">Time Left</span>
                                     <span className="font-mono text-lg text-white font-black">2d 14h</span>
                                 </div>
                                 <div className="bg-black/50 p-3 rounded-xl border border-white/5 shadow-inner flex flex-col items-center">
                                     <Users className="w-5 h-5 text-indigo-400 mb-1" />
                                     <span className="text-xs text-white/50 font-bold uppercase tracking-wider mb-0.5">Bracket Mode</span>
                                     <span className="font-mono text-sm text-white font-black">Simulated Pace</span>
                                 </div>
                             </div>

                             <div className="bg-indigo-500/10 p-4 rounded-xl border border-indigo-500/20 mb-6 flex justify-between items-center">
                                 <div>
                                     <span className="text-xs text-indigo-300 font-bold uppercase tracking-widest block mb-1">Your Best Score</span>
                                     <span className="text-3xl font-black text-white tracking-tight">{myScore > 0 ? myScore.toLocaleString() : '---'}</span>
                                 </div>
                                 {myScore > 0 && (
                                     <div className="text-right">
                                         <span className="text-xs text-indigo-300 font-bold uppercase tracking-widest block mb-1">Current Tier</span>
                                         <span className="flex items-center gap-1 font-bold text-amber-400 drop-shadow-[0_0_5px_rgba(251,191,36,0.8)]">
                                             <Crown className="w-4 h-4" /> Gold III
                                         </span>
                                     </div>
                                 )}
                             </div>

                             {ticketNotice && (
                                 <div role="status" className="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold text-center">
                                     {ticketNotice}
                                 </div>
                             )}

                             <button 
                                 onClick={handlePlay}
                                 className="w-full relative h-16 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-xl flex items-center justify-center gap-3 overflow-hidden group border-b-4 border-indigo-800 transition-all active:translate-y-1 active:border-b-0 shadow-[0_10px_30px_rgba(79,70,229,0.4)]"
                             >
                                 <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                                 <Play className="w-6 h-6 fill-current text-white relative z-10" />
                                 <span className="font-black tracking-widest text-lg text-white relative z-10">ENTER (1 TICKET)</span>
                             </button>
                             <div className="mt-3 text-center text-xs text-white/40 font-bold uppercase">Balance: {tickets} Tickets</div>
                        </div>
                    </motion.div>
                )}

                {tab === 'standings' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                         <div className="bg-indigo-900/30 p-4 rounded-2xl border border-indigo-500/20 flex justify-between items-center">
                             <div className="flex items-center gap-3">
                                 <div className="w-10 h-10 bg-indigo-500/20 rounded-full flex items-center justify-center border border-indigo-500/50">
                                     <LocateFixed className="w-5 h-5 text-indigo-400" />
                                 </div>
                                 <div>
                                     <span className="text-xs text-white/50 uppercase font-bold tracking-widest block">Your Standing</span>
                                     <span className="text-lg font-black text-white">{myScore > 0 ? '#42,105' : 'Unranked'}</span>
                                 </div>
                             </div>
                             <div className="text-right">
                                 <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest px-2 py-1 bg-emerald-500/10 rounded-full border border-emerald-500/30">Top 12%</span>
                             </div>
                         </div>
                         
                         <div className="bg-black/40 rounded-2xl border border-white/5 overflow-hidden">
                             <div className="p-3 bg-white/5 border-b border-white/5 text-[10px] font-black uppercase text-white/40 tracking-widest flex">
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
                                     {p.near && i === 3 && <div className="py-2 text-center text-white/20">...</div>}
                                     <div className={`p-3 flex items-center border-b border-white/5 ${p.isMe ? 'bg-indigo-600/20 border-indigo-500/30 relative' : 'hover:bg-white/5'}`}>
                                         {p.isMe && <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500" />}
                                         <span className={`w-12 text-center font-black ${p.rank <= 3 ? 'text-amber-400 drop-shadow-[0_0_5px_rgba(251,191,36,0.8)]' : 'text-white/60'}`}>#{p.rank}</span>
                                         <span className={`flex-1 font-bold ${p.isMe ? 'text-indigo-300' : 'text-white/80'}`}>{p.name}</span>
                                         <span className="text-right pr-4 font-mono font-black text-white">{p.score.toLocaleString()}</span>
                                     </div>
                                 </div>
                             ))}
                         </div>
                    </motion.div>
                )}

                {tab === 'rewards' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                        <p className="text-xs text-white/50 uppercase tracking-widest text-center mb-4">Final placements determine payout at end of week.</p>
                        <div className="grid gap-3">
                            {[
                                { tier: 'Top 1%', desc: 'Legendary Badge + 10,000 Gems', icon: Crown, color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
                                { tier: 'Top 10%', desc: 'Epic Title + 2,500 Gems', icon: Medal, color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' },
                                { tier: 'Top 50%', desc: 'Silver Border + 500 Gems', icon: ShieldAlert, color: 'text-slate-300 bg-slate-500/10 border-slate-500/30' },
                                { tier: 'Participation', desc: '5 Tickets', icon: Ticket, color: 'text-nx-cyan bg-nx-cyan/10 border-nx-cyan/30' }
                            ].map((r, i) => (
                                <div key={i} className={`p-4 rounded-2xl border ${r.color} flex items-center gap-4`}>
                                    <r.icon className="w-8 h-8" />
                                    <div>
                                        <h3 className="font-black tracking-widest uppercase mb-1">{r.tier}</h3>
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