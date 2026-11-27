import React from 'react';
import { motion } from 'motion/react';
import { 
  CheckCircle2, Target, Trophy, Flame, Gift, Sword, Users, Box, Star, 
  Medal, Clock, ShieldAlert, Zap, LayoutGrid, Crown, ArrowRight, Check, Lock, Mail
} from 'lucide-react';
import { audio } from './AudioEngine';
import { claimIdempotentReward } from './EconomyManager';

export const MissionsView = () => (
  <div className="p-4 sm:p-6 flex flex-col gap-3 sm:gap-4">
    <div className="flex items-center justify-between mb-2">
       <div>
         <h3 className="text-xl sm:text-2xl font-black text-white italic tracking-wide uppercase">Daily Quests</h3>
         <p className="text-[10px] sm:text-xs text-green-400 font-bold tracking-widest uppercase">Resets in 11h 42m</p>
       </div>
       <div className="bg-green-500/20 border border-green-500/50 px-3 py-1.5 rounded-lg flex items-center gap-2">
         <Star className="w-4 h-4 text-green-400" fill="currentColor"/>
         <span className="text-white font-black">2/5</span>
       </div>
    </div>

    {/* Claimable Mission */}
    <div className="bg-gradient-to-r from-green-500/20 to-black/40 backdrop-blur-md border border-green-400/30 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 relative overflow-hidden group">
       <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(74,222,128,0.15)_0%,rgba(0,0,0,0)_60%)]" />
       <div className="w-12 h-12 rounded-xl bg-green-500/20 flex flex-shrink-0 items-center justify-center border border-green-500/50 relative z-10 shadow-[0_0_15px_rgba(74,222,128,0.3)]">
          <Zap className="w-6 h-6 text-green-400" />
       </div>
       <div className="flex-1 relative z-10">
          <h4 className="text-white font-bold text-sm sm:text-base">Destroy 500 Neon Blocks</h4>
          <div className="flex items-center gap-2 mt-2">
             <div className="flex-1 h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/5">
                <div className="h-full bg-green-400 w-full" />
             </div>
             <span className="text-[10px] text-green-400 font-bold uppercase tracking-widest">500/500</span>
          </div>
       </div>
       <motion.button 
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          className="relative z-10 px-6 py-2.5 bg-green-500 hover:bg-green-400 text-black font-black uppercase tracking-wider rounded-xl shadow-[0_0_15px_rgba(74,222,128,0.5)] transition-colors w-full sm:w-auto"
       >
          Claim 150 <Star className="inline w-3 h-3 mb-0.5" fill="currentColor"/>
       </motion.button>
    </div>

    {/* In Progress Mission */}
    <div className="bg-black/40 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-white/5 transition-colors">
       <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex flex-shrink-0 items-center justify-center border border-blue-500/30">
          <Sword className="w-6 h-6 text-blue-400" />
       </div>
       <div className="flex-1">
          <h4 className="text-white font-bold text-sm sm:text-base">Win 3 Multiplayer Matches</h4>
          <div className="flex items-center gap-2 mt-2">
             <div className="flex-1 h-1.5 bg-black/60 rounded-full overflow-hidden border border-white/5">
                <div className="h-full bg-blue-400 w-[66%]" />
             </div>
             <span className="text-[10px] text-white/50 font-bold uppercase tracking-widest">2/3</span>
          </div>
       </div>
       <span className="px-6 py-2 border border-white/10 text-white/50 font-bold uppercase tracking-wider rounded-xl text-center text-sm w-full sm:w-auto">
          In Progress
       </span>
    </div>
  </div>
);

