import { useLayoutEffect, useRef, type MutableRefObject } from 'react';

/**
 * A ref that always holds the newest value from the last render. Listeners bound once can call
 * `ref.current(...)` and still see current state, instead of being removed and added again on
 * every render.
 */
export function useLatest<T>(value: T): MutableRefObject<T> {
    const ref = useRef(value);
    useLayoutEffect(() => {
        ref.current = value;
    });
    return ref;
}
