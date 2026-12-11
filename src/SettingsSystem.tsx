import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Volume2, VolumeX, Vibrate, Globe2, Bell, Shield, 
  MonitorOff, MonitorPlay, Zap, Eye, AlertTriangle, X,
  Gamepad2, Check, ChevronRight, Cloud, Moon, Sun, Monitor,
  Accessibility, User, Users, ArrowRight, Save, LogOut, MessageCircle, HelpCircle, Bug, Star, LayoutGrid, Target, Flame, Settings, Search, Download, Upload, RefreshCw, Gift, Headphones, Battery, Activity, Volume1, Radio, Smartphone
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from './ui/cn';
import { audio, MUSIC_THEMES } from './AudioEngine';
import { getPlayerName, setPlayerName } from './playerName';
import { shareOrDownload } from './shareFile';
import { buildBackup, parseBackup, applyBackup, type BackupFile } from './backupRestore';
import { ADS_ENABLED, isAdLayoutPreview } from './ads';
import { AD_PARTNERS, getAdConsent, setAdConsent, type AdConsent } from './adConsent';
import { NX_DURATION, NX_EASE } from './designTokens';
import { ANDROID_APP_CONFIG } from './AndroidReadiness';
import { revealInStrip } from './ui/revealInStrip';
import { APPEARANCE_LABELS, getAppearance, setAppearance, type Appearance } from './ui/appearance';

