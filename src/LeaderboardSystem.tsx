import React, { useEffect, useState } from 'react';
import { Trophy, Medal, History } from 'lucide-react';
import { audio } from './AudioEngine';
import { getBestScore, getModeBestScore, subscribeToEconomyUpdates } from './EconomyManager';
import { getRecentGames, HISTORY_MAX } from './lifetimeStats';
import { RANK_TIERS, getRankProgress } from './game/GameTypes';
import { ALL_MODES } from './GameModesSystem';
import { TabIndicator } from './ui/TabIndicator';

// Ranks: your own records, all real and kept on this device. There is no online leaderboard,
// so no other players are shown (the old screen listed invented rivals, guilds and countries).
type Tab = 'badges' | 'modes' | 'games';

const SIZES = [6, 8, 10] as const;

export default function LeaderboardSystem() {
  const [tab, setTab] = useState<Tab>('badges');
  const [size, setSize] = useState<number>(8);
  const [, setTick] = useState(0);
  useEffect(() => subscribeToEconomyUpdates(() => setTick(t => t + 1)), []);

  const best = getBestScore();
  const progress = getRankProgress(best);
  const games = [...getRecentGames()].sort((a, b) => b.score - a.score).slice(0, 10);
  const modeName = (id: string) => ALL_MODES.find(m => m.id === id)?.title ?? id;

  const tabs: { id: Tab; label: string; Icon: typeof Trophy }[] = [
    { id: 'badges', label: 'Badges', Icon: Medal },
    { id: 'modes', label: 'Best by mode', Icon: Trophy },
    { id: 'games', label: 'Top games', Icon: History },
  ];

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[14px] text-ink-muted">Your own records on this device. The game is offline, so there is no online leaderboard.</p>

      <div className="nx-tabbar" role="group" aria-label="Ranks views">
        <TabIndicator />
        {tabs.map(t => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => { audio.playTap(); setTab(t.id); }} className="nx-tab">
            <t.Icon aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'badges' && (
        <section aria-labelledby="rank-now" className="flex flex-col gap-3">
          <div className="rounded-card border border-line p-4">
            <p className="text-[13px] text-ink-muted">Your badge, from your best score on any board</p>
            <h3 id="rank-now" className="font-display text-[28px] font-black text-ink leading-tight">{progress.tier}</h3>
            <p className="text-[14px] text-ink mt-1 tabular-nums">Best score {best.toLocaleString()}, {progress.nextLabel}</p>
          </div>
          <ol className="flex flex-col divide-y divide-line rounded-card border border-line">
            {[...RANK_TIERS].reverse().map(t => {
              const reached = best >= t.minScore;
              const current = t.name === progress.tier;
              return (
                <li key={t.name} className="flex items-center justify-between gap-3 px-4 min-h-[48px]">
                  <span className="text-[15px] font-bold text-ink flex items-center gap-2">
                    {t.name}
                    {current && <span className="px-2 min-h-[24px] inline-flex items-center rounded-full bg-accent border border-ink text-[13px]">Yours</span>}
                  </span>
                  <span className={reached ? 'text-[14px] font-semibold text-ink tabular-nums' : 'text-[14px] text-ink-muted tabular-nums'}>
                    {t.minScore === 0 ? 'From 0' : `${t.minScore.toLocaleString()} points`}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="text-[13px] text-ink-muted">The same badges show next to your score during a game.</p>
        </section>
      )}

      {tab === 'modes' && (
        <section aria-label="Best score in each mode" className="flex flex-col gap-3">
          <div className="nx-tabbar" role="group" aria-label="Board size">
            <TabIndicator />
            {SIZES.map(s => (
              <button key={s} type="button" aria-pressed={size === s} onClick={() => { audio.playTap(); setSize(s); }} className="nx-tab">
                {s}×{s}
              </button>
            ))}
          </div>
          <ul className="flex flex-col divide-y divide-line rounded-card border border-line">
            {ALL_MODES.map(m => {
              const score = getModeBestScore(m.id, size);
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 px-4 min-h-[48px]">
                  <span className="text-[15px] font-semibold text-ink">{m.title}</span>
                  <span className={score > 0 ? 'text-[15px] font-bold text-ink tabular-nums' : 'text-[14px] text-ink-muted'}>
                    {score > 0 ? score.toLocaleString() : 'Not played'}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {tab === 'games' && (
        <section aria-label="Your top games" className="flex flex-col gap-3">
          {games.length === 0 ? (
            <div className="rounded-card border border-dashed border-line p-6 text-center">
              <p className="text-[15px] font-semibold text-ink">No finished games yet</p>
              <p className="text-[14px] text-ink-muted mt-1">Finish a game and it shows up here.</p>
            </div>
          ) : (
            <ol className="flex flex-col divide-y divide-line rounded-card border border-line">
              {games.map((g, i) => (
                <li key={`${g.at}-${i}`} className="flex items-center gap-3 px-4 min-h-[56px]">
                  <span className="w-6 text-[15px] font-black text-ink tabular-nums">{i + 1}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold text-ink truncate">{modeName(g.mode)}, {g.gridSize}×{g.gridSize}</span>
                    <span className="block text-[13px] text-ink-muted">{new Date(g.at).toLocaleDateString()}</span>
                  </span>
                  <span className="text-[15px] font-bold text-ink tabular-nums">{g.score.toLocaleString()}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="text-[13px] text-ink-muted">From your last {HISTORY_MAX} finished games.</p>
        </section>
      )}
    </div>
  );
}
