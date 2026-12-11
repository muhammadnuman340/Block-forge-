import React, { useState, useEffect, Suspense, lazy } from "react";
import { AdConsentPrompt } from "./game/AdConsentPrompt";
import MainMenuUltra, { LivingBackground } from "./MainMenuUltra";
import { ALL_THEMES } from "./ThemesSystem";
import { migrateEconomyStorage, shouldWelcomeBack } from "./EconomyManager";

import { audio } from "./AudioEngine";

// Checked once when the app loads (not per render or per effect run)
const WELCOME_BACK = typeof window !== "undefined" && shouldWelcomeBack();

const GameBoard = lazy(() => import("./GameBoard"));
const SettingsSystem = lazy(() => import("./SettingsSystem"));
const DesignDocument = lazy(() => import("./DesignDocument"));

export default function App() {
  const [view, setView] = useState<"menu" | "settings" | "gdd" | "game">(
    "menu"
  );
  const [prevView, setPrevView] = useState<"menu" | "game">("menu");
  const [gameGridSize, setGameGridSize] = useState<number>(8);
  const [gameMode, setGameMode] = useState<string>("classic");

  useEffect(() => {
    migrateEconomyStorage();
  }, []);

  // Back after a day or more away: "Welcome back." on the first tap (sound needs a tap to start)
  useEffect(() => {
    if (!WELCOME_BACK) return;
    const greet = () => audio.announce('Welcome back.');
    window.addEventListener('pointerdown', greet, { once: true });
    return () => window.removeEventListener('pointerdown', greet);
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        audio.suspendForBackground();
      } else {
        audio.resumeFromBackground();
      }
    };
    const handleBlur = () => audio.suspendForBackground();
    const handleFocus = () => audio.resumeFromBackground();
    // Some phones send "blur" for the notification shade but no "focus" when it closes.
    // A tap on the visible app always means it is back in front.
    const handlePointer = () => {
      if (audio.isInBackground() && !document.hidden) audio.resumeFromBackground();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("pointerdown", handlePointer, true);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("pointerdown", handlePointer, true);
    };
  }, []);

  useEffect(() => {
    const handleThemeChange = () => {
      const activeId = localStorage.getItem('nx_active_theme') || 'theme_default';
      const t = ALL_THEMES.find(theme => theme.id === activeId) || ALL_THEMES[0];
      if (t.globalBgColor) {
        document.documentElement.style.setProperty('--theme-bg-color', t.globalBgColor);
      } else {
        document.documentElement.style.setProperty('--theme-bg-color', 'var(--color-surface)');
      }
      // Guard custom/external CSS background images against unsafe javascript: or http: schemes
      if (
        t.globalBgImage &&
        !t.globalBgImage.toLowerCase().includes('javascript:') &&
        !t.globalBgImage.toLowerCase().includes('url(http:')
      ) {
        document.documentElement.style.setProperty('--theme-bg-image', t.globalBgImage);
      } else {
        document.documentElement.style.setProperty(
          '--theme-bg-image',
          'none'
        );
      }
    };
    handleThemeChange();
    window.addEventListener('theme_changed', handleThemeChange);
    return () => window.removeEventListener('theme_changed', handleThemeChange);
  }, []);

  useEffect(() => {
    // Apply global CSS rules on boot based on settings + OS prefers-reduced-motion

    const storedReduceMotion = localStorage.getItem("nx_opt_reduceMotion");
    const mediaQuery =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    const shouldReduceMotion =
      storedReduceMotion === "true" ||
      (storedReduceMotion === null && Boolean(mediaQuery?.matches));
    if (shouldReduceMotion) {
      document.documentElement.classList.add("reduce-motion");
    }

    const handleMotionPrefChange = (e: MediaQueryListEvent) => {
      if (localStorage.getItem("nx_opt_reduceMotion") === null) {
        document.documentElement.classList.toggle("reduce-motion", e.matches);
      }
    };
    mediaQuery?.addEventListener?.("change", handleMotionPrefChange);

    const largeText = localStorage.getItem("nx_opt_largeText") === "true";
    if (largeText) document.documentElement.classList.add("large-text");

    const colorblind = localStorage.getItem("nx_opt_colorblind");
    if (colorblind && colorblind !== "Off")
      document.documentElement.setAttribute("data-colorblind", colorblind);

    const highContrast = localStorage.getItem("nx_opt_highContrast") === "true";
    if (highContrast) document.documentElement.classList.add("high-contrast");

    const simpleUI = localStorage.getItem("nx_opt_simpleUI") === "true";
    if (simpleUI) document.documentElement.classList.add("simple-ui");

    const reducedFlashing =
      localStorage.getItem("nx_opt_reducedFlashing") === "true";
    if (reducedFlashing)
      document.documentElement.classList.add("reduced-flashing");

    const extraLargeBtns =
      localStorage.getItem("nx_opt_extraLargeBtns") === "true";
    if (extraLargeBtns)
      document.documentElement.classList.add("extra-large-btns");

    const batterySaver =
      localStorage.getItem("nx_opt_batterySaver") === "true";
    if (batterySaver)
      document.documentElement.classList.add("battery-saver");

    // Conditionally pre-warm lazy chunks during browser idle time when not in Battery Saver / Data Saver / low-memory mode
    const navConn = typeof navigator !== "undefined" ? (navigator as any).connection : null;
    const saveData = Boolean(navConn?.saveData);
    const lowMemory =
      typeof navigator !== "undefined" &&
      typeof (navigator as any).deviceMemory === "number" &&
      (navigator as any).deviceMemory <= 2;

    let prewarmTimer: ReturnType<typeof setTimeout> | null = null;
    let idleCallbackId: number | null = null;

    if (!batterySaver && !saveData && !lowMemory) {
      const runPrewarm = () => {
        if (typeof document !== "undefined" && document.hidden) return;
        import("./GameBoard").catch(() => {});
        import("./SettingsSystem").catch(() => {});
        import("./FeatureModals").catch(() => {});
      };

      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleCallbackId = (window as any).requestIdleCallback(runPrewarm, { timeout: 150 });
      } else {
        prewarmTimer = setTimeout(runPrewarm, 80);
      }
    }

    return () => {
      if (prewarmTimer !== null) clearTimeout(prewarmTimer);
      if (idleCallbackId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        (window as any).cancelIdleCallback(idleCallbackId);
      }
      mediaQuery?.removeEventListener?.("change", handleMotionPrefChange);
    };
  }, []);

  const handleOpenSettings = () => {
    setPrevView(view === "game" ? "game" : "menu");
    if (typeof window !== "undefined" && window.history?.pushState) {
      window.history.pushState({ bfView: "settings" }, "");
    }
    setView("settings");
  };

  const handleNavigateMenu = () => {
    setView("menu");
  };

  useEffect(() => {
    const handleBackNavigation = (e: Event) => {
      if (view === "settings" || view === "gdd") {
        e.preventDefault?.();
        setView(prevView);
      }
    };
    window.addEventListener("popstate", handleBackNavigation);
    document.addEventListener("backbutton", handleBackNavigation);
    return () => {
      window.removeEventListener("popstate", handleBackNavigation);
      document.removeEventListener("backbutton", handleBackNavigation);
    };
  }, [view, prevView]);

  return (
    <div className="w-screen h-[100dvh] bg-surface text-ink overflow-hidden flex flex-col relative font-sans">
      {/* Global Animated Background */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <LivingBackground noBg={view === "game"} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 w-full h-full relative overflow-hidden z-10">
        {view === "menu" && (
          <MainMenuUltra
            onOpenSettings={handleOpenSettings}
            onPlayGame={(size, mode) => {
              if (typeof window !== "undefined" && window.history?.pushState) {
                window.history.pushState({ bfView: "game" }, "");
              }
              setGameGridSize(size);
              setGameMode(mode || "classic");
              setView("game");
            }}
          />
        )}
        <Suspense
          fallback={
            <div className="w-full h-full flex items-center justify-center bg-surface text-ink tabular-nums text-[13px]">
              Loading…
            </div>
          }
        >
          {view === "game" && (
            <GameBoard
              gridSize={gameGridSize}
              gameMode={gameMode as any}
              onGoBack={handleNavigateMenu}
              onOpenSettings={handleOpenSettings}
            />
          )}
          {view === "settings" && (
            <div className="w-full h-full overflow-hidden relative">
              <SettingsSystem onClose={() => setView(prevView)} />
            </div>
          )}
          {view === "gdd" && (
            <div className="w-full h-full overflow-y-auto">
              <DesignDocument />
            </div>
          )}
        </Suspense>
      </div>

      {/* Personalised-ads question: only when ads are on and it has not been answered */}
      <AdConsentPrompt />
    </div>
  );
}
