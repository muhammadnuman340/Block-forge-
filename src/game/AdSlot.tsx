import React from 'react';
import { BANNER_HEIGHT, isAdLayoutPreview, setBannerVisible, shouldReserveBanner, type AdPlacement } from '../ads';

/**
 * Reserved space for a banner ad at the bottom of a screen. Renders nothing while ads are off,
 * so players see no empty box. With ads on, the native banner is drawn over this space.
 */
export const AdSlot = ({ placement }: { placement: AdPlacement }) => {
  const reserve = shouldReserveBanner();
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!reserve) return;
    // The native banner sits on top of this box: tell it how far up from the screen bottom.
    const place = () => {
      const r = ref.current?.getBoundingClientRect();
      const bottomOffset = r ? Math.max(0, window.innerHeight - r.top - BANNER_HEIGHT) : 0;
      setBannerVisible(placement, true, bottomOffset);
    };
    place();
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('resize', place); setBannerVisible(placement, false); };
  }, [placement, reserve]);
  if (!reserve) return null;
  return (
    <div
      ref={ref}
      data-ad-slot={placement}
      aria-hidden="true"
      className="w-full shrink-0 flex items-start justify-center"
      style={{ height: `calc(${BANNER_HEIGHT}px + env(safe-area-inset-bottom, 0px))` }}
    >
      {isAdLayoutPreview() && (
        <div className="w-[320px] max-w-full rounded-md border border-dashed border-line-strong text-[13px] text-ink-muted flex items-center justify-center" style={{ height: BANNER_HEIGHT }}>
          Ad space (layout preview)
        </div>
      )}
    </div>
  );
};
