import type { ControlProfile } from './app-registry';
import type { OSModality } from './tinpet-os';

// ============================================================================
// 1. PURE STICK & DECAGON CONTROL MATH (NODE-SAFE FOR AUTOMATED TESTS)
// ============================================================================
export type EightWayDir = 'NONE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'N' | 'NE';

export interface StickSample {
  readonly dx: number;
  readonly dy: number;
  readonly magnitude: number;
  readonly eightWay: EightWayDir;
  readonly decagonWeights: readonly number[]; // 10 values in [0..1]
  readonly isometricQuad: 'NE' | 'SE' | 'SW' | 'NW' | 'NONE';
}

const DEADZONE = 0.15;

export function rescaleDeadzone(
  rawX: number,
  rawY: number,
  deadzone = DEADZONE,
): { dx: number; dy: number; magnitude: number } {
  const r = Math.hypot(rawX, rawY);
  if (r <= deadzone || r === 0) return { dx: 0, dy: 0, magnitude: 0 };
  const clampedR = Math.min(1, r);
  const scaledMag = (clampedR - deadzone) / (1 - deadzone);
  const ux = rawX / r;
  const uy = rawY / r;
  return { dx: ux * scaledMag, dy: uy * scaledMag, magnitude: scaledMag };
}

/** Smooth cosine weighting across 10 decagon faces (36 deg each) eliminates seam flicker on straight Up/Down. */
export function computeDecagonSectorWeights(dx: number, dy: number): number[] {
  const mag = Math.hypot(dx, dy);
  if (mag < 0.01) return new Array<number>(10).fill(0);
  const ux = dx / mag;
  const uy = dy / mag;
  const weights: number[] = [];
  for (let i = 0; i < 10; i += 1) {
    const theta = (i * Math.PI * 2) / 10;
    const dot = ux * Math.cos(theta) + uy * Math.sin(theta);
    weights.push(dot > 0.65 ? Math.min(1, ((dot - 0.65) / 0.35) * mag) : 0);
  }
  return weights;
}

const DIRS: readonly EightWayDir[] = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];

export function resolveEightWayWithHysteresis(
  dx: number,
  dy: number,
  prevDir: EightWayDir,
): EightWayDir {
  if (Math.hypot(dx, dy) < 0.05) return 'NONE';
  let angle = Math.atan2(dy, dx);
  if (angle < 0) angle += Math.PI * 2;
  const sectorFloat = (angle / (Math.PI * 2)) * 8;
  const candidateIdx = Math.round(sectorFloat) % 8;
  if (prevDir !== 'NONE') {
    const prevIdx = DIRS.indexOf(prevDir);
    if (prevIdx !== -1) {
      let diff = Math.abs(sectorFloat - prevIdx);
      if (diff > 4) diff = 8 - diff;
      // 5-degree hysteresis prevents boundary chatter near 22.5-degree seams
      if (diff < 0.61) return prevDir;
    }
  }
  return DIRS[candidateIdx];
}

export function sampleControlProfile(
  rawX: number,
  rawY: number,
  profile: ControlProfile,
  prevDir: EightWayDir = 'NONE',
): StickSample {
  const { dx, dy, magnitude } = rescaleDeadzone(rawX, rawY);
  const decagonWeights = computeDecagonSectorWeights(dx, dy);
  let eightWay = resolveEightWayWithHysteresis(dx, dy, prevDir);
  if (profile === 'CARDINAL_4WAY_DOMINANT' && eightWay !== 'NONE') {
    eightWay = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'E' : 'W') : (dy >= 0 ? 'S' : 'N');
  }
  let isometricQuad: StickSample['isometricQuad'] = 'NONE';
  if (magnitude > 0.1) {
    if (dx >= 0 && dy < 0) isometricQuad = 'NE';
    else if (dx >= 0 && dy >= 0) isometricQuad = 'SE';
    else if (dx < 0 && dy >= 0) isometricQuad = 'SW';
    else isometricQuad = 'NW';
  }
  return { dx, dy, magnitude, eightWay, decagonWeights, isometricQuad };
}

