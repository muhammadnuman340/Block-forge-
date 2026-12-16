import { useEffect, useRef } from 'react';

type TimerId = ReturnType<typeof setTimeout>;

/** The timer functions a tracker uses (tests pass fakes). */
export interface TimerApi {
    setTimeout: (fn: () => void, ms: number) => TimerId;
    clearTimeout: (id: TimerId) => void;
}

/** Remembers every timer it starts, so they can all be cancelled at once. */
export interface TimeoutTracker {
    /** Starts a timer that forgets itself once it has run. */
    schedule: (fn: () => void, delayMs: number) => TimerId;
    /** Cancels every timer still waiting. */
    clearAll: () => void;
    /** How many timers are still waiting. */
    pending: () => number;
}

export function createTimeoutTracker(
    api: TimerApi = {
        setTimeout: (fn, ms) => setTimeout(fn, ms),
        clearTimeout: id => clearTimeout(id),
    }
): TimeoutTracker {
    const ids = new Set<TimerId>();
    return {
        schedule(fn, delayMs) {
            const id = api.setTimeout(() => {
                ids.delete(id);
                fn();
            }, delayMs);
            ids.add(id);
            return id;
        },
        clearAll() {
            for (const id of ids) api.clearTimeout(id);
            ids.clear();
        },
        pending: () => ids.size,
    };
}

/**
 * A timeout tracker that lives as long as the component and cancels whatever is still waiting
 * when the component goes away, so no sound, shake or state update fires after leaving a game.
 * The returned object never changes, so it is safe in hook dependency lists.
 */
export function useTrackedTimeouts(): TimeoutTracker {
    const ref = useRef<TimeoutTracker | null>(null);
    if (ref.current === null) ref.current = createTimeoutTracker();
    const tracker = ref.current;
    useEffect(() => () => tracker.clearAll(), [tracker]);
    return tracker;
}
