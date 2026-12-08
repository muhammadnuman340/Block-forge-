import React, { useEffect, useRef, useState } from 'react';
import { Bomb, CalendarClock, Check, Coins, Copy, Flame, Gem, Gift, Hammer, Magnet, Palette, Shuffle, Snowflake, Sparkles, Ticket, Zap } from 'lucide-react';
import { audio } from './AudioEngine';
import {
  getCoins,
  getEventTokens,
  getGems,
  migrateStorageOnce,
  subscribeToEconomyUpdates,
} from './EconomyManager';
import { ALL_THEMES, purchaseThemeById } from './ThemesSystem';
import { msUntilNextUtcDay, msUntilNextUtcMonday, formatTimeLeft } from './EventsSystem';
import {
  FREE_BOX,
  POWER_UP_PACKS,
  TOKEN_SHOP,
  WEEKLY_THEME_DISCOUNT,
  buyWeeklyBundle,
  buyWithCoins,
  buyWithTokens,
  claimFreeBox,
  getWeeklyShelf,
  isFreeBoxClaimed,
  isWeeklyBought,
  pickWeeklyTheme,
  type BuyResult,
  type StoreItem, markWeeklyStockSeen } from './storeCatalog';
import { TabIndicator } from './ui/TabIndicator';

// Real-money items (coin packs, bundles, remove ads) are not built yet. They need Google Play
// billing, so they will be added together with it at publish time, and this switch turned on.
// Until then the store sells only for coins, gems and event tokens earned in play.
export const REAL_MONEY_STORE_ENABLED = false;

/** Paid themes from the Themes screen, with the same names and prices. */
export const THEMES_STORE = ALL_THEMES
  .filter(t => (t.price ?? 0) > 0 && !t.lockedReason)
  .map(t => ({
    id: t.id,
    themeId: t.id,
    name: t.title,
    price: t.price as number,
    currency: (t.currencyType === 'gems' ? 'gems' : 'coins') as 'coins' | 'gems',
  }));

type Tab = 'week' | 'themes' | 'powerups' | 'tokens';
type Currency = 'coins' | 'gems' | 'tokens';

const CURRENCY_ICON: Record<Currency, React.ComponentType<{ className?: string }>> = {
  coins: Coins,
  gems: Gem,
  tokens: Sparkles,
};
const CURRENCY_TONE: Record<Currency, string> = {
  coins: 'bg-tangerine-soft text-tangerine-ink',
  gems: 'bg-sky-soft text-sky-ink',
  tokens: 'bg-mint-soft text-mint-ink',
};

const ITEM_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  p1: Hammer, p2: Shuffle, p3: Flame, p4: Copy, p5: Ticket,
  e_ticket: Ticket, e_hammers: Hammer, e_shuffles: Shuffle, e_coins: Coins, e_phoenix: Zap,
  w_starter: Hammer, w_blast: Bomb, w_combo: Flame, w_freeze: Snowflake, w_builder: Magnet,
  w_phoenix: Zap, w_gold: Sparkles, w_clone: Copy, w_tickets: Ticket,
};

const isOwned = (id: string) => {
  try { return localStorage.getItem(`nx_theme_owned_${id}`) === 'true'; } catch { return false; }
};

interface Pending {
  title: string;
  gives: string;
  price: number;
  currency: Currency;
  run: () => BuyResult;
  done: string;
}

const Price = ({ amount, currency }: { amount: number; currency: Currency }) => {
  const Icon = CURRENCY_ICON[currency];
  return (
    <span className="inline-flex items-center gap-1.5 font-display font-bold text-[15px] text-ink tabular-nums">
      <Icon className="w-4 h-4" aria-hidden="true" />
      {amount.toLocaleString()} <span className="sr-only">{currency}</span>
    </span>
  );
};

const ItemCard = ({
  Icon, tone, title, gives, footer, action,
}: {
  Icon: React.ComponentType<{ className?: string }>;
  tone: string;
  title: string;
  gives: string;
  footer: React.ReactNode;
  action: React.ReactNode;
}) => (
  <article className="bg-surface border border-line rounded-card p-4 flex flex-col gap-3">
    <div className="flex items-start gap-3">
      <div className={`w-11 h-11 rounded-btn flex items-center justify-center shrink-0 ${tone}`}>
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="font-display text-[17px] font-bold text-ink leading-tight">{title}</h3>
        <p className="text-[14px] text-ink-muted mt-0.5 leading-snug">{gives}</p>
      </div>
    </div>
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">{footer}</div>
      {action}
    </div>
  </article>
);

