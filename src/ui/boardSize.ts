import { useEffect, useState } from 'react';

/**
 * One board size for the whole app: the home screen's picker, the modes screen's switch and a
 * mode's detail screen all read and write it, so the size you pick anywhere is the size you play.
 */
export type BoardSize = 6 | 8 | 10;
export const BOARD_SIZES: { size: BoardSize; label: string; desc: string }[] = [
  { size: 6, label: '6×6', desc: 'Fast' },
  { size: 8, label: '8×8', desc: 'Classic' },
  { size: 10, label: '10×10', desc: 'Strategic' },
];

const KEY = 'nx_board_size';
const OLD_KEY = 'nx_modes_grid_size'; // used by the modes screen before sizes were shared
const EVENT = 'nx-board-size';

const valid = (v: number): v is BoardSize => v === 6 || v === 8 || v === 10;

export function getBoardSize(): BoardSize {
  try {
    const v = Number(localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY));
    return valid(v) ? v : 8;
  } catch {
    return 8;
  }
}

export function setBoardSize(size: number): BoardSize {
  const s: BoardSize = valid(size) ? size : 8;
  try { localStorage.setItem(KEY, String(s)); } catch { /* private mode */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT, { detail: s }));
  return s;
}

/** The shared board size, kept in step across every screen that shows a picker. */
export function useBoardSize(): [BoardSize, (size: number) => void] {
  const [size, setSize] = useState<BoardSize>(() => getBoardSize());
  useEffect(() => {
    const on = (e: Event) => setSize((e as CustomEvent<BoardSize>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [size, (s: number) => setSize(setBoardSize(s))];
}
