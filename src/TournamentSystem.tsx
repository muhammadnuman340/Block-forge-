import React, { useEffect, useState } from 'react';
import { Clock, Play, Ticket, Trophy } from 'lucide-react';
import { audio } from './AudioEngine';
import { getModeBestScore, getTickets, spendTickets, subscribeToEconomyUpdates } from './EconomyManager';
import { formatTimeLeft, msUntilNextUtcMonday } from './EventsSystem';

interface TournamentProps {
  onPlayGame?: (size: number, mode?: string) => void;
}

// The weekly tournament is a seeded 3-minute run. Everything on this screen is real: the
// time until the Monday 00:00 UTC reset, the player's own best and their ticket balance.
// There is no online bracket, so there are no standings or payouts here.
export default function TournamentSystem({ onPlayGame }: TournamentProps) {
  const [tickets, setTickets] = useState(() => getTickets());
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState<string | null>(null);
  const best = getModeBestScore('weekly', 8);

  useEffect(() => {
    const unsub = subscribeToEconomyUpdates(() => setTickets(getTickets()));
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { unsub(); window.clearInterval(t); };
  }, []);

  const handlePlay = () => {
    if (!spendTickets(1)) {
      audio.playInvalid();
      setNotice('You need 1 ticket. Get tickets in the Store: 5 for 1,000 coins under Power-ups, or 1 for 30 tokens in the Token shop.');
      return;
    }
    setNotice(null);
    audio.playTap();
    onPlayGame?.(8, 'weekly');
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <section className="bg-surface border border-line rounded-2xl p-4 flex flex-col gap-4" aria-labelledby="weekly-title">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-violet-soft text-violet-ink">
            <Trophy className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 id="weekly-title" className="font-display text-[20px] font-bold text-ink leading-tight">Weekly tournament</h2>
            <p className="text-[14px] text-ink-muted mt-0.5 leading-snug">
              A 3-minute run on this week's pieces. The pieces are the same for everyone and change every Monday at 00:00 UTC.
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-soft border border-line p-3">
            <dt className="text-[13px] font-semibold text-ink-muted flex items-center gap-1.5"><Clock className="w-4 h-4" aria-hidden="true" /> Resets in</dt>
            <dd className="font-display text-[18px] font-bold text-ink tabular-nums mt-0.5">{formatTimeLeft(msUntilNextUtcMonday(now)).replace(' left', '')}</dd>
          </div>
          <div className="rounded-xl bg-surface-soft border border-line p-3">
            <dt className="text-[13px] font-semibold text-ink-muted flex items-center gap-1.5"><Ticket className="w-4 h-4" aria-hidden="true" /> Your tickets</dt>
            <dd className="font-display text-[18px] font-bold text-ink tabular-nums mt-0.5">{tickets}</dd>
          </div>
          <div className="rounded-xl bg-surface-soft border border-line p-3 col-span-2">
            <dt className="text-[13px] font-semibold text-ink-muted">Your best tournament score</dt>
            <dd className="font-display text-[24px] font-black text-ink tabular-nums mt-0.5">{best > 0 ? best.toLocaleString() : 'No runs yet'}</dd>
          </div>
        </dl>

        <div role="status" aria-live="polite">
          {notice && (
            <p className="p-3 rounded-xl bg-accent-soft border border-line text-ink text-[14px] font-semibold">{notice}</p>
          )}
        </div>

        <button
          type="button"
          onClick={handlePlay}
          className="min-h-[52px] w-full rounded-xl bg-ink text-white font-display font-bold text-[16px] inline-flex items-center justify-center gap-2 hover:bg-[#2a2a2a] transition-colors"
        >
          <Play className="w-5 h-5 fill-current" aria-hidden="true" /> Enter (1 ticket)
        </button>
      </section>

      <p className="text-[13px] text-ink-muted px-1">
        There is no online bracket. The game works offline and saves your scores on this device. Ranks, under Weekly, compares you with simulated rivals.
      </p>
    </div>
  );
}
