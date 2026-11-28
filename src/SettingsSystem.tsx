import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Volume2, VolumeX, Vibrate, Globe2, Bell, Shield, 
  MonitorOff, MonitorPlay, Zap, Eye, AlertTriangle, X,
  Gamepad2, Check, ChevronRight, Cloud, Moon, Sun, Monitor,
  Accessibility, User, Users, ArrowRight, Save, LogOut, MessageCircle, HelpCircle, Bug, Star, LayoutGrid, Target, Flame, Settings, Search, Download, RefreshCw, Gift, Headphones, Battery, Activity, Volume1, Radio, Smartphone
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { audio } from './AudioEngine';
import { getPlayerName, setPlayerName } from './playerName';
import { shareOrDownload } from './shareFile';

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
        "relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-[1.5px] transition-colors duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2",
        enabled ? "bg-accent border-ink" : "bg-line border-line-strong"
      )}
      onClick={() => { audio.playTap(); onChange(!enabled); }}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-[22px] w-[22px] mt-px ml-px transform rounded-full bg-surface border border-ink/20 transition duration-200 ease-out",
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
    <div className="flex p-1 bg-surface-soft border border-line rounded-xl w-full" role="group" aria-label={ariaLabel || 'Select option'}>
      {options.map((opt: string) => (
        <button
          key={opt}
          type="button"
          aria-pressed={selected === opt}
          onClick={() => { audio.playTap(); onChange(opt); }}
          className={cn(
            "flex-1 min-h-[40px] px-2 rounded-lg text-sm font-semibold border-[1.5px] transition-colors",
            selected === opt ? "bg-accent border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink hover:bg-accent-soft"
          )}
        >
          {opt}
        </button>
      ))}
    </div>
  );
};

