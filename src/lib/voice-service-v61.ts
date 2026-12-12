// src/lib/voice-service-v61.ts — Mark I/III/VI Colossal (v6.1.0)
// 3-Tier Local Gentleman Baritone | Shared 120Hz/9kHz Intercom EQ | Live Orb Amplitude | Zero Female Fallback

import { ensureStewardStatement } from './wednesday-identity';

export type GentlemanVoiceProfile = 'BRITISH_STEWARD' | 'AMERICAN_EDUCATOR';

export type AlfredStemKey =
  | 'RIGHT_AWAY'
  | 'PULL_LEDGER'
  | 'CHECKING_ROOMS'
  | 'WALK_WITH_ME'
  | 'VERONICA_CHIME';

export interface VoicePlaybackCallbacks {
  onAmplitude?: (rmsNormalized: number) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

export const VOICE_PROFILE_CONFIG: Readonly<
  Record<
    GentlemanVoiceProfile,
    {
      piperModelId: string;
      kokoroSpeakerId: string;
      pinnedLocalMaleUris: readonly string[];
      lang: string;
    }
  >
> = {
  BRITISH_STEWARD: {
    piperModelId: 'en_GB-alan-medium',
    kokoroSpeakerId: 'bm_lewis',
    pinnedLocalMaleUris: ['en-gb-x-rjs-local', 'en-gb-x-gbd-local', 'Daniel', 'Arthur', 'George'],
    lang: 'en-GB'
  },
  AMERICAN_EDUCATOR: {
    piperModelId: 'en_US-ryan-high',
    kokoroSpeakerId: 'am_michael',
    pinnedLocalMaleUris: ['en-us-x-iom-local', 'en-us-x-tpd-local', 'Aaron', 'Matthew', 'Alex'],
    lang: 'en-US'
  }
};

const ALFRED_STEM_PATHS: Readonly<Record<AlfredStemKey, string>> = {
  RIGHT_AWAY: '/packs/alfred-vault/stem-right-away.ogg',
  PULL_LEDGER: '/packs/alfred-vault/stem-pull-ledger.ogg',
  CHECKING_ROOMS: '/packs/alfred-vault/stem-checking-rooms.ogg',
  WALK_WITH_ME: '/packs/alfred-vault/stem-walk-with-me.ogg',
  VERONICA_CHIME: '/packs/alfred-vault/veronica-harmonic-chime.ogg'
};

const BLOCKED_FEMALE_VOICE_PATTERNS: readonly RegExp[] = [
  /en-us-x-sfg/i,
  /en-us-x-tpf/i,
  /en-us-x-iob/i,
  /en-gb-x-gba/i,
  /en-gb-x-gbc/i,
  /\b(samantha|victoria|karen|moira|tessa|serena|kate|zira|aria|jenny|ava|susan|female|girl)\b/i
];

interface NativeSherpaBridge {
  speakInt8Piper: (text: string, modelId: string, duckLevel: number) => Promise<void>;
  stop: () => Promise<void>;
  requestTransientDuck: (gainTarget: number) => Promise<void>;
  releaseAudioFocus: () => Promise<void>;
}

function getNativeSherpaBridge(): NativeSherpaBridge | null {
  const w = globalThis as unknown as {
    Capacitor?: { Plugins?: { SherpaOnnxVoice?: NativeSherpaBridge } };
  };
  return w.Capacitor?.Plugins?.SherpaOnnxVoice ?? null;
}

export class GentlemanVoiceServiceV61 {
  private profile: GentlemanVoiceProfile = 'BRITISH_STEWARD';
  private audioCtx: AudioContext | null = null;
  private intercomInput: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private cabinMusicGain: GainNode | null = null;
  private stemBufferCache = new Map<AlfredStemKey, AudioBuffer>();
  private amplitudeRafId: number | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private amplitudeListeners = new Set<(level: number) => void>();

  public setProfile(next: GentlemanVoiceProfile): void {
    this.profile = next;
  }

  public getProfile(): GentlemanVoiceProfile {
    return this.profile;
  }

  public subscribeAmplitude(listener: (level: number) => void): () => void {
    this.amplitudeListeners.add(listener);
    return () => this.amplitudeListeners.delete(listener);
  }

  private ensureAudioGraph(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      return this.audioCtx;
    }

