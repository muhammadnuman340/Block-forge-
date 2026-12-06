import React from 'react';
import { BANNER_HEIGHT, isAdLayoutPreview, onAdStateChange, setBannerVisible, shouldRequestBanner, shouldReserveBanner, type AdPlacement } from '../ads';

/**
 * Space for a banner ad on the menu or the game-over screen (never during play).
 * It asks for a banner only when ads are on and the phone is online, and it takes space only
 * once a banner has loaded: offline, or with no ad to show, nothing changes on screen.
 * atScreenEdge: the slot touches the bottom of the screen, so it also covers the phone's
 * bottom inset; false when it sits above something else (the menu's bottom bar).
 */
export const AdSlot = ({ placement, atScreenEdge = true }: { placement: AdPlacement; atScreenEdge?: boolean }) => {
  const [, rerender] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    const off = onAdStateChange(rerender);
    window.addEventListener('online', rerender);
    window.addEventListener('offline', rerender);
    return () => { off(); window.removeEventListener('online', rerender); window.removeEventListener('offline', rerender); };
  }, []);
  const request = shouldRequestBanner(placement);
  const reserve = shouldReserveBanner(placement);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!request) return;
    // The native banner sits on top of this box: tell it how far up from the screen bottom.
    const place = () => {
      const r = ref.current?.getBoundingClientRect();
      const top = r ? (reserve ? r.top : r.bottom - BANNER_HEIGHT) : window.innerHeight - BANNER_HEIGHT;
      setBannerVisible(placement, true, Math.max(0, window.innerHeight - top - BANNER_HEIGHT));
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [placement, request, reserve]);
  React.useEffect(() => () => setBannerVisible(placement, false), [placement]);
  return (
    <div
      ref={ref}
      data-ad-slot={placement}
      aria-hidden="true"
      className="w-full shrink-0 flex items-start justify-center pointer-events-none"
      style={{ height: reserve ? (atScreenEdge ? `calc(${BANNER_HEIGHT}px + env(safe-area-inset-bottom, 0px))` : `${BANNER_HEIGHT}px`) : 0 }}
    >
      {reserve && isAdLayoutPreview() && (
        <div className="w-[320px] max-w-full rounded-nx-sm border border-dashed border-line-strong bg-surface text-[13px] text-ink-muted flex items-center justify-center" style={{ height: BANNER_HEIGHT }}>
          Ad space (layout preview)
        </div>
      )}
    </div>
  );
};
