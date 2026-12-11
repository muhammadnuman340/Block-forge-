/**
 * Start loading pictures before a screen needs them (1.4.0), so a 3D obstacle, the trophy or the
 * next world's scenery never pops in late. Offline: every file is in the app, so this only warms
 * the image cache. Each picture is asked for once per session.
 */
const asked = new Map<string, HTMLImageElement>();

export function preloadImages(urls: Iterable<string>): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) {
    if (asked.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    asked.set(url, img);
  }
}

/** For tests: how many pictures have been asked for. */
export const preloadedCount = () => asked.size;
