/**
 * ============================================================================
 * FRAME PACING, HERTZ (60/90/120Hz) & ANTI-LAG ENGINE — MARK VI ("COLOSSAL")
 * Target: src/lib/perf-monitor.ts
 * - 30-frame median rAF refresh-rate probe (discarding first 5 warmup frames)
 * - 3-window rolling FPS hysteresis latch (steps DPR 2.0x -> 1.0x + low FX)
 * - FixedTimestepLoop (1000/60 ms accumulator, 100ms clamp, strict teardown)
 * - Async network ping separated from 0ms offline-first local execution
 * ============================================================================
 */
import { useEffect, useState } from 'react';

export type HzTier = 30 | 60 | 90 | 120;
export type FxQuality = 'high' | 'low';

export interface PerfSnapshot {
  readonly hzTier: HzTier;
  readonly measuredHz: number;
  readonly currentFps: number;
  readonly fxQuality: FxQuality;
  readonly canvasDprCap: number;
  readonly steppedDown: boolean;
  readonly localLatencyMs: 0;
  readonly networkPingMs: number | null;
  readonly isOffline: boolean;
}

const HZ_BUCKETS: readonly HzTier[] = [30, 60, 90, 120];
const LOW_FPS_WINDOWS_TO_LATCH = 3;
const WINDOW_MS = 2000;

let snapshot: PerfSnapshot = {
  hzTier: 60,
  measuredHz: 60,
  currentFps: 60,
  fxQuality: 'high',
  canvasDprCap: 2.0,
  steppedDown: false,
  localLatencyMs: 0,
  networkPingMs: null,
  isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
};

const perfListeners = new Set<(snap: PerfSnapshot) => void>();
let lastPerfAttrs: Record<string, string> = {};

function snapToHzBucket(hz: number): HzTier {
  let best: HzTier = 60;
  let bestDiff = Infinity;
  for (const bucket of HZ_BUCKETS) {
    const diff = Math.abs(hz - bucket);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = bucket;
    }
  }
  return best;
}

function applyPerfDomAttrs(next: PerfSnapshot): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const attrs: Record<string, string> = {
    hzTier: String(next.hzTier),
    fxQuality: next.fxQuality,
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (lastPerfAttrs[k] !== v) {
      root.dataset[k] = v;
      lastPerfAttrs[k] = v;
    }
  }
}

function emit(patch: Partial<PerfSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  applyPerfDomAttrs(snapshot);
  perfListeners.forEach((fn) => fn(snapshot));
}

export function getPerfSnapshot(): PerfSnapshot {
  return snapshot;
}

export function subscribePerfSnapshot(listener: (snap: PerfSnapshot) => void): () => void {
  perfListeners.add(listener);
  return () => {
    perfListeners.delete(listener);
  };
}

