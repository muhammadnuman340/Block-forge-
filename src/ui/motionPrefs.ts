/**
 * True when the player asked for less motion: the in-game "Reduce motion" or "Battery saver"
 * setting (classes on <html>), or the system's prefers-reduced-motion.
 */
export function prefersLessMotion(): boolean {
  if (typeof document === 'undefined') return true;
  const cl = document.documentElement.classList;
  if (cl.contains('reduce-motion') || cl.contains('battery-saver')) return true;
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
