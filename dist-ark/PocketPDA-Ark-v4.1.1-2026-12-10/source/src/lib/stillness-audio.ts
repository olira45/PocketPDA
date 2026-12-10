export type BreathPhase = 'inhale' | 'inhale2' | 'hold' | 'exhale' | 'rest';

export interface StillnessSoundscapeConfig {
  rain: number;       // 0..1
  waterfall: number;  // 0..1
  wind: number;       // 0..1
  drone: number;      // 0..1
  binauralHz: 0 | 6 | 10 | 40;
  masterVolume: number; // 0..1
}

export const DEFAULT_SOUNDSCAPE: StillnessSoundscapeConfig = {
  rain: 0,
  waterfall: 0,
  wind: 0,
  drone: 0,
  binauralHz: 0,
  masterVolume: 0.45,
};

export type WakeLockMode = 'wakelock' | 'audio-keepalive' | 'unsupported';

let sharedCtx: AudioContext | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;
let keepAliveOsc: OscillatorNode | null = null;
let keepAliveGain: GainNode | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockStillnessAudio(): void {
  getAudioCtx();
}

export function playSingingBowl(kind: 'start' | 'mid' | 'end', volume = 0.5): void {
  const ctx = getAudioCtx();
  if (!ctx || volume <= 0.01) return;
  const now = ctx.currentTime;

  const playHit = (offset: number, baseFreq: number, dur: number, amp: number) => {
    const partials = [
      { mult: 1, gain: 0.65 },
      { mult: 2.0, gain: 0.28 },
      { mult: 2.756, gain: 0.14 },
      { mult: 4.08, gain: 0.06 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.mult, now + offset);
      g.gain.setValueAtTime(0.00001, now + offset);
      g.gain.linearRampToValueAtTime(Math.max(0.001, volume * amp * p.gain), now + offset + 0.045);
      g.gain.exponentialRampToValueAtTime(0.00015, now + offset + dur);
      g.gain.linearRampToValueAtTime(0.0, now + offset + dur + 0.04);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.06);
    }
  };

  if (kind === 'start') {
    playHit(0, 220, 3.8, 0.35);
  } else if (kind === 'mid') {
    playHit(0, 293.66, 2.4, 0.22);
  } else {
    playHit(0, 220, 3.2, 0.32);
    playHit(1.1, 261.63, 3.8, 0.25);
  }
}

export function playBreathCueTone(phase: BreathPhase, volume = 0.28): void {
  const ctx = getAudioCtx();
  if (!ctx || volume <= 0.01) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';

  if (phase === 'inhale') {
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.32);
  } else if (phase === 'inhale2') {
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(392, now + 0.22);
  } else if (phase === 'hold') {
    osc.frequency.setValueAtTime(330, now);
  } else if (phase === 'exhale') {
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.42);
  } else {
    osc.frequency.setValueAtTime(210, now);
  }

  g.gain.setValueAtTime(0.00001, now);
  g.gain.linearRampToValueAtTime(Math.max(0.001, volume * 0.14), now + 0.055);
  g.gain.exponentialRampToValueAtTime(0.00015, now + 0.44);
  g.gain.linearRampToValueAtTime(0.0, now + 0.49);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.52);
}

export function triggerBreathHaptic(phase: BreathPhase): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (phase === 'inhale') navigator.vibrate([26, 40, 36]);
    else if (phase === 'inhale2') navigator.vibrate([24, 30, 24]);
    else if (phase === 'hold') navigator.vibrate([18]);
    else if (phase === 'exhale') navigator.vibrate([70]);
    else navigator.vibrate([14]);
  } catch {}
}

function createNoiseBuffer(ctx: AudioContext, kind: 'pink' | 'brown', seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buf = ctx.createBuffer(1, length, sampleRate);
  const data = buf.getChannelData(0);

  if (kind === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.2;
    }
  } else {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.055;
      b6 = white * 0.115926;
    }
  }
  return buf;
}

export class StillnessSoundscapeEngine {
  private running = false;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private waterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private binGain: GainNode | null = null;
  private binRightOsc: OscillatorNode | null = null;
  private sources: AudioNode[] = [];
  private stopTimer: number | null = null;

