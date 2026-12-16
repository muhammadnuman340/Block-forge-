import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/**
 * One back press goes to the same 'popstate' listeners that the web build's history uses
 * (App, the menu's sheets and the game screen). Each screen that handles it calls
 * preventDefault(), so the event says whether anyone did.
 * Returns true when a screen handled the press.
 */
export function dispatchBackPress(target: EventTarget = window): boolean {
    const event = new Event('popstate', { cancelable: true });
    return !target.dispatchEvent(event);
}

/**
 * What the Android back button does: let the open screen handle it (close a sheet, pause or
 * leave a game, leave Settings), and when nothing is open on the main menu, send the app to
 * the background as other Android apps do. The app is never closed in the middle of a run.
 */
export function routeBackPress(dispatch: () => boolean, leaveApp: () => void): 'handled' | 'left' {
    if (dispatch()) return 'handled';
    leaveApp();
    return 'left';
}

/**
 * Hooks the Android back button through the official Capacitor App plugin. Without it the
 * WebView only walks its page history and can close the app mid-run. Does nothing on the web.
 */
export function installNativeBackButton(): void {
    if (!Capacitor.isNativePlatform()) return;
    void App.addListener('backButton', () => {
        routeBackPress(
            () => dispatchBackPress(),
            () => { void App.minimizeApp(); }
        );
    });
}
