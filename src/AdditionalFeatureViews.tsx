import React from 'react';
import { PracticeNotice } from './PracticeNotice';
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
         <h3 className="text-xl sm:text-2xl font-black text-ink tracking-wide">Daily Quests</h3>
         <p className="text-[11px] sm:text-xs text-success font-bold">Resets in 11h 42m</p>
       </div>
       <div className="bg-success/10 border border-success px-3 py-1.5 rounded-lg flex items-center gap-2">
         <Star className="w-4 h-4 text-success" fill="currentColor"/>
         <span className="text-ink font-black">2/5</span>
       </div>
    </div>

    {/* Claimable Mission */}
    <div className="border border-line p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 relative overflow-hidden group bg-success/10">
       <div className="absolute inset-0" />
       <div className="w-12 h-12 rounded-xl bg-success/10 flex flex-shrink-0 items-center justify-center border border-success relative z-10">
          <Zap className="w-6 h-6 text-success" />
       </div>
       <div className="flex-1 relative z-10">
          <h4 className="text-ink font-bold text-sm sm:text-base">Destroy 500 Neon Blocks</h4>
          <div className="flex items-center gap-2 mt-2">
             <div className="flex-1 h-1.5 bg-surface rounded-full overflow-hidden border border-line">
                <div className="h-full bg-success w-full" />
             </div>
             <span className="text-[11px] text-success font-bold">500/500</span>
          </div>
       </div>
       <motion.button 
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          className="relative z-10 px-6 py-2.5 bg-success hover:bg-success text-white font-black rounded-xl transition-colors w-full sm:w-auto hover:text-ink hover:text-white"
       >
          Claim 150 <Star className="inline w-3 h-3 mb-0.5" fill="currentColor"/>
       </motion.button>
    </div>

    {/* In Progress Mission */}
    <div className="bg-surface-soft border border-line p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-surface-soft transition-colors">
       <div className="w-12 h-12 rounded-xl bg-surface-soft flex flex-shrink-0 items-center justify-center border border-line">
          <Sword className="w-6 h-6 text-ink" />
       </div>
       <div className="flex-1">
          <h4 className="text-ink font-bold text-sm sm:text-base">Win 3 Multiplayer Matches</h4>
          <div className="flex items-center gap-2 mt-2">
             <div className="flex-1 h-1.5 bg-surface rounded-full overflow-hidden border border-line">
                <div className="h-full bg-ink w-[66%]" />
             </div>
             <span className="text-[11px] text-ink-muted font-bold">2/3</span>
          </div>
       </div>
       <span className="px-6 py-2 border border-line text-ink-muted font-bold rounded-xl text-center text-sm w-full sm:w-auto">
          In Progress
       </span>
    </div>
  </div>
);

export const GoalsView = () => (
  <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
    {/* Achievement Badge 1 */}
    <div className="bg-surface border border-line rounded-2xl p-5 relative overflow-hidden group hover:border-ink transition-colors">
       <div className="absolute right-0 top-0 w-32 h-32 bg-surface-soft rounded-full hidden -translate-y-10 translate-x-10 pointer-events-none" />
       <ShieldAlert className="w-10 h-10 text-ink mb-3 relative z-10" />
       <h4 className="text-lg font-bold text-ink relative z-10">Unbreakable</h4>
       <p className="text-xs text-ink-muted mb-4 relative z-10">Maintain a 30-day login streak.</p>
       <div className="flex items-center gap-3 relative z-10">
          <div className="flex-1 h-2 bg-surface rounded-full overflow-hidden border border-line">
             <div className="h-full w-[70%] bg-ink" />
          </div>
          <span className="text-xs text-ink font-bold">21/30</span>
       </div>
    </div>
    
    {/* Achievement Badge 2 */}
    <div className="bg-surface border border-ink rounded-2xl p-5 relative overflow-hidden">
       <div className="absolute -right-4 -top-4 text-[80px] opacity-10">🥇</div>
       <div className="bg-accent-soft border border-ink rounded text-ink text-[11px] font-bold px-2 py-0.5 inline-block mb-3">Completed</div>
       <h4 className="text-lg font-bold text-ink relative z-10">Grandmaster</h4>
       <p className="text-xs text-ink-muted mb-4 relative z-10">Reach the highest rank tier.</p>
       <div className="flex items-center gap-2 text-ink font-bold text-sm">
          <CheckCircle2 className="w-5 h-5" /> Mastered
       </div>
    </div>
  </div>
);

