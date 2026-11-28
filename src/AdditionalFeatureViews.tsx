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

type InboxMessage = { id: string; title: string; desc: string; isGift: boolean; time: string; link?: { href: string; label: string }; claimed?: boolean; deleted?: boolean };

// Real messages only: a one-time welcome gift and where to read the privacy policy.
const DEFAULT_INBOX: InboxMessage[] = [
  { id: '1', title: 'Welcome to Block Forge', desc: 'A starter gift of 250 coins. Spend them on themes and power-ups in the Store.', isGift: true, time: 'Welcome' },
  { id: 'privacy', title: 'Your privacy', desc: 'No accounts, no ads, no tracking. Your progress stays on this device.', isGift: false, time: 'Info', link: { href: '/privacy.html', label: 'Read the privacy policy' } },
];

export const InboxView = () => {
  const [messages, setMessages] = React.useState<InboxMessage[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('nx_inbox') || 'null');
      if (!Array.isArray(parsed)) return DEFAULT_INBOX;
      // Keep the player's claimed and deleted state; drop old sample messages that described events that never happened.
      return DEFAULT_INBOX.map(def => {
        const saved = parsed.find((m: any) => m && m.id === def.id);
        return saved ? { ...def, claimed: Boolean(saved.claimed), deleted: Boolean(saved.deleted) } : def;
      });
    } catch {
      return DEFAULT_INBOX;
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
      {activeMessages.length === 0 && <p className="text-ink-muted text-center py-10 text-[15px]">No messages</p>}
      {activeMessages.map(msg => (
        <div key={msg.id} className="bg-surface border border-line p-4 rounded-2xl flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${msg.isGift ? 'bg-tangerine-soft text-tangerine-ink' : 'bg-mint-soft text-mint-ink'}`}>
              {msg.isGift ? <Gift className="w-5 h-5" aria-hidden="true" /> : <ShieldAlert className="w-5 h-5" aria-hidden="true" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-start gap-2">
                <h4 className="font-display text-[16px] font-bold text-ink leading-tight">{msg.title}</h4>
                <span className="text-[13px] text-ink-muted shrink-0">{msg.time}</span>
              </div>
              <p className="text-[14px] text-ink-muted mt-0.5 leading-snug">{msg.desc}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            {msg.link && (
              <a href={msg.link.href} className="min-h-[44px] px-4 inline-flex items-center rounded-xl bg-accent-soft border-[1.5px] border-ink text-ink text-[14px] font-bold hover:bg-accent transition-colors">
                {msg.link.label}
              </a>
            )}
            {msg.isGift && (msg.claimed ? (
              <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink-muted px-2"><Check className="w-4 h-4" aria-hidden="true" /> Claimed</span>
            ) : (
              <button type="button" onClick={() => claimGift(msg.id)} className="min-h-[44px] px-5 rounded-xl bg-ink text-white font-display font-bold text-[15px] hover:bg-[#2a2a2a] transition-colors">Claim 250 coins</button>
            ))}
            {(!msg.isGift || msg.claimed) && (
              <button type="button" onClick={() => deleteMsg(msg.id)} className="min-h-[44px] px-4 rounded-xl text-ink-muted hover:text-danger hover:bg-danger/10 text-[14px] font-semibold transition-colors">Delete</button>
            )}
          </div>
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