// ============================================================================
// 2. ZERO-GC 512-SLOT PARTICLE POOL (STRUCT-OF-ARRAYS)
// ============================================================================
export const PARTICLE_POOL_SIZE = 512;

export class ParticlePool64 {
  public readonly x = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly y = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly vx = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly vy = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly life = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly maxLife = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly hue = new Float32Array(PARTICLE_POOL_SIZE);
  public readonly size = new Float32Array(PARTICLE_POOL_SIZE);
  public activeCount = 0;
  private cursor = 0;

  public emit(x: number, y: number, vx: number, vy: number, lifeSec: number, hue: number, size = 2.5): void {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % PARTICLE_POOL_SIZE;
    this.x[idx] = x;
    this.y[idx] = y;
    this.vx[idx] = vx;
    this.vy[idx] = vy;
    this.life[idx] = lifeSec;
    this.maxLife[idx] = lifeSec;
    this.hue[idx] = hue;
    this.size[idx] = size;
  }

  public burst(x: number, y: number, count: number, hue: number, speed = 110): void {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.emit(x, y, Math.cos(a) * spd, Math.sin(a) * spd, 0.25 + Math.random() * 0.35, hue, 2 + Math.random() * 2.5);
    }
  }

  public step(dt: number): number {
    let alive = 0;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] > 0) {
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        alive += 1;
      }
    }
    this.activeCount = alive;
    return alive;
  }

  public render(ctx: CanvasRenderingContext2D, bloomCtx?: CanvasRenderingContext2D | null, scaleX = 1, scaleY = 1): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i += 1) {
      if (this.life[i] <= 0) continue;
      const alpha = Math.max(0, Math.min(1, this.life[i] / Math.max(0.01, this.maxLife[i])));
      const color = `hsla(${this.hue[i]}, 95%, 65%, ${alpha.toFixed(2)})`;
      ctx.fillStyle = color;
      const sz = this.size[i];
      ctx.fillRect(this.x[i] - sz * 0.5, this.y[i] - sz * 0.5, sz, sz);
      if (bloomCtx) {
        bloomCtx.fillStyle = color;
        bloomCtx.fillRect(this.x[i] * scaleX - sz * 0.5, this.y[i] * scaleY - sz * 0.5, sz * 1.4, sz * 1.4);
      }
    }
  }
}

// ============================================================================
// 3. 4-CHANNEL POLYPHONIC WEB AUDIO BUS (TIA/POKEY + PARLOR + CONSERVATORY)
// ============================================================================
export type AudioBank = 'TIA_POKEY' | 'PARLOR_ACOUSTIC' | 'CONSERVATORY_PURE';

export class PolyAudioBus64 {
  private ctx: AudioContext | null = null;
  private inputBus: AudioNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private activeVoices = 0;
  private modality: OSModality = 'POCKET_PDA';

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      const comp = this.ctx.createDynamicsCompressor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.modality === 'CAR_DESK' ? 0 : 0.7;
      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.inputBus = comp;
      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended' && this.modality !== 'CAR_DESK') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setModality(modality: OSModality): void {
    this.modality = modality;
    if (!this.ctx || !this.masterGain) return;
    if (modality === 'CAR_DESK') {
      this.masterGain.gain.value = 0;
      this.ctx.suspend().catch(() => {});
    } else {
      this.masterGain.gain.value = 0.7;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  }