const APPEARANCE_OPTIONS: Appearance[] = ['light', 'night', 'system'];

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Toggle = ({ 
  enabled, 
  onChange, 
  color = 'nx-cyan',
  ariaLabel
}: { 
  enabled: boolean; 
  onChange: (v: boolean) => void;
  color?: 'nx-cyan' | 'nx-magenta' | 'nx-green' | 'blue-500' | 'orange-500';
  ariaLabel?: string;
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={ariaLabel || 'Toggle setting'}
      className={cn(
        "relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-[1.5px] transition-colors ease-nx focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
        enabled ? "bg-accent border-ink" : "bg-line border-line-strong"
      )}
      onClick={() => { audio.playTap(); onChange(!enabled); }}
    >
      <span
        className={cn(
          "nx-switch-knob pointer-events-none inline-block h-[22px] w-[22px] mt-px ml-px transform rounded-full bg-surface border border-ink/20 transition ease-nx",
          enabled ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
};

const Slider = ({ value, onChange, icon: Icon, ariaLabel }: {
  value: number;
  onChange: (v: number) => void;
  icon?: React.ComponentType<{ className?: string }>;
  ariaLabel?: string;
}) => {
  return (
    <div className="flex items-center gap-4 w-full">
      {Icon && <Icon className={cn("w-5 h-5", value === 0 ? "text-ink-muted" : "text-ink")} />}
      <div className="relative flex-1 h-2.5 bg-line rounded-full overflow-hidden flex items-center group cursor-pointer">
        <input 
          type="range" 
          min="0" 
          max="100" 
          value={value} 
          aria-label={ariaLabel || 'Adjust value'}
          onChange={(e) => onChange(parseInt(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        <div 
          className="absolute h-full rounded-full transition-all bg-ink"
          style={{ width: `${value}%` }}
        />
        <div 
          className="absolute h-full bg-surface-soft hidden rounded-full transition-all"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-12 text-right text-sm font-semibold tabular-nums text-ink">{value}%</span>
    </div>
  );
};

const SegmentedControl = ({ options, selected, onChange, ariaLabel }: any) => {
  return (
    <div className="flex p-1 bg-surface-soft border border-line rounded-btn w-full" role="group" aria-label={ariaLabel || 'Select option'}>
      {options.map((opt: string) => (
        <button
          key={opt}
          type="button"
          aria-pressed={selected === opt}
          onClick={() => { audio.playTap(); onChange(opt); }}
          className={cn(
            "flex-1 min-h-[40px] px-2 rounded-nx-sm text-sm font-semibold border-[1.5px] transition-colors",
            selected === opt ? "bg-accent border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink hover:bg-accent-soft"
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
};

// While searching, rows that don't match the query hide themselves.
const SettingsSearchContext = React.createContext('');

/** Separator between groups of rows; hidden while searching so results don't have gaps. */
const Divider = () => (React.useContext(SettingsSearchContext) ? null : <div className="h-px bg-surface-soft my-4" />);

const SettingRow = ({ icon: Icon, title, desc, children, danger, highlight, ariaLabel }: any) => {
  const query = React.useContext(SettingsSearchContext);
  const effectiveLabel = ariaLabel || title;
  const labeledChildren = React.Children.map(children, (child) => {
    if (React.isValidElement(child)) {
      if (child.type === Toggle || child.type === Slider || child.type === SegmentedControl) {
        return React.cloneElement(child as React.ReactElement<any>, {
          ariaLabel: (child.props as any)?.ariaLabel || effectiveLabel,
        });
      }
      if (typeof child.type === 'string' && (child.type === 'select' || child.type === 'input') && !(child.props as any)?.['aria-label']) {
        return React.cloneElement(child as React.ReactElement<any>, {
          'aria-label': effectiveLabel,
        });
      }
    }
    return child;
  });

  // Wide controls (sliders, segmented choices) sit under the text on phones;
  // small ones (switches, buttons, fields) stay on the right of the same row.
  const isWide = React.Children.toArray(children).some(
    (c) => React.isValidElement(c) && (c.type === Slider || c.type === SegmentedControl)
  );

  if (query && !`${title} ${desc ?? ''}`.toLowerCase().includes(query)) return null;

  return (
    <div data-setting-row="" className={cn(
      "flex justify-between py-4 border-b border-line last:border-0 group gap-x-4 gap-y-3",
      isWide ? "flex-col sm:flex-row sm:items-center" : "flex-row items-center",
      highlight && "bg-surface-soft -mx-2 px-2 rounded-btn"
    )}>
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn(
          "w-10 h-10 rounded-btn border flex items-center justify-center transition-colors shrink-0",
          danger ? "bg-danger/10 border-danger/30 text-danger" : "bg-accent-soft border-line text-ink"
        )}>
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h4 className={cn("font-semibold text-[15px] leading-tight", danger ? "text-danger" : "text-ink")}>{title}</h4>
          {desc && <p className="text-[13px] leading-snug text-ink-muted mt-0.5 max-w-[320px]">{desc}</p>}
        </div>
      </div>
      <div className={cn("flex items-center justify-end shrink-0", isWide && "w-full sm:w-auto sm:min-w-[220px]")}>
        {labeledChildren}
      </div>
    </div>
  );
};

// --- Main Settings ---
// Real local data tools (the game has no accounts or cloud).
function exportProgressFile() {
  const backup = buildBackup(localStorage);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  void shareOrDownload(blob, `block-forge-progress-${backup.exportedAt.slice(0, 10)}.json`, 'Block Forge progress backup');
}

function resetLocalProgress() {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('nx_')) keys.push(k);
  }
  keys.forEach(k => localStorage.removeItem(k));
  window.location.reload();
}

export default function SettingsSystem({ onClose }: { onClose?: () => void }) {
  // Use a local state for standalone mode if no onClose prop is provided
  const [isStandaloneOpen, setIsStandaloneOpen] = useState(false);
  const isOpen = onClose ? true : isStandaloneOpen;
  const handleClose = () => {
      if (onClose) onClose();
      else setIsStandaloneOpen(false);
  };

  const [activeTab, setActiveTab] = useState('audio');
  const [showSaving, setShowSaving] = useState(false);
  
  const getStoredNum = (key: string, def: number) => {
      const v = localStorage.getItem(key);
      return v ? Number(v) : def;
  };
  const getStoredStr = (key: string, def: string) => {
      const v = localStorage.getItem(key);
      return v || def;
  };

  // State: Audio
  const [appearance, setAppearanceState] = useState<Appearance>(getAppearance);
  const [masterVol, setMasterVol] = useState(() => getStoredNum('nx_opt_master', 100));
  const [sfx, setSfx] = useState(() => getStoredNum('nx_opt_sfx', 80));
  const [music, setMusic] = useState(() => getStoredNum('nx_opt_music', 60));
  const [voiceVol, setVoiceVol] = useState(() => getStoredNum('nx_opt_voice', 100));
  const [ambienceVol, setAmbienceVol] = useState(() => getStoredNum('nx_opt_ambience', 50));
  
  const [musicTheme, setMusicTheme] = useState(() => getStoredStr('nx_opt_theme', 'Block Forge Anthem'));
  const [hapticIntensity, setHapticIntensity] = useState(() => getStoredNum('nx_opt_haptics', 80));
  const [muteAll, setMuteAll] = useState(() => localStorage.getItem('nx_opt_muteAll') === 'true');
  const [nightMode, setNightMode] = useState(() => localStorage.getItem('nx_opt_nightMode') === 'true');
  const [bassBoost, setBassBoost] = useState(() => localStorage.getItem('nx_opt_bassBoost') === 'true');
  const [spatialMode, setSpatialMode] = useState(() => localStorage.getItem('nx_opt_spatialMode') === 'true');
  const [streamerSafe, setStreamerSafe] = useState(() => localStorage.getItem('nx_opt_streamerSafe') === 'true');
  const [lowDistraction, setLowDistraction] = useState(() => localStorage.getItem('nx_opt_lowDistraction') === 'true');

  // New Music/Audio Settings
  const [dynamicMusic, setDynamicMusic] = useState(() => localStorage.getItem('nx_opt_dynamicMusic') !== 'false');
  const [calmOnlyMode, setCalmOnlyMode] = useState(() => localStorage.getItem('nx_opt_calmOnlyMode') === 'true');
  const [highEnergyMode, setHighEnergyMode] = useState(() => localStorage.getItem('nx_opt_highEnergyMode') === 'true');
  const [softSensory, setSoftSensory] = useState(() => localStorage.getItem('nx_opt_softSensory') === 'true');
  const [lowerBass, setLowerBass] = useState(() => localStorage.getItem('nx_opt_lowerBass') === 'true');

  // State: Visual Display
  const [reduceMotion, setReduceMotion] = useState(() => localStorage.getItem('nx_opt_reduceMotion') === 'true');
  const [batterySaver, setBatterySaver] = useState(() => localStorage.getItem('nx_opt_batterySaver') === 'true');
  // Only suggest battery saver when the device really reports a low, unplugged battery.
  const [batteryLow, setBatteryLow] = useState(false);
  useEffect(() => {
    let battery: any = null;
    const check = () => setBatteryLow(!!battery && !battery.charging && battery.level <= 0.2);
    const nav = navigator as Navigator & { getBattery?: () => Promise<any> };
    nav.getBattery?.().then(b => {
      battery = b;
      check();
      b.addEventListener('levelchange', check);
      b.addEventListener('chargingchange', check);
    }).catch(() => {});
    return () => {
      battery?.removeEventListener('levelchange', check);
      battery?.removeEventListener('chargingchange', check);
    };
  }, []);
  const [gridContrast, setGridContrast] = useState(() => localStorage.getItem('nx_opt_gridContrast') === 'true');
  const [fullScreen, setFullScreen] = useState(() => !!document.fullscreenElement);
  // Native apps already run full screen; only offer this where the browser supports it.
  const fullScreenSupported = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen && !(window as any).Capacitor?.isNativePlatform?.();
  useEffect(() => {
    const sync = () => setFullScreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  // State: Gameplay
  const [confirmRestart, setConfirmRestart] = useState(() => localStorage.getItem('nx_opt_confirmRestart') !== 'false');
  const [autoContinue, setAutoContinue] = useState(() => localStorage.getItem('nx_opt_autoContinue') === 'true');
  const [hints, setHints] = useState(() => localStorage.getItem('nx_opt_idleHint') === 'true');
  const [comboPopups, setComboPopups] = useState(() => localStorage.getItem('nx_opt_comboPopups') !== 'false');
  const [leftHanded, setLeftHanded] = useState(() => localStorage.getItem('nx_opt_leftHanded') === 'true');

  // State: Controls
  const [dragSens, setDragSens] = useState(() => getStoredNum('nx_opt_dragSens', 50));
  const [inputResponsive, setInputResponsive] = useState(() => ({ Standard: 'Smooth', Relaxed: 'Smooth', High: 'Fast', Ultra: 'Instant' } as Record<string, string>)[getStoredStr('nx_opt_inputResponsive', 'Fast')] ?? getStoredStr('nx_opt_inputResponsive', 'Fast'));
  const [oneHandMode, setOneHandMode] = useState(() => localStorage.getItem('nx_opt_oneHandMode') === 'true');

  // State: Accessibility
  const [largeText, setLargeText] = useState(() => localStorage.getItem('nx_opt_largeText') === 'true');
  const [colorblind, setColorblind] = useState(() => getStoredStr('nx_opt_colorblind', 'Off'));
  const [voiceCues, setVoiceCues] = useState(() => localStorage.getItem('nx_opt_voiceCues') === 'true');
  const [reducedFlashing, setReducedFlashing] = useState(() => localStorage.getItem('nx_opt_reducedFlashing') === 'true');
  const [simpleUI, setSimpleUI] = useState(() => localStorage.getItem('nx_opt_simpleUI') === 'true');
  const [confirmReset, setConfirmReset] = useState(false);
  const [adConsent, setAdConsentState] = useState<AdConsent>(() => getAdConsent());
  const [pendingRestore, setPendingRestore] = useState<BackupFile | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('nx_opt_highContrast') === 'true');
  const [extraLargeBtns, setExtraLargeBtns] = useState(() => localStorage.getItem('nx_opt_extraLargeBtns') === 'true');

  // State: Account/Cloud
  const [username, setUsername] = useState(() => getPlayerName());

  // State: Notifications

  // Search State
  const [searchQuery, setSearchQuery] = useState('');

  // Recently Changed tracked
  const [recentChanges, setRecentChanges] = useState<{title: string, desc: string, icon: any, tab: string}[]>([]);
  
  const handleRecentClick = (tab: string) => {
      setActiveTab(tab);
  };

  // State: Privacy
  const [touchVibration, setTouchVibration] = useState(() => localStorage.getItem('nx_opt_touchVibration') !== 'false');

  const dialogRef = React.useRef<HTMLDivElement>(null);
  const tabStripRef = React.useRef<HTMLDivElement>(null);
  // Show the selected tab when it changes, moving only the tab strip (never on other re-renders).
  useEffect(() => {
    const strip = tabStripRef.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && tab) revealInStrip(strip, tab);
  }, [activeTab]);

  // Sync fullscreen state, Escape key to close settings, and dialog focus restoration
  useEffect(() => {
    const previousActive = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    if (isOpen && dialogRef.current) {
      dialogRef.current.focus();
    }
    const handleFullscreenChange = () => {
       setFullScreen(!!document.fullscreenElement);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
       if (e.key === 'Escape' && isOpen) {
         handleClose();
       }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
       document.removeEventListener('fullscreenchange', handleFullscreenChange);
       window.removeEventListener('keydown', handleKeyDown);
       if (previousActive && typeof previousActive.focus === 'function') {
         previousActive.focus();
       }
    };
  }, [isOpen]);

  // Save effect
  useEffect(() => {
    setShowSaving(true);
    localStorage.setItem('nx_opt_master', masterVol.toString());
    localStorage.setItem('nx_opt_sfx', sfx.toString());
    localStorage.setItem('nx_opt_music', music.toString());
    localStorage.setItem('nx_opt_voice', voiceVol.toString());
    localStorage.setItem('nx_opt_ambience', ambienceVol.toString());
    localStorage.setItem('nx_opt_theme', musicTheme);
    localStorage.setItem('nx_opt_haptics', hapticIntensity.toString());
    localStorage.setItem('nx_opt_muteAll', muteAll ? 'true' : 'false');
    localStorage.setItem('nx_opt_nightMode', nightMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_bassBoost', bassBoost ? 'true' : 'false');
    localStorage.setItem('nx_opt_spatialMode', spatialMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_streamerSafe', streamerSafe ? 'true' : 'false');
    localStorage.setItem('nx_opt_lowDistraction', lowDistraction ? 'true' : 'false');
    
    // Audio Settings
    localStorage.setItem('nx_opt_dynamicMusic', dynamicMusic ? 'true' : 'false');
    localStorage.setItem('nx_opt_calmOnlyMode', calmOnlyMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_highEnergyMode', highEnergyMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_softSensory', softSensory ? 'true' : 'false');
    localStorage.setItem('nx_opt_lowerBass', lowerBass ? 'true' : 'false');

    // Visual & Gameplay
    localStorage.setItem('nx_opt_reduceMotion', reduceMotion ? 'true' : 'false');
    localStorage.setItem('nx_opt_batterySaver', batterySaver ? 'true' : 'false');
    localStorage.setItem('nx_opt_gridContrast', gridContrast ? 'true' : 'false');
        localStorage.setItem('nx_opt_leftHanded', leftHanded ? 'true' : 'false');
    localStorage.setItem('nx_opt_oneHandMode', oneHandMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_touchVibration', touchVibration ? 'true' : 'false');
    localStorage.setItem('nx_opt_colorblind', colorblind);
    localStorage.setItem('nx_opt_simpleUI', simpleUI ? 'true' : 'false');
    localStorage.setItem('nx_opt_highContrast', highContrast ? 'true' : 'false');
    localStorage.setItem('nx_opt_largeText', largeText ? 'true' : 'false');
    localStorage.setItem('nx_opt_voiceCues', voiceCues ? 'true' : 'false');
    localStorage.setItem('nx_opt_reducedFlashing', reducedFlashing ? 'true' : 'false');
    localStorage.setItem('nx_opt_extraLargeBtns', extraLargeBtns ? 'true' : 'false');

    localStorage.setItem('nx_opt_confirmRestart', confirmRestart ? 'true' : 'false');
    localStorage.setItem('nx_opt_autoContinue', autoContinue ? 'true' : 'false');
    localStorage.setItem('nx_opt_idleHint', hints ? 'true' : 'false');
    localStorage.setItem('nx_opt_comboPopups', comboPopups ? 'true' : 'false');

    localStorage.setItem('nx_opt_dragSens', dragSens.toString());
    localStorage.setItem('nx_opt_inputResponsive', inputResponsive);

    setPlayerName(username);


    // Apply global CSS rules
    if (reduceMotion) document.documentElement.classList.add('reduce-motion');
    else document.documentElement.classList.remove('reduce-motion');

    if (largeText) document.documentElement.classList.add('large-text');
    else document.documentElement.classList.remove('large-text');

    if (colorblind !== 'Off') document.documentElement.setAttribute('data-colorblind', colorblind);
    else document.documentElement.removeAttribute('data-colorblind');

    if (highContrast) document.documentElement.classList.add('high-contrast');
    else document.documentElement.classList.remove('high-contrast');

    if (simpleUI) document.documentElement.classList.add('simple-ui');
    else document.documentElement.classList.remove('simple-ui');

    if (reducedFlashing) document.documentElement.classList.add('reduced-flashing');
    else document.documentElement.classList.remove('reduced-flashing');

    if (extraLargeBtns) document.documentElement.classList.add('extra-large-btns');
    else document.documentElement.classList.remove('extra-large-btns');

    if (batterySaver) document.documentElement.classList.add('battery-saver');
    else document.documentElement.classList.remove('battery-saver');

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('nx_settings_updated'));
    }

    const t = setTimeout(() => setShowSaving(false), 800);
    return () => clearTimeout(t);
  }, [
    masterVol, sfx, music, voiceVol, ambienceVol, hapticIntensity, muteAll, nightMode, bassBoost, spatialMode, streamerSafe, musicTheme, reduceMotion, batterySaver, gridContrast, fullScreen, confirmRestart, autoContinue, hints, comboPopups, leftHanded, dragSens, inputResponsive, oneHandMode, touchVibration, largeText, colorblind, voiceCues, reducedFlashing, simpleUI, highContrast, extraLargeBtns, username, dynamicMusic, calmOnlyMode, highEnergyMode, softSensory, lowerBass
  ]);

  // Intercept some values for 'recent' module
  const wrapWithRecent = (originalSetter: any, config: {title: string, desc: string, icon: any, tab: string}) => {
      return (val: any) => {
          originalSetter(val);
          setRecentChanges(prev => {
              const filtered = prev.filter(c => c.title !== config.title);
              return [config, ...filtered].slice(0, 3); // keep max 3
          });
      };
  };

  const tabs = [
    { id: 'audio', label: 'Audio and controls', icon: Volume2, color: 'text-ink' },
    { id: 'display', label: 'Display and access', icon: Eye, color: 'text-ink' },
    { id: 'gameplay', label: 'Gameplay', icon: Gamepad2, color: 'text-ink' },
    { id: 'account', label: 'Progress and privacy', icon: Shield, color: 'text-mint-ink' },
    { id: 'support', label: 'Support and about', icon: HelpCircle, color: 'text-ink' },
  ];

  const renderContent = (tab: string = activeTab) => {
      switch(tab) {
          case 'audio': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-(--nx-ui)">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Sound</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line space-y-1">
                    <SettingRow icon={Volume2} title="Master volume" desc="Overall game volume">
                      <Slider value={muteAll ? 0 : masterVol} onChange={(v) => { setMasterVol(v); audio.setVolumes(v/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Music volume" desc="Background music">
                      <Slider value={muteAll ? 0 : music} onChange={(v) => { setMusic(v); audio.setVolumes(masterVol/100, sfx/100, v/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Sound effects" desc="Blocks, combos, UI clicks">
                      <Slider value={muteAll ? 0 : sfx} onChange={(v) => { setSfx(v); audio.setVolumes(masterVol/100, v/100, music/100, voiceVol/100, ambienceVol/100); audio.playReward(); }} />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Voice announcer" desc="Spoken combo callouts, using your device’s voice">
                      <Slider value={muteAll ? 0 : voiceVol} onChange={(v) => { setVoiceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, v/100, ambienceVol/100); audio.announce('Voice active.'); }} />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Ambience" desc="A low background hum under the music">
                      <Slider value={muteAll ? 0 : ambienceVol} onChange={(v) => { setAmbienceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, voiceVol/100, v/100); }} />
                    </SettingRow>
                    
                    <Divider />

                    <SettingRow icon={Volume2} title="Music" desc="Turn background music on or off">
                        <Toggle enabled={!muteAll && music > 0} onChange={(v) => { if (v) { setMusic(60); audio.setVolumes(masterVol/100, sfx/100, 0.6, voiceVol/100, ambienceVol/100); } else { setMusic(0); audio.setVolumes(masterVol/100, sfx/100, 0, voiceVol/100, ambienceVol/100); } audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <SettingRow icon={Eye} title="Music style" desc="Changes the key, tempo and sound of the music">
                      <select 
                        aria-label="Music theme"
                        value={(MUSIC_THEMES as readonly string[]).includes(musicTheme) ? musicTheme : 'Block Forge Anthem'}
                        onChange={(e) => { 
                            setMusicTheme(e.target.value); 
                            audio.setMusicTheme(e.target.value); 
                            audio.playTap(); 
                        }}
                        className="bg-surface-soft border border-line text-ink text-sm rounded-nx-sm py-1.5 px-3 focus:outline-none focus:border-ink"
                      >
                         {MUSIC_THEMES.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </SettingRow>

                    <Divider />

                    <SettingRow icon={Settings} title="Music follows the game" desc="Adds drums and layers as combos build and the board fills">
                      <Toggle enabled={dynamicMusic} onChange={(v) => { setDynamicMusic(v); audio.setDynamicMusic(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Calm music" desc="Only the soft background hum, no melody (uses the ambience volume)">
                      <Toggle enabled={calmOnlyMode} onChange={(v) => { setCalmOnlyMode(v); setHighEnergyMode(false); audio.setCalmOnlyMode(v); audio.setHighEnergyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="Faster music" desc="Plays the music at a faster tempo">
                      <Toggle enabled={highEnergyMode} onChange={(v) => { setHighEnergyMode(v); setCalmOnlyMode(false); audio.setHighEnergyMode(v); audio.setCalmOnlyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <Divider />

                    <SettingRow icon={VolumeX} title="Mute all" desc="Silence every sound">
                      <Toggle enabled={muteAll} onChange={(v) => { setMuteAll(v); audio.setMuted(v); if (!v) { audio.setVolumes(masterVol/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); audio.playClear(2); } }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Moon} title="Night mode EQ" desc="Cuts high notes and softens line clears for quiet listening">
                      <Toggle enabled={nightMode} onChange={(v) => { setNightMode(v); audio.setNightMode(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Bass boost" desc="Louder low notes">
                      <Toggle enabled={bassBoost} onChange={(v) => { setBassBoost(v); audio.setBassBoost(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Globe2} title="Spatial sound" desc="Sound drifts slowly between left and right. Best with headphones">
                      <Toggle enabled={spatialMode} onChange={(v) => { setSpatialMode(v); audio.setSpatialMode(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={MonitorPlay} title="Streamer safe mode" desc="Halves music volume and turns the voice announcer off">
                      <Toggle enabled={streamerSafe} onChange={(v) => { setStreamerSafe(v); audio.setStreamerSafe(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Low distraction mode" desc="Quieter line-clear sounds">
                      <Toggle enabled={lowDistraction} onChange={(v) => { setLowDistraction(v); audio.setLowDistraction(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Controls and feedback</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Vibrate} title="Haptic intensity" desc="Physical feedback strength">
                      <Slider value={hapticIntensity} onChange={wrapWithRecent(setHapticIntensity, { title: 'Haptic intensity', desc: 'Physical feedback strength', icon: Vibrate, tab: 'audio' })} />
                    </SettingRow>
                    <SettingRow icon={Target} title="Touch vibration" desc="Vibrate on grid taps">
                      <Toggle enabled={touchVibration} onChange={wrapWithRecent(setTouchVibration, { title: 'Touch vibration', desc: 'Vibrate on grid taps', icon: Target, tab: 'audio'})} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Gamepad2} title="Lift above finger" desc="How far a dragged piece sits above your finger">
                      <Slider value={dragSens} onChange={setDragSens} />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="One-hand mode" desc="Move the board lower, closer to your thumb">
                      <Toggle enabled={oneHandMode} onChange={setOneHandMode} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Drag response" desc="How quickly a dragged piece follows your finger">
                      <SegmentedControl options={['Smooth', 'Fast', 'Instant']} selected={inputResponsive} onChange={setInputResponsive} />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'display': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-(--nx-ui)">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Display and theme</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Moon} title="Appearance" desc="Night uses dark screens and the dark board. Free, and saved on this device">
                      <SegmentedControl
                        ariaLabel="Appearance"
                        options={APPEARANCE_OPTIONS.map(a => APPEARANCE_LABELS[a])}
                        selected={APPEARANCE_LABELS[appearance]}
                        onChange={(label: string) => {
                          const next = APPEARANCE_OPTIONS.find(a => APPEARANCE_LABELS[a] === label) ?? 'light';
                          setAppearanceState(next);
                          setAppearance(next);
                        }}
                      />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Battery saver" desc="Fewer effects, to save battery">
                      <Toggle enabled={batterySaver} onChange={setBatterySaver} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="Grid contrast" desc="Darker grid background">
                      <Toggle enabled={gridContrast} onChange={setGridContrast} color="nx-magenta" />
                    </SettingRow>
                    {fullScreenSupported && <SettingRow icon={Monitor} title="Full screen" desc="Hide the browser bars">
                      <Toggle enabled={fullScreen} onChange={(val) => {
                        setFullScreen(val);
                        if (val) {
                          if (!document.fullscreenElement) {
                            document.documentElement.requestFullscreen().catch(() => setFullScreen(false));
                          }
                        } else {
                          if (document.fullscreenElement && document.exitFullscreen) {
                            document.exitFullscreen().catch(() => {});
                          }
                        }
                      }} color="nx-magenta" />
                    </SettingRow>}
                    <SettingRow icon={MonitorOff} title="Reduce motion" desc="Turns off moving and shaking effects">
                      <Toggle enabled={reduceMotion} onChange={setReduceMotion} color="nx-magenta" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Accessibility</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Accessibility} title="Large text mode" desc="Increase UI font size">
                      <Toggle enabled={largeText} onChange={setLargeText} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Target} title="Extra large buttons" desc="Enlarge all tap targets">
                      <Toggle enabled={extraLargeBtns} onChange={setExtraLargeBtns} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="High contrast" desc="Stronger contrast everywhere and an ink edge on every board square">
                      <Toggle enabled={highContrast} onChange={setHighContrast} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Block patterns" desc="Each block colour gets its own pattern, so pieces differ without colour">
                      <Toggle enabled={colorblind !== 'Off'} onChange={(v: boolean) => setColorblind(v ? 'Patterns' : 'Off')} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={AlertTriangle} title="Reduced flashing" desc="Disable strobes and flashes">
                      <Toggle enabled={reducedFlashing} onChange={setReducedFlashing} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Menu voice cues" desc="Read menu items aloud">
                      <Toggle enabled={voiceCues} onChange={(v) => { setVoiceCues(v); if(v) audio.announce("Menu voice cues enabled"); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={User} title="Simplified UI" desc="Hide extraneous decorations">
                      <Toggle enabled={simpleUI} onChange={setSimpleUI} color="nx-magenta" />
                    </SettingRow>
                    
                    <Divider />
                    
                    <h4 className="text-[13px] font-bold text-ink-muted pl-1 pb-1">Sound accessibility</h4>
                    
                    <SettingRow icon={Cloud} title="Soft sensory mode" desc="No drums, and softer melody notes">
                      <Toggle enabled={softSensory} onChange={(v) => { setSoftSensory(v); audio.setSoftSensory(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Volume1} title="Lower bass" desc="Quieter low notes. Overrides bass boost">
                      <Toggle enabled={lowerBass} onChange={(v) => { setLowerBass(v); audio.setLowerBass(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'gameplay': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-(--nx-ui)">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Gameplay</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Target} title="Left-handed layout" desc="Swap the buttons above and below the board">
                      <Toggle enabled={leftHanded} onChange={setLeftHanded} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Check} title="Confirm restart" desc="Prompt before resetting">
                      <Toggle enabled={confirmRestart} onChange={setConfirmRestart} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={ArrowRight} title="Continue on launch" desc="Open your saved game straight away when the app starts">
                      <Toggle enabled={autoContinue} onChange={setAutoContinue} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={HelpCircle} title="Hint when stuck" desc="After 15 seconds without a move, show a good spot (Classic, Endless, Zen)">
                      <Toggle enabled={hints} onChange={setHints} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="Combo popups" desc="Show text when chaining">
                      <Toggle enabled={comboPopups} onChange={setComboPopups} color="orange-500" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'account': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-(--nx-ui)">
                 <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Your progress</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line space-y-2">
                    <SettingRow icon={User} title="Player name" desc="Edit your display name">
                       <input 
                         type="text"
                         aria-label="Player name"
                         value={username}
                         onChange={(e) => setUsername(e.target.value)}
                         className="min-h-[44px] w-[140px] px-3 bg-surface border-[1.5px] border-line-strong rounded-btn text-sm font-semibold text-ink text-right focus:outline-none focus:border-ink transition-colors"
                         maxLength={14}
                       />
                    </SettingRow>
                    <SettingRow icon={Save} title="Saved on this device" desc="Progress, coins and themes are stored in this app. There is no account or cloud save.">
                       <span className="text-ink text-[13px] font-semibold bg-accent-soft px-3 min-h-[28px] inline-flex items-center rounded-full border border-line whitespace-nowrap">Local</span>
                    </SettingRow>
                    <SettingRow icon={Download} title="Back up progress" desc="Save a file with your progress and saved games">
                       <button
                         type="button"
                         onClick={() => { exportProgressFile(); audio.playTap(); }}
                         className="min-h-[44px] px-4 bg-accent-soft text-ink border-[1.5px] border-ink rounded-btn text-sm font-bold hover:bg-accent transition-colors whitespace-nowrap"
                       >
                        Download
                       </button>
                    </SettingRow>
                    <SettingRow icon={Upload} title="Restore from backup" desc="Pick a backup file. It replaces the progress on this device.">
                       <label className="min-h-[44px] px-4 bg-surface text-ink border-[1.5px] border-ink rounded-btn text-sm font-bold hover:bg-surface-soft transition-colors whitespace-nowrap inline-flex items-center cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-ink">
                        Choose file
                        <input
                          type="file"
                          accept="application/json,.json"
                          className="sr-only"
                          onChange={async e => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setRestoreError(null);
                            if (file.size > 5_000_000) { setRestoreError('This file is too big to be a Block Forge backup.'); return; }
                            const res = parseBackup(await file.text());
                            if (!res.ok) { audio.playInvalid(); setRestoreError(res.reason); return; }
                            setPendingRestore(res.backup);
                          }}
                        />
                       </label>
                    </SettingRow>
                    {restoreError && (
                      <p role="alert" className="mb-2 p-3 rounded-btn bg-danger/10 text-danger text-[14px] font-semibold">{restoreError}</p>
                    )}
                    {pendingRestore && (
                      <div role="alertdialog" aria-labelledby="restore-title" className="mb-2 p-3 rounded-btn border-[1.5px] border-ink bg-accent-soft">
                        <p id="restore-title" className="text-[15px] font-bold text-ink">Replace your progress with this backup?</p>
                        <p className="text-[14px] text-ink mt-1">
                          {pendingRestore.exportedAt ? `Backup from ${new Date(pendingRestore.exportedAt).toLocaleString()}` : 'Backup'}
                          {(() => { const c = pendingRestore.data['nx_coins']; const x = pendingRestore.data['nx_xp']; return c || x ? `, ${c ? `${Number(c).toLocaleString()} coins` : ''}${c && x ? ', ' : ''}${x ? `${Number(x).toLocaleString()} XP` : ''}` : ''; })()}.
                          {' '}Everything you have now on this device is replaced. The game restarts.
                        </p>
                        <div className="flex gap-2 mt-3">
                          <button type="button" autoFocus onClick={() => setPendingRestore(null)} className="flex-1 min-h-[44px] rounded-btn bg-surface border-[1.5px] border-ink font-bold text-ink hover:bg-surface-soft">Cancel</button>
                          <button
                            type="button"
                            onClick={() => {
                              if (applyBackup(localStorage, pendingRestore)) window.location.reload();
                              else { setPendingRestore(null); setRestoreError('The backup could not be saved on this device. Your progress was not changed.'); }
                            }}
                            className="flex-1 min-h-[44px] rounded-btn bg-ink text-on-ink font-bold hover:bg-ink/85"
                          >
                            Restore
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Privacy and data</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line space-y-2">
                    {ADS_ENABLED || isAdLayoutPreview() ? (
                    <SettingRow icon={Shield} title="Personalised ads" desc={`Lets ${AD_PARTNERS} use data from this device to choose ads. Off: you still see ads, not personalised.`}>
                      <Toggle enabled={adConsent === 'yes'} onChange={(v: boolean) => { setAdConsent(v); setAdConsentState(v ? 'yes' : 'no'); }} color="nx-magenta" />
                    </SettingRow>
                    ) : (
                    <SettingRow icon={Shield} title="No ads" desc="No ads, trackers or interruptions">
                       <span className="text-mint-ink text-[13px] font-semibold bg-mint-soft px-3 min-h-[28px] inline-flex items-center rounded-full whitespace-nowrap">Ad-free</span>
                    </SettingRow>
                    )}
                    <SettingRow icon={AlertTriangle} title="Reset progress" desc="Erase scores, coins and unlocks on this device" danger>
                       {!confirmReset && (
                       <button
                         type="button"
                         onClick={() => setConfirmReset(true)}
                         className="min-h-[44px] px-4 bg-surface text-danger border-[1.5px] border-danger rounded-btn text-sm font-bold hover:bg-danger/10 transition-colors whitespace-nowrap"
                       >
                         Reset
                       </button>
                       )}
                    </SettingRow>
                    {confirmReset && (
                      <div role="alertdialog" aria-labelledby="reset-title" className="mb-2 p-3 rounded-btn border-[1.5px] border-danger bg-danger/10">
                        <p id="reset-title" className="text-[15px] font-bold text-ink">Erase all progress on this device?</p>
                        <p className="text-[14px] text-ink mt-1">Scores, coins, gems, power-ups and unlocks are deleted. This cannot be undone. Save a backup first if you may want it back.</p>
                        <div className="flex gap-2 mt-3">
                          <button type="button" autoFocus onClick={() => setConfirmReset(false)} className="flex-1 min-h-[44px] rounded-btn bg-surface border-[1.5px] border-ink font-bold text-ink hover:bg-surface-soft">Cancel</button>
                          <button type="button" onClick={() => { setConfirmReset(false); resetLocalProgress(); }} className="flex-1 min-h-[44px] rounded-btn bg-danger text-on-ink font-bold hover:bg-danger/85">Erase</button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
          );
          case 'support': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-(--nx-ui)">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Help and links</h3>
                  <div className="bg-surface rounded-card px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Shield} title="Privacy policy" desc="No accounts, no ads, no tracking. Progress stays on this device.">
                      <a href="/privacy.html" className="min-h-[44px] px-4 inline-flex items-center gap-1 bg-accent-soft text-ink border-[1.5px] border-ink rounded-btn text-sm font-bold hover:bg-accent whitespace-nowrap">
                        Read <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Contact NumanX Studio" desc="Questions, bugs or ideas">
                      <a href="https://numanxstudio.com" target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-4 inline-flex items-center gap-1 bg-accent-soft text-ink border-[1.5px] border-ink rounded-btn text-sm font-bold hover:bg-accent whitespace-nowrap">
                        Open site <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </SettingRow>
                  </div>
                </section>

                <div className="flex flex-col items-center justify-center p-8 text-ink-muted">
                    <div className="text-ink font-display font-black text-2xl tracking-tight mb-1">Block Forge</div>
                    <div className="text-[13px] tabular-nums mb-2">Version {ANDROID_APP_CONFIG.versionName}</div>
                    <div className="text-[13px] text-center">© NumanX Studio</div>
                </div>
              </div>
          );
          default: return null;
      }
  };

  return (
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center bg-surface">
      {/* Background Context */}
      {!onClose && (
          <div className="absolute inset-0 opacity-40">
            <div className="absolute inset-0 bg-surface" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-surface-soft hidden rounded-full" />
          </div>
      )}

      {/* Launcher Button for pure Settings view */}
      {!isOpen && !onClose && (
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsStandaloneOpen(true)}
          className="relative z-10 px-8 py-4 bg-surface border border-line rounded-btn font-display font-medium text-lg text-ink hover:border-ink transition-all flex items-center gap-3 group"
        >
          <Settings className="w-6 h-6 text-ink group-hover:rotate-45 transition-transform duration-(--nx-reveal)" />
          Open settings flagship
        </motion.button>
      )}

      {/* Settings Modal Framework */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            className="absolute inset-0 sm:inset-6 md:inset-10 z-50 bg-surface border border-line sm:rounded-panel overflow-hidden flex flex-col md:flex-row focus:outline-none"
          >
             {/* LEFT SIDEBAR (Tabs) */}
             <div className="w-full md:w-64 shrink-0 bg-surface-soft border-b md:border-b-0 md:border-r border-line flex flex-col z-30">
                 <div className="px-4 py-3 sm:p-6 border-b border-line flex justify-between items-center md:block bg-surface">
                     <div>
                         <h2 className="text-xl sm:text-2xl font-display font-bold text-ink tracking-tight flex items-center gap-2">
                            Settings
                            {showSaving && (
                                <motion.span 
                                initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-nx-sm border border-line bg-success/10 text-success text-[13px] tabular-nums font-medium"
                                >
                                <Check className="w-2.5 h-2.5" /> Saved
                                </motion.span>
                            )}
                         </h2>
                     </div>
                     <button type="button" onClick={handleClose} aria-label="Close settings" className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-btn hover:bg-surface-soft text-ink transition-colors shrink-0 ml-4">
                        <X className="w-5 h-5" />
                     </button>
                 </div>

                 {/* Horizontally scrollable on mobile, vertical on desktop */}
                 <div ref={tabStripRef} className="flex-1 overflow-x-auto md:overflow-y-auto w-full no-scrollbar flex md:flex-col px-4 py-3 gap-2 scroll-px-4">
                     {tabs.map((tab) => (
                         <button
                            key={tab.id}
                            type="button"
                            aria-pressed={activeTab === tab.id}
                            onClick={() => { 
                                audio.playTap(); 
                                setActiveTab(tab.id); 
                                if (voiceCues) audio.announce(tab.label + " tab");
                            }}
                            className={cn(
                                "flex items-center gap-2 px-4 min-h-[44px] rounded-btn transition-colors whitespace-nowrap md:whitespace-normal text-left shrink-0",
                                activeTab === tab.id 
                                ? "bg-accent border-[1.5px] border-ink text-ink" 
                                : "bg-surface hover:bg-accent-soft text-ink-muted hover:text-ink border-[1.5px] border-line"
                            )}
                         >
                            <tab.icon className={cn("w-4 h-4 shrink-0", activeTab === tab.id ? "text-ink" : "text-ink-muted")} aria-hidden="true" />
                            <span className="text-sm font-bold">{tab.label}</span>
                         </button>
                     ))}
                 </div>
                 
                 <div className="hidden md:block p-6 mt-auto border-t border-line">
                     <button type="button" onClick={handleClose} className="w-full min-h-[52px] px-4 bg-ink text-on-ink font-display font-bold rounded-btn hover:bg-ink/85 transition-colors">
                         Done
                     </button>
                 </div>
             </div>

             {/* RIGHT CONTENT AREA */}
             <div className="flex-1 flex flex-col relative overflow-hidden bg-surface-soft">
                 {/* Top gradient blur */}
                                  
                 <div className="flex-1 overflow-y-auto p-4 sm:p-8 md:p-10 pb-32 md:pb-10 scroll-smooth no-scrollbar">
                     
                     {/* Search Bar & Smart Rec */}
                     <div className="mb-6 space-y-4">
                         <div className="relative w-full max-w-md">
                             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                 <Search className="h-4 w-4 text-ink-muted" />
                             </div>
                             <input
                                 type="text"
                                 aria-label="Search settings"
                                 className="block w-full pl-10 pr-3 min-h-[44px] border border-line-strong rounded-btn leading-5 bg-surface text-ink placeholder-ink-muted focus:outline-none focus:bg-surface-soft focus:border-ink transition-colors sm:text-sm"
                                 placeholder="Search settings"
                                 value={searchQuery}
                                 onChange={(e) => setSearchQuery(e.target.value)}
                             />
                         </div>

                         {/* Recently Changed Section */}
                         {recentChanges.length > 0 && (
                             <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2">
                                <h4 className="text-[13px] font-semibold text-ink-muted">Recently changed</h4>
                                <div className="flex flex-wrap gap-2">
                                    <AnimatePresence>
                                    {recentChanges.map((change) => {
                                        const Icon = change.icon;
                                        return (
                                            <motion.button
                                              key={change.title}
                                              initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
                                              onClick={() => handleRecentClick(change.tab)}
                                              className="flex items-center gap-2 bg-surface-soft hover:bg-surface-soft border border-line rounded-nx-sm px-3 py-1.5 transition-colors group"
                                            >
                                                <Icon className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink transition-colors" />
                                                <span className="text-[13px] text-ink group-hover:text-ink font-medium">{change.title}</span>
                                            </motion.button>
                                        )
                                    })}
                                    </AnimatePresence>
                                </div>
                             </motion.div>
                         )}

                         {/* Smart Recommendation Engine */}
                         {batterySaver === false && batteryLow && (
                             <motion.div 
                               initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                               className="w-full max-w-2xl border border-line rounded-btn p-3 flex items-center gap-4 bg-accent-soft"
                             >
                               <div className="p-2 bg-accent-soft rounded-full text-ink shrink-0">
                                 <Zap className="w-5 h-5" />
                               </div>
                               <div className="flex-1">
                                 <h4 className="text-sm font-bold text-ink">Battery low</h4>
                                 <p className="text-[13px] text-ink-muted">Turn on battery saver to reduce effects and play longer.</p>
                               </div>
                               <button 
                                 onClick={() => { setBatterySaver(true); setActiveTab('display'); }}
                                 className="min-h-[40px] px-4 bg-accent text-ink border-[1.5px] border-ink text-sm font-bold rounded-btn transition-colors whitespace-nowrap shrink-0"
                               >
                                 Turn on
                               </button>
                             </motion.div>
                         )}
                     </div>

                     {searchQuery.trim() ? (
                         <SettingsSearchContext.Provider value={searchQuery.trim().toLowerCase()}>
                             <div className="settings-search space-y-8">
                                 {tabs.filter(t => t.id !== 'support').map(t => <React.Fragment key={t.id}>{renderContent(t.id)}</React.Fragment>)}
                                 <p className="settings-noresults text-[15px] text-ink-muted text-center py-8">No settings match “{searchQuery.trim()}”.</p>
                             </div>
                         </SettingsSearchContext.Provider>
                     ) : (
                     <AnimatePresence mode="wait">
                         <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            transition={{ duration: NX_DURATION.press, ease: NX_EASE }}
                         >
                            {renderContent()}
                         </motion.div>
                     </AnimatePresence>
                     )}
                 </div>

                 {/* Bottom gradient fade for scrolling */}
                 <div className="md:hidden absolute bottom-0 left-0 w-full h-[84px] pointer-events-none z-20 bg-surface border-t border-line" />
                 
                 {/* Mobile floating close button */}
                 <div className="md:hidden absolute bottom-4 left-4 right-4 z-30">
                     <button type="button" onClick={handleClose} className="w-full min-h-[52px] px-4 bg-ink text-on-ink font-display font-bold text-base rounded-btn hover:bg-ink/85 transition-colors">
                         Done
                     </button>
                 </div>
             </div>

          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
