// palmFolioAudio.ts
// Zero-asset procedural audio + haptics + Morse utility engine for The Palm Folio

export const MORSE_TABLE: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
};

export const REVERSE_MORSE_TABLE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_TABLE).map(([char, code]) => [code, char])
);

export const MORSE_FAMILIES = [
  { id: 'single', label: '1-Unit Roots', letters: ['E', 'T'] },
  { id: 'pairs', label: '2-Unit Pairs', letters: ['I', 'A', 'N', 'M'] },
  { id: 'triples', label: '3-Unit Triads', letters: ['S', 'U', 'R', 'W', 'D', 'K', 'G', 'O'] },
  { id: 'quads', label: '4-Unit Seals', letters: ['H', 'V', 'F', 'L', 'P', 'J', 'B', 'X', 'C', 'Y', 'Z', 'Q'] },
];

class PalmFolioAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private keyOsc: OscillatorNode | null = null;
  private keyGain: GainNode | null = null;

  private staticSource: AudioBufferSourceNode | null = null;
  private staticGain: GainNode | null = null;
  private staticFilter: BiquadFilterNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopLiveTone();
      this.stopRadioStatic();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public vibrate(pattern: number | number[]) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  public playMorsePulse(unitMs = 110, isDah = false, freq = 640) {
    const durationMs = isDah ? unitMs * 3 : unitMs;
    this.vibrate(isDah ? 42 : 16);
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const dur = durationMs / 1000;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.008);
    gain.gain.setValueAtTime(0.18, Math.max(now + 0.009, now + dur - 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + dur + 0.015);
  }

  public startLiveTone(freq = 640) {
    this.vibrate(14);
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopLiveTone();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.01);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);

    this.keyOsc = osc;
    this.keyGain = gain;
  }

  public stopLiveTone() {
    if (!this.ctx || !this.keyOsc || !this.keyGain) return;
    const now = this.ctx.currentTime;
    try {
      this.keyGain.gain.cancelScheduledValues(now);
      this.keyGain.gain.setValueAtTime(Math.max(this.keyGain.gain.value, 0.001), now);
      this.keyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
      this.keyOsc.stop(now + 0.02);
    } catch {
      // Already stopped
    }
    this.keyOsc = null;
    this.keyGain = null;
  }

  public playKnock() {
    this.vibrate(22);
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.07);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playClick(pitch = 420) {
    this.vibrate(10);
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.6, now + 0.03);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playUnlockChime() {
    this.vibrate([24, 40, 48]);
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public startRadioStatic() {
    if (this.muted || this.staticSource) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, ctx.currentTime);
    filter.Q.setValueAtTime(0.9, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, ctx.currentTime);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.staticSource = source;
    this.staticFilter = filter;
    this.staticGain = gain;
  }

  public updateRadioClarity(clarity: number) {
    if (!this.ctx || !this.staticGain || !this.staticFilter) return;
    const clamped = Math.max(0, Math.min(1, clarity));
    const staticVol = 0.06 * (1 - clamped * 0.88);
    this.staticGain.gain.setTargetAtTime(staticVol, this.ctx.currentTime, 0.04);
    this.staticFilter.frequency.setTargetAtTime(900 + clamped * 900, this.ctx.currentTime, 0.05);
  }

  public stopRadioStatic() {
    if (this.staticSource) {
      try {
        this.staticSource.stop();
        this.staticSource.disconnect();
      } catch {
        // Ignore
      }
    }
    this.staticSource = null;
    this.staticFilter = null;
    this.staticGain = null;
  }

  public stopAll() {
    this.stopLiveTone();
    this.stopRadioStatic();
  }
}

export const folioAudio = new PalmFolioAudioEngine();

export interface MorseStep {
  type: 'dit' | 'dah' | 'gap';
  durationMs: number;
  letterIdx: number;
  char: string;
}

export function buildMorseSequence(text: string, unitMs = 115): MorseStep[] {
  const steps: MorseStep[] = [];
  const upper = text.toUpperCase();

  for (let i = 0; i < upper.length; i++) {
    const ch = upper[i];
    if (ch === ' ') {
      steps.push({ type: 'gap', durationMs: unitMs * 5, letterIdx: i, char: ' ' });
      continue;
    }
    const code = MORSE_TABLE[ch];
    if (!code) continue;

    for (let j = 0; j < code.length; j++) {
      const sym = code[j];
      steps.push({
        type: sym === '-' ? 'dah' : 'dit',
        durationMs: sym === '-' ? unitMs * 3 : unitMs,
        letterIdx: i,
        char: ch,
      });
      if (j < code.length - 1) {
        steps.push({ type: 'gap', durationMs: unitMs, letterIdx: i, char: ch });
      }
    }
    steps.push({ type: 'gap', durationMs: unitMs * 3, letterIdx: i, char: ch });
  }

  return steps;
}