const BuyButton = ({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="min-h-[44px] px-5 rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] hover:bg-ink/85 transition-colors disabled:bg-surface-soft disabled:text-ink-muted disabled:border disabled:border-line shrink-0"
  >
    {label}
  </button>
);

export default function PremiumShop() {
  const [activeTab, setActiveTab] = useState<Tab>('week');
  const [balances, setBalances] = useState(() => ({ coins: getCoins(), gems: getGems(), tokens: getEventTokens() }));
  const [now, setNow] = useState(() => Date.now());
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, force] = useState(0);
  const buyRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    migrateStorageOnce();
    const sync = () => setBalances({ coins: getCoins(), gems: getGems(), tokens: getEventTokens() });
    const unsub = subscribeToEconomyUpdates(sync);
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => { unsub(); window.clearInterval(t); };
  }, []);

  useEffect(() => {
    if (activeTab === 'week') markWeeklyStockSeen(now);
  }, [activeTab, now]);

  useEffect(() => {
    if (!pending) return;
    buyRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPending(null); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [pending]);

  const tabs: { id: Tab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'week', label: 'This week', Icon: CalendarClock },
    { id: 'themes', label: 'Themes', Icon: Palette },
    { id: 'powerups', label: 'Power-ups', Icon: Zap },
    { id: 'tokens', label: 'Token shop', Icon: Sparkles },
  ];

  const ask = (p: Pending) => {
    audio.playTap();
    setError(null);
    setNotice(null);
    setPending(p);
  };

  const confirm = () => {
    if (!pending) return;
    const res = pending.run();
    if (!res.ok) {
      audio.playInvalid();
      setError(res.reason);
      return;
    }
    audio.playChestOpen();
    setNotice(pending.done);
    setPending(null);
    setError(null);
    force(n => n + 1);
  };

  const claimFree = () => {
    const res = claimFreeBox();
    if (!res.ok) {
      audio.playInvalid();
      setNotice(res.reason);
      return;
    }
    audio.playChestOpen();
    setNotice('Added 150 coins and 1 hammer.');
    force(n => n + 1);
  };

  const resetIn = formatTimeLeft(msUntilNextUtcDay(now)).replace(' left', '');

  const renderWeek = () => {
    const freeClaimed = isFreeBoxClaimed(now);
    const shelf = getWeeklyShelf(now);
    const restockIn = formatTimeLeft(msUntilNextUtcMonday(now)).replace(' left', '');
    // Theme of the week: a paid theme you don't own yet, 30% off until Monday
    const weekTheme = pickWeeklyTheme(THEMES_STORE.filter(t => !isOwned(t.themeId)), now);
    const weekThemePrice = weekTheme ? Math.floor(weekTheme.price * (1 - WEEKLY_THEME_DISCOUNT)) : 0;
    return (
      <div className="flex flex-col gap-3">
        <div className="bg-accent rounded-card border-[1.5px] border-ink p-3.5 flex items-center gap-3" data-testid="store-week-banner">
          <CalendarClock className="w-6 h-6 shrink-0 text-ink" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-display font-bold text-[15px] text-ink leading-tight">New stock every Monday</p>
            <p className="text-[13px] text-ink">Next restock in <span className="font-semibold tabular-nums">{restockIn}</span> (00:00 UTC).</p>
          </div>
        </div>

        <ItemCard
          Icon={Gift}
          tone="bg-tangerine-soft text-tangerine-ink"
          title={FREE_BOX.name}
          gives={`${FREE_BOX.gives} A new box every day, in ${resetIn}.`}
          footer={<span className="font-display font-bold text-[15px] text-ink">Free</span>}
          action={<BuyButton label={freeClaimed ? 'Claimed' : 'Claim'} disabled={freeClaimed} onClick={claimFree} />}
        />

        {weekTheme && (
          <ItemCard
            Icon={Palette}
            tone="bg-violet-soft text-violet-ink"
            title={`Theme of the week: ${weekTheme.name}`}
            gives="New board and block colours, 30% off until Monday."
            footer={
              <span className="flex items-center gap-2 flex-wrap">
                <Price amount={weekThemePrice} currency={weekTheme.currency} />
                <span className="text-[13px] text-ink-muted line-through tabular-nums">
                  <span className="sr-only">Usually </span>{weekTheme.price.toLocaleString()}
                </span>
              </span>
            }
            action={
              <BuyButton
                label="Buy"
                onClick={() => ask({
                  title: `${weekTheme.name} theme`,
                  gives: 'Unlocks the theme and switches to it now.',
                  price: weekThemePrice,
                  currency: weekTheme.currency,
                  run: () => {
                    const res = purchaseThemeById(weekTheme.themeId, weekThemePrice);
                    if (!res.success) return { ok: false, reason: res.error || 'Could not unlock this theme.' };
                    try { localStorage.setItem('nx_active_theme', weekTheme.themeId); } catch { /* storage blocked */ }
                    window.dispatchEvent(new Event('theme_changed'));
                    return { ok: true };
                  },
                  done: `${weekTheme.name} unlocked and switched on.`,
                })}
              />
            }
          />
        )}

        <h3 className="mt-1 text-[13px] font-semibold text-ink-muted">This week's bundles, one of each</h3>
        {shelf.map(item => {
          const bought = isWeeklyBought(item.id, now);
          const pct = Math.round((1 - item.price / item.normalPrice) * 100);
          return (
            <ItemCard
              key={item.id}
              Icon={ITEM_ICON[item.id] ?? Gift}
              tone="bg-coral-soft text-coral-ink"
              title={item.name}
              gives={`${item.gives} ${pct}% off.`}
              footer={
                <span className="flex items-center gap-2 flex-wrap">
                  <Price amount={item.price} currency="coins" />
                  <span className="text-[13px] text-ink-muted line-through tabular-nums">
                    <span className="sr-only">Usually </span>{item.normalPrice.toLocaleString()}
                  </span>
                </span>
              }
              action={
                <BuyButton
                  label={bought ? 'Bought' : 'Buy'}
                  disabled={bought}
                  onClick={() => ask({
                    title: item.name,
                    gives: item.gives,
                    price: item.price,
                    currency: 'coins',
                    run: () => buyWeeklyBundle(item.id),
                    done: `Added: ${item.gives.split('.')[0]}.`,
                  })}
                />
              }
            />
          );
        })}
      </div>
    );
  };

  const renderThemes = () => (
    <div className="flex flex-col gap-3">
      <p className="text-[14px] text-ink-muted">Bought themes appear in Themes, where you can switch at any time.</p>
      {THEMES_STORE.map(theme => {
        const owned = isOwned(theme.themeId);
        return (
          <ItemCard
            key={theme.id}
            Icon={Palette}
            tone="bg-violet-soft text-violet-ink"
            title={theme.name}
            gives="New board and block colours."
            footer={owned ? <span className="inline-flex items-center gap-1.5 font-semibold text-[14px] text-success"><Check className="w-4 h-4" aria-hidden="true" /> Owned</span> : <Price amount={theme.price} currency={theme.currency} />}
            action={
              <BuyButton
                label={owned ? 'Owned' : 'Buy'}
                disabled={owned}
                onClick={() => ask({
                  title: `${theme.name} theme`,
                  gives: 'Unlocks the theme and switches to it now.',
                  price: theme.price,
                  currency: theme.currency,
                  run: () => {
                    const res = purchaseThemeById(theme.themeId);
                    if (!res.success) return { ok: false, reason: res.error || 'Could not unlock this theme.' };
                    try { localStorage.setItem('nx_active_theme', theme.themeId); } catch { /* storage blocked */ }
                    window.dispatchEvent(new Event('theme_changed'));
                    return { ok: true };
                  },
                  done: `${theme.name} unlocked and switched on.`,
                })}
              />
            }
          />
        );
      })}
    </div>
  );

  const renderPacks = (items: StoreItem[], currency: 'coins' | 'tokens', intro: string) => (
    <div className="flex flex-col gap-3">
      <p className="text-[14px] text-ink-muted">{intro}</p>
      {items.map(item => (
        <ItemCard
          key={item.id}
          Icon={ITEM_ICON[item.id] ?? Gift}
          tone={currency === 'tokens' ? 'bg-mint-soft text-mint-ink' : 'bg-tangerine-soft text-tangerine-ink'}
          title={item.name}
          gives={item.gives}
          footer={<Price amount={item.price} currency={currency} />}
          action={
            <BuyButton
              label="Buy"
              onClick={() => ask({
                title: item.name,
                gives: item.gives,
                price: item.price,
                currency,
                run: () => (currency === 'tokens' ? buyWithTokens(item) : buyWithCoins(item)),
                done: `Added: ${item.gives.split('.')[0]}.`,
              })}
            />
          }
        />
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-full w-full relative">
      <div className="px-4 pt-3 pb-3 sticky top-0 z-20 bg-surface border-b border-line flex flex-col gap-3">
        <ul className="grid grid-cols-3 gap-2" aria-label="Your balance">
          {(['coins', 'gems', 'tokens'] as Currency[]).map(c => {
            const Icon = CURRENCY_ICON[c];
            return (
              <li key={c} className={`rounded-btn px-3 py-2 flex items-center gap-2 ${CURRENCY_TONE[c]}`}>
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex flex-col">
                  <span className="text-[13px] font-semibold leading-none capitalize">{c}</span>
                  <span className="font-display font-bold text-[15px] tabular-nums leading-tight truncate">{balances[c].toLocaleString()}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="nx-tabbar">
          <TabIndicator />
          {tabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => { audio.playTap(); setActiveTab(tab.id); setNotice(null); }}
              className="nx-tab"
            >
              <tab.Icon aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 w-full p-4 pb-8 flex flex-col gap-3">
        <div role="status" aria-live="polite">
          {notice && (
            <p className="p-3 rounded-btn bg-accent-soft border border-line text-ink text-[14px] font-semibold text-center">{notice}</p>
          )}
        </div>

        {activeTab === 'week' && renderWeek()}
        {activeTab === 'themes' && renderThemes()}
        {activeTab === 'powerups' && renderPacks(POWER_UP_PACKS, 'coins', 'Optional tools for a better score. You never need them to play.')}
        {activeTab === 'tokens' && renderPacks(TOKEN_SHOP, 'tokens', 'Spend event tokens from Token hunt: 5 for each marked square you clear, up to 50 a game.')}

        <p className="mt-4 text-[13px] text-ink-muted text-center">
          Everything here is paid for with coins, gems and tokens you earn by playing. No real money. Saved on this device.
        </p>
      </div>

      {pending && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-scrim/40 p-4" onClick={() => setPending(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="buy-title"
            className="bg-surface border border-line w-full max-w-sm rounded-panel p-5 flex flex-col gap-4 shadow-float"
            onClick={e => e.stopPropagation()}
          >
            <div>
              <h2 id="buy-title" className="font-display text-[20px] font-bold text-ink leading-tight">{pending.title}</h2>
              <p className="text-[14px] text-ink-muted mt-1">{pending.gives}</p>
            </div>
            <dl className="rounded-btn bg-surface-soft border border-line p-3 grid grid-cols-2 gap-y-1 text-[14px] tabular-nums">
              <dt className="text-ink-muted">Price</dt>
              <dd className="text-right font-semibold text-ink">{pending.price.toLocaleString()} {pending.currency}</dd>
              <dt className="text-ink-muted">You have</dt>
              <dd className="text-right font-semibold text-ink">{balances[pending.currency].toLocaleString()} {pending.currency}</dd>
            </dl>
            {error && <p role="alert" className="text-[14px] font-semibold text-danger bg-danger/10 rounded-btn px-3 py-2">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => { audio.playTap(); setPending(null); setError(null); }}
                className="min-h-[48px] rounded-btn bg-surface border-[1.5px] border-ink text-ink font-display font-bold text-[15px] hover:bg-accent-soft transition-colors"
              >
                Cancel
              </button>
              <button
                ref={buyRef}
                type="button"
                onClick={confirm}
                className="min-h-[48px] rounded-btn bg-ink text-on-ink font-display font-bold text-[15px] hover:bg-ink/85 transition-colors"
              >
                Buy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