  start(cfg: StillnessSoundscapeConfig): void {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (this.running) {
      this.update(cfg);
      return;
    }
    this.running = true;

    const duck = ctx.createGain();
    duck.gain.setValueAtTime(1.0, ctx.currentTime);
    duck.connect(ctx.destination);
    this.duckGain = duck;

    const master = ctx.createGain();
    // Smooth 0.8s fade-in eliminates speaker click/pop on session start
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.0001, cfg.masterVolume), ctx.currentTime + 0.8);
    master.connect(duck);
    this.masterGain = master;

    // 1. Soft Rain (Band-filtered pink noise)
    const pinkBuf = createNoiseBuffer(ctx, 'pink', 4);
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = pinkBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.setValueAtTime(1750, ctx.currentTime);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(cfg.rain * 0.42, ctx.currentTime);
    rainSrc.connect(rainFilter);
    rainFilter.connect(rGain);
    rGain.connect(master);
    rainSrc.start();
    this.rainGain = rGain;
    this.sources.push(rainSrc);

    // 2. Deep Waterfall / Hum (Low-pass brown noise)
    const brownBuf = createNoiseBuffer(ctx, 'brown', 4);
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = brownBuf;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'lowpass';
    waterFilter.frequency.setValueAtTime(380, ctx.currentTime);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(cfg.waterfall * 0.48, ctx.currentTime);
    waterSrc.connect(waterFilter);
    waterFilter.connect(wGain);
    wGain.connect(master);
    waterSrc.start();
    this.waterGain = wGain;
    this.sources.push(waterSrc);

    // 3. Night Wind (LFO-modulated bandpass pink noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = pinkBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(420, ctx.currentTime);
    windFilter.Q.setValueAtTime(2.6, ctx.currentTime);
    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    windLfoGain.gain.setValueAtTime(190, ctx.currentTime);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    const wiGain = ctx.createGain();
    wiGain.gain.setValueAtTime(cfg.wind * 0.36, ctx.currentTime);
    windSrc.connect(windFilter);
    windFilter.connect(wiGain);
    wiGain.connect(master);
    windSrc.start();
    windLfo.start();
    this.windGain = wiGain;
    this.sources.push(windSrc, windLfo);

    // 4. Warm Singing Bowl Drone (110 Hz + 165 Hz fifth)
    const drone1 = ctx.createOscillator();
    const drone2 = ctx.createOscillator();
    drone1.type = 'sine';
    drone2.type = 'sine';
    drone1.frequency.setValueAtTime(110, ctx.currentTime);
    drone2.frequency.setValueAtTime(164.81, ctx.currentTime);
    const dGain = ctx.createGain();
    dGain.gain.setValueAtTime(cfg.drone * 0.11, ctx.currentTime);
    drone1.connect(dGain);
    drone2.connect(dGain);
    dGain.connect(master);
    drone1.start();
    drone2.start();
    this.droneGain = dGain;
    this.sources.push(drone1, drone2);

    // 5. Optional Stereo Binaural Beat (Headphones required)
    const leftOsc = ctx.createOscillator();
    const rightOsc = ctx.createOscillator();
    leftOsc.type = 'sine';
    rightOsc.type = 'sine';
    leftOsc.frequency.setValueAtTime(200, ctx.currentTime);
    rightOsc.frequency.setValueAtTime(200 + (cfg.binauralHz || 10), ctx.currentTime);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(cfg.binauralHz > 0 ? 0.065 : 0, ctx.currentTime);

    if (typeof ctx.createStereoPanner === 'function') {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.setValueAtTime(-1, ctx.currentTime);
      panR.pan.setValueAtTime(1, ctx.currentTime);
      leftOsc.connect(panL);
      rightOsc.connect(panR);
      panL.connect(bGain);
      panR.connect(bGain);
    } else {
      leftOsc.connect(bGain);
      rightOsc.connect(bGain);
    }
    bGain.connect(master);
    leftOsc.start();
    rightOsc.start();
    this.binGain = bGain;
    this.binRightOsc = rightOsc;
    this.sources.push(leftOsc, rightOsc);
  }

  update(cfg: StillnessSoundscapeConfig): void {
    const ctx = getAudioCtx();
    if (!ctx || !this.running) return;
    const t = ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(Math.max(0.0001, cfg.masterVolume), t, 0.15);
    this.rainGain?.gain.setTargetAtTime(cfg.rain * 0.42, t, 0.15);
    this.waterGain?.gain.setTargetAtTime(cfg.waterfall * 0.48, t, 0.15);
    this.windGain?.gain.setTargetAtTime(cfg.wind * 0.36, t, 0.15);
    this.droneGain?.gain.setTargetAtTime(cfg.drone * 0.11, t, 0.15);
    if (this.binGain && this.binRightOsc) {
      this.binGain.gain.setTargetAtTime(cfg.binauralHz > 0 ? 0.065 : 0, t, 0.15);
      if (cfg.binauralHz > 0) {
        this.binRightOsc.frequency.setTargetAtTime(200 + cfg.binauralHz, t, 0.15);
      }
    }
  }

  setVoiceDucking(ducked: boolean): void {
    const ctx = getAudioCtx();
    if (!ctx || !this.running || !this.duckGain) return;
    const t = ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(t);
    this.duckGain.gain.setTargetAtTime(ducked ? 0.28 : 1.0, t, ducked ? 0.14 : 0.32);
  }

  fadeOutAndStop(fadeMs = 3000): void {
    if (!this.running || !this.masterGain) {
      this.stop();
      return;
    }
    const ctx = getAudioCtx();
    if (ctx) {
      this.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, Math.max(0.2, fadeMs / 3500));
    }
    if (this.stopTimer) window.clearTimeout(this.stopTimer);
    this.stopTimer = window.setTimeout(() => this.stop(), fadeMs);
  }

  stop(): void {
    if (this.stopTimer) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    for (const node of this.sources) {
      try {
        (node as AudioScheduledSourceNode).stop?.();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    try {
      this.masterGain?.disconnect();
      this.duckGain?.disconnect();
    } catch {}
    this.sources = [];
    this.masterGain = null;
    this.duckGain = null;
    this.rainGain = null;
    this.waterGain = null;
    this.windGain = null;
    this.droneGain = null;
    this.binGain = null;
    this.binRightOsc = null;
    this.running = false;
  }
}

function startAudioKeepAlive(): boolean {
  const ctx = getAudioCtx();
  if (!ctx) return false;
  if (keepAliveOsc) return true;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(20, ctx.currentTime);
    // Inaudible ultra-low heartbeat keeps Android WebView audio/timer loops alive
    g.gain.setValueAtTime(0.00012, ctx.currentTime);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    keepAliveOsc = osc;
    keepAliveGain = g;
    return true;
  } catch {
    return false;
  }
}

function stopAudioKeepAlive(): void {
  try { keepAliveOsc?.stop(); } catch {}
  try { keepAliveOsc?.disconnect(); } catch {}
  try { keepAliveGain?.disconnect(); } catch {}
  keepAliveOsc = null;
  keepAliveGain = null;
}

export async function acquireStillnessWakeLockWithMode(): Promise<WakeLockMode> {
  if (typeof navigator !== 'undefined' && 'wakeLock' in navigator && navigator.wakeLock) {
    try {
      if (wakeLockSentinel && !wakeLockSentinel.released) return 'wakelock';
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      stopAudioKeepAlive();
      return 'wakelock';
    } catch {
      // Android WebView APK often rejects Wake Lock; fall through to safe audio keep-awake
    }
  }
  return startAudioKeepAlive() ? 'audio-keepalive' : 'unsupported';
}

export async function acquireStillnessWakeLock(): Promise<boolean> {
  const mode = await acquireStillnessWakeLockWithMode();
  return mode !== 'unsupported';
}

export async function releaseStillnessWakeLock(): Promise<void> {
  stopAudioKeepAlive();
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch {}
  wakeLockSentinel = null;
}
