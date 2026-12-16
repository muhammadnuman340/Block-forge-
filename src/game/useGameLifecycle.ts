import { useEffect } from 'react';
import { useLatest } from './useLatest';

/**
 * Back presses for the game screen: the browser's history Back and, in the Android app, the
 * back button (sent as the same event by nativeBack.ts). Bound once; always calls the newest
 * handler. The handler should call preventDefault() when it used the press.
 */
export function useBackPress(handler: (e: Event) => void): void {
    const latest = useLatest(handler);
    useEffect(() => {
        const onBack = (e: Event) => latest.current(e);
        window.addEventListener('popstate', onBack);
        return () => window.removeEventListener('popstate', onBack);
    }, [latest]);
}

/**
 * Runs when the app is sent to the background or the page is hidden (visibilitychange to
 * hidden, or pagehide). Bound once; always calls the newest handler.
 */
export function useAppBackground(handler: () => void): void {
    const latest = useLatest(handler);
    useEffect(() => {
        const onHide = () => {
            if (document.visibilityState === 'hidden') latest.current();
        };
        document.addEventListener('visibilitychange', onHide);
        window.addEventListener('pagehide', onHide);
        return () => {
            document.removeEventListener('visibilitychange', onHide);
            window.removeEventListener('pagehide', onHide);
        };
    }, [latest]);
}
