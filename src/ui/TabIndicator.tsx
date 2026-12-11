import React, { useLayoutEffect, useRef } from 'react';
import { revealInStrip } from './revealInStrip';

/**
 * Put as the first child of a `.nx-tabbar`. It finds the selected `.nx-tab` (aria-pressed or
 * aria-selected) and slides a yellow pill with an ink edge behind it, like the design repo's
 * sliding tab underline. When the selection changes it scrolls the bar (only the bar) to show it. Without it (or before it measures) the tabs keep their own selected style.
 */
export function TabIndicator() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const pill = ref.current;
    const bar = pill?.parentElement;
    if (!pill || !bar) return;

    let shown: HTMLElement | null = null;
    const place = () => {
      const tab = bar.querySelector<HTMLElement>('.nx-tab[aria-pressed="true"], .nx-tab[aria-selected="true"]');
      if (!tab) {
        bar.removeAttribute('data-sliding');
        return;
      }
      if (tab !== shown) {
        // Only on a new selection, so a swipe through the tabs is never undone by a re-render.
        shown = tab;
        revealInStrip(bar, tab);
      }
      pill.style.width = `${tab.offsetWidth}px`;
      pill.style.height = `${tab.offsetHeight}px`;
      pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
      if (!bar.hasAttribute('data-sliding')) {
        // First placement: jump into position, then let later moves slide.
        pill.getBoundingClientRect();
        bar.setAttribute('data-sliding', '');
      }
    };

    place();
    const mo = new MutationObserver(place);
    mo.observe(bar, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected'], childList: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    ro?.observe(bar);
    bar.querySelectorAll('.nx-tab').forEach((t) => ro?.observe(t));
    return () => {
      mo.disconnect();
      ro?.disconnect();
      bar.removeAttribute('data-sliding');
    };
  }, []);

  return <span ref={ref} className="nx-tab-indicator" aria-hidden="true" />;
}