    const ctx = new AudioContext();
    const inputGain = ctx.createGain();
    inputGain.gain.value = 1.0;

    const warmLowShelf = ctx.createBiquadFilter();
    warmLowShelf.type = 'lowshelf';
    warmLowShelf.frequency.value = 120;
    warmLowShelf.gain.value = 3.5;

    const intercomHighCut = ctx.createBiquadFilter();
    intercomHighCut.type = 'lowpass';
    intercomHighCut.frequency.value = 9000;
    intercomHighCut.Q.value = 0.707;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.75;

    inputGain.connect(warmLowShelf);
    warmLowShelf.connect(intercomHighCut);
    intercomHighCut.connect(analyser);
    analyser.connect(ctx.destination);

    this.audioCtx = ctx;
    this.intercomInput = inputGain;
    this.analyser = analyser;
    return ctx;
  }

  public attachCabinMusicGain(gainNode: GainNode): void {
    this.cabinMusicGain = gainNode;
  }

  public async duckCabinAudio(targetGain: 0.2 | 0.05): Promise<void> {
    const bridge = getNativeSherpaBridge();
    if (bridge) await bridge.requestTransientDuck(targetGain).catch(() => undefined);
    if (this.cabinMusicGain && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.cabinMusicGain.gain.cancelScheduledValues(now);
      this.cabinMusicGain.gain.setTargetAtTime(targetGain, now, 0.08);
    }
  }

  public async restoreCabinAudio(): Promise<void> {
    const bridge = getNativeSherpaBridge();
    if (bridge) await bridge.releaseAudioFocus().catch(() => undefined);
    if (this.cabinMusicGain && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.cabinMusicGain.gain.cancelScheduledValues(now);
      this.cabinMusicGain.gain.setTargetAtTime(1.0, now, 0.2);
    }
  }

  private startAmplitudeMeter(cb?: (level: number) => void): void {
    if (!this.analyser) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    const tick = () => {
      if (!this.analyser) return;
      this.analyser.getByteTimeDomainData(data);
      let sumSquares = 0;
      for (let i = 0; i < data.length; i++) {
        const centered = (data[i] - 128) / 128;
        sumSquares += centered * centered;
      }
      const rms = Math.min(1, Math.sqrt(sumSquares / data.length) * 3.2);
      cb?.(rms);
      for (const listener of this.amplitudeListeners) listener(rms);
      this.amplitudeRafId = requestAnimationFrame(tick);
    };
    this.stopAmplitudeMeter();
    this.amplitudeRafId = requestAnimationFrame(tick);
  }

  private stopAmplitudeMeter(cb?: (level: number) => void): void {
    if (this.amplitudeRafId !== null) {
      cancelAnimationFrame(this.amplitudeRafId);
      this.amplitudeRafId = null;
    }
    cb?.(0);
    for (const listener of this.amplitudeListeners) listener(0);
  }

