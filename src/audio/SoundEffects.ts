// Procedural Web Audio API Sound Synthesizer & Dynamic BGM Engine for BloxiVerse 3D
// Zero external audio files required - 100% generated in real-time

import { GameMode } from '../types/game';

interface TrackConfig {
  bpm: number;
  measures: number;
  volume: number;
  generator: (ctx: AudioContext, bpm: number, measures: number) => AudioBuffer;
}

class SoundSynthesizer {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private musicVolume: number = 0.22; // Balanced background volume
  private sfxVolume: number = 0.85;

  // Background Music State
  private masterMusicGain: GainNode | null = null;
  private currentMusicMode: GameMode | null = null;
  private trackGains: Map<GameMode, GainNode> = new Map();
  private trackSources: Map<GameMode, AudioBufferSourceNode> = new Map();
  private cachedBuffers: Map<GameMode, AudioBuffer> = new Map();
  private hasUserInteracted: boolean = false;
  private pendingMode: GameMode | null = null;

  constructor() {
    this.setupUserInteractionHook();
  }

  private setupUserInteractionHook() {
    if (typeof window === 'undefined') return;

    const unlockAudio = () => {
      this.hasUserInteracted = true;
      const ctx = this.getContext();
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().then(() => {
          if (this.pendingMode) {
            this.switchMusicTrack(this.pendingMode, 1.2);
          }
        }).catch(() => {});
      } else if (this.pendingMode) {
        this.switchMusicTrack(this.pendingMode, 1.2);
      }

      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
  }

