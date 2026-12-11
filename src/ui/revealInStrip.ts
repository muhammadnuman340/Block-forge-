/**
 * Scroll a tab strip just enough to show `el`, moving only the strip itself. Unlike
 * scrollIntoView this never scrolls the sheet or page around the strip.
 */
export function revealInStrip(strip: HTMLElement, el: HTMLElement, pad = 16) {
  const s = strip.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (strip.scrollWidth > strip.clientWidth) {
    if (r.left < s.left + pad) strip.scrollLeft -= s.left + pad - r.left;
    else if (r.right > s.right - pad) strip.scrollLeft += r.right - (s.right - pad);
  }
  if (strip.scrollHeight > strip.clientHeight) {
    if (r.top < s.top + pad) strip.scrollTop -= s.top + pad - r.top;
    else if (r.bottom > s.bottom - pad) strip.scrollTop += r.bottom - (s.bottom - pad);
  }
}
