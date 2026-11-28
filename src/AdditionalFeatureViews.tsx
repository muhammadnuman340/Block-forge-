import React from 'react';
import { PracticeNotice } from './PracticeNotice';
import { motion } from 'motion/react';
import { 
  CheckCircle2, Target, Trophy, Flame, Gift, Sword, Users, Box, Star, 
  Medal, Clock, ShieldAlert, Zap, LayoutGrid, Crown, ArrowRight, Check, Lock, Mail
} from 'lucide-react';
import { audio } from './AudioEngine';
import { claimIdempotentReward } from './EconomyManager';

export function claimInboxGift(id: string): boolean {
  const res = claimIdempotentReward(`inbox_gift_${id}`, 'coins', 250);
  return res.claimed || res.reason === 'Reward already claimed';
}

export const InboxView = () => {
  const [messages, setMessages] = React.useState<{id: string, title: string, desc: string, isGift: boolean, time: string, claimed?: boolean, deleted?: boolean}[]>(() => {
    const fallback = [
      { id: '1', title: 'System Reward', desc: 'Thanks for playing the beta. Here is a gift.', isGift: true, time: 'Just Now' },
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
                 <span className="text-[13px] text-ink">{msg.time}</span>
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
                 <span className="text-[13px] text-ink-muted">{msg.time}</span>
              </div>
              <p className="text-xs text-ink-muted">{msg.desc}</p>
           </div>
           <button onClick={(e) => { e.stopPropagation(); deleteMsg(msg.id); }} className="px-3 py-1 bg-surface-soft hover:bg-danger/10 hover:text-danger text-ink-muted font-bold text-[13px] rounded-lg">Delete</button>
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
                 <h4 className="text-ink font-bold text-sm tracking-wide">{friend.name} <span className="text-[13px] text-ink-muted font-normal ml-1">{friend.rank}</span></h4>
                 <p className={cn("text-[13px] font-bold", friend.color)}>{friend.status}</p>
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

function cn(...inputs: any[]) {
    return inputs.filter(Boolean).join(' ');
}
