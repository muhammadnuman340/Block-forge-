import React, { useEffect, useState } from 'react';
import { CalendarDays, Play, Sparkles, Ticket, Trophy } from 'lucide-react';
import { audio } from './AudioEngine';
import { getDailySeed } from './PRNG';
import { getEventTokens, getTickets, hasUsedDailyTry, spendTickets, subscribeToEconomyUpdates } from './EconomyManager';
import { dailyInProgressSize } from './game/dailyResume';

// Events are the game's real time-based modes: everything here is driven by the
// clock (UTC) and by what the player has actually done on this device.

const DAY = 86_400_000;

export function msUntilNextUtcDay(now: number = Date.now()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now;
}

/** Weekly events reset at 00:00 UTC on Monday. */
export function msUntilNextUtcMonday(now: number = Date.now()): number {
  const d = new Date(now);
  const daysToMonday = (8 - d.getUTCDay()) % 7 || 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + daysToMonday) - now;
}

export function formatTimeLeft(ms: number): string {
  if (ms <= 0) return 'Ended';
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

type Tone = 'sky' | 'violet' | 'mint';
const TONE: Record<Tone, string> = {
  sky: 'bg-sky-soft text-sky-ink',
  violet: 'bg-violet-soft text-violet-ink',
  mint: 'bg-mint-soft text-mint-ink',
};

const EventCard = ({
  tone, Icon, tag, title, body, timeLeft, status, action, disabled, onPlay,
}: {
  tone: Tone;
  Icon: React.ComponentType<{ className?: string }>;
  tag: string;
  title: string;
  body: string;
  timeLeft: string;
  status: React.ReactNode;
  action: string;
  disabled?: boolean;
  onPlay: () => void;
}) => (
  <article className="bg-surface border border-line rounded-card p-4 flex flex-col gap-3">
    <div className="flex items-start gap-3">
      <div className={`w-11 h-11 rounded-btn flex items-center justify-center shrink-0 ${TONE[tone]}`}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[13px] font-semibold px-2 leading-[20px] rounded-full ${TONE[tone]}`}>{tag}</span>
          <span className="text-[13px] font-semibold text-ink-muted tabular-nums">{timeLeft}</span>
        </div>
        <h3 className="font-display text-[18px] font-bold text-ink mt-1.5 leading-tight">{title}</h3>
        <p className="text-[14px] text-ink-muted mt-0.5 leading-snug">{body}</p>
      </div>
    </div>
    <div className="flex items-center justify-between gap-3">
      <div className="text-[14px] text-ink">{status}</div>
      <button
        type="button"
        disabled={disabled}
        onClick={onPlay}
        className="min-h-[44px] px-5 rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] inline-flex items-center gap-1.5 hover:bg-ink/85 transition-colors disabled:bg-surface-soft disabled:text-ink-muted disabled:border disabled:border-line shrink-0"
      >
        {!disabled && <Play className="w-4 h-4 fill-current" aria-hidden="true" />}
        {action}
      </button>
    </div>
  </article>
);

export default function EventsSystem({ onPlayGame }: { onPlayGame?: (size: number, mode?: string) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [tickets, setTickets] = useState(() => getTickets());
  const [tokens, setTokens] = useState(() => getEventTokens());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    const unsub = subscribeToEconomyUpdates(() => {
      setTickets(getTickets());
      setTokens(getEventTokens());
    });
    return () => {
      window.clearInterval(t);
      unsub();
    };
  }, []);

  let dailyPlayed = false;
  /** Board size of today's Daily when it was left part-way and can be carried on. */
  let dailyResume: number | null = null;
  try {
    dailyResume = dailyInProgressSize(localStorage, getDailySeed());
    dailyPlayed = hasUsedDailyTry(getDailySeed()) && dailyResume === null;
  } catch {
    /* storage blocked */
  }

  const play = (mode: string) => {
    audio.playTap();
    onPlayGame?.(mode === 'daily' && dailyResume !== null ? dailyResume : 8, mode);
  };

  const enterWeekly = () => {
    if (!spendTickets(1)) {
      audio.playInvalid();
      setNotice('You need 1 ticket. Tickets are in the Store, under Power-ups.');
      return;
    }
    play('weekly');
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-[14px] text-ink-muted">A new day starts at 00:00 UTC: the daily challenge, daily missions, daily reward and the store's free box all reset then. The weekly tournament resets on Monday at 00:00 UTC.</p>

      {notice && (
        <p role="status" className="p-3 rounded-btn bg-accent-soft border border-line text-ink text-[14px] font-semibold text-center">
          {notice}
        </p>
      )}

      <EventCard
        tone="sky"
        Icon={CalendarDays}
        tag="Daily"
        title="Daily challenge"
        body="Same pieces for everyone today. One try: it starts with your first move, and you can leave and carry on later the same day."
        timeLeft={formatTimeLeft(msUntilNextUtcDay(now))}
        status={dailyPlayed ? <span className="font-semibold">Played today</span> : dailyResume !== null ? <span className="font-semibold">Saved, not finished</span> : <span className="font-semibold">Ready</span>}
        action={dailyPlayed ? 'Played' : dailyResume !== null ? 'Resume' : 'Play'}
        disabled={dailyPlayed}
        onPlay={() => play('daily')}
      />

      <EventCard
        tone="violet"
        Icon={Trophy}
        tag="Weekly"
        title="Weekly tournament"
        body="A 3-minute run on this week's pieces. Your best is saved on this device; there is no online bracket."
        timeLeft={formatTimeLeft(msUntilNextUtcMonday(now))}
        status={
          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
            <Ticket className="w-4 h-4" aria-hidden="true" /> {tickets} {tickets === 1 ? 'ticket' : 'tickets'}
          </span>
        }
        action="Enter (1 ticket)"
        onPlay={enterWeekly}
      />

      <EventCard
        tone="mint"
        Icon={Sparkles}
        tag="Always on"
        title="Token hunt"
        body="Clear lines through the marked squares: 5 tokens for each, up to 50 a game. Spend them in the Store, under Token shop."
        timeLeft="No end date"
        status={
          <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
            <Sparkles className="w-4 h-4" aria-hidden="true" /> {tokens} {tokens === 1 ? 'token' : 'tokens'}
          </span>
        }
        action="Play"
        onPlay={() => play('event')}
      />
    </div>
  );
}