  private getContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.initMusicGraph();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.hasUserInteracted) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private initMusicGraph() {
    if (!this.ctx) return;
    this.masterMusicGain = this.ctx.createGain();
    this.masterMusicGain.gain.setValueAtTime(this.isMuted ? 0 : this.musicVolume, this.ctx.currentTime);
    this.masterMusicGain.connect(this.ctx.destination);
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterMusicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterMusicGain.gain.cancelScheduledValues(now);
      this.masterMusicGain.gain.linearRampToValueAtTime(muted ? 0 : this.musicVolume, now + 0.3);
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.masterMusicGain && this.ctx && !this.isMuted) {
      const now = this.ctx.currentTime;
      this.masterMusicGain.gain.cancelScheduledValues(now);
      this.masterMusicGain.gain.linearRampToValueAtTime(this.musicVolume, now + 0.1);
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public getCurrentMusicMode(): GameMode | null {
    return this.currentMusicMode;
  }

  // ---------------------------------------------------------------------------
  // DYNAMIC CROSS-FADING BACKGROUND MUSIC
  // ---------------------------------------------------------------------------
  public switchMusicTrack(mode: GameMode, fadeDuration: number = 1.5) {
    this.pendingMode = mode;
    const ctx = this.getContext();
    if (!ctx) return;

    if (this.currentMusicMode === mode) {
      return; // Already playing this track
    }

    const previousMode = this.currentMusicMode;
    this.currentMusicMode = mode;
    const now = ctx.currentTime;

    // 1. Fade OUT the previous track if playing
    if (previousMode && this.trackGains.has(previousMode)) {
      const oldGain = this.trackGains.get(previousMode)!;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(oldGain.gain.value, now);
      oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeDuration);
    }

    // 2. Fade IN the new mode's track
    this.startTrackForMode(mode, fadeDuration);
  }

  private startTrackForMode(mode: GameMode, fadeDuration: number) {
    const ctx = this.getContext();
    if (!ctx || !this.masterMusicGain) return;

    const now = ctx.currentTime;

    // If source doesn't exist yet for this mode, create and start it
    if (!this.trackSources.has(mode)) {
      const buffer = this.getOrCreateBufferForMode(mode);
      if (!buffer) return;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      source.connect(gain);
      gain.connect(this.masterMusicGain);

      source.start(now);

      this.trackSources.set(mode, source);
      this.trackGains.set(mode, gain);

      // Smooth fade in
      gain.gain.linearRampToValueAtTime(1.0, now + fadeDuration);
    } else {
      // Existing gain node - fade up from current value
      const gain = this.trackGains.get(mode)!;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(1.0, now + fadeDuration);
    }
  }

  private getOrCreateBufferForMode(mode: GameMode): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.cachedBuffers.has(mode)) {
      return this.cachedBuffers.get(mode)!;
    }

    let buffer: AudioBuffer;
    switch (mode) {
      case 'obby':
        buffer = this.generateObbyTheme(this.ctx);
        break;
      case 'arena':
        buffer = this.generateArenaTheme(this.ctx);
        break;
      case 'sandbox':
        buffer = this.generateSandboxTheme(this.ctx);
        break;
      case 'tycoon':
        buffer = this.generateTycoonTheme(this.ctx);
        break;
      case 'party':
        buffer = this.generatePartyTheme(this.ctx);
        break;
      case 'splash':
        buffer = this.generatePartyTheme(this.ctx);
        break;
      case 'zombie':
        buffer = this.generateZombieTheme(this.ctx);
        break;
      default:
        buffer = this.generateObbyTheme(this.ctx);
        break;
    }

    this.cachedBuffers.set(mode, buffer);
    return buffer;
  }

  // ---------------------------------------------------------------------------
  // TRACK 1: MEGA OBBY (Upbeat, cheerful, bouncy parkour chiptune / arcade)
  // 124 BPM, C Major / A Minor, 8 measures (~15.48s)
  // ---------------------------------------------------------------------------
  private generateObbyTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 124;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    // Note frequencies (Hz)
    const N = {
      C2: 65.41, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, B2: 123.47,
      C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
      C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
      C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0
    };

    // 1. Kick on beats 1 & 3, Snare on beats 2 & 4, Hi-hat on 8ths
    const totalBeats = measures * 4;
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;

      // Kick drum
      if (b % 2 === 0) {
        this.renderDrum(left, right, sampleRate, beatTime, 'kick', 0.55);
      } else {
        // Snare drum
        this.renderDrum(left, right, sampleRate, beatTime, 'snare', 0.4);
      }

      // Hi-hats on each 8th note
      this.renderDrum(left, right, sampleRate, beatTime, 'hihat', 0.22);
      this.renderDrum(left, right, sampleRate, beatTime + secondsPerBeat * 0.5, 'hihat', 0.16);
    }

    // 2. Bouncy Bassline (octave jumps on 8th notes)
    // Chords: C (bars 1-2) -> G (bars 3-4) -> Am (bars 5-6) -> F (bars 7-8)
    const bassline: { note: number; startBeat: number; dur: number }[] = [];
    const roots = [
      { root: N.C2, oct: N.C3, fifth: N.G2, bars: [0, 1] },
      { root: N.G2, oct: N.G3, fifth: N.D3, bars: [2, 3] },
      { root: N.A2, oct: N.A3, fifth: N.E3, bars: [4, 5] },
      { root: N.F2, oct: N.F3, fifth: N.C3, bars: [6, 7] },
    ];

    roots.forEach(({ root, oct, fifth, bars }) => {
      bars.forEach(barIdx => {
        const base = barIdx * 4;
        bassline.push({ note: root, startBeat: base + 0, dur: 0.4 });
        bassline.push({ note: oct, startBeat: base + 0.5, dur: 0.35 });
        bassline.push({ note: root, startBeat: base + 1.0, dur: 0.4 });
        bassline.push({ note: fifth, startBeat: base + 1.5, dur: 0.35 });
        bassline.push({ note: root, startBeat: base + 2.0, dur: 0.4 });
        bassline.push({ note: oct, startBeat: base + 2.5, dur: 0.35 });
        bassline.push({ note: fifth, startBeat: base + 3.0, dur: 0.4 });
        bassline.push({ note: oct, startBeat: base + 3.5, dur: 0.35 });
      });
    });

    bassline.forEach(({ note, startBeat, dur }) => {
      this.renderNote(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note, 'triangle', 0.28, 0.0);
    });

    // 3. Cheerful Lead Melody (Catchy pentatonic hooks)
    const melody: { note: number; startBeat: number; dur: number }[] = [
      // Bar 1 (C)
      { note: N.E4, startBeat: 0, dur: 0.4 },
      { note: N.G4, startBeat: 0.5, dur: 0.4 },
      { note: N.C5, startBeat: 1.0, dur: 0.8 },
      { note: N.E5, startBeat: 2.0, dur: 0.4 },
      { note: N.D5, startBeat: 2.5, dur: 0.4 },
      { note: N.C5, startBeat: 3.0, dur: 0.8 },
      // Bar 2
      { note: N.A4, startBeat: 4.0, dur: 0.4 },
      { note: N.C5, startBeat: 4.5, dur: 0.4 },
      { note: N.G4, startBeat: 5.0, dur: 1.2 },
      { note: N.E4, startBeat: 6.5, dur: 0.4 },
      { note: N.G4, startBeat: 7.0, dur: 0.8 },
      // Bar 3 (G)
      { note: N.D4, startBeat: 8.0, dur: 0.4 },
      { note: N.G4, startBeat: 8.5, dur: 0.4 },
      { note: N.B4, startBeat: 9.0, dur: 0.8 },
      { note: N.D5, startBeat: 10.0, dur: 0.4 },
      { note: N.C5, startBeat: 10.5, dur: 0.4 },
      { note: N.B4, startBeat: 11.0, dur: 0.8 },
      // Bar 4
      { note: N.A4, startBeat: 12.0, dur: 0.4 },
      { note: N.B4, startBeat: 12.5, dur: 0.4 },
      { note: N.G4, startBeat: 13.0, dur: 1.6 },
      // Bar 5 (Am)
      { note: N.C5, startBeat: 16.0, dur: 0.4 },
      { note: N.B4, startBeat: 16.5, dur: 0.4 },
      { note: N.A4, startBeat: 17.0, dur: 0.8 },
      { note: N.C5, startBeat: 18.0, dur: 0.4 },
      { note: N.E5, startBeat: 18.5, dur: 0.4 },
      { note: N.A5, startBeat: 19.0, dur: 0.8 },
      // Bar 6
      { note: N.G5, startBeat: 20.0, dur: 0.4 },
      { note: N.E5, startBeat: 20.5, dur: 0.4 },
      { note: N.C5, startBeat: 21.0, dur: 1.2 },
      { note: N.D5, startBeat: 22.5, dur: 0.4 },
      { note: N.E5, startBeat: 23.0, dur: 0.8 },
      // Bar 7 (F)
      { note: N.F4, startBeat: 24.0, dur: 0.4 },
      { note: N.A4, startBeat: 24.5, dur: 0.4 },
      { note: N.C5, startBeat: 25.0, dur: 0.8 },
      { note: N.D5, startBeat: 26.0, dur: 0.4 },
      { note: N.E5, startBeat: 26.5, dur: 0.4 },
      { note: N.F5, startBeat: 27.0, dur: 0.8 },
      // Bar 8 (F -> G flourish)
      { note: N.E5, startBeat: 28.0, dur: 0.4 },
      { note: N.D5, startBeat: 28.5, dur: 0.4 },
      { note: N.C5, startBeat: 29.0, dur: 0.8 },
      { note: N.D5, startBeat: 30.0, dur: 0.8 },
      { note: N.G4, startBeat: 31.0, dur: 0.8 },
    ];

    melody.forEach(({ note, startBeat, dur }) => {
      this.renderNote(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note, 'square', 0.16, 0.15);
      // Soft unison octave for fullness
      this.renderNote(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note * 0.5, 'triangle', 0.1, -0.15);
    });

    return buffer;
  }

  // ---------------------------------------------------------------------------
  // TRACK 2: BATTLE ARENA (Fast-paced, driving, adrenaline combat synthwave)
  // 136 BPM, D Minor, 8 measures (~14.12s)
  // ---------------------------------------------------------------------------
  private generateArenaTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 136;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const N = {
      D1: 36.71, E1: 41.2, F1: 43.65, G1: 49.0, A1: 55.0, Bb1: 58.27, C2: 65.41,
      D2: 73.42, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81,
      D3: 146.83, F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63,
      D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25, D5: 587.33,
      E5: 659.25, F5: 698.46
    };

    const totalBeats = measures * 4;

    // 1. Driving Hard Drums: 4-on-the-floor kick, heavy snare on 2 & 4, 16th hats
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;
      // Heavy kick on every beat
      this.renderDrum(left, right, sampleRate, beatTime, 'kick_heavy', 0.65);

      // Sharp snare on beats 2 and 4
      if (b % 2 === 1) {
        this.renderDrum(left, right, sampleRate, beatTime, 'snare_heavy', 0.45);
      }

      // 16th-note high-energy metallic hi-hats
      for (let s = 0; s < 4; s++) {
        const subTime = beatTime + s * (secondsPerBeat / 4);
        const hatVol = s === 0 ? 0.24 : 0.14;
        this.renderDrum(left, right, sampleRate, subTime, 'hihat', hatVol);
      }
    }

    // 2. Rolling 16th-note Cyberpunk Bassline
    // Dm (bars 0-1) -> Bb (bars 2-3) -> C (bars 4-5) -> Dm (bar 6) -> A (bar 7)
    const bassChords = [
      { root: N.D1, oct: N.D2, fifth: N.A1, bars: [0, 1] },
      { root: N.Bb1, oct: N.Bb2, fifth: N.F2, bars: [2, 3] },
      { root: N.C2, oct: N.C3, fifth: N.G2, bars: [4, 5] },
      { root: N.D1, oct: N.D2, fifth: N.A1, bars: [6] },
      { root: N.A1, oct: N.A2, fifth: N.E1, bars: [7] },
    ];

    bassChords.forEach(({ root, oct, fifth, bars }) => {
      bars.forEach(barIdx => {
        const barStartBeat = barIdx * 4;
        for (let sub = 0; sub < 16; sub++) {
          const beatOffset = sub * 0.25;
          const note = sub % 4 === 0 ? root : sub % 4 === 2 ? fifth : oct;
          this.renderNote(
            left, right, sampleRate,
            (barStartBeat + beatOffset) * secondsPerBeat,
            0.18 * secondsPerBeat,
            note,
            'sawtooth',
            0.26,
            0.0
          );
        }
      });
    });

    // 3. Fast aggressive arpeggios & combat stabs
    // Rapid synth arpeggiator creating relentless momentum
    for (let bar = 0; bar < measures; bar++) {
      const barStartBeat = bar * 4;
      const arpNotes = bar < 2
        ? [N.D4, N.F4, N.A4, N.D5, N.F4, N.A4, N.D5, N.F5]
        : bar < 4
        ? [N.Bb3, N.D4, N.F4, N.Bb4, N.D4, N.F4, N.Bb4, N.D5]
        : bar < 6
        ? [N.C4, N.E4, N.G4, N.C5, N.E4, N.G4, N.C5, N.E5]
        : bar === 6
        ? [N.D4, N.F4, N.A4, N.D5, N.F4, N.A4, N.C5, N.A4]
        : [N.A3, N.C4, N.E4, N.A4, N.C4, N.E4, N.G4, N.E4];

      for (let i = 0; i < 16; i++) {
        const note = arpNotes[i % arpNotes.length];
        const time = (barStartBeat + i * 0.25) * secondsPerBeat;
        const pan = (i % 2 === 0) ? -0.35 : 0.35;
        this.renderNote(left, right, sampleRate, time, 0.2 * secondsPerBeat, note, 'sawtooth', 0.14, pan);
      }
    }

    // Lead melody motif
    const leadRiffs: { note: number; startBeat: number; dur: number }[] = [
      { note: N.D5, startBeat: 0.5, dur: 0.6 },
      { note: N.F5, startBeat: 1.5, dur: 0.6 },
      { note: N.D5, startBeat: 2.5, dur: 1.2 },
      { note: N.A4, startBeat: 4.5, dur: 0.6 },
      { note: N.C5, startBeat: 5.5, dur: 0.6 },
      { note: N.D5, startBeat: 6.5, dur: 1.4 },
      // Bb section
      { note: N.F5, startBeat: 8.5, dur: 0.6 },
      { note: N.E5, startBeat: 9.5, dur: 0.6 },
      { note: N.D5, startBeat: 10.5, dur: 1.2 },
      { note: N.Bb4, startBeat: 12.5, dur: 0.6 },
      { note: N.C5, startBeat: 13.5, dur: 0.6 },
      { note: N.D5, startBeat: 14.5, dur: 1.4 },
    ];

    leadRiffs.forEach(({ note, startBeat, dur }) => {
      this.renderNote(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note, 'square', 0.18, 0.0);
    });

    return buffer;
  }

  // ---------------------------------------------------------------------------
  // TRACK 3: STUDIO SANDBOX (Calm, relaxed, creative, ambient builder)
  // 90 BPM, F Major / D Minor (Lush Rhodes & warm pad), 8 measures (~21.33s)
  // ---------------------------------------------------------------------------
  private generateSandboxTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 90;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const N = {
      F1: 43.65, C2: 65.41, D2: 73.42, Bb1: 58.27, A1: 55.0,
      F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81, D3: 146.83, E3: 164.81,
      F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63,
      F4: 349.23, G4: 392.0, A4: 440.0, C5: 523.25, D5: 587.33, E5: 659.25
    };

    // 1. Gentle ambient brush rhythm (Soft kick on beat 1, gentle click on beat 3)
    const totalBeats = measures * 4;
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;
      if (b % 4 === 0) {
        this.renderDrum(left, right, sampleRate, beatTime, 'kick_soft', 0.28);
      } else if (b % 4 === 2) {
        this.renderDrum(left, right, sampleRate, beatTime, 'brush', 0.18);
      }
      // Soft gentle shaker
      this.renderDrum(left, right, sampleRate, beatTime + secondsPerBeat * 0.5, 'brush', 0.1);
    }

    // 2. Warm ambient pads (Fmaj7 -> Cmaj7 -> Dm9 -> Bbmaj7)
    const chords = [
      { notes: [N.F2, N.C3, N.A3, N.E4], startBar: 0, bars: 2 },
      { notes: [N.C2, N.G2, N.E3, N.B3 || 246.94], startBar: 2, bars: 2 },
      { notes: [N.D2, N.A2, N.F3, N.C4], startBar: 4, bars: 2 },
      { notes: [N.Bb1, N.F2, N.D3, N.A3], startBar: 6, bars: 2 },
    ];

    chords.forEach(({ notes, startBar, bars }) => {
      const startSec = startBar * 4 * secondsPerBeat;
      const durSec = bars * 4 * secondsPerBeat;
      notes.forEach((freq, idx) => {
        const pan = (idx % 2 === 0 ? -0.3 : 0.3);
        this.renderPad(left, right, sampleRate, startSec, durSec, freq, 0.12, pan);
      });
    });

    // 3. Rhodes / Bell Arpeggios (Gentle, relaxing, inspirational melody)
    const bellNotes: { note: number; startBeat: number; dur: number; pan: number }[] = [
      // Bars 0-1 (Fmaj7)
      { note: N.A4, startBeat: 0.0, dur: 1.8, pan: -0.2 },
      { note: N.C5, startBeat: 1.5, dur: 1.5, pan: 0.2 },
      { note: N.E5, startBeat: 3.0, dur: 2.0, pan: -0.1 },
      { note: N.D5, startBeat: 5.0, dur: 1.8, pan: 0.3 },
      { note: N.C5, startBeat: 6.5, dur: 1.5, pan: -0.3 },

      // Bars 2-3 (Cmaj7)
      { note: N.G4, startBeat: 8.0, dur: 1.8, pan: -0.2 },
      { note: N.C5, startBeat: 9.5, dur: 1.5, pan: 0.2 },
      { note: N.E5, startBeat: 11.0, dur: 2.0, pan: -0.1 },
      { note: N.G4, startBeat: 13.0, dur: 1.8, pan: 0.3 },
      { note: N.B3 || 246.94, startBeat: 14.5, dur: 1.5, pan: -0.2 },

      // Bars 4-5 (Dm9)
      { note: N.F4, startBeat: 16.0, dur: 1.8, pan: -0.2 },
      { note: N.A4, startBeat: 17.5, dur: 1.5, pan: 0.2 },
      { note: N.C5, startBeat: 19.0, dur: 2.0, pan: -0.1 },
      { note: N.E5, startBeat: 21.0, dur: 1.8, pan: 0.3 },
      { note: N.D5, startBeat: 22.5, dur: 1.5, pan: -0.3 },

      // Bars 6-7 (Bbmaj7)
      { note: N.D4, startBeat: 24.0, dur: 1.8, pan: -0.2 },
      { note: N.F4, startBeat: 25.5, dur: 1.5, pan: 0.2 },
      { note: N.A4, startBeat: 27.0, dur: 2.0, pan: -0.1 },
      { note: N.C5, startBeat: 29.0, dur: 1.8, pan: 0.3 },
      { note: N.A4, startBeat: 30.5, dur: 1.5, pan: -0.2 },
    ];

    bellNotes.forEach(({ note, startBeat, dur, pan }) => {
      this.renderBell(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note, 0.16, pan);
    });

    return buffer;
  }

  // ---------------------------------------------------------------------------
  // TRACK 4: BLOX TYCOON (Bouncy shopkeeper / factory elevator chiptune)
  // 116 BPM, Bb Major, 8 measures (~16.55s)
  // ---------------------------------------------------------------------------
  private generateTycoonTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 116;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const N = {
      Bb1: 58.27, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81, D3: 146.83, Eb3: 155.56,
      F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63, D4: 293.66, Eb4: 311.13, F4: 349.23,
      G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25, F5: 698.46
    };

    const totalBeats = measures * 4;

    // 1. Crisp chiptune percussion (clink & woodblock style beat)
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;
      this.renderDrum(left, right, sampleRate, beatTime, 'kick_soft', 0.4);
      if (b % 2 === 1) {
        this.renderDrum(left, right, sampleRate, beatTime, 'snare', 0.28);
      }
      this.renderDrum(left, right, sampleRate, beatTime + secondsPerBeat * 0.5, 'hihat', 0.16);
    }

    // 2. Offbeat Staccato Chords (Classic tycoon shop groove)
    for (let b = 0; b < totalBeats; b++) {
      const chordTime = (b + 0.5) * secondsPerBeat;
      const bar = Math.floor(b / 4);
      const chordNotes = bar < 2
        ? [N.Bb3, N.D4, N.F4]
        : bar < 4
        ? [N.Eb3, N.G3, N.Bb3]
        : bar < 6
        ? [N.F3, N.A3, N.C4]
        : [N.Bb3, N.D4, N.F4];

      chordNotes.forEach(freq => {
        this.renderNote(left, right, sampleRate, chordTime, 0.22 * secondsPerBeat, freq, 'triangle', 0.12, 0.1);
      });
    }

    // 3. Walking Tycoon Bassline
    for (let bar = 0; bar < measures; bar++) {
      const base = bar * 4;
      const root = bar < 2 ? N.Bb1 : bar < 4 ? N.Eb3 * 0.5 : bar < 6 ? N.F2 : N.Bb1;
      const fifth = bar < 2 ? N.F2 : bar < 4 ? N.Bb2 : bar < 6 ? N.C3 : N.F2;
      this.renderNote(left, right, sampleRate, (base + 0) * secondsPerBeat, 0.35 * secondsPerBeat, root, 'square', 0.18, 0.0);
      this.renderNote(left, right, sampleRate, (base + 1) * secondsPerBeat, 0.35 * secondsPerBeat, fifth, 'square', 0.18, 0.0);
      this.renderNote(left, right, sampleRate, (base + 2) * secondsPerBeat, 0.35 * secondsPerBeat, root, 'square', 0.18, 0.0);
      this.renderNote(left, right, sampleRate, (base + 3) * secondsPerBeat, 0.35 * secondsPerBeat, fifth, 'square', 0.18, 0.0);
    }

    // 4. Playful Marimba / Xylophone Lead
    const tycoonMelody: { note: number; startBeat: number; dur: number }[] = [
      { note: N.D4, startBeat: 0.0, dur: 0.4 },
      { note: N.F4, startBeat: 0.5, dur: 0.4 },
      { note: N.Bb4, startBeat: 1.0, dur: 0.8 },
      { note: N.D5, startBeat: 2.0, dur: 0.4 },
      { note: N.C5, startBeat: 2.5, dur: 0.4 },
      { note: N.Bb4, startBeat: 3.0, dur: 0.8 },
      // Eb bar
      { note: N.G4, startBeat: 8.0, dur: 0.4 },
      { note: N.Bb4, startBeat: 8.5, dur: 0.4 },
      { note: N.Eb5, startBeat: 9.0, dur: 0.8 },
      { note: N.D5, startBeat: 10.0, dur: 0.4 },
      { note: N.C5, startBeat: 10.5, dur: 0.4 },
      { note: N.Bb4, startBeat: 11.0, dur: 0.8 },
      // F bar
      { note: N.A4, startBeat: 16.0, dur: 0.4 },
      { note: N.C5, startBeat: 16.5, dur: 0.4 },
      { note: N.F5, startBeat: 17.0, dur: 1.2 },
      { note: N.Eb5, startBeat: 18.5, dur: 0.4 },
      { note: N.D5, startBeat: 19.0, dur: 0.8 },
    ];

    tycoonMelody.forEach(({ note, startBeat, dur }) => {
      this.renderBell(left, right, sampleRate, startBeat * secondsPerBeat, dur * secondsPerBeat, note, 0.2, 0.15);
    });

    return buffer;
  }

  // ---------------------------------------------------------------------------
  // SYNTHESIS AUDIO RENDERING HELPERS
  // ---------------------------------------------------------------------------
  private renderNote(
    left: Float32Array,
    right: Float32Array,
    sampleRate: number,
    startTime: number,
    duration: number,
    frequency: number,
    waveform: 'sine' | 'triangle' | 'square' | 'sawtooth',
    volume: number,
    pan: number = 0
  ) {
    const startSample = Math.floor(startTime * sampleRate);
    const numSamples = Math.floor(duration * sampleRate);
    const endSample = Math.min(left.length, startSample + numSamples);

    const panL = Math.cos((pan + 1) * Math.PI * 0.25);
    const panR = Math.sin((pan + 1) * Math.PI * 0.25);

    const attackSamples = Math.floor(0.02 * sampleRate);
    const releaseSamples = Math.floor(0.04 * sampleRate);

    for (let i = startSample; i < endSample; i++) {
      const pos = i - startSample;
      const t = pos / sampleRate;

      // ADSR Envelope
      let env = 1.0;
      if (pos < attackSamples) {
        env = pos / attackSamples;
      } else if (pos > numSamples - releaseSamples) {
        env = (numSamples - pos) / releaseSamples;
      }

      // Waveform generator
      const phase = (t * frequency) % 1.0;
      let val = 0;
      if (waveform === 'sine') {
        val = Math.sin(phase * 2 * Math.PI);
      } else if (waveform === 'triangle') {
        val = 4 * Math.abs(phase - 0.5) - 1;
      } else if (waveform === 'square') {
        val = phase < 0.5 ? 0.9 : -0.9;
      } else if (waveform === 'sawtooth') {
        val = 2 * (phase - 0.5);
      }

      const sampleVal = val * env * volume;
      left[i] += sampleVal * panL;
      right[i] += sampleVal * panR;
    }
  }

  private renderPad(
    left: Float32Array,
    right: Float32Array,
    sampleRate: number,
    startTime: number,
    duration: number,
    frequency: number,
    volume: number,
    pan: number = 0
  ) {
    const startSample = Math.floor(startTime * sampleRate);
    const numSamples = Math.floor(duration * sampleRate);
    const endSample = Math.min(left.length, startSample + numSamples);

    const panL = Math.cos((pan + 1) * Math.PI * 0.25);
    const panR = Math.sin((pan + 1) * Math.PI * 0.25);

    const attack = Math.floor(0.4 * sampleRate);
    const release = Math.floor(0.5 * sampleRate);

    for (let i = startSample; i < endSample; i++) {
      const pos = i - startSample;
      const t = pos / sampleRate;

      let env = 1.0;
      if (pos < attack) env = pos / attack;
      else if (pos > numSamples - release) env = (numSamples - pos) / release;

      // Rich detuned pad voice
      const ph1 = (t * frequency) % 1.0;
      const ph2 = (t * (frequency * 1.003)) % 1.0;
      const val = (Math.sin(ph1 * 2 * Math.PI) + Math.sin(ph2 * 2 * Math.PI) * 0.7) * 0.6;

      const sampleVal = val * env * volume;
      left[i] += sampleVal * panL;
      right[i] += sampleVal * panR;
    }
  }

  private renderBell(
    left: Float32Array,
    right: Float32Array,
    sampleRate: number,
    startTime: number,
    duration: number,
    frequency: number,
    volume: number,
    pan: number = 0
  ) {
    const startSample = Math.floor(startTime * sampleRate);
    const numSamples = Math.floor(duration * sampleRate);
    const endSample = Math.min(left.length, startSample + numSamples);

    const panL = Math.cos((pan + 1) * Math.PI * 0.25);
    const panR = Math.sin((pan + 1) * Math.PI * 0.25);

    for (let i = startSample; i < endSample; i++) {
      const pos = i - startSample;
      const t = pos / sampleRate;

      // Exponential decay bell envelope
      const env = Math.exp(-t * 2.8);

      // Fundamental + gentle harmonics
      const ph1 = (t * frequency) % 1.0;
      const ph2 = (t * frequency * 2.0) % 1.0;
      const ph3 = (t * frequency * 3.01) % 1.0;
      const val = (Math.sin(ph1 * 2 * Math.PI) + 0.35 * Math.sin(ph2 * 2 * Math.PI) + 0.15 * Math.sin(ph3 * 2 * Math.PI));

      const sampleVal = val * env * volume;
      left[i] += sampleVal * panL;
      right[i] += sampleVal * panR;
    }
  }

  private renderDrum(
    left: Float32Array,
    right: Float32Array,
    sampleRate: number,
    startTime: number,
    type: 'kick' | 'kick_heavy' | 'kick_soft' | 'snare' | 'snare_heavy' | 'hihat' | 'brush',
    volume: number
  ) {
    const startSample = Math.floor(startTime * sampleRate);
    let dur = 0.15;
    if (type.startsWith('kick')) dur = 0.25;
    else if (type === 'hihat' || type === 'brush') dur = 0.05;

    const numSamples = Math.floor(dur * sampleRate);
    const endSample = Math.min(left.length, startSample + numSamples);

    for (let i = startSample; i < endSample; i++) {
      const pos = i - startSample;
      const t = pos / sampleRate;
      let val = 0;

      if (type === 'kick') {
        const freq = 140 * Math.exp(-t * 28) + 45;
        val = Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 16);
      } else if (type === 'kick_heavy') {
        const freq = 180 * Math.exp(-t * 32) + 40;
        val = Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 14);
      } else if (type === 'kick_soft') {
        const freq = 95 * Math.exp(-t * 22) + 40;
        val = Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 18);
      } else if (type === 'snare' || type === 'snare_heavy') {
        const noise = (Math.random() * 2 - 1) * Math.exp(-t * 24);
        const tone = Math.sin(t * 180 * 2 * Math.PI) * Math.exp(-t * 35);
        val = (noise * 0.8 + tone * 0.4);
      } else if (type === 'hihat') {
        const noise = (Math.random() * 2 - 1) * Math.exp(-t * 70);
        val = noise;
      } else if (type === 'brush') {
        const noise = (Math.random() * 2 - 1) * Math.exp(-t * 35);
        val = noise * 0.6;
      }

      const sampleVal = val * volume;
      left[i] += sampleVal;
      right[i] += sampleVal;
    }
  }

  // ---------------------------------------------------------------------------
  // ORIGINAL SOUND EFFECTS (SFX)
  // ---------------------------------------------------------------------------

  // Iconic Roblox "OOF" Hurt Sound synthesis (pitch drop resonant formant)
  public playOof() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.Q.setValueAtTime(3.5, now);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(250, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.5 * this.sfxVolume, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.3);
    } catch {}
  }

  // Jump Sound (Classic energetic spring boing)
  public playJump() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.14);

      gain.gain.setValueAtTime(0.25 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.17);
    } catch {}
  }

  // Coin / BloxCoin Collect Sound (bright sparkle chime)
  public playCoin() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      [987.77, 1318.51].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.07);

        gain.gain.setValueAtTime(0.2 * this.sfxVolume, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.26);
      });
    } catch {}
  }

  // Speed Coil Sound
  public playSpeedCoil() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.linearRampToValueAtTime(880, now + 0.18);

      gain.gain.setValueAtTime(0.18 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {}
  }

  // Gravity Coil Sound
  public playGravityCoil() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.25);

      gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } catch {}
  }

  // Sword Swing (Whoosh)
  public playSwordSlash() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(500, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.15);

      gain.gain.setValueAtTime(0.25 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {}
  }

  // Sword Clang / Hit
  public playSwordHit() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(900, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.08);

      gain.gain.setValueAtTime(0.3 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {}
  }

  // Paintball Blaster shot
  public playBlasterShoot() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.12);

      gain.gain.setValueAtTime(0.28 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.13);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } catch {}
  }

  // Paintball Splat
  public playSplat() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(80, now + 0.09);

      gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {}
  }

  // Checkpoint reached fanfare
  public playCheckpoint() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C E G C
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0.18 * this.sfxVolume, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.3);
      });
    } catch {}
  }

  // Bloxi-Cola Drink
  public playDrink() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300 + i * 50, now + i * 0.12);
        osc.frequency.linearRampToValueAtTime(200, now + i * 0.12 + 0.08);

        gain.gain.setValueAtTime(0.2 * this.sfxVolume, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.1);
      }
    } catch {}
  }

  // Tycoon Dropper block spawn clink
  public playDropperClink() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800 + Math.random() * 200, now);
      gain.gain.setValueAtTime(0.08 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } catch {}
  }

  // Cash Register Ding (Cha-ching!)
  public playCashRegister() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const notes = [1046.5, 1318.5, 1567.98, 2093.0]; // C6, E6, G6, C7
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0.2 * this.sfxVolume, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.26);
      });
    } catch {}
  }

  // Block place / build sound
  public playPlaceBlock() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);

      gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }

  // Atmospheric Thunder Rumble (procedural lowpass filtered noise impact)
  public playThunder() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const bufferSize = Math.floor(ctx.sampleRate * 1.6);
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.linearRampToValueAtTime(60, now + 1.3);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.38 * this.sfxVolume, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      whiteNoise.start(now);
      whiteNoise.stop(now + 1.6);
    } catch {}
  }

  // ---------------------------------------------------------------------------
  // TRACK 5: RUN TO FINISH (Party Royale / Carnival Stumble Arcade Theme)
  // 136 BPM, F Major / D Minor, Fast bouncy party brass, drums and arcade hooks
  // ---------------------------------------------------------------------------
  private generatePartyTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 136;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const N = {
      F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81, D3: 146.83,
      F3: 174.61, G3: 196.0, A3: 220.0, Bb3: 233.08, C4: 261.63, D4: 293.66,
      F4: 349.23, G4: 392.0, A4: 440.0, Bb4: 466.16, C5: 523.25, D5: 587.33, F5: 698.46
    };

    // 1. High energy Four-on-the-Floor party drum beat with syncopated snares
    const totalBeats = measures * 4;
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;
      this.renderDrum(left, right, sampleRate, beatTime, 'kick', 0.6);
      if (b % 2 === 1) {
        this.renderDrum(left, right, sampleRate, beatTime, 'snare', 0.45);
      }
      this.renderDrum(left, right, sampleRate, beatTime + secondsPerBeat * 0.5, 'hihat', 0.22);
    }

    // 2. Bouncy Offbeat Bass
    const chords = [
      { root: N.F2, oct: N.F3, bars: [0, 1] },
      { root: N.D3, oct: N.D4, bars: [2, 3] },
      { root: N.Bb2, oct: N.Bb3, bars: [4, 5] },
      { root: N.C3, oct: N.C4, bars: [6, 7] },
    ];
    chords.forEach(({ root, oct, bars }) => {
      bars.forEach((barIdx) => {
        const startBeat = barIdx * 4;
        for (let i = 0; i < 8; i++) {
          const t = (startBeat + i * 0.5) * secondsPerBeat;
          const note = i % 2 === 0 ? root : oct;
          this.renderNote(left, right, sampleRate, t, 0.22 * secondsPerBeat, note, 'triangle', 0.32, 0);
        }
      });
    });

    // 3. Cheerful Brass/Stab Melodic Riffs
    const melody: { note: number; beat: number; dur: number }[] = [
      { note: N.F4, beat: 0, dur: 0.5 },
      { note: N.A4, beat: 0.5, dur: 0.5 },
      { note: N.C5, beat: 1, dur: 0.8 },
      { note: N.D5, beat: 2, dur: 0.5 },
      { note: N.C5, beat: 2.5, dur: 1.0 },
      { note: N.A4, beat: 4, dur: 0.5 },
      { note: N.Bb4, beat: 4.5, dur: 0.5 },
      { note: N.C5, beat: 5, dur: 1.0 },
      { note: N.F5, beat: 6, dur: 0.8 },
      { note: N.D5, beat: 7, dur: 0.8 },
      { note: N.Bb4, beat: 8, dur: 0.5 },
      { note: N.C5, beat: 8.5, dur: 0.5 },
      { note: N.D5, beat: 9, dur: 1.2 },
      { note: N.C5, beat: 11, dur: 0.5 },
      { note: N.Bb4, beat: 11.5, dur: 0.5 },
      { note: N.A4, beat: 12, dur: 1.0 },
      { note: N.G4, beat: 13, dur: 0.8 },
      { note: N.F4, beat: 14, dur: 1.5 },
    ];
    melody.forEach(({ note, beat, dur }) => {
      this.renderNote(left, right, sampleRate, beat * secondsPerBeat, dur * secondsPerBeat, note, 'square', 0.22, 0.15);
    });

    return buffer;
  }

  // Dive Whoosh (aerodynamic swoosh with pitch slide)
  public playDive() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.4 * this.sfxVolume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.32);
    } catch {}
  }

  // Kick / Door Smash sound impact
  public playKick() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);

      gain.gain.setValueAtTime(0.4 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.18);
    } catch {}
  }

  // Stumble / Cartoon Boing (funny stumble collision)
  public playStumble() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(440, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.28);

      gain.gain.setValueAtTime(0.35 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.32);
    } catch {}
  }

  // Finish Line Horn / Fanfare
  public playFinishHorn() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.1;

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.01, start);
        gain.gain.linearRampToValueAtTime(0.28 * this.sfxVolume, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.6);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + 0.65);
      });
    } catch {}
  }

  // Countdown Beep / Chime
  public playCountdown(isGo: boolean = false) {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = isGo ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
      if (isGo) {
        osc.frequency.exponentialRampToValueAtTime(1320, now + 0.2);
      }

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.4 * this.sfxVolume, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.45 : 0.22));

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + (isGo ? 0.5 : 0.25));
    } catch {}
  }

  // ---------------------------------------------------------------------------
  // TRACK 6: ZOMBIE ZONE (Atmospheric Dark Night Forest Tension)
  // 88 BPM, E Minor, Eerie bass pulse + sparse suspense bell notes
  // ---------------------------------------------------------------------------
  private generateZombieTheme(ctx: AudioContext): AudioBuffer {
    const bpm = 88;
    const measures = 8;
    const secondsPerBeat = 60 / bpm;
    const totalDuration = measures * 4 * secondsPerBeat;
    const sampleRate = ctx.sampleRate;
    const totalSamples = Math.floor(totalDuration * sampleRate);

    const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    const N = {
      E1: 41.2, G1: 49.0, A1: 55.0, B1: 61.74, C2: 65.41, D2: 73.42, E2: 82.41,
      E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0
    };

    const totalBeats = measures * 4;
    for (let b = 0; b < totalBeats; b++) {
      const beatTime = b * secondsPerBeat;
      // Heartbeat-like deep pulse on beats 1 and 2.5
      if (b % 4 === 0) {
        this.renderDrum(left, right, sampleRate, beatTime, 'kick_soft', 0.45);
        this.renderDrum(left, right, sampleRate, beatTime + secondsPerBeat * 0.4, 'kick_soft', 0.3);
      }
      if (b % 2 === 1) {
        this.renderDrum(left, right, sampleRate, beatTime, 'brush', 0.12);
      }
    }

    // Dark drone pads
    const pads = [
      { notes: [N.E1, N.B1, N.E3, N.G3], startBar: 0, bars: 2 },
      { notes: [N.C2, N.G1, N.C4, N.E4], startBar: 2, bars: 2 },
      { notes: [N.A1, N.E2, N.A3, N.C4], startBar: 4, bars: 2 },
      { notes: [N.B1, N.F3, N.B3, N.D4], startBar: 6, bars: 2 },
    ];
    pads.forEach(({ notes, startBar, bars }) => {
      const startSec = startBar * 4 * secondsPerBeat;
      const durSec = bars * 4 * secondsPerBeat;
      notes.forEach((freq, idx) => {
        this.renderPad(left, right, sampleRate, startSec, durSec, freq, 0.1, idx % 2 === 0 ? -0.3 : 0.3);
      });
    });

    // Sparse eerie high bell motif
    const bells = [
      { note: N.E4, beat: 1, dur: 1.5, pan: -0.3 },
      { note: N.G4, beat: 3, dur: 1.5, pan: 0.3 },
      { note: N.F3, beat: 6, dur: 2.0, pan: -0.2 },
      { note: N.E4, beat: 9, dur: 1.5, pan: 0.2 },
      { note: N.C4, beat: 13, dur: 2.0, pan: -0.3 },
      { note: N.B3, beat: 17, dur: 1.8, pan: 0.3 },
      { note: N.A3, beat: 21, dur: 2.0, pan: -0.2 },
      { note: N.F3, beat: 25, dur: 2.0, pan: 0.2 },
      { note: N.E3, beat: 29, dur: 2.2, pan: 0 },
    ];
    bells.forEach(({ note, beat, dur, pan }) => {
      this.renderBell(left, right, sampleRate, beat * secondsPerBeat, dur * secondsPerBeat, note, 0.14, pan);
    });

    return buffer;
  }

  public playInkSpray() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 + Math.random() * 120, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
      gain.gain.setValueAtTime(0.11 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {}
  }

  public playDoorToggle(isOpen: boolean = true) {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isOpen ? 160 : 210, now);
      osc.frequency.exponentialRampToValueAtTime(isOpen ? 230 : 95, now + 0.14);
      gain.gain.setValueAtTime(0.28 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {}
  }

  public playZombieGroan() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      const base = 95 + Math.random() * 25;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.45);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.22 * this.sfxVolume, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } catch {}
  }

  public playDawnChime() {
    const ctx = this.getContext();
    if (!ctx || this.isMuted) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.1);
        gain.gain.setValueAtTime(0.22 * this.sfxVolume, now + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.1);
        osc.stop(now + i * 0.1 + 0.7);
      });
    } catch {}
  }
}

export const soundEngine = new SoundSynthesizer();
