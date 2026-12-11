import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { VOICE_CLIP_URLS, voiceClipUrlsFor } from './voiceClips';
/** Music themes the sequencer really plays differently. */
export const MUSIC_THEMES = [
  'Block Forge Anthem',
  'Cyber Neon Pack',
  'Retro Arcade Pack',
  'Space Nexus Pack',
  'Desert Forge Pack',
  'Lo-Fi Study Pack',
] as const;

/**
 * Peak level of each music layer before the music volume slider. Kept close together so the
 * music grows fuller as the board fills or a combo builds, without jumping in loudness.
 */
export const MUSIC_LAYER_LEVEL = {
  bass: 0.34,
  /** Share of the bass level given to the octave above, which phone speakers can play. */
  bassOvertone: 0.45,
  kick: 0.27,
  snare: 0.37,
  /** The arpeggio at full strength (intensity 3+ and on Home). */
  arp: 0.12,
  /** The arpeggio as a quiet bed under a calm game. */
  arpBed: 0.094,
  tension: 0.06,
} as const;

/**
 * Per-theme trim on the bass and arpeggio, so low keys and bright waveforms even out.
 * Measured: each theme's calm level against the average of all six, through a phone-speaker
 * weighting (cut below 180 Hz, +4 dB above 1.5 kHz).
 */
export const MUSIC_THEME_TRIM: Record<string, number> = {
  'Block Forge Anthem': 1.23,
  'Cyber Neon Pack': 0.95,
  'Retro Arcade Pack': 0.64,
  'Space Nexus Pack': 0.94,
  'Desert Forge Pack': 1.05,
  'Lo-Fi Study Pack': 1.36,
};

/**
 * Square and sawtooth waves carry many more harmonics than sine and triangle waves and sound
 * about twice as loud at the same level, so their themes are turned down to match.
 */