  public playTone(freqHz: number, durSec: number, type: OscillatorType, bank: AudioBank): void {
    if (!this.ctx || !this.inputBus || this.modality === 'CAR_DESK') return;
    if (this.activeVoices >= 4) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const jitter = bank === 'CONSERVATORY_PURE' ? 1 : 0.96 + Math.random() * 0.08;
    osc.type = type;
    osc.frequency.setValueAtTime(freqHz * jitter, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(bank === 'PARLOR_ACOUSTIC' ? 0.06 : 0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.connect(gain);
    gain.connect(this.inputBus);
    this.activeVoices += 1;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    osc.start(now);
    osc.stop(now + durSec + 0.015);
  }

  public playNoiseBurst(durSec: number, cutoffHz = 900): void {
    if (!this.ctx || !this.inputBus || !this.noiseBuffer || this.modality === 'CAR_DESK') return;
    if (this.activeVoices >= 4) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.inputBus);
    this.activeVoices += 1;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    src.start(now);
    src.stop(now + durSec + 0.015);
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}

// Shared singleton bus so Arcade & Parlor obey the exact same 4-channel ceiling & CAR_DESK mute
export const sharedAudioBus64 = new PolyAudioBus64();

// ============================================================================
// 4. PRE-BAKED TEXTURES, 1/4-RES BLOOM & 0% CPU IDLE GOVERNOR
// ============================================================================
export interface EngineSurface64 {
  readonly mainCanvas: HTMLCanvasElement;
  readonly bloomCanvas: HTMLCanvasElement;
  readonly crtOverlay: HTMLCanvasElement;
  readonly mahoganyPattern: CanvasPattern | null;
  readonly particles: ParticlePool64;
  readonly audio: PolyAudioBus64;
  startLoop(stepFn: (dt: number) => boolean): void;
  invalidate(): void;
  dispose(): void;
}

export function createEngineSurface64(
  mainCanvas: HTMLCanvasElement,
  logicalW: number,
  logicalH: number,
  mode: 'ARCADE' | 'PARLOR',
): EngineSurface64 {
  const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const dpr = mode === 'ARCADE' ? Math.min(rawDpr, 2) : Math.min(rawDpr, 3);
  mainCanvas.width = Math.round(logicalW * dpr);
  mainCanvas.height = Math.round(logicalH * dpr);

  const bloomCanvas = document.createElement('canvas');
  bloomCanvas.width = Math.max(120, Math.round(logicalW / 4));
  bloomCanvas.height = Math.max(90, Math.round(logicalH / 4));

  const crtOverlay = document.createElement('canvas');
  crtOverlay.width = logicalW;
  crtOverlay.height = logicalH;
  const crtCtx = crtOverlay.getContext('2d');
  if (crtCtx) {
    crtCtx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < logicalH; y += 3) crtCtx.fillRect(0, y, logicalW, 1);
  }

  const woodTile = document.createElement('canvas');
  woodTile.width = 64;
  woodTile.height = 64;
  const wCtx = woodTile.getContext('2d');
  if (wCtx) {
    wCtx.fillStyle = '#3b2114';
    wCtx.fillRect(0, 0, 64, 64);
    wCtx.fillStyle = 'rgba(255, 200, 150, 0.04)';
    for (let y = 0; y < 64; y += 4) wCtx.fillRect(0, y, 64, 1);
  }

  const mainCtx = mainCanvas.getContext('2d');
  const mahoganyPattern = mainCtx ? mainCtx.createPattern(woodTile, 'repeat') : null;
  const particles = new ParticlePool64();
  const audio = sharedAudioBus64;

  let rafId = 0;
  let lastTs = 0;
  let activeStepFn: ((dt: number) => boolean) | null = null;

  const tick = (ts: number) => {
    rafId = 0;
    if (typeof document !== 'undefined' && document.hidden) return;
    const rawDt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
    lastTs = ts;
    const clampedDt = Math.min(rawDt, 0.05);
    const keepRunning = activeStepFn ? activeStepFn(clampedDt) : false;
    if (keepRunning) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const onVisChange = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && activeStepFn && !rafId) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisChange);
  }

  return {
    mainCanvas,
    bloomCanvas,
    crtOverlay,
    mahoganyPattern,
    particles,
    audio,
    startLoop(stepFn) {
      activeStepFn = stepFn;
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    },
    invalidate() {
      if (activeStepFn && !rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      activeStepFn = null;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisChange);
      }
    },
  };
}
