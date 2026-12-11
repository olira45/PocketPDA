// Offline Web Audio Synthesizer — Tiered Adult (Subtle) vs. Kid Mode (Expressive) Sound FX

export type SoundCue =
  | 'tap'
  | 'save'
  | 'page'
  | 'chime'
  | 'cheer'
  | 'score'
  | 'boing';

const SOUND_PREFS_KEY = 'pocket-pda-sound-fx-v1';

let sharedCtx: AudioContext | null = null;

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
}

/**
 * Plays a lightweight, zero-asset Web Audio cue.
 * - Adult cues ('tap', 'save', 'page', 'chime') are ultra-subtle & refined.
 * - Kid cues ('cheer', 'score', 'boing') are bright & celebratory.
 */
export function playAppSound(cue: SoundCue, options?: { kidMode?: boolean }): void {
  if (!isSoundFxEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const isKid = Boolean(options?.kidMode);

  try {
    if (cue === 'tap') {
      // Subtle tactile click (louder/brighter in Kid Mode, whisper-soft in Adult Mode)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isKid ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(isKid ? 620 : 440, now);
      osc.frequency.exponentialRampToValueAtTime(isKid ? 880 : 320, now + 0.045);
      gain.gain.setValueAtTime(isKid ? 0.14 : 0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } else if (cue === 'save' || cue === 'chime') {
      // Warm two-note harmonic confirmation
      const freqs = cue === 'save' ? [523.25, 659.25] : [587.33, 880];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + i * 0.07);
        gain.gain.setValueAtTime(isKid ? 0.15 : 0.065, now + i * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.07);
        osc.stop(now + i * 0.07 + 0.24);
      });
    } else if (cue === 'page') {
      // Soft filtered noise page-turn swish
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
      filter.frequency.setValueAtTime(1400, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    } else if (cue === 'score') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.14);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (cue === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.18);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (cue === 'cheer') {
      // Multi-voice brass fanfare + warm stadium crowd applause burst
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
        gain.gain.setValueAtTime(0.18, now + idx * 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.34);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.36);
      });
      // Crowd applause shimmer
      const crowdLen = Math.floor(ctx.sampleRate * 0.65);
      const crowdBuf = ctx.createBuffer(1, crowdLen, ctx.sampleRate);
      const ch = crowdBuf.getChannelData(0);
      for (let i = 0; i < crowdLen; i++) {
        const env = Math.sin((i / crowdLen) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env * 0.35;
      }
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = crowdBuf;
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(1100, now);
      const crowdGain = ctx.createGain();
      crowdGain.gain.setValueAtTime(0.16, now);
      crowdGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      crowdSrc.connect(bandpass).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start(now + 0.05);
    }
  } catch {}
}