export const GoalsView = () => (
  <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
    {/* Achievement Badge 1 */}
    <div className="bg-black/60 border border-blue-500/30 rounded-2xl p-5 relative overflow-hidden group hover:border-blue-400/50 transition-colors">
       <div className="absolute right-0 top-0 w-32 h-32 bg-blue-500/10 rounded-full blur-[30px] -translate-y-10 translate-x-10 pointer-events-none" />
       <ShieldAlert className="w-10 h-10 text-blue-400 mb-3 relative z-10" />
       <h4 className="text-lg font-bold text-white relative z-10">Unbreakable</h4>
       <p className="text-xs text-white/50 mb-4 relative z-10">Maintain a 30-day login streak.</p>
       <div className="flex items-center gap-3 relative z-10">
          <div className="flex-1 h-2 bg-black rounded-full overflow-hidden border border-white/10">
             <div className="h-full bg-gradient-to-r from-blue-600 to-blue-400 w-[70%]" />
          </div>
          <span className="text-xs text-blue-400 font-bold">21/30</span>
       </div>
    </div>
    
    {/* Achievement Badge 2 */}
    <div className="bg-black/60 border border-yellow-500/50 rounded-2xl p-5 relative overflow-hidden">
       <div className="absolute -right-4 -top-4 text-[80px] opacity-10">🥇</div>
       <div className="bg-yellow-500/20 border border-yellow-500/50 rounded text-yellow-400 text-[10px] font-bold px-2 py-0.5 inline-block mb-3 uppercase tracking-widest">Completed</div>
       <h4 className="text-lg font-bold text-white relative z-10">Grandmaster</h4>
       <p className="text-xs text-white/50 mb-4 relative z-10">Reach the highest rank tier.</p>
       <div className="flex items-center gap-2 text-yellow-400 font-bold text-sm">
          <CheckCircle2 className="w-5 h-5" /> Mastered
       </div>
    </div>
  </div>
);

export const EventsView = () => (
  <div className="p-4 sm:p-6 flex flex-col gap-6">
    {/* Featured Event Card */}
    <div className="relative bg-[#0a0a0f] rounded-[2rem] border border-orange-500/40 p-6 sm:p-8 overflow-hidden group flex flex-col items-center text-center shadow-[0_0_30px_rgba(251,146,60,0.15)]">
       <motion.div 
         animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.1, 1] }} 
         transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
         className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(251,146,60,0.3)_0%,rgba(0,0,0,0)_70%)]" 
       />
       
       <Flame className="w-16 h-16 sm:w-20 sm:h-20 text-orange-400 drop-shadow-[0_0_15px_rgba(251,146,60,0.8)] mb-4 relative z-10" />
       
       <div className="bg-orange-500 text-black text-[10px] sm:text-xs font-black uppercase px-3 py-1 rounded-full tracking-widest mb-2 relative z-10">
          Live Now
       </div>
       
       <h2 className="text-3xl sm:text-4xl font-display font-black text-white italic tracking-tighter uppercase relative z-10">Weekend Rush</h2>
       <p className="text-orange-200/80 text-sm mt-3 max-w-sm relative z-10">Double XP and 2x Coin drops in all Multiplayer matches until Monday!</p>
       
       <div className="mt-8 flex gap-4 w-full relative z-10">
          <button className="flex-1 bg-orange-500 hover:bg-orange-400 text-black font-black uppercase tracking-widest py-4 rounded-xl shadow-[0_0_20px_rgba(251,146,60,0.4)] transition-colors">
              Play Event
          </button>
       </div>
    </div>
  </div>
);