export const EventsView = () => (
  <div className="p-4 sm:p-6 flex flex-col gap-6">
    {/* Featured Event Card */}
    <div className="relative bg-surface rounded-[2rem] border border-line p-6 sm:p-8 overflow-hidden group flex flex-col items-center text-center">
       <motion.div 
         animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.1, 1] }} 
         transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
         className="absolute inset-0" 
       />
       
       <Flame className="w-16 h-16 sm:w-20 sm:h-20 text-ink mb-4 relative z-10" />
       
       <div className="bg-accent text-ink text-[11px] sm:text-xs font-black px-3 py-1 rounded-full mb-2 relative z-10">
          Live Now
       </div>
       
       <h2 className="text-3xl sm:text-4xl font-display font-black text-ink tracking-tighter relative z-10">Weekend Rush</h2>
       <p className="text-ink text-sm mt-3 max-w-sm relative z-10">Double XP and 2x Coin drops in all Multiplayer matches until Monday!</p>
       
       <div className="mt-8 flex gap-4 w-full relative z-10">
          <button className="flex-1 bg-accent hover:bg-accent text-ink font-black py-4 rounded-xl transition-colors">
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
          <div className="w-12 h-12 rounded-full border-4 border-line-strong mb-2 overflow-hidden bg-surface flex items-center justify-center font-black text-ink text-sm">AL</div>
          <span className="text-xs font-bold text-ink mb-2">Alex</span>
          <div className="w-full h-24 rounded-t-lg border-t-2 border-line-strong flex justify-center pt-2 bg-surface">
             <span className="text-xl font-black text-ink">2</span>
          </div>
       </div>
       {/* 1st Place */}
       <div className="flex-1 flex flex-col items-center relative z-10">
          <Crown className="w-6 h-6 text-ink mb-1" />
          <div className="w-16 h-16 rounded-full border-4 border-ink mb-2 overflow-hidden bg-accent flex items-center justify-center font-black text-ink text-lg">VX</div>
          <span className="text-sm font-black text-ink mb-2">Viper_X</span>
          <div className="w-[110%] h-32 rounded-t-lg border-t-2 border-ink flex justify-center pt-3 bg-accent">
             <span className="text-2xl font-black text-ink">1</span>
          </div>
       </div>
       {/* 3rd Place */}
       <div className="flex-1 flex flex-col items-center">
          <div className="w-12 h-12 rounded-full border-4 border-ink mb-2 overflow-hidden bg-accent flex items-center justify-center font-black text-ink text-sm">SM</div>
          <span className="text-xs font-bold text-ink mb-2">Sam</span>
          <div className="w-full h-20 rounded-t-lg border-t-2 border-ink flex justify-center pt-2 bg-accent">
             <span className="text-xl font-black text-ink">3</span>
          </div>
       </div>
    </div>
    
    {/* Current Player Rank */}
    <div className="w-full bg-surface-soft border border-line rounded-xl p-4 flex items-center justify-between">
       <div className="flex items-center gap-4">
          <span className="text-xl font-black text-ink-muted w-8 text-center">42</span>
          <div className="w-10 h-10 rounded-full bg-ink p-[2px]">
             <div className="w-full h-full rounded-full bg-surface overflow-hidden flex items-center justify-center font-black text-xs text-ink">NX</div>
          </div>
          <h4 className="font-bold text-ink text-lg">NumanX_Pro</h4>
       </div>
       <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-ink" />
          <span className="text-ink font-bold tabular-nums">14,250 PTS</span>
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
      {activeMessages.length === 0 && <p className="text-ink-muted text-center py-10 text-xs font-bold">No Messages</p>}
      {activeMessages.map(msg => msg.isGift ? (
        <div key={msg.id} className="bg-surface-soft border border-line p-4 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-surface-soft transition-colors relative overflow-hidden group">
           <div className="absolute left-0 top-0 bottom-0 w-1 bg-ink" />
           <div className="w-12 h-12 bg-surface rounded-xl flex items-center justify-center border border-line group-hover:scale-110 transition-transform">
              <Gift className="w-6 h-6 text-ink" />
           </div>
           <div className="flex-1">
              <div className="flex justify-between items-start mb-1">
                 <h4 className="text-ink font-bold text-sm">{msg.title}</h4>
                 <span className="text-[11px] text-ink">{msg.time}</span>
              </div>
              <p className="text-xs text-ink">{msg.desc}</p>
           </div>
           {msg.claimed ? (
             <span className="px-4 py-2 text-ink font-bold text-xs">Claimed</span>
           ) : (
             <button onClick={() => claimGift(msg.id)} className="px-4 py-2 bg-ink hover:bg-ink text-white font-bold text-xs rounded-lg hover:text-ink hover:text-white">Claim</button>
           )}
        </div>
      ) : (
        <div key={msg.id} className="bg-surface-soft border border-line p-4 rounded-2xl flex items-center gap-4 cursor-pointer hover:bg-surface-soft transition-colors group">
           <div className="w-12 h-12 bg-surface rounded-xl flex items-center justify-center border border-line opacity-50">
              <Mail className="w-6 h-6 text-ink" />
           </div>
           <div className="flex-1 opacity-60 group-hover:opacity-100 transition-opacity">
              <div className="flex justify-between items-start mb-1">
                 <h4 className="text-ink font-bold text-sm">{msg.title}</h4>
                 <span className="text-[11px] text-ink-muted">{msg.time}</span>
              </div>
              <p className="text-xs text-ink-muted">{msg.desc}</p>
           </div>
           <button onClick={(e) => { e.stopPropagation(); deleteMsg(msg.id); }} className="px-3 py-1 bg-surface-soft hover:bg-danger/10 hover:text-danger text-ink-muted font-bold text-[11px] rounded-lg">Delete</button>
        </div>
      ))}
    </div>
  );
};

