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
  const bgColors: any = {
    'nx-cyan': 'bg-nx-cyan',
    'nx-magenta': 'bg-nx-magenta',
    'nx-green': 'bg-nx-green',
    'blue-500': 'bg-blue-500',
    'orange-500': 'bg-orange-500',
  };

  const shadowColors: any = {
    'nx-cyan': 'shadow-[0_0_15px_rgba(0,240,255,0.5)]',
    'nx-magenta': 'shadow-[0_0_15px_rgba(255,0,255,0.5)]',
    'nx-green': 'shadow-[0_0_15px_rgba(0,255,127,0.5)]',
    'blue-500': 'shadow-[0_0_15px_rgba(59,130,246,0.5)]',
    'orange-500': 'shadow-[0_0_15px_rgba(249,115,22,0.5)]',
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={ariaLabel || 'Toggle setting'}
      className={cn(
        "relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-300 ease-in-out focus:outline-none",
        enabled ? bgColors[color] : "bg-white/10"
      )}
      onClick={() => { audio.playTap(); onChange(!enabled); }}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white transition duration-300 ease-in-out",
          enabled ? `translate-x-5 ${shadowColors[color]}` : "translate-x-0"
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
      {Icon && <Icon className={cn("w-5 h-5", value === 0 ? "text-white/40" : "text-white/80")} />}
      <div className="relative flex-1 h-3 bg-white/5 rounded-full overflow-hidden flex items-center group cursor-pointer">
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
          className="absolute h-full bg-gradient-to-r from-nx-cyan to-blue-500 rounded-full group-hover:from-nx-cyan group-hover:to-nx-cyan transition-all"
          style={{ width: `${value}%` }}
        />
        <div 
          className="absolute h-full bg-nx-cyan/50 blur-[8px] rounded-full transition-all"
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-10 text-right text-sm font-mono text-white/50">{value}%</span>
    </div>
  );
};