  public async playAlfredStem(
    stem: AlfredStemKey,
    duckLevel: 0.2 | 0.05 = 0.2,
    callbacks?: VoicePlaybackCallbacks
  ): Promise<void> {
    const ctx = this.ensureAudioGraph();
    if (!ctx || !this.intercomInput) return;

    await this.duckCabinAudio(duckLevel);

    let buffer = this.stemBufferCache.get(stem);
    if (!buffer) {
      try {
        const res = await fetch(ALFRED_STEM_PATHS[stem]);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        buffer = await ctx.decodeAudioData(arr);
        this.stemBufferCache.set(stem, buffer);
      } catch {
        return;
      }
    }

    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer!;
      src.connect(this.intercomInput!);
      this.activeSource = src;
      callbacks?.onStart?.();
      this.startAmplitudeMeter(callbacks?.onAmplitude);

      src.onended = () => {
        if (this.activeSource === src) this.activeSource = null;
        this.stopAmplitudeMeter(callbacks?.onAmplitude);
        callbacks?.onEnd?.();
        resolve();
      };
      src.start(0);
    });
  }

  public async pickPinnedLocalMaleVoice(): Promise<SpeechSynthesisVoice | null> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const synth = window.speechSynthesis;

    const loadVoices = (): Promise<SpeechSynthesisVoice[]> =>
      new Promise((resolve) => {
        const current = synth.getVoices();
        if (current.length > 0) return resolve(current);
        const timer = window.setTimeout(() => resolve(synth.getVoices()), 500);
        synth.onvoiceschanged = () => {
          window.clearTimeout(timer);
          resolve(synth.getVoices());
        };
      });

    const voices = await loadVoices();
    const cfg = VOICE_PROFILE_CONFIG[this.profile];

    const safeLocal = voices.filter(
      (v) =>
        v.localService &&
        !BLOCKED_FEMALE_VOICE_PATTERNS.some((rx) => rx.test(`${v.name} ${v.voiceURI}`))
    );

    for (const pin of cfg.pinnedLocalMaleUris) {
      const exact = safeLocal.find(
        (v) =>
          v.voiceURI.toLowerCase().includes(pin.toLowerCase()) ||
          v.name.toLowerCase().includes(pin.toLowerCase())
      );
      if (exact) return exact;
    }

    const accentMatch = safeLocal.find((v) =>
      v.lang.toLowerCase().startsWith(cfg.lang.toLowerCase())
    );
    if (accentMatch) return accentMatch;

    return safeLocal.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
  }

  public async speakGentleman(
    rawText: string,
    options?: {
      isVeronica?: boolean;
      leadStem?: AlfredStemKey;
      speedMph?: number;
      callbacks?: VoicePlaybackCallbacks;
    }
  ): Promise<void> {
    const cleanText = ensureStewardStatement(rawText, true);
    if (!cleanText) return;

    const duckTarget: 0.2 | 0.05 = options?.isVeronica ? 0.05 : 0.2;
    await this.duckCabinAudio(duckTarget);

    if (options?.leadStem) {
      await this.playAlfredStem(options.leadStem, duckTarget, options.callbacks);
    }

    const cfg = VOICE_PROFILE_CONFIG[this.profile];
    const nativeBridge = getNativeSherpaBridge();

    if (nativeBridge) {
      try {
        options?.callbacks?.onStart?.();
        await nativeBridge.speakInt8Piper(cleanText, cfg.piperModelId, duckTarget);
        options?.callbacks?.onEnd?.();
      } finally {
        await this.restoreCabinAudio();
      }
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      await this.restoreCabinAudio();
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    const voice = await this.pickPinnedLocalMaleVoice();
    const sentences = cleanText
      .split(/(?<=[.!])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const drivingFast = (options?.speedMph ?? 0) > 35;
    const limit = drivingFast ? (options?.isVeronica ? 3 : 2) : sentences.length;

    options?.callbacks?.onStart?.();

    try {
      for (const sentence of sentences.slice(0, limit)) {
        await new Promise<void>((resolve) => {
          const utter = new SpeechSynthesisUtterance(sentence);
          if (voice) utter.voice = voice;
          utter.lang = cfg.lang;
          utter.rate = drivingFast ? 1.03 : 0.96;
          utter.pitch = this.profile === 'BRITISH_STEWARD' ? 0.88 : 0.90;
          utter.onstart = () => {
            let phase = 0;
            const pulse = () => {
              phase += 0.24;
              const env = 0.28 + Math.abs(Math.sin(phase)) * 0.45;
              options?.callbacks?.onAmplitude?.(env);
              for (const l of this.amplitudeListeners) l(env);
              this.amplitudeRafId = requestAnimationFrame(pulse);
            };
            this.stopAmplitudeMeter();
            this.amplitudeRafId = requestAnimationFrame(pulse);
          };
          utter.onend = () => {
            this.stopAmplitudeMeter(options?.callbacks?.onAmplitude);
            resolve();
          };
          utter.onerror = () => {
            this.stopAmplitudeMeter(options?.callbacks?.onAmplitude);
            resolve();
          };
          synth.speak(utter);
        });
      }
    } finally {
      options?.callbacks?.onEnd?.();
      await this.restoreCabinAudio();
    }
  }

  public stop(): void {
    const bridge = getNativeSherpaBridge();
    if (bridge) void bridge.stop();
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // stopped
      }
      this.activeSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.stopAmplitudeMeter();
    void this.restoreCabinAudio();
  }
}

export const sharedGentlemanVoice = new GentlemanVoiceServiceV61();

export function speak(text: string): Promise<void> {
  return sharedGentlemanVoice.speakGentleman(text);
}

export function stopSpeaking(): void {
  sharedGentlemanVoice.stop();
}