const SettingRow = ({ icon: Icon, title, desc, children, danger, highlight, ariaLabel }: any) => {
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

  return (
    <div className={cn(
      "flex justify-between py-4 border-b border-line last:border-0 group gap-x-4 gap-y-3",
      isWide ? "flex-col sm:flex-row sm:items-center" : "flex-row items-center",
      highlight && "bg-surface-soft -mx-2 px-2 rounded-xl"
    )}>
      <div className="flex items-center gap-3 min-w-0">
        <div className={cn(
          "w-10 h-10 rounded-xl border flex items-center justify-center transition-colors shrink-0",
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
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('nx_')) data[k] = localStorage.getItem(k) ?? '';
  }
  const blob = new Blob([JSON.stringify({ app: 'block-forge', exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
  void shareOrDownload(blob, `block-forge-progress-${new Date().toISOString().slice(0, 10)}.json`, 'Block Forge progress backup');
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
  const [monoAudio, setMonoAudio] = useState(() => localStorage.getItem('nx_opt_monoAudio') === 'true');

  // New Music/Audio Settings
  const [dynamicMusic, setDynamicMusic] = useState(() => localStorage.getItem('nx_opt_dynamicMusic') !== 'false');
  const [lowBatteryAudio, setLowBatteryAudio] = useState(() => localStorage.getItem('nx_opt_lowBatteryAudio') === 'true');
  const [calmOnlyMode, setCalmOnlyMode] = useState(() => localStorage.getItem('nx_opt_calmOnlyMode') === 'true');
  const [highEnergyMode, setHighEnergyMode] = useState(() => localStorage.getItem('nx_opt_highEnergyMode') === 'true');
  const [shuffleSoundtrack, setShuffleSoundtrack] = useState(() => localStorage.getItem('nx_opt_shuffleSoundtrack') === 'true');
  const [headphoneMode, setHeadphoneMode] = useState(() => localStorage.getItem('nx_opt_headphoneMode') === 'true');
  const [reduceIntenseFreq, setReduceIntenseFreq] = useState(() => localStorage.getItem('nx_opt_reduceIntenseFreq') === 'true');
  const [softSensory, setSoftSensory] = useState(() => localStorage.getItem('nx_opt_softSensory') === 'true');
  const [lowerBass, setLowerBass] = useState(() => localStorage.getItem('nx_opt_lowerBass') === 'true');
  const [hearingCueVibration, setHearingCueVibration] = useState(() => localStorage.getItem('nx_opt_hearingCueVibration') === 'true');

  // State: Visual Display
  const [themeMode, setThemeMode] = useState(() => getStoredStr('nx_opt_themeMode', 'Dark'));
  const [brightness, setBrightness] = useState(() => getStoredNum('nx_opt_brightness', 100));
  const [animationLevel, setAnimationLevel] = useState(() => getStoredStr('nx_opt_anim_level', 'Max'));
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
  const [fps, setFps] = useState(() => getStoredStr('nx_opt_fps', 'Auto'));
  const [gridContrast, setGridContrast] = useState(() => localStorage.getItem('nx_opt_gridContrast') === 'true');
  const [fullScreen, setFullScreen] = useState(() => !!document.fullscreenElement);

  // State: Gameplay
  const [confirmRestart, setConfirmRestart] = useState(() => localStorage.getItem('nx_opt_confirmRestart') !== 'false');
  const [autoContinue, setAutoContinue] = useState(() => localStorage.getItem('nx_opt_autoContinue') !== 'false');
  const [hints, setHints] = useState(() => localStorage.getItem('nx_opt_hints') !== 'false');
  const [comboPopups, setComboPopups] = useState(() => localStorage.getItem('nx_opt_comboPopups') !== 'false');
  const [tutorialReminders, setTutorialReminders] = useState(() => localStorage.getItem('nx_opt_tutorialReminders') === 'true');
  const [difficultyAssist, setDifficultyAssist] = useState(() => localStorage.getItem('nx_opt_difficultyAssist') !== 'false');
  const [leftHanded, setLeftHanded] = useState(() => localStorage.getItem('nx_opt_leftHanded') === 'true');

  // State: Controls
  const [dragSens, setDragSens] = useState(() => getStoredNum('nx_opt_dragSens', 50));
  const [holdDelay, setHoldDelay] = useState(() => getStoredNum('nx_opt_holdDelay', 50));
  const [inputResponsive, setInputResponsive] = useState(() => getStoredStr('nx_opt_inputResponsive', 'High'));
  const [swipeTolerance, setSwipeTolerance] = useState(() => getStoredNum('nx_opt_swipeTolerance', 50));
  const [oneHandMode, setOneHandMode] = useState(() => localStorage.getItem('nx_opt_oneHandMode') === 'true');

  // State: Accessibility
  const [largeText, setLargeText] = useState(() => localStorage.getItem('nx_opt_largeText') === 'true');
  const [colorblind, setColorblind] = useState(() => getStoredStr('nx_opt_colorblind', 'Off'));
  const [voiceCues, setVoiceCues] = useState(() => localStorage.getItem('nx_opt_voiceCues') === 'true');
  const [reducedFlashing, setReducedFlashing] = useState(() => localStorage.getItem('nx_opt_reducedFlashing') === 'true');
  const [simpleUI, setSimpleUI] = useState(() => localStorage.getItem('nx_opt_simpleUI') === 'true');
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('nx_opt_highContrast') === 'true');
  const [extraLargeBtns, setExtraLargeBtns] = useState(() => localStorage.getItem('nx_opt_extraLargeBtns') === 'true');

  // State: Account/Cloud
  const [cloudSync, setCloudSync] = useState(() => localStorage.getItem('nx_opt_cloudSync') !== 'false');
  const [analytics, setAnalytics] = useState(() => localStorage.getItem('nx_opt_analytics') !== 'false');
  const [username, setUsername] = useState(() => getPlayerName());

  // State: Notifications
  const [dailyReminders, setDailyReminders] = useState(() => localStorage.getItem('nx_opt_dailyReminders') !== 'false');
  const [eventAlerts, setEventAlerts] = useState(() => localStorage.getItem('nx_opt_eventAlerts') !== 'false');
  const [friendChallenges, setFriendChallenges] = useState(() => localStorage.getItem('nx_opt_friendChallenges') !== 'false');
  const [comeBackRewards, setComeBackRewards] = useState(() => localStorage.getItem('nx_opt_comeBackRewards') !== 'false');
  const [newContentAnnouncements, setNewContentAnnouncements] = useState(() => localStorage.getItem('nx_opt_newContentAnnouncements') !== 'false');

  // Search State
  const [searchQuery, setSearchQuery] = useState('');

  // Recently Changed tracked
  const [recentChanges, setRecentChanges] = useState<{title: string, desc: string, icon: any, tab: string}[]>([]);
  
  const handleRecentClick = (tab: string) => {
      setActiveTab(tab);
  };

  // State: Privacy
  const [personalizedAds, setPersonalizedAds] = useState(() => localStorage.getItem('nx_opt_personalizedAds') === 'true');
  const [touchVibration, setTouchVibration] = useState(() => localStorage.getItem('nx_opt_touchVibration') !== 'false');

  const dialogRef = React.useRef<HTMLDivElement>(null);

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
    localStorage.setItem('nx_opt_monoAudio', monoAudio ? 'true' : 'false');
    
    // Audio Settings
    localStorage.setItem('nx_opt_dynamicMusic', dynamicMusic ? 'true' : 'false');
    localStorage.setItem('nx_opt_lowBatteryAudio', lowBatteryAudio ? 'true' : 'false');
    localStorage.setItem('nx_opt_calmOnlyMode', calmOnlyMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_highEnergyMode', highEnergyMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_shuffleSoundtrack', shuffleSoundtrack ? 'true' : 'false');
    localStorage.setItem('nx_opt_headphoneMode', headphoneMode ? 'true' : 'false');
    localStorage.setItem('nx_opt_reduceIntenseFreq', reduceIntenseFreq ? 'true' : 'false');
    localStorage.setItem('nx_opt_softSensory', softSensory ? 'true' : 'false');
    localStorage.setItem('nx_opt_lowerBass', lowerBass ? 'true' : 'false');
    localStorage.setItem('nx_opt_hearingCueVibration', hearingCueVibration ? 'true' : 'false');

    // Visual & Gameplay
    localStorage.setItem('nx_opt_themeMode', themeMode);
    localStorage.setItem('nx_opt_brightness', brightness.toString());
    localStorage.setItem('nx_opt_anim_level', animationLevel);
    localStorage.setItem('nx_opt_fps', fps);
    localStorage.setItem('nx_opt_reduceMotion', reduceMotion ? 'true' : 'false');
    localStorage.setItem('nx_opt_batterySaver', batterySaver ? 'true' : 'false');
    localStorage.setItem('nx_opt_gridContrast', gridContrast ? 'true' : 'false');
    localStorage.setItem('nx_opt_fullScreen', fullScreen ? 'true' : 'false');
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
    localStorage.setItem('nx_opt_hints', hints ? 'true' : 'false');
    localStorage.setItem('nx_opt_comboPopups', comboPopups ? 'true' : 'false');
    localStorage.setItem('nx_opt_tutorialReminders', tutorialReminders ? 'true' : 'false');
    localStorage.setItem('nx_opt_difficultyAssist', difficultyAssist ? 'true' : 'false');

    localStorage.setItem('nx_opt_dragSens', dragSens.toString());
    localStorage.setItem('nx_opt_holdDelay', holdDelay.toString());
    localStorage.setItem('nx_opt_inputResponsive', inputResponsive);
    localStorage.setItem('nx_opt_swipeTolerance', swipeTolerance.toString());

    localStorage.setItem('nx_opt_cloudSync', cloudSync ? 'true' : 'false');
    localStorage.setItem('nx_opt_analytics', analytics ? 'true' : 'false');
    setPlayerName(username);
    localStorage.setItem('nx_opt_personalizedAds', personalizedAds ? 'true' : 'false');

    localStorage.setItem('nx_opt_dailyReminders', dailyReminders ? 'true' : 'false');
    localStorage.setItem('nx_opt_eventAlerts', eventAlerts ? 'true' : 'false');
    localStorage.setItem('nx_opt_friendChallenges', friendChallenges ? 'true' : 'false');
    localStorage.setItem('nx_opt_comeBackRewards', comeBackRewards ? 'true' : 'false');
    localStorage.setItem('nx_opt_newContentAnnouncements', newContentAnnouncements ? 'true' : 'false');

    // Apply global CSS rules
    if (themeMode === 'Light') document.documentElement.classList.add('theme-light');
    else document.documentElement.classList.remove('theme-light');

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
    masterVol, sfx, music, voiceVol, ambienceVol, hapticIntensity, muteAll, nightMode, bassBoost, spatialMode, streamerSafe, musicTheme, themeMode, brightness,
    animationLevel, reduceMotion, batterySaver, fps, gridContrast, fullScreen,
    confirmRestart, autoContinue, hints, comboPopups, tutorialReminders, difficultyAssist, leftHanded,
    dragSens, holdDelay, inputResponsive, swipeTolerance, oneHandMode, touchVibration,
    largeText, colorblind, voiceCues, reducedFlashing, simpleUI, highContrast, extraLargeBtns,
    cloudSync, analytics, username, personalizedAds,
    dailyReminders, eventAlerts, friendChallenges, comeBackRewards, newContentAnnouncements,
    dynamicMusic, lowBatteryAudio, calmOnlyMode, highEnergyMode, shuffleSoundtrack, headphoneMode, reduceIntenseFreq, softSensory, lowerBass, hearingCueVibration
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
    { id: 'audio', label: 'Audio & Controls', icon: Volume2, color: 'text-ink' },
    { id: 'display', label: 'Display & Access', icon: Eye, color: 'text-ink' },
    { id: 'gameplay', label: 'Gameplay', icon: Gamepad2, color: 'text-ink' },
    { id: 'account', label: 'Account & Privacy', icon: Shield, color: 'text-success' },
    { id: 'support', label: 'Support & About', icon: HelpCircle, color: 'text-ink' },
  ];

  const renderContent = () => {
      switch(activeTab) {
          case 'audio': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Sound</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line space-y-1">
                    <SettingRow icon={Volume2} title="Master volume" desc="Overall game volume">
                      <Slider value={muteAll ? 0 : masterVol} onChange={(v) => { setMasterVol(v); audio.setVolumes(v/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Music track" desc="In-game OST and themes">
                      <Slider value={muteAll ? 0 : music} onChange={(v) => { setMusic(v); audio.setVolumes(masterVol/100, sfx/100, v/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Sound effects" desc="Blocks, combos, UI clicks">
                      <Slider value={muteAll ? 0 : sfx} onChange={(v) => { setSfx(v); audio.setVolumes(masterVol/100, v/100, music/100, voiceVol/100, ambienceVol/100); audio.playReward(); }} />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Voice announcer" desc="Epic combo callouts">
                      <Slider value={muteAll ? 0 : voiceVol} onChange={(v) => { setVoiceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, v/100, ambienceVol/100); audio.announce('Voice active.'); }} />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Ambience soundscape" desc="Background environments">
                      <Slider value={muteAll ? 0 : ambienceVol} onChange={(v) => { setAmbienceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, voiceVol/100, v/100); }} />
                    </SettingRow>
                    
                    <div className="h-px bg-surface-soft my-4" />

                    <SettingRow icon={Volume2} title="Music enabled" desc="Toggle all background music">
                        <Toggle enabled={!muteAll && music > 0} onChange={(v) => { if (v) { setMusic(60); audio.setVolumes(masterVol/100, sfx/100, 0.6, voiceVol/100, ambienceVol/100); } else { setMusic(0); audio.setVolumes(masterVol/100, sfx/100, 0, voiceVol/100, ambienceVol/100); } audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <SettingRow icon={Eye} title="Music theme" desc="Generative OS Tracks">
                      <select 
                        aria-label="Music theme"
                        value={musicTheme}
                        onChange={(e) => { 
                            setMusicTheme(e.target.value); 
                            audio.setMusicTheme(e.target.value); 
                            audio.playTap(); 
                        }}
                        className="bg-surface-soft border border-line text-ink text-sm rounded-lg py-1.5 px-3 focus:outline-none focus:border-ink"
                      >
                         <option>Block Forge Anthem</option>
                         <option>Cyber Neon Pack</option>
                         <option>Retro Arcade Pack</option>
                         <option>Royal Gold Pack</option>
                         <option>Space Nexus Pack</option>
                         <option>Winter Festival Pack</option>
                         <option>Desert Forge Pack</option>
                         <option>Lo-Fi Study Pack</option>
                         <option>Orchestra Legends Pack</option>
                      </select>
                    </SettingRow>

                    <div className="h-px bg-surface-soft my-4" />

                    <SettingRow icon={Settings} title="Dynamic adaptive music" desc="Music changes in real-time based on gameplay">
                      <Toggle enabled={dynamicMusic} onChange={(v) => { setDynamicMusic(v); audio.setDynamicMusic(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Headphones} title="Headphone enhancement mode" desc="Immersive stereo width and punchy bass for headphones">
                      <Toggle enabled={headphoneMode} onChange={(v) => { setHeadphoneMode(v); audio.setHeadphoneMode(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Battery} title="Low battery audio mode" desc="Battery efficient playback">
                      <Toggle enabled={lowBatteryAudio} onChange={(v) => { setLowBatteryAudio(v); audio.setLowBatteryAudio(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Calm only mode" desc="Soft focus loop for thoughtful play">
                      <Toggle enabled={calmOnlyMode} onChange={(v) => { setCalmOnlyMode(v); setHighEnergyMode(false); audio.setCalmOnlyMode(v); audio.setHighEnergyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="High energy mode" desc="Fast BPM urgency soundtrack">
                      <Toggle enabled={highEnergyMode} onChange={(v) => { setHighEnergyMode(v); setCalmOnlyMode(false); audio.setHighEnergyMode(v); audio.setCalmOnlyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={RefreshCw} title="Shuffle soundtrack mode" desc="Avoid listener fatigue with smart variations">
                      <Toggle enabled={shuffleSoundtrack} onChange={(v) => { setShuffleSoundtrack(v); audio.setShuffleSoundtrack(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <div className="h-px bg-surface-soft my-4" />

                    <SettingRow icon={VolumeX} title="Mute all" desc="Instantly silence game">
                      <Toggle enabled={muteAll} onChange={(v) => { setMuteAll(v); audio.setVolumes(v ? 0 : masterVol/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); if (!v) audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Moon} title="Night mode EQ" desc="Dims high audio frequencies">
                      <Toggle enabled={nightMode} onChange={(v) => { setNightMode(v); audio.setNightMode(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Bass boost" desc="Enhances low-end frequencies">
                      <Toggle enabled={bassBoost} onChange={(v) => { setBassBoost(v); audio.setBassBoost(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Globe2} title="Headphone spatial mode" desc="Engaging 3D sound swirl">
                      <Toggle enabled={spatialMode} onChange={(v) => { setSpatialMode(v); audio.setSpatialMode(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={MonitorPlay} title="Streamer safe mode" desc="Ducks music, forces voice off">
                      <Toggle enabled={streamerSafe} onChange={(v) => { setStreamerSafe(v); audio.setStreamerSafe(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Mono audio" desc="Combine left and right channels">
                      <Toggle enabled={monoAudio} onChange={(v) => { setMonoAudio(v); audio.setMonoAudio(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Low distraction mode" desc="Quieter notifications and clears">
                      <Toggle enabled={lowDistraction} onChange={(v) => { setLowDistraction(v); audio.setLowDistraction(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Controls and feedback</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Vibrate} title="Haptic intensity" desc="Physical feedback strength">
                      <Slider value={hapticIntensity} onChange={wrapWithRecent(setHapticIntensity, { title: 'Haptic Intensity', desc: 'Physical feedback strength', icon: Vibrate, tab: 'audio' })} />
                    </SettingRow>
                    <SettingRow icon={Target} title="Touch vibration" desc="Vibrate on grid taps">
                      <Toggle enabled={touchVibration} onChange={wrapWithRecent(setTouchVibration, { title: 'Touch Vibration', desc: 'Vibrate on grid taps', icon: Target, tab: 'audio'})} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Gamepad2} title="Drag sensitivity" desc="How blocks follow your finger">
                      <Slider value={dragSens} onChange={setDragSens} />
                    </SettingRow>
                    <SettingRow icon={ArrowRight} title="Swipe tolerance" desc="Distance to trigger swipe">
                      <Slider value={swipeTolerance} onChange={setSwipeTolerance} />
                    </SettingRow>
                    <SettingRow icon={Target} title="Hold-to-place time" desc="Delay before block locks">
                      <Slider value={holdDelay} onChange={setHoldDelay} />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="One-hand mode" desc="Bring grid down closer">
                      <Toggle enabled={oneHandMode} onChange={setOneHandMode} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Input responsiveness" desc="Polling latency target">
                      <SegmentedControl options={['Standard', 'High', 'Ultra']} selected={inputResponsive} onChange={setInputResponsive} />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'display': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Display and theme</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Moon} title="Theme mode" desc="Base visual style">
                      <SegmentedControl options={['Dark', 'Light', 'Neon', 'Classic']} selected={themeMode} onChange={setThemeMode} />
                    </SettingRow>
                    <SettingRow icon={Sun} title="Brightness override" desc="In-game lighting adjust">
                      <Slider value={brightness} onChange={setBrightness} />
                    </SettingRow>
                    <SettingRow icon={MonitorPlay} title="FPS target" desc="Higher uses more battery">
                      <SegmentedControl options={['30', '60', 'Auto']} selected={fps} onChange={setFps} />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Battery saver" desc="Reduces VFX to save power">
                      <Toggle enabled={batterySaver} onChange={setBatterySaver} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="Grid contrast" desc="Darker grid background">
                      <Toggle enabled={gridContrast} onChange={setGridContrast} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Monitor} title="Full screen mode" desc="Expands app to fill your display">
                      <Toggle enabled={fullScreen} onChange={(val) => {
                        setFullScreen(val);
                        if (val) {
                          if (!document.fullscreenElement) {
                            document.documentElement.requestFullscreen().catch(e => console.error("Fullscreen error", e));
                          }
                        } else {
                          if (document.fullscreenElement && document.exitFullscreen) {
                            document.exitFullscreen().catch(e => console.error("Exit fullscreen error", e));
                          }
                        }
                      }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={MonitorOff} title="Reduce motion" desc="Disable parallax and floating">
                      <Toggle enabled={reduceMotion} onChange={setReduceMotion} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Monitor} title="Animation level" desc="Intensity of screen shakes">
                      <SegmentedControl options={['Off', 'Soft', 'Max']} selected={animationLevel} onChange={setAnimationLevel} />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Accessibility</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Accessibility} title="Large text mode" desc="Increase UI font size">
                      <Toggle enabled={largeText} onChange={setLargeText} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Target} title="Extra large buttons" desc="Enlarge all tap targets">
                      <Toggle enabled={extraLargeBtns} onChange={setExtraLargeBtns} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="High contrast mode" desc="Maximize element visibility">
                      <Toggle enabled={highContrast} onChange={setHighContrast} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Colour-blind presets" desc="Optimized block palettes">
                       <SegmentedControl options={['Off', 'Protan', 'Deutan', 'Tritan']} selected={colorblind} onChange={setColorblind} />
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
                    
                    <div className="h-px bg-surface-soft my-4" />
                    
                    <h4 className="text-[13px] font-bold text-ink-muted pl-2 pb-2">Audio Accessibility</h4>
                    
                    <SettingRow icon={Activity} title="Reduce intense frequencies" desc="Softer treble and high notes">
                      <Toggle enabled={reduceIntenseFreq} onChange={(v) => { setReduceIntenseFreq(v); audio.setReduceIntenseFreq(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Soft sensory mode" desc="Calmer mix for sensory overload">
                      <Toggle enabled={softSensory} onChange={(v) => { setSoftSensory(v); audio.setSoftSensory(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Volume1} title="Lower bass mode" desc="Reduces sub-bass intensities">
                      <Toggle enabled={lowerBass} onChange={(v) => { setLowerBass(v); audio.setLowerBass(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Radio} title="Mono audio (accessibility)" ariaLabel="Mono Audio (Accessibility)" desc="Force all audio to mono channel">
                      <Toggle enabled={monoAudio} onChange={(v) => { setMonoAudio(v); audio.setMonoAudio(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Smartphone} title="Hearing cue vibration sync" desc="Haptic pulses match key audio cues">
                      <Toggle enabled={hearingCueVibration} onChange={setHearingCueVibration} color="nx-magenta" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'gameplay': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Gameplay</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Target} title="Left-handed layout" desc="Mirror quick actions">
                      <Toggle enabled={leftHanded} onChange={setLeftHanded} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Check} title="Confirm restart" desc="Prompt before resetting">
                      <Toggle enabled={confirmRestart} onChange={setConfirmRestart} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={ArrowRight} title="Auto-continue" desc="Skip 'Resume' button on launch">
                      <Toggle enabled={autoContinue} onChange={setAutoContinue} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={HelpCircle} title="Hint suggestions" desc="Glow a valid spot if stuck">
                      <Toggle enabled={hints} onChange={setHints} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="Combo popups" desc="Show text when chaining">
                      <Toggle enabled={comboPopups} onChange={setComboPopups} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={HelpCircle} title="Difficulty assist" desc="Adaptive drop rates if failing">
                      <Toggle enabled={difficultyAssist} onChange={setDifficultyAssist} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Tutorial reminders" desc="Help tips for new mechanics">
                      <Toggle enabled={tutorialReminders} onChange={setTutorialReminders} color="orange-500" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'account': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                 <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Your progress</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line space-y-2">
                    <SettingRow icon={User} title="Player name" desc="Edit your display name">
                       <input 
                         type="text"
                         aria-label="Player name"
                         value={username}
                         onChange={(e) => setUsername(e.target.value)}
                         className="min-h-[44px] w-[140px] px-3 bg-surface border-[1.5px] border-line-strong rounded-xl text-sm font-semibold text-ink text-right focus:outline-none focus:border-ink transition-colors"
                         maxLength={14}
                       />
                    </SettingRow>
                    <SettingRow icon={Save} title="Saved on this device" desc="Progress, coins and themes are stored in this app. There is no account or cloud save.">
                       <span className="text-ink text-[13px] font-semibold bg-accent-soft px-3 min-h-[28px] inline-flex items-center rounded-full border border-line whitespace-nowrap">Local</span>
                    </SettingRow>
                    <SettingRow icon={Download} title="Back up progress" desc="Download a file with your progress">
                       <button
                         type="button"
                         onClick={() => { exportProgressFile(); audio.playTap(); }}
                         className="min-h-[44px] px-4 bg-accent-soft text-ink border-[1.5px] border-ink rounded-xl text-sm font-bold hover:bg-accent transition-colors whitespace-nowrap"
                       >
                        Download
                       </button>
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Privacy and data</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line space-y-2">
                    <SettingRow icon={Shield} title="No ads" desc="No ads, trackers or interruptions">
                       <span className="text-success text-[13px] font-semibold bg-success/10 px-3 min-h-[28px] inline-flex items-center rounded-full whitespace-nowrap">100% Ad-Free</span>
                    </SettingRow>
                    <SettingRow icon={AlertTriangle} title="Reset progress" desc="Erase scores, coins and unlocks on this device" danger>
                       <button
                         type="button"
                         onClick={() => {
                           if (window.confirm('Reset all progress on this device? Scores, coins, gems and unlocks will be erased. This can’t be undone.')) {
                             resetLocalProgress();
                           }
                         }}
                         className="min-h-[44px] px-4 bg-surface text-danger border-[1.5px] border-danger rounded-xl text-sm font-bold hover:bg-danger hover:text-white transition-colors whitespace-nowrap"
                       >
                         Reset
                       </button>
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'support': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-[13px] font-semibold text-ink-muted mb-2 ml-1">Help and links</h3>
                  <div className="bg-surface rounded-2xl px-3 sm:px-4 py-1 border border-line">
                    <SettingRow icon={Shield} title="Privacy policy" desc="No accounts, no ads, no tracking. Progress stays on this device.">
                      <a href="/privacy.html" className="min-h-[44px] px-4 inline-flex items-center gap-1 bg-accent-soft text-ink border-[1.5px] border-ink rounded-xl text-sm font-bold hover:bg-accent whitespace-nowrap">
                        Read <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Contact NumanX Studio" desc="Questions, bugs or ideas">
                      <a href="https://numanxstudio.com" target="_blank" rel="noopener noreferrer" className="min-h-[44px] px-4 inline-flex items-center gap-1 bg-accent-soft text-ink border-[1.5px] border-ink rounded-xl text-sm font-bold hover:bg-accent whitespace-nowrap">
                        Open site <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    </SettingRow>
                  </div>
                </section>

                <div className="flex flex-col items-center justify-center p-8 text-ink-muted">
                    <div className="text-ink font-display font-black text-2xl tracking-tight mb-1">Block Forge</div>
                    <div className="text-[13px] tabular-nums mb-2">Version 1.0.0</div>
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
            <div className="absolute inset-0 opacity-20" 
                 style={{ backgroundImage: 'linear-gradient(rgba(0, 240, 255, 0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 240, 255, 0.2) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-surface-soft hidden rounded-full" />
          </div>
      )}

      {/* Launcher Button for pure Settings view */}
      {!isOpen && !onClose && (
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsStandaloneOpen(true)}
          className="relative z-10 px-8 py-4 bg-surface border border-line rounded-xl font-display font-medium text-lg text-ink hover:border-ink transition-all flex items-center gap-3 group"
        >
          <Settings className="w-6 h-6 text-ink group-hover:rotate-45 transition-transform duration-500" />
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
            className="absolute inset-0 sm:inset-6 md:inset-10 z-50 bg-surface border border-line sm:rounded-3xl overflow-hidden flex flex-col md:flex-row focus:outline-none"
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
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-line bg-success/10 text-success text-[13px] tabular-nums font-medium"
                                >
                                <Check className="w-2.5 h-2.5" /> Saved
                                </motion.span>
                            )}
                         </h2>
                     </div>
                     <button type="button" onClick={handleClose} aria-label="Close settings" className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-accent-soft border-[1.5px] border-ink hover:bg-accent text-ink transition-colors shrink-0 ml-4">
                        <X className="w-5 h-5" />
                     </button>
                 </div>

                 {/* Horizontally scrollable on mobile, vertical on desktop */}
                 <div className="flex-1 overflow-x-auto md:overflow-y-auto w-full no-scrollbar flex md:flex-col px-4 py-3 gap-2 scroll-px-4">
                     {tabs.map((tab) => (
                         <button
                            key={tab.id}
                            type="button"
                            aria-pressed={activeTab === tab.id}
                            ref={activeTab === tab.id ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) : undefined}
                            onClick={() => { 
                                audio.playTap(); 
                                setActiveTab(tab.id); 
                                if (voiceCues) audio.announce(tab.label + " tab");
                            }}
                            className={cn(
                                "flex items-center gap-2 px-4 min-h-[44px] rounded-xl transition-colors whitespace-nowrap md:whitespace-normal text-left shrink-0",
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
                     <button type="button" onClick={handleClose} className="w-full min-h-[52px] px-4 bg-ink text-white font-display font-bold rounded-xl hover:bg-[#2a2a2a] transition-colors">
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
                                 className="block w-full pl-10 pr-3 min-h-[44px] border border-line-strong rounded-xl leading-5 bg-surface text-ink placeholder-ink-muted focus:outline-none focus:bg-surface-soft focus:border-ink transition-colors sm:text-sm"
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
                                              className="flex items-center gap-2 bg-surface-soft hover:bg-surface-soft border border-line rounded-lg px-3 py-1.5 transition-colors group"
                                            >
                                                <Icon className="w-3.5 h-3.5 text-ink-muted group-hover:text-ink transition-colors" />
                                                <span className="text-xs text-ink group-hover:text-ink font-medium">{change.title}</span>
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
                               className="w-full max-w-2xl border border-line rounded-xl p-3 flex items-center gap-4 bg-accent-soft"
                             >
                               <div className="p-2 bg-accent-soft rounded-full text-ink shrink-0">
                                 <Zap className="w-5 h-5" />
                               </div>
                               <div className="flex-1">
                                 <h4 className="text-sm font-bold text-ink">Battery low</h4>
                                 <p className="text-xs text-ink-muted">Turn on battery saver to reduce effects and play longer.</p>
                               </div>
                               <button 
                                 onClick={() => { setBatterySaver(true); setActiveTab('display'); }}
                                 className="min-h-[40px] px-4 bg-accent text-ink border-[1.5px] border-ink text-sm font-bold rounded-xl transition-colors whitespace-nowrap shrink-0"
                               >
                                 Turn on
                               </button>
                             </motion.div>
                         )}
                     </div>

                     <AnimatePresence mode="wait">
                         <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, x: 10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            transition={{ duration: 0.2 }}
                         >
                            {renderContent()}
                         </motion.div>
                     </AnimatePresence>
                 </div>

                 {/* Bottom gradient fade for scrolling */}
                 <div className="md:hidden absolute bottom-0 left-0 w-full h-[84px] pointer-events-none z-20 bg-surface border-t border-line" />
                 
                 {/* Mobile floating close button */}
                 <div className="md:hidden absolute bottom-4 left-4 right-4 z-30">
                     <button type="button" onClick={handleClose} className="w-full min-h-[52px] px-4 bg-ink text-white font-display font-bold text-base rounded-xl hover:bg-[#2a2a2a] transition-colors">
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