const SegmentedControl = ({ options, selected, onChange, ariaLabel }: any) => {
  return (
    <div className="flex p-1 bg-white/5 rounded-xl w-full" role="group" aria-label={ariaLabel || 'Select option'}>
      {options.map((opt: string) => (
        <button
          key={opt}
          type="button"
          aria-pressed={selected === opt}
          onClick={() => { audio.playTap(); onChange(opt); }}
          className={cn(
            "flex-1 py-1.5 px-3 rounded-lg text-sm font-medium transition-all relative",
            selected === opt ? "text-white" : "text-white/40 hover:text-white/70"
          )}
        >
          {selected === opt && (
            <motion.div 
              layoutId="seg-bg"
              className="absolute inset-0 bg-white/15 rounded-lg border border-white/10"
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          )}
          <span className="relative z-10">{opt}</span>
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

  return (
    <div className={cn("flex flex-col sm:flex-row sm:items-center justify-between py-4 border-b border-nx-border last:border-0 group gap-4", highlight && "bg-white/5 -mx-2 px-2 rounded-xl")}>
      <div className="flex items-center gap-4">
        <div className={cn(
          "p-2 rounded-xl border transition-colors shrink-0",
          danger ? "bg-red-500/10 border-red-500/20 text-red-400 group-hover:border-red-500/40 group-hover:bg-red-500/20" 
                 : highlight ? "bg-nx-cyan/10 border-nx-cyan/20 text-nx-cyan" 
                 : "bg-white/5 border-white/5 text-white/70 group-hover:bg-white/10 group-hover:text-white"
        )}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h4 className={cn("font-medium", danger ? "text-red-400" : highlight ? "text-nx-cyan" : "text-white/90")}>{title}</h4>
          {desc && <p className="text-sm text-white/40 mt-0.5 max-w-[280px]">{desc}</p>}
        </div>
      </div>
      <div className="flex justify-end min-w-[120px]">
        {labeledChildren}
      </div>
    </div>
  );
};

// --- Main Settings ---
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
  const [username, setUsername] = useState(() => getStoredStr('nx_opt_username', 'NumanX_Pro'));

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
    localStorage.setItem('nx_opt_username', username);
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
    { id: 'audio', label: 'Audio & Controls', icon: Volume2, color: 'text-nx-cyan' },
    { id: 'display', label: 'Display & Access', icon: Eye, color: 'text-nx-magenta' },
    { id: 'gameplay', label: 'Gameplay', icon: Gamepad2, color: 'text-orange-400' },
    { id: 'account', label: 'Account & Privacy', icon: Shield, color: 'text-nx-green' },
    { id: 'support', label: 'Support & About', icon: HelpCircle, color: 'text-blue-400' },
  ];

  const renderContent = () => {
      switch(activeTab) {
          case 'audio': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-xs font-mono text-nx-cyan tracking-widest uppercase mb-2 ml-2">Audio Dynamics</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5 space-y-1">
                    <SettingRow icon={Volume2} title="Master Volume" desc="Overall game volume">
                      <Slider value={muteAll ? 0 : masterVol} onChange={(v) => { setMasterVol(v); audio.setVolumes(v/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Music Track" desc="In-game OST and themes">
                      <Slider value={muteAll ? 0 : music} onChange={(v) => { setMusic(v); audio.setVolumes(masterVol/100, sfx/100, v/100, voiceVol/100, ambienceVol/100); audio.playTap(); }} />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Sound Effects" desc="Blocks, combos, UI clicks">
                      <Slider value={muteAll ? 0 : sfx} onChange={(v) => { setSfx(v); audio.setVolumes(masterVol/100, v/100, music/100, voiceVol/100, ambienceVol/100); audio.playReward(); }} />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Voice Announcer" desc="Epic combo callouts">
                      <Slider value={muteAll ? 0 : voiceVol} onChange={(v) => { setVoiceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, v/100, ambienceVol/100); audio.announce('Voice active.'); }} />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Ambience Soundscape" desc="Background environments">
                      <Slider value={muteAll ? 0 : ambienceVol} onChange={(v) => { setAmbienceVol(v); audio.setVolumes(masterVol/100, sfx/100, music/100, voiceVol/100, v/100); }} />
                    </SettingRow>
                    
                    <div className="h-px bg-white/10 my-4" />

                    <SettingRow icon={Volume2} title="Music Enabled" desc="Toggle all background music">
                        <Toggle enabled={!muteAll && music > 0} onChange={(v) => { if (v) { setMusic(60); audio.setVolumes(masterVol/100, sfx/100, 0.6, voiceVol/100, ambienceVol/100); } else { setMusic(0); audio.setVolumes(masterVol/100, sfx/100, 0, voiceVol/100, ambienceVol/100); } audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <SettingRow icon={Eye} title="Music Theme" desc="Generative OS Tracks">
                      <select 
                        aria-label="Music Theme"
                        value={musicTheme}
                        onChange={(e) => { 
                            setMusicTheme(e.target.value); 
                            audio.setMusicTheme(e.target.value); 
                            audio.playTap(); 
                        }}
                        className="bg-black/50 border border-white/10 text-white text-sm rounded-lg py-1.5 px-3 focus:outline-none focus:border-nx-cyan"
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

                    <div className="h-px bg-white/10 my-4" />

                    <SettingRow icon={Settings} title="Dynamic Adaptive Music" desc="Music changes in real-time based on gameplay">
                      <Toggle enabled={dynamicMusic} onChange={(v) => { setDynamicMusic(v); audio.setDynamicMusic(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Headphones} title="Headphone Enhancement Mode" desc="Immersive stereo width and punchy bass for headphones">
                      <Toggle enabled={headphoneMode} onChange={(v) => { setHeadphoneMode(v); audio.setHeadphoneMode(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Battery} title="Low Battery Audio Mode" desc="Battery efficient playback">
                      <Toggle enabled={lowBatteryAudio} onChange={(v) => { setLowBatteryAudio(v); audio.setLowBatteryAudio(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Calm Only Mode" desc="Soft focus loop for thoughtful play">
                      <Toggle enabled={calmOnlyMode} onChange={(v) => { setCalmOnlyMode(v); setHighEnergyMode(false); audio.setCalmOnlyMode(v); audio.setHighEnergyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="High Energy Mode" desc="Fast BPM urgency soundtrack">
                      <Toggle enabled={highEnergyMode} onChange={(v) => { setHighEnergyMode(v); setCalmOnlyMode(false); audio.setHighEnergyMode(v); audio.setCalmOnlyMode(false); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={RefreshCw} title="Shuffle Soundtrack Mode" desc="Avoid listener fatigue with smart variations">
                      <Toggle enabled={shuffleSoundtrack} onChange={(v) => { setShuffleSoundtrack(v); audio.setShuffleSoundtrack(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>

                    <div className="h-px bg-white/10 my-4" />

                    <SettingRow icon={VolumeX} title="Mute All" desc="Instantly silence game">
                      <Toggle enabled={muteAll} onChange={(v) => { setMuteAll(v); audio.setVolumes(v ? 0 : masterVol/100, sfx/100, music/100, voiceVol/100, ambienceVol/100); if (!v) audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Moon} title="Night Mode EQ" desc="Dims high audio frequencies">
                      <Toggle enabled={nightMode} onChange={(v) => { setNightMode(v); audio.setNightMode(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Bass Boost" desc="Enhances low-end frequencies">
                      <Toggle enabled={bassBoost} onChange={(v) => { setBassBoost(v); audio.setBassBoost(v); audio.playClear(2); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Globe2} title="Headphone Spatial Mode" desc="Engaging 3D sound swirl">
                      <Toggle enabled={spatialMode} onChange={(v) => { setSpatialMode(v); audio.setSpatialMode(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={MonitorPlay} title="Streamer Safe Mode" desc="Ducks music, forces voice off">
                      <Toggle enabled={streamerSafe} onChange={(v) => { setStreamerSafe(v); audio.setStreamerSafe(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Mono Audio" desc="Combine left and right channels">
                      <Toggle enabled={monoAudio} onChange={(v) => { setMonoAudio(v); audio.setMonoAudio(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Low Distraction Mode" desc="Quieter notifications and clears">
                      <Toggle enabled={lowDistraction} onChange={(v) => { setLowDistraction(v); audio.setLowDistraction(v); audio.playTap(); }} color="nx-cyan" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-mono text-nx-cyan tracking-widest uppercase mb-2 ml-2">Controls & Feedback</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={Vibrate} title="Haptic Intensity" desc="Physical feedback strength">
                      <Slider value={hapticIntensity} onChange={wrapWithRecent(setHapticIntensity, { title: 'Haptic Intensity', desc: 'Physical feedback strength', icon: Vibrate, tab: 'audio' })} />
                    </SettingRow>
                    <SettingRow icon={Target} title="Touch Vibration" desc="Vibrate on grid taps">
                      <Toggle enabled={touchVibration} onChange={wrapWithRecent(setTouchVibration, { title: 'Touch Vibration', desc: 'Vibrate on grid taps', icon: Target, tab: 'audio'})} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Gamepad2} title="Drag Sensitivity" desc="How blocks follow your finger">
                      <Slider value={dragSens} onChange={setDragSens} />
                    </SettingRow>
                    <SettingRow icon={ArrowRight} title="Swipe Tolerance" desc="Distance to trigger swipe">
                      <Slider value={swipeTolerance} onChange={setSwipeTolerance} />
                    </SettingRow>
                    <SettingRow icon={Target} title="Hold-to-place Time" desc="Delay before block locks">
                      <Slider value={holdDelay} onChange={setHoldDelay} />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="One-Hand Mode" desc="Bring grid down closer">
                      <Toggle enabled={oneHandMode} onChange={setOneHandMode} color="nx-cyan" />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Input Responsiveness" desc="Polling latency target">
                      <SegmentedControl options={['Standard', 'High', 'Ultra']} selected={inputResponsive} onChange={setInputResponsive} />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'display': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-xs font-mono text-nx-magenta tracking-widest uppercase mb-2 ml-2">Display & Theme</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={Moon} title="Theme Mode" desc="Base visual style">
                      <SegmentedControl options={['Dark', 'Light', 'Neon', 'Classic']} selected={themeMode} onChange={setThemeMode} />
                    </SettingRow>
                    <SettingRow icon={Sun} title="Brightness Override" desc="In-game lighting adjust">
                      <Slider value={brightness} onChange={setBrightness} />
                    </SettingRow>
                    <SettingRow icon={MonitorPlay} title="FPS Target" desc="Higher uses more battery">
                      <SegmentedControl options={['30', '60', 'Auto']} selected={fps} onChange={setFps} />
                    </SettingRow>
                    <SettingRow icon={Zap} title="Battery Saver" desc="Reduces VFX to save power">
                      <Toggle enabled={batterySaver} onChange={setBatterySaver} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={LayoutGrid} title="Grid Contrast" desc="Darker grid background">
                      <Toggle enabled={gridContrast} onChange={setGridContrast} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Monitor} title="Full Screen Mode" desc="Expands app to fill your display">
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
                    <SettingRow icon={MonitorOff} title="Reduce Motion" desc="Disable parallax and floating">
                      <Toggle enabled={reduceMotion} onChange={setReduceMotion} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Monitor} title="Animation Level" desc="Intensity of screen shakes">
                      <SegmentedControl options={['Off', 'Soft', 'Max']} selected={animationLevel} onChange={setAnimationLevel} />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-mono text-fuchsia-400 tracking-widest uppercase mb-2 ml-2">Accessibility First</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={Accessibility} title="Large Text Mode" desc="Increase UI font size">
                      <Toggle enabled={largeText} onChange={setLargeText} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Target} title="Extra Large Buttons" desc="Enlarge all tap targets">
                      <Toggle enabled={extraLargeBtns} onChange={setExtraLargeBtns} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="High Contrast Mode" desc="Maximize element visibility">
                      <Toggle enabled={highContrast} onChange={setHighContrast} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Eye} title="Colorblind Presets" desc="Optimized block palettes">
                       <SegmentedControl options={['Off', 'Protan', 'Deutan', 'Tritan']} selected={colorblind} onChange={setColorblind} />
                    </SettingRow>
                    <SettingRow icon={AlertTriangle} title="Reduced Flashing" desc="Disable strobes and flashes">
                      <Toggle enabled={reducedFlashing} onChange={setReducedFlashing} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Volume2} title="Menu Voice Cues" desc="Read menu items aloud">
                      <Toggle enabled={voiceCues} onChange={(v) => { setVoiceCues(v); if(v) audio.announce("Menu voice cues enabled"); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={User} title="Simplified UI" desc="Hide extraneous decorations">
                      <Toggle enabled={simpleUI} onChange={setSimpleUI} color="nx-magenta" />
                    </SettingRow>
                    
                    <div className="h-px bg-white/10 my-4" />
                    
                    <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest pl-2 pb-2">Audio Accessibility</h4>
                    
                    <SettingRow icon={Activity} title="Reduce Intense Frequencies" desc="Softer treble and high notes">
                      <Toggle enabled={reduceIntenseFreq} onChange={(v) => { setReduceIntenseFreq(v); audio.setReduceIntenseFreq(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Soft Sensory Mode" desc="Calmer mix for sensory overload">
                      <Toggle enabled={softSensory} onChange={(v) => { setSoftSensory(v); audio.setSoftSensory(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Volume1} title="Lower Bass Mode" desc="Reduces sub-bass intensities">
                      <Toggle enabled={lowerBass} onChange={(v) => { setLowerBass(v); audio.setLowerBass(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Radio} title="Mono Audio (Accessibility)" ariaLabel="Mono Audio (Accessibility)" desc="Force all audio to mono channel">
                      <Toggle enabled={monoAudio} onChange={(v) => { setMonoAudio(v); audio.setMonoAudio(v); audio.playTap(); }} color="nx-magenta" />
                    </SettingRow>
                    <SettingRow icon={Smartphone} title="Hearing Cue Vibration Sync" desc="Haptic pulses match key audio cues">
                      <Toggle enabled={hearingCueVibration} onChange={setHearingCueVibration} color="nx-magenta" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'gameplay': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-xs font-mono text-orange-400 tracking-widest uppercase mb-2 ml-2">Gameplay Config</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={Target} title="Left-Handed Layout" desc="Mirror quick actions">
                      <Toggle enabled={leftHanded} onChange={setLeftHanded} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Check} title="Confirm Restart" desc="Prompt before resetting">
                      <Toggle enabled={confirmRestart} onChange={setConfirmRestart} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={ArrowRight} title="Auto-Continue" desc="Skip 'Resume' button on launch">
                      <Toggle enabled={autoContinue} onChange={setAutoContinue} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={HelpCircle} title="Hint Suggestions" desc="Glow a valid spot if stuck">
                      <Toggle enabled={hints} onChange={setHints} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={Flame} title="Combo Popups" desc="Show text when chaining">
                      <Toggle enabled={comboPopups} onChange={setComboPopups} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={HelpCircle} title="Difficulty Assist" desc="Adaptive drop rates if failing">
                      <Toggle enabled={difficultyAssist} onChange={setDifficultyAssist} color="orange-500" />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Tutorial Reminders" desc="Help tips for new mechanics">
                      <Toggle enabled={tutorialReminders} onChange={setTutorialReminders} color="orange-500" />
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'account': return (
              <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                 <section>
                  <h3 className="text-xs font-mono text-nx-green tracking-widest uppercase mb-2 ml-2">Account & Save</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5 space-y-2">
                    <SettingRow icon={User} title="Player Name" desc="Edit your display name">
                       <input 
                         type="text"
                         aria-label="Player Name"
                         value={username}
                         onChange={(e) => setUsername(e.target.value)}
                         className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-xl text-sm font-bold text-white max-w-[120px] text-right focus:outline-none focus:border-nx-green transition-colors"
                         maxLength={14}
                       />
                    </SettingRow>
                    <SettingRow icon={Shield} title="Account Status" desc="Currently Logged In">
                       <span className="text-nx-green text-xs font-bold uppercase tracking-wider bg-nx-green/10 px-2 py-1 rounded border border-nx-green/20">Verified</span>
                    </SettingRow>
                    <SettingRow icon={Cloud} title="Cloud Auto-Sync" desc="Securely backup to servers">
                      <Toggle enabled={cloudSync} onChange={setCloudSync} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={Save} title="Force Backup" desc="Last sync: Just now" highlight>
                       <button className="px-4 py-1.5 bg-nx-cyan/20 text-nx-cyan border border-nx-cyan/30 rounded-xl text-sm font-bold shadow-[0_0_15px_rgba(0,240,255,0.2)] hover:bg-nx-cyan/30 transition-colors whitespace-nowrap">
                        Sync Now
                       </button>
                    </SettingRow>
                    <SettingRow icon={RefreshCw} title="Restore Purchases" desc="Recover past transactions">
                       <button className="px-4 py-1.5 bg-white/5 text-white border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors whitespace-nowrap">
                        Restore
                       </button>
                    </SettingRow>
                    <SettingRow icon={LogOut} title="Log Out" desc="Sign out of current account" danger>
                       <button className="px-4 py-2 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl text-sm font-bold hover:bg-red-500/20 transition-colors whitespace-nowrap">
                        Log Out
                       </button>
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-mono text-nx-green tracking-widest uppercase mb-2 ml-2">Notifications</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={Bell} title="Daily Rewards" desc="Reminders to claim daily loot">
                      <Toggle enabled={dailyReminders} onChange={setDailyReminders} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={Target} title="Event Alerts" desc="When special modes are active">
                      <Toggle enabled={eventAlerts} onChange={setEventAlerts} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={Gift} title="Come Back Rewards" desc="Reminders for free missed loot">
                      <Toggle enabled={comeBackRewards} onChange={setComeBackRewards} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="New Content" desc="Announcements for updates">
                      <Toggle enabled={newContentAnnouncements} onChange={setNewContentAnnouncements} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={Users} title="Friend Challenges" desc="When someone beats your score">
                      <Toggle enabled={friendChallenges} onChange={setFriendChallenges} color="nx-green" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-mono text-nx-green tracking-widest uppercase mb-2 ml-2">Privacy & Data</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5 space-y-2">
                    <SettingRow icon={Globe2} title="Analytics Data" desc="Help us improve Block Forge">
                      <Toggle enabled={analytics} onChange={setAnalytics} color="nx-green" />
                    </SettingRow>
                    <SettingRow icon={Shield} title="Ad-Free Guarantee" desc="Zero ads, trackers, or forced interrupts">
                       <span className="text-nx-green text-xs font-bold uppercase tracking-wider bg-nx-green/10 px-2 py-1 rounded border border-nx-green/20">100% Ad-Free</span>
                    </SettingRow>
                    <SettingRow icon={Download} title="Export Data" desc="Download your gameplay history">
                       <button className="px-4 py-1.5 bg-white/5 text-white border border-white/10 rounded-xl text-sm font-bold hover:bg-white/10 transition-colors whitespace-nowrap">
                        Request
                       </button>
                    </SettingRow>
                    <SettingRow icon={AlertTriangle} title="Delete Account" desc="Irreversible deletion" danger>
                       <button className="px-4 py-2 bg-red-500/10 hover:bg-red-500 hover:text-white text-red-500 border border-red-500/20 rounded-xl text-sm font-bold transition-all uppercase tracking-wider whitespace-nowrap">
                         Delete
                       </button>
                    </SettingRow>
                  </div>
                </section>
              </div>
          );
          case 'support': return (
               <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className="text-xs font-mono text-blue-400 tracking-widest uppercase mb-2 ml-2">Support & Links</h3>
                  <div className="bg-black/20 rounded-2xl p-2 sm:p-4 border border-white/5">
                    <SettingRow icon={HelpCircle} title="FAQ & Help Center" desc="Common questions">
                      <ChevronRight className="w-5 h-5 text-white/30" />
                    </SettingRow>
                    <SettingRow icon={Bug} title="Report a Bug" desc="Found an issue? Let us know">
                      <ChevronRight className="w-5 h-5 text-white/30" />
                    </SettingRow>
                    <SettingRow icon={MessageCircle} title="Contact Support" desc="Direct help from the dev team">
                      <ChevronRight className="w-5 h-5 text-white/30" />
                    </SettingRow>
                    <SettingRow icon={Star} title="Rate Active Forge" desc="Support us on the App Store">
                      <ChevronRight className="w-5 h-5 text-white/30" />
                    </SettingRow>
                    <SettingRow icon={Globe2} title="Community Discord" desc="Join the champions">
                      <ChevronRight className="w-5 h-5 text-white/30" />
                    </SettingRow>
                  </div>
                </section>

                <section>
                  <h3 className="text-xs font-mono text-white/30 tracking-widest uppercase mb-2 ml-2 flex items-center gap-2">
                     <Cloud className="w-3.5 h-3.5" /> Future Expansions
                  </h3>
                  <div className="bg-black/10 rounded-2xl p-2 sm:p-4 border border-white/5 opacity-50 select-none">
                     <SettingRow icon={User} title="Profile Presets" desc="Save multiple control maps">
                       <span className="text-[9px] font-mono uppercase bg-white/5 px-2 py-1 rounded text-white/50">Soon</span>
                     </SettingRow>
                     <SettingRow icon={Shield} title="Child Mode" desc="Simplified family-friendly interface">
                       <span className="text-[9px] font-mono uppercase bg-white/5 px-2 py-1 rounded text-white/50">Soon</span>
                     </SettingRow>
                     <SettingRow icon={MonitorPlay} title="Creator Mode Visuals" desc="Optimized for streaming">
                       <span className="text-[9px] font-mono uppercase bg-white/5 px-2 py-1 rounded text-white/50">Soon</span>
                     </SettingRow>
                  </div>
                </section>

                <div className="flex flex-col items-center justify-center p-8 opacity-40">
                    <div className="text-nx-cyan font-display font-black text-2xl tracking-tighter mb-1">BLOCK FORGE</div>
                    <div className="text-xs font-mono tracking-widest uppercase mb-4">Version 1.0.0</div>
                    <div className="text-[10px] uppercase tracking-widest text-center">
                        Developed by NumanX Studios<br/>
                        © 2026 All Rights Reserved
                    </div>
                </div>
              </div>
          );
          default: return null;
      }
  };

  return (
    <div className="w-full h-full relative overflow-hidden flex items-center justify-center bg-black">
      {/* Background Context */}
      {!onClose && (
          <div className="absolute inset-0 opacity-40">
            <div className="absolute inset-0 bg-[#0a0a0f]" />
            <div className="absolute inset-0 opacity-20" 
                 style={{ backgroundImage: 'linear-gradient(rgba(0, 240, 255, 0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 240, 255, 0.2) 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-nx-cyan/20 blur-[100px] rounded-full" />
          </div>
      )}

      {/* Launcher Button for pure Settings view */}
      {!isOpen && !onClose && (
        <motion.button 
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setIsStandaloneOpen(true)}
          className="relative z-10 px-8 py-4 bg-nx-panel border border-nx-border rounded-xl font-display font-medium text-lg text-white shadow-[0_0_30px_rgba(0,240,255,0.1)] hover:shadow-[0_0_40px_rgba(0,240,255,0.2)] hover:border-nx-cyan/50 transition-all flex items-center gap-3 group"
        >
          <Settings className="w-6 h-6 text-nx-cyan group-hover:rotate-45 transition-transform duration-500" />
          OPEN SETTINGS FLAGSHIP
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
            className="absolute inset-0 sm:inset-6 md:inset-10 z-50 bg-nx-panel/90 backdrop-blur-3xl border border-nx-border sm:rounded-3xl overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.8)] flex flex-col md:flex-row focus:outline-none"
          >
             {/* LEFT SIDEBAR (Tabs) */}
             <div className="w-full md:w-64 shrink-0 bg-black/40 border-b md:border-b-0 md:border-r border-white/10 flex flex-col z-30">
                 <div className="p-4 sm:p-6 border-b border-white/5 flex justify-between items-center md:block">
                     <div>
                         <h2 className="text-xl sm:text-2xl font-display font-bold text-white tracking-tight flex items-center gap-2">
                            SETTINGS
                            {showSaving && (
                                <motion.span 
                                initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[9px] font-mono font-medium tracking-widest uppercase"
                                >
                                <Check className="w-2.5 h-2.5" /> Saved
                                </motion.span>
                            )}
                         </h2>
                         <p className="text-[10px] text-white/40 font-mono mt-0.5 uppercase tracking-widest hidden md:block">Active Profile: NumanX</p>
                     </div>
                     <button onClick={handleClose} aria-label="Close Settings" className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center p-2 bg-white/5 hover:bg-white/10 rounded-full text-white/70 hover:text-white transition-colors shrink-0 ml-4">
                        <X className="w-5 h-5" />
                     </button>
                 </div>

                 {/* Horizontally scrollable on mobile, vertical on desktop */}
                 <div className="flex-1 overflow-x-auto md:overflow-y-auto w-full no-scrollbar flex md:flex-col p-2 sm:p-4 gap-2">
                     {tabs.map((tab) => (
                         <button
                            key={tab.id}
                            onClick={() => { 
                                audio.playTap(); 
                                setActiveTab(tab.id); 
                                if (voiceCues) audio.announce(tab.label + " tab");
                            }}
                            className={cn(
                                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all whitespace-nowrap md:whitespace-normal text-left shrink-0",
                                activeTab === tab.id 
                                ? "bg-white/10 shadow-[inset_0_1px_rgba(255,255,255,0.1)] border border-white/5 text-white" 
                                : "hover:bg-white/5 text-white/50 hover:text-white border border-transparent"
                            )}
                         >
                            <tab.icon className={cn("w-5 h-5 shrink-0 transition-colors", activeTab === tab.id ? tab.color : "text-white/40")} />
                            <span className="text-sm font-bold tracking-wide">{tab.label}</span>
                         </button>
                     ))}
                 </div>
                 
                 <div className="hidden md:block p-6 mt-auto border-t border-white/5">
                     <button onClick={handleClose} className="w-full px-4 py-3 bg-nx-cyan text-black font-bold uppercase tracking-widest rounded-xl hover:bg-nx-cyan/90 transition-colors shadow-[0_0_20px_rgba(0,240,255,0.3)]">
                         Return
                     </button>
                 </div>
             </div>

             {/* RIGHT CONTENT AREA */}
             <div className="flex-1 flex flex-col relative overflow-hidden bg-gradient-to-br from-white/[0.02] to-transparent">
                 {/* Top gradient blur */}
                 <div className="absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-nx-panel to-transparent pointer-events-none z-20 hidden md:block" />
                 
                 <div className="flex-1 overflow-y-auto p-4 sm:p-8 md:p-10 pb-24 scroll-smooth no-scrollbar">
                     
                     {/* Search Bar & Smart Rec */}
                     <div className="mb-6 space-y-4">
                         <div className="relative w-full max-w-md">
                             <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                 <Search className="h-4 w-4 text-white/40" />
                             </div>
                             <input
                                 type="text"
                                 aria-label="Search settings"
                                 className="block w-full pl-10 pr-3 py-2 border border-white/10 rounded-xl leading-5 bg-black/40 text-white placeholder-white/30 focus:outline-none focus:bg-white/5 focus:border-nx-cyan transition-colors sm:text-sm"
                                 placeholder="Search settings (e.g., 'volume', 'theme')"
                                 value={searchQuery}
                                 onChange={(e) => setSearchQuery(e.target.value)}
                             />
                         </div>

                         {/* Recently Changed Section */}
                         {recentChanges.length > 0 && (
                             <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="space-y-2">
                                <h4 className="text-[10px] font-mono text-white/40 tracking-widest uppercase">Recently Changed</h4>
                                <div className="flex flex-wrap gap-2">
                                    <AnimatePresence>
                                    {recentChanges.map((change) => {
                                        const Icon = change.icon;
                                        return (
                                            <motion.button
                                              key={change.title}
                                              initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
                                              onClick={() => handleRecentClick(change.tab)}
                                              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 transition-colors group"
                                            >
                                                <Icon className="w-3.5 h-3.5 text-white/50 group-hover:text-white transition-colors" />
                                                <span className="text-xs text-white/70 group-hover:text-white font-medium">{change.title}</span>
                                            </motion.button>
                                        )
                                    })}
                                    </AnimatePresence>
                                </div>
                             </motion.div>
                         )}

                         {/* Smart Recommendation Engine */}
                         {batterySaver === false && (
                             <motion.div 
                               initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                               className="w-full max-w-2xl bg-gradient-to-r from-orange-500/10 to-transparent border border-orange-500/20 rounded-xl p-3 flex items-center gap-4"
                             >
                               <div className="p-2 bg-orange-500/20 rounded-full text-orange-400 shrink-0">
                                 <Zap className="w-5 h-5" />
                               </div>
                               <div className="flex-1">
                                 <h4 className="text-sm font-bold text-orange-400">Low Battery Detected</h4>
                                 <p className="text-xs text-white/60">Turn on Battery Saver mode to reduce visual effects and extend your playtime.</p>
                               </div>
                               <button 
                                 onClick={() => { setBatterySaver(true); setActiveTab('display'); }}
                                 className="px-4 py-1.5 bg-orange-500/20 text-orange-400 text-xs font-bold rounded hover:bg-orange-500/30 transition-colors whitespace-nowrap shrink-0"
                               >
                                 Enable Now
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
                 <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-nx-panel to-transparent pointer-events-none z-20" />
                 
                 {/* Mobile floating close button */}
                 <div className="md:hidden absolute bottom-4 left-4 right-4 z-30">
                     <button onClick={handleClose} className="w-full px-4 py-3.5 bg-nx-cyan text-black font-bold uppercase tracking-widest rounded-xl hover:bg-nx-cyan/90 transition-colors shadow-[0_0_20px_rgba(0,240,255,0.3)]">
                         Save & Return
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