export function waveLevel(type: OscillatorType): number {
  switch (type) {
    case 'square': return 0.45;
    case 'sawtooth': return 0.5;
    case 'triangle': return 0.9;
    default: return 1;
  }
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  
  private nightModeFilter: BiquadFilterNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private spatialPanner: StereoPannerNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;

  private masterVol = 1.0;
  private sfxVol = 0.4;
  private musicVol = 0.3;
  private voiceVol = 1.0;
  private ambienceVol = 0.2;

  private hapticsEnabled = true;
  private hapticIntensity = 80;
  private touchVibrationEnabled = true;
  private nightModeEnabled = false;
  private bassBoostEnabled = false;
  private spatialEnabled = false;
  private streamerSafeEnabled = false;

  private dynamicMusicEnabled = true;
  private calmOnlyModeEnabled = false;
  private highEnergyModeEnabled = false;
  private softSensoryEnabled = false;
  private lowerBassEnabled = false;

  private musicOscillators: OscillatorNode[] = [];
  /** The track that is playing right now (null while stopped, muted or in the background). */
  private currentMusicType: 'menu' | 'game' | 'zen' | null = null;
  /**
   * The track the screen asked for. It survives anything that only pauses the sound (the app
   * losing focus, mute, the music slider at 0) so the music can start again by itself afterwards.
   * Only a screen calling stopMusic() clears it.
   */
  private wantedMusicType: 'menu' | 'game' | 'zen' | null = null;
  private currentMusicTheme: string = 'Futuristic Cyber';
  private currentAmbientTheme: string = 'Space Theme';
  private playedStartup = false;

  // Ambience nodes
  private noiseNode: OscillatorNode | AudioBufferSourceNode | null = null;
  private ambienceOsc2: OscillatorNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceNodeGain: GainNode | null = null;
  private sfxTimeouts: Set<ReturnType<typeof setTimeout>> = new Set();

  constructor() {
    this.loadSettings();
  }

  private safeGetItem(key: string): string | null {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch {
      // Storage unavailable or blocked
    }
    return null;
  }

  public isMuted(): boolean {
    return this.safeGetItem('nx_opt_muteAll') === 'true' || this.masterVol <= 0;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.isMuted());
  }

  /** Mute or unmute everything. Saves the choice first so every later check sees it. */
  public setMuted(nextMuted: boolean): boolean {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('nx_opt_muteAll', nextMuted ? 'true' : 'false');
      }
    } catch {}
    if (nextMuted) {
      this.masterVol = 0;
      this.clearPendingSfx();
      this.haltMusic();
    } else {
      const savedMaster = Number(this.safeGetItem('nx_opt_master') || 100);
      this.masterVol = Math.max(0.1, (Number.isFinite(savedMaster) ? savedMaster : 100) / 100);
    }
    this.updateVolumes();
    if (!nextMuted) this.restoreWantedMusic();
    return nextMuted;
  }

  private scheduleSfx(fn: () => void, delayMs: number): void {
    if (this.isMuted() || this.sfxVol <= 0) return;
    const id = setTimeout(() => {
      this.sfxTimeouts.delete(id);
      if (!this.isMuted() && this.masterVol > 0 && this.sfxVol > 0) {
        fn();
      }
    }, delayMs);
    this.sfxTimeouts.add(id);
  }

  public clearPendingSfx(): void {
    for (const id of this.sfxTimeouts) {
      clearTimeout(id);
    }
    this.sfxTimeouts.clear();
    this.voiceToken++;
    this.stopVoiceClips();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }

  private loadSettings() {
     const getStoredNum = (key: string, def: number) => {
         const v = this.safeGetItem(key);
         if (v === null || v.trim() === '') return def;
         const parsed = Number(v);
         return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : def;
     };
     const getStoredStr = (key: string, def: string) => {
         const v = this.safeGetItem(key);
         return v || def;
     };

     const muteAll = this.safeGetItem('nx_opt_muteAll') === 'true';
     if (muteAll) {
         this.masterVol = 0;
     } else {
         this.masterVol = getStoredNum('nx_opt_master', 100) / 100;
     }

     this.sfxVol = getStoredNum('nx_opt_sfx', 40) / 100;
     this.musicVol = getStoredNum('nx_opt_music', 30) / 100;
     this.voiceVol = getStoredNum('nx_opt_voice', 100) / 100;
     this.ambienceVol = getStoredNum('nx_opt_ambience', 20) / 100;
     const storedTheme = getStoredStr('nx_opt_theme', 'Block Forge Anthem');
     this.currentMusicTheme = (MUSIC_THEMES as readonly string[]).includes(storedTheme) ? storedTheme : 'Block Forge Anthem';
     this.nightModeEnabled = this.safeGetItem('nx_opt_nightMode') === 'true';
     this.bassBoostEnabled = this.safeGetItem('nx_opt_bassBoost') === 'true';
     this.spatialEnabled = this.safeGetItem('nx_opt_spatialMode') === 'true';
     this.streamerSafeEnabled = this.safeGetItem('nx_opt_streamerSafe') === 'true';
     this.lowDistraction = this.safeGetItem('nx_opt_lowDistraction') === 'true';
     
     this.hapticIntensity = getStoredNum('nx_opt_haptics', 80);
     this.touchVibrationEnabled = this.safeGetItem('nx_opt_touchVibration') !== 'false';
     
     this.dynamicMusicEnabled = this.safeGetItem('nx_opt_dynamicMusic') !== 'false'; // default true
     this.calmOnlyModeEnabled = this.safeGetItem('nx_opt_calmOnlyMode') === 'true';
     this.highEnergyModeEnabled = this.safeGetItem('nx_opt_highEnergyMode') === 'true';
     this.softSensoryEnabled = this.safeGetItem('nx_opt_softSensory') === 'true';
     this.lowerBassEnabled = this.safeGetItem('nx_opt_lowerBass') === 'true';
  }

  public init() {
    if (!this.ctx) {
      this.loadSettings();
      const AudioCtor =
        typeof window !== 'undefined'
          ? window.AudioContext || (window as any).webkitAudioContext
          : undefined;
      if (typeof AudioCtor !== 'function') {
        return;
      }
      this.ctx = new AudioCtor();
      
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.voiceGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.nightModeFilter = this.ctx.createBiquadFilter();
      this.nightModeFilter.type = 'lowpass';

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 150;

      this.spatialPanner = this.ctx.createStereoPanner();
      this.spatialPanner.pan.value = 0; // Will be animated if spatial is enabled

      // Gentle safety compressor: it only catches peaks (a big clear over the music). The old one
      // (-24 dB, ratio 12) squashed the music on every sound effect and then let it swell back.
      this.masterCompressor = this.ctx.createDynamicsCompressor();
      this.masterCompressor.threshold.value = -14;
      this.masterCompressor.knee.value = 10;
      this.masterCompressor.ratio.value = 3;
      this.masterCompressor.attack.value = 0.01;
      this.masterCompressor.release.value = 0.3;

      // Routing
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.voiceGain.connect(this.masterGain);
      this.ambienceGain.connect(this.masterGain);

      this.masterGain.connect(this.bassBoostFilter);
      this.bassBoostFilter.connect(this.spatialPanner);
      this.spatialPanner.connect(this.nightModeFilter);
      this.nightModeFilter.connect(this.masterCompressor);
      this.masterCompressor.connect(this.ctx.destination);

      this.applyEq(true);
      this.applySpatial();

      this.updateVolumes();
      this.preloadVoiceClips();
    }
    if (this.ctx && this.ctx.state === 'suspended' && !this.isMuted()) {
      this.ctx.resume().catch(() => {});
    }
  }

  public setVolumes(master: number, sfx: number, music: number, voice: number = 1.0, ambience: number = 0.5) {
    const clamp01 = (v: number, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
    this.masterVol = this.safeGetItem('nx_opt_muteAll') === 'true' ? 0 : clamp01(master, this.masterVol);
    this.sfxVol = clamp01(sfx, this.sfxVol);
    this.musicVol = clamp01(music, this.musicVol);
    this.voiceVol = clamp01(voice, this.voiceVol);
    this.ambienceVol = clamp01(ambience, this.ambienceVol);
    if (this.masterVol <= 0) {
      this.clearPendingSfx();
      this.haltMusic();
    } else if (this.musicVol <= 0) {
      this.haltMusic();
    }
    this.updateVolumes();
    // Turning the sound or the music back up starts the screen's music again.
    this.restoreWantedMusic();
  }

  public setHaptics(enabled: boolean) {
    this.hapticsEnabled = enabled;
  }
  

  
  public setNightMode(enabled: boolean) {
    this.nightModeEnabled = enabled;
    this.applyEq();
  }

  public setBassBoost(enabled: boolean) {
    this.bassBoostEnabled = enabled;
    this.applyEq();
  }

  /**
   * One place for the EQ so every switch survives a restart and they combine predictably:
   * night mode cuts the treble above 1.5 kHz;
   * low shelf = lower bass (-10 dB) wins over bass boost (+8 dB).
   */
  private applyEq(immediate = false) {
    if (!this.ctx || !this.nightModeFilter || !this.bassBoostFilter) return;
    const cutoff = this.nightModeEnabled ? 1500 : 20000;
    const shelf = this.lowerBassEnabled ? -10 : this.bassBoostEnabled ? 8 : 0;
    if (immediate) {
      this.nightModeFilter.frequency.value = cutoff;
      this.bassBoostFilter.gain.value = shelf;
    } else {
      this.nightModeFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.3);
      this.bassBoostFilter.gain.setTargetAtTime(shelf, this.ctx.currentTime, 0.3);
    }
  }

  private spatialLfo: OscillatorNode | null = null;
  private spatialDepth: GainNode | null = null;

  /** Spatial sound: the whole mix drifts slowly left and right (one sweep every 8 s). */
  private applySpatial() {
    if (!this.ctx || !this.spatialPanner) return;
    if (this.spatialEnabled && !this.spatialLfo) {
      this.spatialLfo = this.ctx.createOscillator();
      this.spatialLfo.frequency.value = 0.125;
      this.spatialDepth = this.ctx.createGain();
      this.spatialDepth.gain.value = 0.6;
      this.spatialLfo.connect(this.spatialDepth);
      this.spatialDepth.connect(this.spatialPanner.pan);
      this.spatialLfo.start();
    } else if (!this.spatialEnabled && this.spatialLfo) {
      try { this.spatialLfo.stop(); } catch { /* already stopped */ }
      try { this.spatialLfo.disconnect(); this.spatialDepth?.disconnect(); } catch { /* ignore */ }
      this.spatialLfo = null;
      this.spatialDepth = null;
      this.spatialPanner.pan.value = 0;
    }
  }

  public setSpatialMode(enabled: boolean) {
    this.spatialEnabled = enabled;
    this.applySpatial();
  }

  public setStreamerSafe(enabled: boolean) {
    this.streamerSafeEnabled = enabled;
  }

  public setDynamicMusic(enabled: boolean) {
     this.dynamicMusicEnabled = enabled;
  }

  public setCalmOnlyMode(enabled: boolean) {
     this.calmOnlyModeEnabled = enabled;
  }
  public setHighEnergyMode(enabled: boolean) {
     this.highEnergyModeEnabled = enabled;
  }


  public setSoftSensory(enabled: boolean) {
     this.softSensoryEnabled = enabled;
  }
  public setLowerBass(enabled: boolean) {
     this.lowerBassEnabled = enabled;
     this.applyEq();
  }


  public setMusicTheme(theme: string) {
    this.currentMusicTheme = theme;
    if (this.currentMusicType) {
       this.haltMusic();
       this.restoreWantedMusic();
    }
  }

  private updateVolumes() {
    if (this.masterGain && this.sfxGain && this.musicGain && this.voiceGain && this.ambienceGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVol, this.ctx.currentTime, 0.1);
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.1);
      
      const adjustedMusicVol = this.streamerSafeEnabled ? this.musicVol * 0.5 : this.musicVol;
      this.musicGain.gain.setTargetAtTime(adjustedMusicVol, this.ctx.currentTime, 0.1);
      
      this.voiceGain.gain.setTargetAtTime(this.voiceVol, this.ctx.currentTime, 0.1);
      this.ambienceGain.gain.setTargetAtTime(this.ambienceVol, this.ctx.currentTime, 0.1);
    }
  }

  // --- Background ambient generative music ---
  private musicIntervalId: any = null;
  private sequencerStep: number = 0;
  private sequencerNextNoteTime: number = 0;
  private sequencerTempo: number = 110;
  private currentIntensityLevel: number = 0;
  private scheduledNodes: { osc: AudioScheduledSourceNode, gain: GainNode }[] = [];
  private inBackground = false;

  /**
   * Ask for a track. It is remembered even while the sound is muted, the music slider is at 0
   * or the app is in the background, and starts as soon as it can be heard.
   */
  public playMusic(type: 'menu' | 'game' | 'zen') {
    this.wantedMusicType = type;
    if (this.isMuted() || this.musicVol <= 0 || this.inBackground) return;
    this.init();
    if (!this.ctx || !this.musicGain) return;
    if (this.currentMusicType === type) return;

    this.haltMusic();
    this.currentMusicType = type;
    // Every track starts calm: a combo or a full board from the last game must not carry over.
    this.currentIntensityLevel = 0;

    // Start playing background sequence
    this.sequencerStep = 0;
    this.sequencerNextNoteTime = this.ctx.currentTime + 0.1;
    this.scheduleSequencer();

    if (!this.noiseNode && this.ambienceVol > 0) {
       this.playAmbience();
    }
  }

  /** True once the first tap has created the audio context, so music may start without a tap. */
  public isUnlocked(): boolean {
    return this.ctx !== null;
  }

  /** True between suspendForBackground() and resumeFromBackground(). */
  public isInBackground(): boolean {
    return this.inBackground;
  }

  /** Start the remembered track again if it is not playing and can be heard. */
  private restoreWantedMusic(): void {
    const wanted = this.wantedMusicType;
    if (!wanted || this.currentMusicType === wanted) return;
    if (this.isMuted() || this.musicVol <= 0 || this.inBackground) return;
    if (!this.ctx) return; // never create the audio context without a tap
    this.playMusic(wanted);
  }

  public suspendForBackground(): void {
    this.inBackground = true;
    this.clearPendingSfx();
    this.haltMusic();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resumeFromBackground(): void {
    this.inBackground = false;
    if (this.isMuted() || !this.ctx) return;
    if (this.ctx.state === 'suspended') {
      // Start the music once the clock runs again, so the first notes are not bunched up.
      this.ctx.resume().then(() => this.restoreWantedMusic()).catch(() => {});
    } else {
      this.restoreWantedMusic();
    }
  }

  private scheduleSequencer = () => {
    if (!this.ctx || !this.currentMusicType) return;
    const lookahead = 25.0; // ms
    const scheduleAheadTime = 0.1; // s

    while (this.sequencerNextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
        this.scheduleStep(this.sequencerStep, this.sequencerNextNoteTime);
        this.advanceStep();
    }
    
    // Clean up and disconnect finished nodes to free Web Audio graph memory
    const now = this.ctx.currentTime;
    const activeNodes: { osc: AudioScheduledSourceNode; gain: GainNode }[] = [];
    for (const node of this.scheduledNodes) {
      const stopTime = (node.osc as any).stopTime;
      if (typeof stopTime === 'number' && now < stopTime) {
        activeNodes.push(node);
      } else {
        try { node.osc.disconnect(); } catch {}
        try { node.gain.disconnect(); } catch {}
      }
    }
    this.scheduledNodes = activeNodes.slice(-64);
    
    this.musicIntervalId = setTimeout(this.scheduleSequencer, lookahead);
  };

  /** Half a second of white noise, made once and reused by every snare hit. */
  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== this.ctx.sampleRate) {
      const length = Math.floor(this.ctx.sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private advanceStep() {
      // 16th notes based on tempo
      const secondsPerBeat = 60.0 / this.sequencerTempo;
      this.sequencerNextNoteTime += 0.25 * secondsPerBeat;
      this.sequencerStep = (this.sequencerStep + 1) % 16;
  }

  private scheduleStep(step: number, time: number) {
      if (!this.ctx || !this.musicGain || this.isMuted() || this.musicVol <= 0) return;
      if (this.calmOnlyModeEnabled) return; // In calm mode, just rely on playAmbience drone

      let baseFreqs: number[] = [];
      let oscType: OscillatorType = 'sine';
      let arpSeq = [0, 3, 7, 10, 12, 10, 7, 3]; // standard minor 7 arpeggio scale intervals
      let rootNote = 130.81; // C3
      let isPercussiveStep = step % 4 === 0;

      // Theme-based variations
      if (this.currentMusicTheme === 'Block Forge Anthem') {
          rootNote = 130.81; // C3
          oscType = 'sawtooth';
      } else if (this.currentMusicTheme === 'Cyber Neon Pack') {
          rootNote = 146.83; // D3
          oscType = 'square';
          arpSeq = [0, 7, 12, 7, 0, 7, 12, 14];
      } else if (this.currentMusicTheme === 'Retro Arcade Pack') {
          rootNote = 220; // A3
          oscType = 'square';
      } else if (this.currentMusicTheme === 'Space Nexus Pack') {
          rootNote = 110; // A2
          oscType = 'sine';
          arpSeq = [0, 5, 7, 12, 7, 5, 0, -5];
      } else if (this.currentMusicTheme === 'Desert Forge Pack') {
          rootNote = 123.47; // B2
          oscType = 'triangle';
          arpSeq = [0, 1, 4, 7, 8, 7, 4, 1]; // Phrygian feel
      } else if (this.currentMusicTheme === 'Lo-Fi Study Pack') {
          rootNote = 103.83; // G#2
          oscType = 'triangle';
          arpSeq = [0, 3, 7, 10, 7, 3, 0, -5];
          this.sequencerTempo = 85; 
      }

      if (this.highEnergyModeEnabled) {
          this.sequencerTempo = 130;
      } else {
          this.sequencerTempo = this.currentMusicTheme === 'Lo-Fi Study Pack' ? 85 : 110;
      }

      // Layer levels were matched with an analyser (phone-speaker weighting, see docs/GAME-PLAN.md
      // "Music levels") so that adding a layer makes the music fuller, not suddenly louder, and
      // every theme sits at about the same loudness whatever its waveform and key.
      const bassType: OscillatorType = this.currentMusicTheme === 'Retro Arcade Pack' ? 'square' : 'triangle';
      const trim = MUSIC_THEME_TRIM[this.currentMusicTheme] ?? 1;

      // 1. DYNAMIC BASS GENERATION (Always active)
      if (step % 2 === 0) {
          // Follow the root progression roughly
          let shift = step < 8 ? 0 : (step < 12 ? -5 : -2);
          const bassFreq = rootNote * 0.5 * Math.pow(2, shift / 12);
          const bassPeak = MUSIC_LAYER_LEVEL.bass * waveLevel(bassType) * trim;
          // The fundamental (52-110 Hz) is below what a phone speaker can play, so a quieter
          // octave above it carries the bass line on phones.
          for (const [mult, share] of [[1, 1], [2, MUSIC_LAYER_LEVEL.bassOvertone]] as const) {
              const bassOsc = this.ctx.createOscillator();
              const bassGain = this.ctx.createGain();
              bassOsc.type = bassType;
              bassOsc.frequency.value = bassFreq * mult;

              bassGain.gain.setValueAtTime(0, time);
              bassGain.gain.linearRampToValueAtTime(Math.max(0.0011, bassPeak * share), time + 0.05);
              bassGain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

              bassOsc.connect(bassGain);
              bassGain.connect(this.musicGain);

              bassOsc.start(time);
              bassOsc.stop(time + 0.3);
              (bassOsc as any).stopTime = time + 0.3;
              this.scheduledNodes.push({ osc: bassOsc, gain: bassGain });
          }
      }

      // 2. DYNAMIC DRUMS (Intensity >= 1)
      if (this.currentIntensityLevel >= 1 && this.dynamicMusicEnabled && !this.softSensoryEnabled) {
          // Kick Drum on 0, 4, 8, 12
          if (step % 4 === 0) {
              const kickOsc = this.ctx.createOscillator();
              const kickGain = this.ctx.createGain();
              kickOsc.type = 'sine';
              kickOsc.frequency.setValueAtTime(150, time);
              kickOsc.frequency.exponentialRampToValueAtTime(40, time + 0.1);
              
              kickGain.gain.setValueAtTime(MUSIC_LAYER_LEVEL.kick, time);
              kickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

              kickOsc.connect(kickGain);
              kickGain.connect(this.musicGain);

              kickOsc.start(time);
              kickOsc.stop(time + 0.3);
              (kickOsc as any).stopTime = time + 0.3;
              this.scheduledNodes.push({ osc: kickOsc, gain: kickGain });
          }

          // Snare / Clap on 4, 12 (Intensity >= 2)
          if (this.currentIntensityLevel >= 2 && (step === 4 || step === 12)) {
              // A soft brushed snare: a short burst of noise through a band-pass filter.
              // (It used to be a 300 Hz square wave, which sounded like a harsh buzz.)
              const snareSrc = this.ctx.createBufferSource();
              snareSrc.buffer = this.getNoiseBuffer();
              const snareFilter = this.ctx.createBiquadFilter();
              snareFilter.type = 'bandpass';
              snareFilter.frequency.value = 1800;
              snareFilter.Q.value = 0.8;
              const snareGain = this.ctx.createGain();
              snareGain.gain.setValueAtTime(MUSIC_LAYER_LEVEL.snare, time);
              snareGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

              snareSrc.connect(snareFilter);
              snareFilter.connect(snareGain);
              snareGain.connect(this.musicGain);

              snareSrc.start(time);
              snareSrc.stop(time + 0.15);
              (snareSrc as any).stopTime = time + 0.15;
              this.scheduledNodes.push({ osc: snareSrc, gain: snareGain });
          }
      }

      // 3. ARP MELODY: always on, quietly, because it is the part a phone speaker plays well
      // (without it a calm game sounded muted on phones). Full level at intensity 3+ and on Home.
      {
          const fullArp = this.currentIntensityLevel >= 3 || this.currentMusicType === 'menu';
          const arpLevel = (fullArp ? MUSIC_LAYER_LEVEL.arp : MUSIC_LAYER_LEVEL.arpBed) * trim;
          // Play 8th note arpeggios
          if (step % 2 === 0) {
              const arpIndex = (step / 2) % arpSeq.length;
              const arpOsc = this.ctx.createOscillator();
              const arpGain = this.ctx.createGain();
              
              // Soft sensory cuts the highs hard; square and sawtooth themes always lose their
              // fizz above 2.6 kHz so they are not much brighter than the others.
              let targetOsc: AudioNode = arpOsc;
              const isBuzzy = oscType === 'square' || oscType === 'sawtooth';
              if (this.softSensoryEnabled || isBuzzy) {
                  const lpFilter = this.ctx.createBiquadFilter();
                  lpFilter.type = 'lowpass';
                  lpFilter.frequency.value = this.softSensoryEnabled ? 1000 : 2600;
                  arpOsc.connect(lpFilter);
                  targetOsc = lpFilter;
              }

              arpOsc.type = oscType;
              let scaleVal = arpSeq[arpIndex];
              arpOsc.frequency.value = rootNote * 2 * Math.pow(2, scaleVal / 12);

              arpGain.gain.setValueAtTime(0, time);
              arpGain.gain.linearRampToValueAtTime(arpLevel * waveLevel(oscType), time + 0.02);
              arpGain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

              targetOsc.connect(arpGain);
              arpGain.connect(this.musicGain);

              arpOsc.start(time);
              arpOsc.stop(time + 0.3);
              (arpOsc as any).stopTime = time + 0.3;
              this.scheduledNodes.push({ osc: arpOsc, gain: arpGain });
          }
      }

      // 4. DANGER TENSION (Intensity >= 5)
      if (this.currentIntensityLevel >= 5 && step % 4 === 0) {
          const beatOsc = this.ctx.createOscillator();
          const beatGain = this.ctx.createGain();
          beatOsc.type = 'triangle'; // was a sawtooth that cut through everything
          beatOsc.frequency.setValueAtTime(rootNote * 4, time); // High pitched tension pulse

          beatGain.gain.setValueAtTime(0.001, time);
          beatGain.gain.exponentialRampToValueAtTime(MUSIC_LAYER_LEVEL.tension, time + 0.1);
          beatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.4);


          beatOsc.connect(beatGain);
          beatGain.connect(this.musicGain);

          beatOsc.start(time);
          beatOsc.stop(time + 0.4);
          (beatOsc as any).stopTime = time + 0.4;
          this.scheduledNodes.push({ osc: beatOsc, gain: beatGain });
      }
  }

  /** A screen is done with its music (game over, leaving the game). It will not come back by itself. */
  public stopMusic() {
    this.wantedMusicType = null;
    this.haltMusic();
  }

  /** Silence the music but remember which track was wanted, so it can start again later. */
  private haltMusic() {
    this.currentIntensityLevel = 0;
    if (this.musicIntervalId) {
        clearTimeout(this.musicIntervalId);
        this.musicIntervalId = null;
    }
    this.scheduledNodes.forEach(node => {
       try { node.osc.stop(); } catch(e) {}
       try { node.osc.disconnect(); } catch(e) {}
       try { node.gain.disconnect(); } catch(e) {}
    });
    this.scheduledNodes = [];
    this.currentMusicType = null;
    
    if (this.noiseNode) {
       try { (this.noiseNode as any).stop?.(); } catch(e) {}
       try { this.noiseNode.disconnect(); } catch(e) {}
       this.noiseNode = null;
    }
    if (this.ambienceOsc2) {
       try { this.ambienceOsc2.stop(); } catch(e) {}
       try { this.ambienceOsc2.disconnect(); } catch(e) {}
       this.ambienceOsc2 = null;
    }
    if (this.ambienceFilter) {
       try { this.ambienceFilter.disconnect(); } catch(e) {}
       this.ambienceFilter = null;
    }
    if (this.ambienceNodeGain) {
       try { this.ambienceNodeGain.disconnect(); } catch(e) {}
       this.ambienceNodeGain = null;
    }
  }
  
  // Generates smooth deep sub-bass ambiance instead of white noise
  private playAmbience() {
     if (!this.ctx || !this.ambienceGain) return;
     
     // Stop existing if any
     if (this.noiseNode) {
       try { (this.noiseNode as any).stop?.(); } catch(e) {}
       try { this.noiseNode.disconnect(); } catch(e) {}
       this.noiseNode = null;
     }
     if (this.ambienceOsc2) {
       try { this.ambienceOsc2.stop(); } catch(e) {}
       try { this.ambienceOsc2.disconnect(); } catch(e) {}
       this.ambienceOsc2 = null;
     }
     if (this.ambienceFilter) {
       try { this.ambienceFilter.disconnect(); } catch(e) {}
       this.ambienceFilter = null;
     }
     if (this.ambienceNodeGain) {
       try { this.ambienceNodeGain.disconnect(); } catch(e) {}
       this.ambienceNodeGain = null;
     }

     const osc1 = this.ctx.createOscillator();
     const osc2 = this.ctx.createOscillator();
     this.noiseNode = osc1;
     this.ambienceOsc2 = osc2;
     
     const gain = this.ctx.createGain();
     this.ambienceNodeGain = gain;
     gain.gain.value = 0.2; // Softer drone

     osc1.type = 'sine';
     osc1.frequency.value = 55; // Low A
     
     osc2.type = 'sine';
     osc2.frequency.value = 55.3; // Slight detune for slow beat frequency
     
     this.ambienceFilter = this.ctx.createBiquadFilter();
     this.ambienceFilter.type = 'lowpass';
     this.ambienceFilter.frequency.value = 120; // Deep space rumble

     osc1.connect(this.ambienceFilter);
     osc2.connect(this.ambienceFilter);
     
     this.ambienceFilter.connect(gain);
     gain.connect(this.ambienceGain);
     
     osc1.start();
     osc2.start();
  }

  public setIntensity(level: number) {
     if (this.currentMusicType !== 'game' || !this.ctx || !this.dynamicMusicEnabled) return;
     this.currentIntensityLevel = level;
  }


  // --- Announcer: recorded clips first, then text-to-speech, then a soft tone --- //
  private voiceBuffers = new Map<string, Promise<AudioBuffer | null>>();
  private voiceNodes: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  private voiceEndsAt = 0;
  private voiceToken = 0;

  private loadVoiceBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.voiceBuffers.get(url);
    if (cached) return cached;
    const ctx = this.ctx;
    if (!ctx || typeof fetch !== 'function') return Promise.resolve(null);
    const job = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((data) => (data ? ctx.decodeAudioData(data) : null))
      .catch(() => null);
    this.voiceBuffers.set(url, job);
    return job;
  }

  private preloadVoiceClips() {
    for (const url of Object.values(VOICE_CLIP_URLS)) void this.loadVoiceBuffer(url);
  }

  private stopVoiceClips() {
    const ctx = this.ctx;
    for (const { src, gain } of this.voiceNodes) {
      try {
        if (ctx) {
          gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
          src.stop(ctx.currentTime + 0.06);
        } else {
          src.stop();
        }
      } catch {}
    }
    this.voiceNodes = [];
    this.voiceEndsAt = 0;
  }

  private async playVoiceClips(urls: string[], text: string, after = false) {
    const token = after ? this.voiceToken : ++this.voiceToken;
    const buffers = await Promise.all(urls.map((url) => this.loadVoiceBuffer(url)));
    if (token !== this.voiceToken) return; // a newer line was asked for
    const ctx = this.ctx;
    const out = this.voiceGain;
    if (!ctx || !out || buffers.some((b) => !b)) {
      this.speakWithDevice(text, after);
      return;
    }
    // Let a line that is nearly finished end, otherwise fade it out and start the new one.
    // A line asked for "after" waits for whatever is playing.
    const now = ctx.currentTime;
    let t = now + 0.01;
    if (after) t = Math.max(t, this.voiceEndsAt + 0.08);
    else if (this.voiceEndsAt - now > 0 && this.voiceEndsAt - now < 0.6) t = this.voiceEndsAt + 0.02;
    else this.stopVoiceClips();
    for (const buffer of buffers as AudioBuffer[]) {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      src.connect(gain);
      gain.connect(out);
      const node = { src, gain };
      src.onended = () => {
        this.voiceNodes = this.voiceNodes.filter((n) => n !== node);
        try {
          src.disconnect();
          gain.disconnect();
        } catch {}
      };
      src.start(t);
      this.voiceNodes.push(node);
      t += buffer.duration;
    }
    this.voiceEndsAt = t;
  }

  private speakWithDevice(text: string, after = false) {
    if (!after) this.playTone(600, 'sine', 0.1, 0.3);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (!after) window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.volume = Math.min(1, Math.max(0, this.voiceVol * this.masterVol));
        utterance.rate = 1.1;
        utterance.pitch = 1.2;
        const voices = window.speechSynthesis.getVoices();
        const goodVoice =
          voices.find((v) => v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Siri')) ||
          voices.find((v) => v.lang.startsWith('en'));
        if (goodVoice) utterance.voice = goodVoice;
        window.speechSynthesis.speak(utterance);
      } catch {}
    }
  }

  /** Says a line after the one playing now instead of cutting it off (an obstacle line after
   *  "Great!", "Three stars!" after "Stage clear!"). */
  public announceNext(text: string) {
    if (this.isMuted() || this.masterVol <= 0 || this.voiceVol <= 0.05) return;
    if (this.streamerSafeEnabled) return;
    this.init();
    const urls = voiceClipUrlsFor(text);
    if (urls && this.ctx && this.voiceGain) {
      void this.playVoiceClips(urls, text, true);
      return;
    }
    this.speakWithDevice(text, true);
  }

  public announce(text: string, force: boolean = false) {
    if (this.isMuted() || this.masterVol <= 0 || this.voiceVol <= 0.05) return;
    if (this.streamerSafeEnabled && !force) return;
    this.init();
    const urls = voiceClipUrlsFor(text);
    if (urls && this.ctx && this.voiceGain) {
      void this.playVoiceClips(urls, text);
      return;
    }
    this.speakWithDevice(text);
  }

  public playNumanXStartup() {
    if (this.playedStartup || this.isMuted() || this.masterVol <= 0 || this.sfxVol <= 0) return;
    this.init();
    if (!this.ctx || !this.sfxGain) return;
    this.playedStartup = true;
    
    // NumanX Signature Chord
    [261.63, 392.00, 523.25, 1046.50].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        
        gain.gain.setValueAtTime(0, this.ctx!.currentTime);
        gain.gain.linearRampToValueAtTime(0.05, this.ctx!.currentTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx!.currentTime + 3 + (idx * 0.5));
        
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.onended = () => {
          try {
            osc.disconnect();
            gain.disconnect();
          } catch {}
        };
        osc.start();
        osc.stop(this.ctx!.currentTime + 4);
    });
  }

  public triggerHaptic(type: 'light' | 'medium' | 'heavy' | 'success') {
    if (!this.hapticsEnabled) return;
    const scale = Math.max(0, this.hapticIntensity / 100);
    if (scale === 0) return;

    // Native apps (Android and iPhone): use the OS haptic engine. iOS ignores navigator.vibrate.
    if (Capacitor.isNativePlatform()) {
      const style = type === 'heavy' || scale > 0.85 ? ImpactStyle.Heavy : type === 'medium' || scale > 0.5 ? ImpactStyle.Medium : ImpactStyle.Light;
      const run = type === 'success'
        ? Haptics.notification({ type: NotificationType.Success })
        : Haptics.impact({ style });
      run.catch(() => { /* device without haptics */ });
      return;
    }

    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    switch (type) {
      case 'light': navigator.vibrate(10 * scale); break;
      case 'medium': navigator.vibrate(20 * scale); break;
      case 'heavy': navigator.vibrate([30 * scale, 20, 30 * scale]); break;
      case 'success': navigator.vibrate([20 * scale, 30, 20 * scale, 30, 40 * scale]); break;
    }
  }

  // --- Sound Effects Synthesizer --- //

  private playTone(freq: number, type: OscillatorType, duration: number, vol = 1.0, sweepFreq?: number) {
    if (!this.ctx || !this.sfxGain || this.isMuted() || this.masterVol <= 0 || this.sfxVol <= 0) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    // Randomize panning slightly if spatial is enabled for spatial texture
    let targetGain: AudioNode = gain;
    let localPanner: StereoPannerNode | null = null;
    if (this.spatialEnabled) {
        localPanner = this.ctx.createStereoPanner();
        localPanner.pan.value = (Math.random() * 0.6) - 0.3; // Slight left/right
        gain.connect(localPanner);
        targetGain = localPanner;
    }

    osc.type = type;
    const t0 = this.ctx.currentTime;
    osc.frequency.setValueAtTime(freq, t0);

    if (sweepFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, sweepFreq), t0 + duration);
    }

    // Click-free envelope: 5ms fade-in, then decay to silence before the oscillator stops
    const peak = Math.max(0.0002, vol);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    targetGain.connect(this.sfxGain);

    osc.onended = () => {
      try {
        osc.disconnect();
        if (localPanner) localPanner.disconnect();
        gain.disconnect();
      } catch {}
    };

    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  public playTap() {
    this.init();
    this.playTone(600, 'sine', 0.05, 0.2);
    if (this.touchVibrationEnabled) this.triggerHaptic('light');
  }

  public playPickup() {
    this.init();
    this.playTone(300, 'sine', 0.1, 0.3, 600);
    if (this.touchVibrationEnabled) this.triggerHaptic('light');
  }

  public playPlace(material: string = 'wood') {
    this.init();
    switch (material.toLowerCase()) {
      case 'metal':
        this.playTone(800, 'sine', 0.05, 0.4, 400); // Sharp hit
        this.playTone(300, 'triangle', 0.1, 0.3, 100);
        if (this.touchVibrationEnabled) this.triggerHaptic('heavy');
        break;
      case 'crystal':
        this.playTone(1200, 'sine', 0.15, 0.15, 2000); // Glass shimmer
        this.playTone(1800, 'sine', 0.2, 0.1, 800);
        if (this.touchVibrationEnabled) this.triggerHaptic('light');
        break;
      case 'neon':
        this.playTone(400, 'triangle', 0.1, 0.2, 100); // Digital zap
        this.playTone(600, 'sine', 0.1, 0.2, 50);
        if (this.touchVibrationEnabled) this.triggerHaptic('medium');
        break;
      case 'wood':
      default:
        // Warm knock that phone speakers can play (they drop most sound below ~200 Hz)
        this.playTone(220, 'triangle', 0.09, 0.35, 110);
        this.playTone(1600, 'sine', 0.03, 0.12, 900); // short bright tick on contact
        if (this.touchVibrationEnabled) this.triggerHaptic('medium');
        break;
    }
  }

  public playTargetNearFail() {
     this.init();
     this.playTone(150, 'triangle', 0.15, 0.3, 100);
     this.scheduleSfx(() => this.playTone(150, 'triangle', 0.15, 0.3, 100), 200);
     this.triggerHaptic('heavy');
  }

  public playInvalid() {
    this.init();
    this.playTone(200, 'triangle', 0.15, 0.2, 180);
    this.scheduleSfx(() => this.playTone(180, 'triangle', 0.15, 0.2, 150), 100);
    this.triggerHaptic('heavy');
  }

  public playGameOver(line = "Game over.") {
    this.init();
    this.stopMusic();
    
    // Defeat Theme - Gentle retry motivation tone (falling minor)
    [329.63, 261.63, 196.00].forEach((freq, idx) => {
       this.scheduleSfx(() => this.playTone(freq, 'sine', 1.0, 0.4, freq * 0.9), idx * 300);
    });
    this.triggerHaptic('heavy');
    this.announce(line);
  }

  public playVictory() {
    this.init();
    this.stopMusic();
    
    // Victory Theme - Instant major-key celebration
    [261.63, 329.63, 392.00, 523.25].forEach((freq, idx) => {
       this.scheduleSfx(() => this.playTone(freq, 'triangle', 0.5, 0.5), idx * 150);
    });
    this.scheduleSfx(() => this.playTone(1046.50, 'square', 1.0, 0.6), 600);
    this.triggerHaptic('success');
    this.announce("Victory!");
  }

  private lowDistraction = false;

  public setLowDistraction(enabled: boolean) {
     this.lowDistraction = enabled;
  }

  /** Zen: softer clear sounds (a low chime and a light tap instead of the bright run). */
  private calm = false;
  public setCalm(on: boolean) {
    this.calm = on;
  }

  /** Blitz, last 10 seconds: a short tick each second. */
  public playClockTick(last = false) {
    this.init();
    this.playTone(last ? 1320 : 1100, 'square', 0.035, last ? 0.12 : 0.07);
  }

  public playClear(lines: number) {
    this.init();
    
    const volMod = this.nightModeEnabled ? 0.4 : 1.0;

    if (this.calm) {
      this.playTone(330 + lines * 45, 'sine', 0.55, 0.14 * volMod);
      if (lines >= 2) this.scheduleSfx(() => this.playTone((330 + lines * 45) * 1.5, 'sine', 0.6, 0.09 * volMod), 120);
      this.triggerHaptic('light');
      return;
    }
    
    if (this.lowDistraction) {
       this.playTone(400, 'sine', 0.1, 0.1 * volMod);
       if(lines >= 4) this.triggerHaptic('success');
       else this.triggerHaptic('light');
       return;
    }
    
    const baseFreq = 400 + (lines * 100);
    
    this.playTone(baseFreq, 'sine', 0.3, 0.3 * volMod);
    
    if (lines >= 2) this.scheduleSfx(() => this.playTone(baseFreq * 1.25, 'sine', 0.3, 0.3 * volMod), 50);
    if (lines >= 3) this.scheduleSfx(() => this.playTone(baseFreq * 1.5, 'sine', 0.4, 0.3 * volMod), 100);

    if (lines >= 4) {
      this.scheduleSfx(() => this.playTone(180, 'triangle', 0.45, 0.45 * volMod, 70), 130);
      this.scheduleSfx(() => this.playTone(800, 'sine', 0.3, 0.2 * volMod, 1200), 100);
      this.triggerHaptic('success');
      this.announce("Legendary Clear!");
    } else {
      this.triggerHaptic('heavy');
    }
  }

  public playCombo(comboLevel: number) {
    this.init();
    // Each combo step climbs a G major pentatonic scale (sounds like a rising tune), capped at two octaves
    const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const step = PENTATONIC[Math.min(Math.max(comboLevel - 2, 0), PENTATONIC.length - 1)];
    const freq = 392 * Math.pow(2, step / 12);
    const isEpic = comboLevel >= 10;
    
    this.playTone(freq, 'sine', isEpic ? 0.3 : 0.2, isEpic ? 0.4 : 0.2);
    this.scheduleSfx(() => this.playTone(freq * 1.5, 'triangle', isEpic ? 0.4 : 0.3, isEpic ? 0.3 : 0.2), 100);
    
    if (isEpic) {
       this.scheduleSfx(() => this.playTone(freq * 2, 'sine', 0.4, 0.5), 200);
       this.triggerHaptic('success');
    } else {
       this.triggerHaptic('medium');
    }
    
    if (comboLevel === 5) this.announce("Combo Rising!");
    if (comboLevel === 10) this.announce("Unstoppable!");
    if (comboLevel === 20) this.announce("Legendary!");
  }

  public playReward() {
    this.init();
    [0, 50, 100, 150, 200, 250].forEach((delay, i) => {
        this.scheduleSfx(() => {
            this.playTone(600 + (i * 100), 'sine', 0.2, 0.1);
        }, delay);
    });
    this.triggerHaptic('success');
  }

  public playChestOpen() {
    this.init();
    this.playTone(400, 'sine', 0.2, 0.5, 600);
    this.scheduleSfx(() => this.playTone(600, 'sine', 0.3, 0.5, 800), 200);
    this.scheduleSfx(() => this.playTone(1200, 'triangle', 0.4, 0.6, 1200), 500);
    this.triggerHaptic('success');
  }

  /** A boss beaten and a world cleared: a rising fanfare that lands on a bright chord. */
  public playWorldCleared() {
    this.init();
    [392.0, 523.25, 659.25, 783.99].forEach((freq, i) => {
      this.scheduleSfx(() => this.playTone(freq, 'triangle', 0.35, 0.4), 450 + i * 110);
    });
    // the closing chord, held a little longer, with a sparkle on top
    [523.25, 659.25, 1046.5].forEach(freq => this.scheduleSfx(() => this.playTone(freq, 'sine', 0.9, 0.3), 450 + 4 * 110));
    this.scheduleSfx(() => this.playTone(2093, 'sine', 0.25, 0.12, 2637), 450 + 4 * 110 + 120);
    this.scheduleSfx(() => this.triggerHaptic('success'), 450 + 4 * 110);
  }

  /** Coins landing in the counter after a chest opens: a quick run of bright clinks. */
  public playCoinShower(count = 8) {
    this.init();
    for (let i = 0; i < count; i++) {
      const freq = 1400 + ((i * 373) % 700);
      this.scheduleSfx(() => this.playTone(freq, 'triangle', 0.08, 0.18, freq * 1.25), 380 + i * 70);
    }
  }

  public playAchievementUnlock() {
    this.init();
    this.playReward();
    this.scheduleSfx(() => this.playTone(1000, 'square', 0.3, 0.5, 800), 300);
    this.scheduleSfx(() => this.announce("Achievement Unlocked!"), 400);
    this.triggerHaptic('success');
  }

  public playDailyComplete() {
    this.init();
    this.playReward();
    this.scheduleSfx(() => this.announce("Daily Mission Complete."), 400);
  }

  /** A short burst of filtered noise: the body of cracks, splinters and shatters. */
  private playNoise(duration: number, vol: number, type: BiquadFilterType, freq: number, q = 1, sweepTo?: number) {
    if (!this.ctx || !this.sfxGain || this.isMuted() || this.masterVol <= 0 || this.sfxVol <= 0) return;
    const buffer = this.getNoiseBuffer();
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    const t0 = this.ctx.currentTime;
    filter.frequency.setValueAtTime(freq, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch {}
    };
    src.start(t0, Math.random() * 0.3);
    src.stop(t0 + duration + 0.02);
  }

  /**
   * Obstacles breaking, each with its own sound (played just after the line-clear sound): a heavy
   * crack for stone, a glassy crack for ice, a shatter when cracked ice goes, splintering wood and
   * coins for a crate, a snap for a vine, a fizzle for a defused bomb. One short vibration that
   * follows the Haptic intensity setting, stronger for 3 or more.
   */
  public playObstacleBreak(kinds: string[]) {
    this.init();
    if (kinds.length === 0) return;
    const has = (k: string) => kinds.includes(k);
    const soft = this.lowDistraction || this.nightModeEnabled ? 0.5 : 1;
    const many = kinds.filter(k => k !== 'cracked-ice').length;
    this.scheduleSfx(() => {
      // A low hit under every break, heavier the more obstacles go at once, so it is felt
      if (many > 0) {
        this.playTone(95, 'sine', 0.22, (0.32 + Math.min(many, 6) * 0.05) * soft, 38);
        if (many >= 3) this.playNoise(0.24, 0.32 * soft, 'lowpass', 1400, 0.8, 200);
      }
      if (has('stone')) {
        this.playTone(150, 'triangle', 0.22, 0.45 * soft, 60);
        this.playNoise(0.14, 0.5 * soft, 'bandpass', 900, 0.9, 300);
        this.scheduleSfx(() => this.playNoise(0.08, 0.35 * soft, 'bandpass', 1800, 1.2), 45);
      }
      if (has('ice')) {
        this.playTone(2400, 'sine', 0.12, 0.16 * soft, 1700);
        this.playNoise(0.1, 0.3 * soft, 'highpass', 3500, 0.7);
        this.scheduleSfx(() => this.playTone(3100, 'sine', 0.09, 0.1 * soft, 2600), 35);
      }
      if (has('cracked-ice')) {
        [0, 28, 55, 85].forEach((d, i) => this.scheduleSfx(() => this.playTone(2200 + i * 450 + Math.random() * 300, 'sine', 0.08, 0.1 * soft), d));
        this.playNoise(0.18, 0.25 * soft, 'highpass', 4500, 0.6);
      }
      if (has('crate')) {
        this.playTone(260, 'triangle', 0.12, 0.35 * soft, 140);
        this.playNoise(0.12, 0.4 * soft, 'bandpass', 650, 1.5);
        this.scheduleSfx(() => this.playTone(1320, 'sine', 0.12, 0.14 * soft), 90);
        this.scheduleSfx(() => this.playTone(1760, 'sine', 0.16, 0.14 * soft), 150);
      }
      if (has('vine')) {
        this.playNoise(0.06, 0.35 * soft, 'bandpass', 2400, 2);
        this.playTone(520, 'triangle', 0.1, 0.2 * soft, 260);
      }
      if (has('balloon')) {
        // a pop: a short bright burst of noise and a quick falling squeak
        this.playNoise(0.05, 0.5 * soft, 'highpass', 1800, 0.8);
        this.playTone(900, 'sine', 0.08, 0.18 * soft, 300);
      }
      if (has('steel')) {
        // a clang: two metal partials that ring a little
        this.playTone(620, 'square', 0.05, 0.08 * soft, 600);
        this.playTone(1240, 'sine', 0.35, 0.16 * soft, 1180);
        this.playTone(1873, 'sine', 0.25, 0.08 * soft, 1800);
      }
      if (has('hourglass')) {
        // time back: a soft run up three bell notes
        [0, 70, 140].forEach((d, i) => this.scheduleSfx(() => this.playTone([988, 1319, 1760][i], 'sine', 0.22, 0.14 * soft), d));
        this.playNoise(0.2, 0.12 * soft, 'highpass', 5000, 0.5);
      }
      if (has('dynamite')) {
        // a blast: a low boom, then crackle
        this.playNoise(0.45, 0.6 * soft, 'lowpass', 1300, 0.8, 110);
        this.playTone(120, 'sine', 0.4, 0.5 * soft, 40);
        [60, 110, 170].forEach(d => this.scheduleSfx(() => this.playNoise(0.05, 0.25 * soft, 'bandpass', 2600, 1.5), d));
      }
      if (has('key')) {
        // a key turning: two short clicks
        this.playTone(1500, 'square', 0.03, 0.08 * soft);
        this.scheduleSfx(() => this.playTone(1900, 'square', 0.03, 0.08 * soft), 70);
      }
      if (has('lock')) {
        // locks springing open: a metal clunk and a bright ring
        this.scheduleSfx(() => {
          this.playTone(330, 'triangle', 0.14, 0.3 * soft, 220);
          this.playTone(1568, 'sine', 0.3, 0.12 * soft);
        }, 120);
      }
      if (has('bomb')) {
        this.playNoise(0.3, 0.25 * soft, 'lowpass', 3000, 0.7, 400);
        this.scheduleSfx(() => this.playTone(880, 'sine', 0.18, 0.16 * soft, 1100), 120);
      }
    }, 60);
    const scored = kinds.filter(k => k !== 'cracked-ice').length;
    if (scored > 0) setTimeout(() => this.triggerHaptic(scored >= 2 ? 'heavy' : 'medium'), 70);
  }

  /** A bomb reached 0: a low boom. */
  public playBombBurst() {
    this.init();
    const soft = this.lowDistraction || this.nightModeEnabled ? 0.5 : 1;
    this.playNoise(0.6, 0.7 * soft, 'lowpass', 1100, 0.8, 90);
    this.playTone(110, 'sine', 0.55, 0.6 * soft, 32);
    // a second rumble as the stone settles
    this.scheduleSfx(() => this.playNoise(0.35, 0.35 * soft, 'lowpass', 500, 0.7, 120), 140);
    this.triggerHaptic('heavy');
    setTimeout(() => this.triggerHaptic('heavy'), 160);
  }

  /** A vine grew: a soft rising rustle. */
  public playVineGrow() {
    this.init();
    const soft = this.lowDistraction || this.nightModeEnabled ? 0.5 : 1;
    this.playNoise(0.22, 0.18 * soft, 'bandpass', 1200, 1.5, 2600);
    this.playTone(330, 'triangle', 0.18, 0.12 * soft, 495);
  }

  /** A bomb has 3 moves left: two quick ticks. */
  public playBombWarning() {
    this.init();
    this.playTone(1500, 'square', 0.03, 0.08);
    this.scheduleSfx(() => this.playTone(1500, 'square', 0.03, 0.08), 140);
    this.triggerHaptic('light');
  }

  public playMenuHover() {
    this.init();
    this.playTone(800, 'sine', 0.05, 0.05);
  }
}

// Global scope initialization for lastOut
let lastOut = 0;

export const audio = new AudioEngine();