export const RanksView = () => (
  <div className="p-4 sm:p-6 flex flex-col items-center">
    {/* Podium Setup */}
    <div className="flex items-end justify-center w-full max-w-md h-48 sm:h-56 mt-4 mb-8">
       {/* 2nd Place */}
       <div className="flex-1 flex flex-col items-center">
          <div className="w-12 h-12 rounded-full border-4 border-slate-300 mb-2 overflow-hidden bg-slate-800 flex items-center justify-center font-black text-white text-sm">AL</div>
          <span className="text-xs font-bold text-white mb-2">Alex</span>
          <div className="w-full bg-gradient-to-t from-slate-600 to-slate-400 h-24 rounded-t-lg border-t-2 border-slate-300 flex justify-center pt-2 shadow-[0_-5px_15px_rgba(148,163,184,0.3)]">
             <span className="text-xl font-black text-slate-800">2</span>
          </div>
       </div>
       {/* 1st Place */}
       <div className="flex-1 flex flex-col items-center relative z-10">
          <Crown className="w-6 h-6 text-yellow-400 mb-1 drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]" />
          <div className="w-16 h-16 rounded-full border-4 border-yellow-400 mb-2 overflow-hidden bg-amber-900/80 flex items-center justify-center font-black text-yellow-300 text-lg shadow-[0_0_20px_rgba(250,204,21,0.5)]">VX</div>
          <span className="text-sm font-black text-yellow-400 mb-2">Viper_X</span>
          <div className="w-[110%] bg-gradient-to-t from-yellow-700 to-yellow-400 h-32 rounded-t-lg border-t-2 border-yellow-200 flex justify-center pt-3 shadow-[0_-5px_25px_rgba(250,204,21,0.4)]">
             <span className="text-2xl font-black text-yellow-900">1</span>
          </div>
       </div>
       {/* 3rd Place */}
       <div className="flex-1 flex flex-col items-center">
          <div className="w-12 h-12 rounded-full border-4 border-amber-600 mb-2 overflow-hidden bg-amber-950 flex items-center justify-center font-black text-amber-300 text-sm">SM</div>
          <span className="text-xs font-bold text-white mb-2">Sam</span>
          <div className="w-full bg-gradient-to-t from-amber-900 to-amber-700 h-20 rounded-t-lg border-t-2 border-amber-600 flex justify-center pt-2 shadow-[0_-5px_15px_rgba(217,119,6,0.3)]">
             <span className="text-xl font-black text-amber-950">3</span>
          </div>
       </div>
    </div>
    
    {/* Current Player Rank */}
    <div className="w-full bg-white/5 border border-white/10 rounded-xl p-4 flex items-center justify-between">
       <div className="flex items-center gap-4">
          <span className="text-xl font-black text-white/50 w-8 text-center">42</span>
          <div className="w-10 h-10 rounded-full bg-blue-600 p-[2px]">
             <div className="w-full h-full rounded-full bg-black overflow-hidden flex items-center justify-center font-black text-xs text-nx-cyan">NX</div>
          </div>
          <h4 className="font-bold text-white text-lg">NumanX_Pro</h4>
       </div>
       <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-nx-cyan" />
          <span className="text-nx-cyan font-bold font-mono">14,250 PTS</span>
       </div>
    </div>
  </div>
);

export function claimInboxGift(id: string): boolean {
  const res = claimIdempotentReward(`inbox_gift_${id}`, 'coins', 250);
  return res.claimed || res.reason === 'Reward already claimed';
}