export const SocialView = () => {
  const [friends, setFriends] = React.useState(() => {
    const fallback = [
      { name: "NeonRider", rank: "Platinum", status: "In Match", color: "text-ink", bg: "bg-accent" },
      { name: "CubeMaster", rank: "Gold", status: "Simulated", color: "text-ink-muted", bg: "bg-line-strong" },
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
      setFriends([{ name: newFriend, rank: "Bronze", status: "Added on this device", color: "text-ink-muted", bg: "bg-line-strong" }, ...friends]);
      setNewFriend('');
      setAdding(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4">
      <PracticeNotice />
      <div className="flex flex-col gap-2 pb-4 border-b border-line">
         <div className="flex items-center justify-between">
            <h3 className="font-display text-ink font-bold text-lg">Friends</h3>
            <button onClick={() => setAdding(!adding)} className="text-ink text-xs font-bold flex items-center gap-1 hover:text-ink transition-colors">
               Add Friend <PlusIcon />
            </button>
         </div>
         {adding && (
           <form onSubmit={addFriend} className="flex gap-2 mt-2">
             <input autoFocus value={newFriend} onChange={e => setNewFriend(e.target.value)} type="text" placeholder="Enter username..." className="flex-1 bg-surface-soft border border-line rounded-lg px-3 py-2 text-ink text-sm outline-none focus:border-ink" />
             <button type="submit" className="bg-ink text-white font-bold text-xs px-4 rounded-lg">Add</button>
           </form>
         )}
      </div>
      
      {friends.map((friend, i) => (
        <div key={i} className="flex items-center justify-between bg-surface-soft border border-line p-3 rounded-xl hover:bg-surface-soft transition-colors cursor-pointer group">
           <div className="flex items-center gap-3">
              <div className="relative">
                 <div className="w-10 h-10 bg-surface rounded-full border border-line overflow-hidden flex items-center justify-center font-black text-xs text-ink">
                    {(friend.name || 'F').slice(0, 2)}
                 </div>
                 <div className={cn("absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-line", friend.bg)} />
              </div>
              <div>
                 <h4 className="text-ink font-bold text-sm tracking-wide">{friend.name} <span className="text-[11px] text-ink-muted font-normal ml-1">{friend.rank}</span></h4>
                 <p className={cn("text-[11px] font-bold", friend.color)}>{friend.status}</p>
              </div>
           </div>
           <button
              onClick={() => {
                audio.playTap();
                setSocialNotice(`Local challenge logged for ${friend.name}! Launch Ghost Rival mode to play against a simulated rival.`);
              }}
              aria-label={`Challenge ${friend.name}`}
              className="w-8 h-8 rounded-full bg-surface-soft hover:bg-ink hover:text-ink flex items-center justify-center border border-line transition-colors hover:text-ink hover:text-white"
           >
              <Sword className="w-4 h-4 text-inherit opacity-70" />
           </button>
        </div>
      ))}

      {socialNotice && (
        <div role="status" className="p-3 rounded-xl bg-surface-soft border border-line text-ink text-xs font-bold text-center">
          {socialNotice}
        </div>
      )}

      <button onClick={() => setSocialNotice('External social account linking is disabled in offline-capable client mode. Use your Friend Code in Profile to share locally.')} className="w-full py-4 border-2 border-dashed border-line hover:border-line-strong rounded-xl text-ink-muted hover:text-ink font-bold text-sm transition-colors mt-2">
         Connect Social Accounts
      </button>
    </div>
  );
};

const PlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>;

export const InventoryView = () => (
  <div className="p-4 sm:p-6">
    <div className="flex gap-4 mb-6 scrollbar-hide overflow-x-auto">
       <button className="px-4 py-1.5 bg-surface-soft text-ink text-xs font-bold border border-ink rounded-full whitespace-nowrap">Powerups (3)</button>
       <button className="px-4 py-1.5 bg-surface-soft text-ink-muted hover:text-ink text-xs font-bold border border-line rounded-full transition-colors whitespace-nowrap">Materials (0)</button>
    </div>

    <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
       {[1, 2, 3].map(i => (
          <div key={i} className="aspect-square border border-line rounded-2xl flex flex-col items-center justify-center relative group cursor-pointer hover:border-ink transition-colors bg-surface-soft">
             <div className="absolute top-2 right-2 bg-surface rounded text-[11px] font-bold text-ink px-1.5">x5</div>
             <Zap className="w-8 h-8 text-ink group-hover:scale-110 transition-transform duration-300" />
             <span className="absolute bottom-2 text-[11px] sm:text-[11px] text-ink font-bold text-center px-1">Bomb</span>
          </div>
       ))}
       {/* Empty slots */}
       {[1, 2, 3, 4, 5].map(i => (
          <div key={`empty-${i}`} className="aspect-square bg-surface-soft border border-dashed border-line rounded-2xl flex items-center justify-center opacity-30">
          </div>
       ))}
    </div>
  </div>
);

function cn(...inputs: any[]) {
    return inputs.filter(Boolean).join(' ');
}
