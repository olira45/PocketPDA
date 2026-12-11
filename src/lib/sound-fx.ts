import type { OSModality } from './tinpet-os';
// Offline Web Audio Synthesizer — Tiered Adult (Subtle) vs. Kid Mode (Expressive) + Procedural Ambient Loops

export type SoundCue =
  | 'tap'
  | 'save'
  | 'page'
  | 'chime'
  | 'cheer'
  | 'score'
  | 'boing'
  | 'powerup'
  | 'combo'
  | 'stamp';

export type AmbientScene = 'none' | 'meadow' | 'ocean' | 'night' | 'campfire' | 'harp';

const SOUND_PREFS_KEY = 'pocket-pda-sound-fx-v1';

let sharedCtx: AudioContext | null = null;
let activeAmbientStop: (() => void) | null = null;
let activeAmbientScene: AmbientScene = 'none';
let activeSoundModality: OSModality = 'POCKET_PDA';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isSoundFxEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_PREFS_KEY);
    if (raw === 'off') return false;
  } catch {}
  return true;
}

export function setSoundFxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREFS_KEY, enabled ? 'on' : 'off');
  } catch {}
  if (!enabled) stopAmbientSoundscape();
}

export function setSoundFxModality(modality: OSModality): void {
  activeSoundModality = modality;
  if (modality === 'CAR_DESK') {
    stopAmbientSoundscape();
    if (sharedCtx && sharedCtx.state === 'running') {
      void sharedCtx.suspend().catch(() => {});
    }
  } else if (sharedCtx && sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
}

export function isSoundFxSilencedByModality(): boolean {
  return activeSoundModality === 'CAR_DESK';
}

export function stopAmbientSoundscape(): void {
  if (activeAmbientStop) {
    try {
      activeAmbientStop();
    } catch {}
    activeAmbientStop = null;
  }
  activeAmbientScene = 'none';
}

/**
 * Continuous, low-volume procedural Web Audio ambient bed for Vooks-style storybooks
 * and bedtime wind-down mode (zero external MP3 bloat).
 */
export function startAmbientSoundscape(scene: AmbientScene): void {
  if (scene === activeAmbientScene) return;
  stopAmbientSoundscape();
  if (scene === 'none' || !isSoundFxEnabled() || activeSoundModality === 'CAR_DESK') return;
  const ctx = getCtx();
  if (!ctx) return;

  activeAmbientScene = scene;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 1.2);
  master.connect(ctx.destination);

  let intervalId: number | null = null;
  let noiseSrc: AudioBufferSourceNode | null = null;

  try {
    if (scene === 'ocean' || scene === 'meadow' || scene === 'campfire') {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        ch[i] = scene === 'campfire' ? (Math.random() > 0.996 ? white * 0.9 : last * 1.4) : last * 2.2;
      }
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = buf;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = scene === 'ocean' ? 'lowpass' : 'bandpass';
      filter.frequency.setValueAtTime(scene === 'ocean' ? 360 : scene === 'meadow' ? 680 : 950, ctx.currentTime);
      noiseSrc.connect(filter).connect(master);
      noiseSrc.start();
    }

    if (scene === 'harp' || scene === 'night' || scene === 'meadow') {
      const notes = scene === 'harp' ? [261.63, 329.63, 392.0, 523.25, 659.25] : [392.0, 440.0, 523.25, 659.25];
      let step = 0;
      intervalId = window.setInterval(() => {
        if (!sharedCtx || activeAmbientScene !== scene) return;
        const now = sharedCtx.currentTime;
        const osc = sharedCtx.createOscillator();
        const g = sharedCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[step % notes.length], now);
        step += 1;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.024, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 2.2);
        osc.connect(g).connect(master);
        osc.start(now);
        osc.stop(now + 2.3);
      }, scene === 'harp' ? 1400 : 2800);
    }
  } catch {}

  activeAmbientStop = () => {
    if (intervalId !== null) window.clearInterval(intervalId);
    try {
      noiseSrc?.stop();
    } catch {}
    try {
      master.disconnect();
    } catch {}
  };
}

/**
 * Plays a lightweight, zero-asset Web Audio cue with subtle pitch/gain jitter
 * on repeated cues to prevent listener fatigue.
 */
export function playAppSound(cue: SoundCue, options?: { kidMode?: boolean; combo?: number }): void {
  if (!isSoundFxEnabled() || activeSoundModality === 'CAR_DESK') return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const isKid = Boolean(options?.kidMode);
  const jitter = 0.96 + Math.random() * 0.08;

  try {
    if (cue === 'tap' || cue === 'stamp') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = cue === 'stamp' ? 'sine' : isKid ? 'triangle' : 'sine';
      const baseFreq = cue === 'stamp' ? 540 : isKid ? 620 : 440;
      osc.frequency.setValueAtTime(baseFreq * jitter, now);
      osc.frequency.exponentialRampToValueAtTime((cue === 'stamp' ? 880 : isKid ? 880 : 320) * jitter, now + 0.055);
      gain.gain.setValueAtTime(isKid ? 0.13 : 0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } else if (cue === 'save' || cue === 'chime') {
      const freqs = cue === 'save' ? [523.25, 659.25] : [587.33, 880];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * jitter, now + i * 0.07);
        gain.gain.setValueAtTime(isKid ? 0.14 : 0.065, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.24);
      });
    } else if (cue === 'page') {
      const bufferSize = Math.floor(ctx.sampleRate * 0.09);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 * jitter, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    } else if (cue === 'score' || cue === 'combo' || cue === 'powerup') {
      const stepBoost = Math.min(8, Math.max(0, (options?.combo ?? 1) - 1)) * 45;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = cue === 'powerup' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime((480 + stepBoost) * jitter, now);
      osc.frequency.exponentialRampToValueAtTime((980 + stepBoost * 1.4) * jitter, now + 0.15);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (cue === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.18);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (cue === 'cheer') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.065);
        gain.gain.setValueAtTime(0.16, now + idx * 0.065);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.065);
        osc.stop(now + idx * 0.065 + 0.36);
      });
      const crowdLen = Math.floor(ctx.sampleRate * 0.65);
      const crowdBuf = ctx.createBuffer(1, crowdLen, ctx.sampleRate);
      const ch = crowdBuf.getChannelData(0);
      for (let i = 0; i < crowdLen; i++) {
        const env = Math.sin((i / crowdLen) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env * 0.32;
      }
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = crowdBuf;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1100, now);
      const crowdGain = ctx.createGain();
      crowdGain.gain.setValueAtTime(0.15, now);
      crowdGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      crowdSrc.connect(bandpass).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start(now + 0.04);
    }
  } catch {}
}