export async function measureNetworkPing(url = '/version.json'): Promise<number | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emit({ isOffline: true, networkPingMs: null });
    return null;
  }
  const start = performance.now();
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    await fetch(`${url}?t=${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    const ms = Math.max(1, Math.round(performance.now() - start));
    emit({ isOffline: false, networkPingMs: ms });
    return ms;
  } catch {
    emit({
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : true,
      networkPingMs: null,
    });
    return null;
  }
}

export function initPerfMonitor(): () => void {
  if (typeof window === 'undefined') return () => {};
  applyPerfDomAttrs(snapshot);

  let destroyed = false;
  let rafId: number | null = null;

  // Phase A: 30-frame median probe (discard first 5 warmup frames)
  const warmupFrames = 5;
  const probeSamples = 30;
  let frameCount = 0;
  let lastTs = 0;
  const deltas: number[] = [];

  // Phase B: Rolling 2s FPS window with 3-window stepdown latch
  let windowStart = 0;
  let windowFrames = 0;
  let consecutiveLowWindows = 0;
  let probed = false;

  const tick = (ts: number) => {
    if (destroyed) return;
    if (lastTs > 0) {
      const dt = ts - lastTs;
      if (!probed) {
        frameCount += 1;
        if (frameCount > warmupFrames && dt > 2 && dt < 100) {
          deltas.push(dt);
        }
        if (deltas.length >= probeSamples) {
          const sorted = [...deltas].sort((a, b) => a - b);
          const medianDt = sorted[Math.floor(sorted.length / 2)] ?? 16.67;
          const measuredHz = Math.round(1000 / medianDt);
          const hzTier = snapToHzBucket(measuredHz);
          probed = true;
          windowStart = ts;
          windowFrames = 0;
          emit({ hzTier, measuredHz, currentFps: hzTier });
        }
      } else {
        windowFrames += 1;
        const elapsed = ts - windowStart;
        if (elapsed >= WINDOW_MS) {
          const fps = Math.round((windowFrames * 1000) / elapsed);
          windowStart = ts;
          windowFrames = 0;

          const target = Math.min(snapshot.hzTier, 60);
          if (!snapshot.steppedDown && fps < target * 0.8) {
            consecutiveLowWindows += 1;
            if (consecutiveLowWindows >= LOW_FPS_WINDOWS_TO_LATCH) {
              emit({
                currentFps: fps,
                fxQuality: 'low',
                canvasDprCap: 1.0,
                steppedDown: true,
              });
            } else {
              emit({ currentFps: fps });
            }
          } else {
            consecutiveLowWindows = 0;
            if (Math.abs(fps - snapshot.currentFps) >= 2) {
              emit({ currentFps: fps });
            }
          }
        }
      }
    }
    lastTs = ts;
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);

  const onNetChange = () => {
    emit({ isOffline: !navigator.onLine });
    if (navigator.onLine) {
      void measureNetworkPing();
    }
  };
  window.addEventListener('online', onNetChange);
  window.addEventListener('offline', onNetChange);

  // Initial background ping (non-blocking)
  void measureNetworkPing();

  return () => {
    destroyed = true;
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    window.removeEventListener('online', onNetChange);
    window.removeEventListener('offline', onNetChange);
  };
}

export function usePerfSnapshot(): PerfSnapshot {
  const [snap, setSnap] = useState<PerfSnapshot>(() => getPerfSnapshot());
  useEffect(() => {
    setSnap(getPerfSnapshot());
    return subscribePerfSnapshot(setSnap);
  }, []);
  return snap;
}

/**
 * Fixed-timestep physics loop (1000/60 ms step, clamped to 100ms) so 64-Bit
 * Atari games run identically across 60Hz, 90Hz, and 120Hz displays with
 * zero collision tunneling and guaranteed rAF cleanup on unmount.
 */
export class FixedTimestepLoop {
  private readonly stepMs: number;
  private readonly maxDeltaMs: number;
  private readonly onUpdate: (stepMs: number) => void;
  private readonly onRender: (alpha: number) => void;
  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private running = false;

  constructor(options: {
    readonly stepMs?: number;
    readonly maxDeltaMs?: number;
    readonly onUpdate: (stepMs: number) => void;
    readonly onRender: (alpha: number) => void;
  }) {
    this.stepMs = options.stepMs ?? 1000 / 60;
    this.maxDeltaMs = options.maxDeltaMs ?? 100;
    this.onUpdate = options.onUpdate;
    this.onRender = options.onRender;
  }

  public start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;

    const frame = (now: number) => {
      if (!this.running) return;
      const delta = Math.min(Math.max(0, now - this.lastTime), this.maxDeltaMs);
      this.lastTime = now;
      this.accumulator += delta;

      while (this.accumulator >= this.stepMs) {
        this.onUpdate(this.stepMs);
        this.accumulator -= this.stepMs;
      }

      this.onRender(this.accumulator / this.stepMs);
      this.rafId = window.requestAnimationFrame(frame);
    };

    this.rafId = window.requestAnimationFrame(frame);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