export const InboxView = () => {
  const [messages, setMessages] = React.useState<{id: string, title: string, desc: string, isGift: boolean, time: string, claimed?: boolean, deleted?: boolean}[]>(() => {
    const fallback = [
      { id: '1', title: 'System Reward', desc: 'Thanks for playing the beta. Here is a gift!', isGift: true, time: 'Just Now' },
      { id: '2', title: 'Weekend Event Ended', desc: 'Your final rank has been calculated.', isGift: false, time: '2d ago' },
    ];
    const saved = localStorage.getItem('nx_inbox');
    if (!saved) return fallback;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('nx_inbox', JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  const claimGift = (id: string) => {
    if (claimInboxGift(id)) {
      audio.playReward();
      setMessages(msgs => msgs.map(m => m.id === id ? { ...m, claimed: true } : m));
    }
  };

  const deleteMsg = (id: string) => {
    setMessages(msgs => msgs.map(m => m.id === id ? { ...m, deleted: true } : m));
  };

  const activeMessages = messages.filter(m => !m.deleted);

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-3">
      {activeMessages.length === 0 && <p className="text-white/50 text-center py-10 uppercase tracking-widest text-xs font-bold">No Messages</p>}
      {activeMessages.map(msg => msg.isGift ? (
        <div key={msg.id} className="bg-nx-cyan/10 border border-nx-cyan/30 p-4 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-nx-cyan/20 transition-colors relative overflow-hidden group">
           <div className="absolute left-0 top-0 bottom-0 w-1 bg-nx-cyan" />
           <div className="w-12 h-12 bg-[#0a0a0f] rounded-xl flex items-center justify-center border border-white/10 group-hover:scale-110 transition-transform shadow-[0_0_15px_rgba(0,240,255,0.2)]">
              <Gift className="w-6 h-6 text-nx-cyan" />
           </div>
           <div className="flex-1">
              <div className="flex justify-between items-start mb-1">
                 <h4 className="text-white font-bold text-sm">{msg.title}</h4>
                 <span className="text-[10px] text-nx-cyan tracking-widest uppercase">{msg.time}</span>
              </div>
              <p className="text-xs text-white/70">{msg.desc}</p>
           </div>
           {msg.claimed ? (
             <span className="px-4 py-2 text-nx-cyan/50 font-bold text-xs uppercase">Claimed</span>
           ) : (
             <button onClick={() => claimGift(msg.id)} className="px-4 py-2 bg-nx-cyan hover:bg-[#00e0ff] text-black font-bold text-xs uppercase rounded-lg shadow-[0_0_10px_rgba(0,240,255,0.4)]">Claim</button>
           )}
        </div>
      ) : (
        <div key={msg.id} className="bg-black/40 border border-white/5 p-4 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-white/5 transition-colors group">
           <div className="w-12 h-12 bg-black/60 rounded-xl flex items-center justify-center border border-white/5 opacity-50">
              <Mail className="w-6 h-6 text-white" />
           </div>
           <div className="flex-1 opacity-60 group-hover:opacity-100 transition-opacity">
              <div className="flex justify-between items-start mb-1">
                 <h4 className="text-white font-bold text-sm">{msg.title}</h4>
                 <span className="text-[10px] text-white/50 tracking-widest uppercase">{msg.time}</span>
              </div>
              <p className="text-xs text-white/50">{msg.desc}</p>
           </div>
           <button onClick={(e) => { e.stopPropagation(); deleteMsg(msg.id); }} className="px-3 py-1 bg-white/5 hover:bg-red-500/20 hover:text-red-400 text-white/50 font-bold text-[10px] uppercase rounded-lg">Delete</button>
        </div>
      ))}
    </div>
  );
};

export const SocialView = () => {
  const [friends, setFriends] = React.useState(() => {
    const fallback = [
      { name: "NeonRider", rank: "Platinum", status: "In Match", color: "text-amber-400", bg: "bg-orange-500" },
      { name: "CubeMaster", rank: "Gold", status: "Online", color: "text-green-400", bg: "bg-green-500" },
    ];
    const saved = localStorage.getItem('nx_friends');
    if (!saved) return fallback;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  });
  
  React.useEffect(() => {
    try {
      localStorage.setItem('nx_friends', JSON.stringify(friends));
    } catch {
      // Ignore storage quota errors
    }
  }, [friends]);

  const [newFriend, setNewFriend] = React.useState('');
  const [adding, setAdding] = React.useState(false);
  const [socialNotice, setSocialNotice] = React.useState<string | null>(null);

  const addFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFriend.trim() !== '') {
      setFriends([{ name: newFriend, rank: "Bronze", status: "Online", color: "text-green-400", bg: "bg-green-500" }, ...friends]);
      setNewFriend('');
      setAdding(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4">
      <div className="flex flex-col gap-2 pb-4 border-b border-white/5">
         <div className="flex items-center justify-between">
            <h3 className="text-white font-bold text-lg">Friends Roster (Local)</h3>
            <button onClick={() => setAdding(!adding)} className="text-nx-cyan text-xs font-bold uppercase tracking-widest flex items-center gap-1 hover:text-white transition-colors">
               Add Friend <PlusIcon />
            </button>
         </div>
         {adding && (
           <form onSubmit={addFriend} className="flex gap-2 mt-2">
             <input autoFocus value={newFriend} onChange={e => setNewFriend(e.target.value)} type="text" placeholder="Enter username..." className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-nx-cyan/50" />
             <button type="submit" className="bg-nx-cyan text-black font-bold uppercase tracking-widest text-xs px-4 rounded-lg">Add</button>
           </form>
         )}
      </div>
      
      {friends.map((friend, i) => (
        <div key={i} className="flex items-center justify-between bg-black/40 border border-white/5 p-3 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group">
           <div className="flex items-center gap-3">
              <div className="relative">
                 <div className="w-10 h-10 bg-slate-800 rounded-full border border-white/10 overflow-hidden flex items-center justify-center font-black text-xs text-nx-cyan uppercase">
                    {(friend.name || 'F').slice(0, 2)}
                 </div>
                 <div className={cn("absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#0a0a0f]", friend.bg)} />
              </div>
              <div>
                 <h4 className="text-white font-bold text-sm tracking-wide">{friend.name} <span className="text-[10px] text-white/30 font-normal uppercase tracking-widest ml-1">{friend.rank}</span></h4>
                 <p className={cn("text-[10px] font-bold tracking-widest uppercase", friend.color)}>{friend.status}</p>
              </div>
           </div>
           <button
              onClick={() => {
                audio.playTap();
                setSocialNotice(`Local challenge logged for ${friend.name}! Launch Ghost Rival mode to play against a simulated rival.`);
              }}
              aria-label={`Challenge ${friend.name}`}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-nx-cyan hover:text-black flex items-center justify-center border border-white/10 transition-colors"
           >
              <Sword className="w-4 h-4 text-inherit opacity-70" />
           </button>
        </div>
      ))}

      {socialNotice && (
        <div role="status" className="p-3 rounded-xl bg-nx-cyan/10 border border-nx-cyan/30 text-nx-cyan text-xs font-bold text-center">
          {socialNotice}
        </div>
      )}

      <button onClick={() => setSocialNotice('External social account linking is disabled in offline-capable client mode. Use your Friend Code in Profile to share locally.')} className="w-full py-4 border-2 border-dashed border-white/10 hover:border-white/30 rounded-xl text-white/50 hover:text-white font-bold text-sm uppercase tracking-widest transition-colors mt-2">
         Connect Social Accounts
      </button>
    </div>
  );
};

const PlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>;

export const InventoryView = () => (
  <div className="p-4 sm:p-6">
    <div className="flex gap-4 mb-6 scrollbar-hide overflow-x-auto">
       <button className="px-4 py-1.5 bg-fuchsia-500/20 text-fuchsia-400 text-xs font-bold uppercase tracking-widest border border-fuchsia-500/50 rounded-full whitespace-nowrap">Powerups (3)</button>
       <button className="px-4 py-1.5 bg-white/5 text-white/50 hover:text-white text-xs font-bold uppercase tracking-widest border border-white/10 rounded-full transition-colors whitespace-nowrap">Materials (0)</button>
    </div>

    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
       {[1, 2, 3].map(i => (
          <div key={i} className="aspect-square bg-gradient-to-br from-white/10 to-black/40 border border-white/10 rounded-2xl flex flex-col items-center justify-center relative group cursor-pointer hover:border-fuchsia-500/50 transition-colors">
             <div className="absolute top-2 right-2 bg-black/60 rounded text-[9px] font-bold text-white px-1.5">x5</div>
             <Zap className="w-8 h-8 text-fuchsia-400 drop-shadow-[0_0_10px_rgba(232,121,249,0.6)] group-hover:scale-110 transition-transform duration-300" />
             <span className="absolute bottom-2 text-[8px] sm:text-[10px] text-white/70 font-bold uppercase tracking-widest text-center px-1">Bomb</span>
          </div>
       ))}
       {/* Empty slots */}
       {[1, 2, 3, 4, 5].map(i => (
          <div key={`empty-${i}`} className="aspect-square bg-black/20 border border-dashed border-white/5 rounded-2xl flex items-center justify-center opacity-30">
          </div>
       ))}
    </div>
  </div>
);

function cn(...inputs: any[]) {
    return inputs.filter(Boolean).join(' ');
}
