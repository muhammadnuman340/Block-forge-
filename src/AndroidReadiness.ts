export interface AndroidAppIdentity {
  appId: string;
  appName: string;
  shortName: string;
  versionName: string;
  versionCode: number;
  minSdkVersion: number;
  targetSdkVersion: number;
  compileSdkVersion: number;
  orientation: 'portrait';
  permissions: readonly string[];
}

export const ANDROID_APP_CONFIG: AndroidAppIdentity = {
  appId: 'com.numanx.blockforge',
  appName: 'Block Forge',
  shortName: 'Block Forge',
  versionName: '1.0.0',
  versionCode: 1,
  minSdkVersion: 24,
  targetSdkVersion: 36,
  compileSdkVersion: 36,
  orientation: 'portrait',
  permissions: [], // Zero dangerous or unnecessary Android runtime permissions
};

export interface BackNavigationContext {
  view: 'menu' | 'settings' | 'gdd' | 'game';
  activeModal?: string | null;
  activeTargetPowerUp?: string | null;
  hasDraggingBlock?: boolean;
  showRestartConfirm?: boolean;
  isPaused?: boolean;
  isGameOver?: boolean;
}

export type BackNavigationOutcome =
  | 'cancel_powerup'
  | 'cancel_drag'
  | 'close_restart_confirm'
  | 'pause_game'
  | 'exit_to_menu'
  | 'close_view'
  | 'close_modal'
  | 'allow_system_back';

/**
 * Pure deterministic resolver for Android hardware/gesture Back navigation.
 * Ensures pressing Back inside gameplay or modals never unexpectedly kills the activity.
 */
export function resolveAndroidBackAction(ctx: BackNavigationContext): BackNavigationOutcome {
  if (ctx.view === 'game') {
    if (ctx.activeTargetPowerUp) return 'cancel_powerup';
    if (ctx.hasDraggingBlock) return 'cancel_drag';
    if (ctx.showRestartConfirm) return 'close_restart_confirm';
    if (!ctx.isPaused && !ctx.isGameOver) return 'pause_game';
    return 'exit_to_menu';
  }

  if (ctx.view === 'settings' || ctx.view === 'gdd') {
    return 'close_view';
  }

  if (ctx.view === 'menu' && ctx.activeModal) {
    return 'close_modal';
  }

  return 'allow_system_back';
}
