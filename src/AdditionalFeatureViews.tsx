import React from 'react';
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
