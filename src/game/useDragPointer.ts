import { useEffect, useRef, type RefObject } from 'react';
import { useLatest } from './useLatest';

/** What a drag does with the window's pointer events while a piece is held. */
export interface DragPointerHandlers {
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
    cancel: (e?: Event) => void;
    lostCapture: (e: PointerEvent) => void;
}

export const NO_DRAG_HANDLERS: DragPointerHandlers = {
    move: () => {},
    up: () => {},
    cancel: () => {},
    lostCapture: () => {},
};

/**
 * Listens to the window's pointer events while `active` is true. The listeners are added once
 * when a drag starts and removed when it ends; they call the newest handlers, so moving over a
 * new square, the clock ticking or any other render does not remove and add them again.
 */
export function useDragPointer(active: boolean, handlers: DragPointerHandlers): void {
    const latest = useLatest(handlers);
    useEffect(() => {
        if (!active) return;
        const move = (e: PointerEvent) => latest.current.move(e);
        const up = (e: PointerEvent) => latest.current.up(e);
        const cancel = (e: Event) => latest.current.cancel(e);
        const lost = (e: PointerEvent) => latest.current.lostCapture(e);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('blur', cancel);
        window.addEventListener('lostpointercapture', lost);
        return () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', cancel);
            window.removeEventListener('blur', cancel);
            window.removeEventListener('lostpointercapture', lost);
        };
    }, [active, latest]);
}

/** The floating piece's place on screen, as a GPU transform (no layout work per frame). */
export function cloneTransform(x: number, y: number): string {
    const r = (n: number) => Math.round(n * 100) / 100;
    return `translate3d(${r(x)}px, ${r(y)}px, 0)`;
}

/**
 * Moves the floating piece to the finger once per animation frame by setting its transform.
 * `request()` asks for a move to the newest finger position in `posRef`; a frame still waiting
 * is dropped when the drag ends.
 */
export function useDragClonePosition(
    cloneRef: RefObject<HTMLElement | null>,
    posRef: RefObject<{ x: number; y: number }>,
    active: boolean
): () => void {
    const frameRef = useRef(0);
    useEffect(() => {
        if (!active) return;
        return () => {
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
            frameRef.current = 0;
        };
    }, [active]);
    // The refs never change, so the function is made once and stays the same between renders
    const requestRef = useRef<(() => void) | null>(null);
    if (requestRef.current === null) {
        requestRef.current = () => {
            if (frameRef.current) return;
            frameRef.current = requestAnimationFrame(() => {
                frameRef.current = 0;
                const el = cloneRef.current;
                const pos = posRef.current;
                if (el && pos) el.style.transform = cloneTransform(pos.x, pos.y);
            });
        };
    }
    return requestRef.current;
}
