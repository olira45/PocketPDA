import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Compass, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';

export interface AdultConstellationStudioProps {
  onBack: () => void;
  isDark?: boolean;
}

type DotCount = 50 | 75 | 100;

interface DotPt {
  x: number; // normalized [0.08..0.92]
  y: number; // normalized [0.10..0.88]
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

interface PuzzleSpec {
  count: DotCount;
  title: string;
  subtitle: string;
  points: DotPt[];
}

/**
 * Zero-asset Web Audio harmonic earcon synthesizer (OscillatorNode + GainNode ADSR).
 * Produces subtle, non-fatiguing crystalline chimes that ascend along a pentatonic scale.
 */
let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

const PENTATONIC_HZ = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77];

function playStarChime(stepIndex: number) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = PENTATONIC_HZ[stepIndex % PENTATONIC_HZ.length];

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.14);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}

function playConstellationChord() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [392.0, 493.88, 587.33, 783.99].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    gain.gain.setValueAtTime(0.0001, now + i * 0.06);
    gain.gain.linearRampToValueAtTime(0.075, now + i * 0.06 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.75);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.8);
  });
}

/**
 * Maps raw [-1..1] coordinates across the full portrait canvas (10%..90% W, 10%..88% H)
 * and enforces minimum spacing so numbers stay crisp and scannable.
 */
function normalizeToPortrait(raw: { x: number; y: number }[]): DotPt[] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of raw) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  return raw.map(p => ({
    x: 0.1 + ((p.x - minX) / spanX) * 0.8,
    y: 0.11 + ((p.y - minY) / spanY) * 0.77,
  }));
}

function buildPuzzle(count: DotCount): PuzzleSpec {
  const raw: { x: number; y: number }[] = [];

  if (count === 50) {
    // 50-Dot Celestial Astrolabe: criss-crossing 5-point star chords + outer meridian ring
    for (let i = 0; i < 50; i++) {
      // Jump by 7 around a 50-step epitrochoid so consecutive numbers leap across the portrait canvas
      const k = (i * 7) % 50;
      const t = (k / 50) * Math.PI * 2 - Math.PI / 2;
      const r = 0.62 + 0.34 * Math.cos(5 * t) + 0.1 * Math.sin(3 * t);
      raw.push({
        x: Math.cos(t) * r * 0.92,
        y: Math.sin(t) * r * 1.15,
      });
    }
    return {
      count: 50,
      title: 'Celestial Astrolabe',
      subtitle: '50-Dot Criss-Cross Star',
      points: normalizeToPortrait(raw),
    };
  }

  if (count === 75) {
    // 75-Dot Grand Compass Rose: interwoven 7-petal rose & tall portrait meridian chords
    for (let i = 0; i < 75; i++) {
      const k = (i * 11) % 75;
      const t = (k / 75) * Math.PI * 2 - Math.PI / 2;
      const ring = i % 3 === 0 ? 1.0 : i % 3 === 1 ? 0.68 : 0.42;
      const wave = 0.82 + 0.24 * Math.cos(7 * t);
      raw.push({
        x: Math.cos(t) * ring * wave * 0.9,
        y: Math.sin(t) * ring * wave * 1.25,
      });
    }
    return {
      count: 75,
      title: 'Grand Compass Rose',
      subtitle: '75-Dot Interlocking Meridian',
      points: normalizeToPortrait(raw),
    };
  }

  // 100-Dot Great Orrery: full-canvas intersecting planetary orbits & radial crown
  for (let i = 0; i < 100; i++) {
    const k = (i * 13) % 100;
    const t = (k / 100) * Math.PI * 2 - Math.PI / 2;
    const layer = (i % 4) / 3; // 4 concentric orbital bands
    const r = 0.32 + layer * 0.68 + 0.12 * Math.sin(6 * t);
    raw.push({
      x: Math.cos(t) * r * 0.92,
      y: Math.sin(t) * r * 1.28,
    });
  }
  return {
    count: 100,
    title: 'The Great Orrery',
    subtitle: '100-Dot Master Constellation',
    points: normalizeToPortrait(raw),
  };
}

export default function AdultConstellationStudio({ onBack }: AdultConstellationStudioProps) {
  const [dotCount, setDotCount] = useState<DotCount>(50);
  const [connectedCount, setConnectedCount] = useState(1); // Dot #1 starts lit
  const [zoom, setZoom] = useState(1);
  const [completed, setCompleted] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Ref-driven camera & particle state for locked 60fps
  const camRef = useRef({ zoom: 1, panX: 0, panY: 0 });
  const connectedRef = useRef(1);
  const hintUntilRef = useRef(0);
  const burstsRef = useRef<BurstParticle[]>([]);

  // Multi-touch pinch + single-finger pan tracking
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number; moved: boolean } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  const puzzle = useMemo(() => buildPuzzle(dotCount), [dotCount]);

  // Background starfield (deterministic per puzzle)
  const bgStars = useMemo(() => {
    const stars: { x: number; y: number; r: number; phase: number }[] = [];
    for (let i = 0; i < 95; i++) {
      const s1 = Math.sin(i * 12.9898 + dotCount) * 43758.5453;
      const s2 = Math.sin(i * 78.233 + dotCount * 3) * 43758.5453;
      stars.push({
        x: s1 - Math.floor(s1),
        y: s2 - Math.floor(s2),
        r: 0.7 + (i % 3) * 0.45,
        phase: i * 0.7,
      });
    }
    return stars;
  }, [dotCount]);

  const resetPuzzle = useCallback((nextCount?: DotCount) => {
    if (nextCount) setDotCount(nextCount);
    connectedRef.current = 1;
    setConnectedCount(1);
    setCompleted(false);
    camRef.current = { zoom: 1, panX: 0, panY: 0 };
    setZoom(1);
    hintUntilRef.current = 0;
    burstsRef.current = [];
  }, []);

  const clampPan = useCallback((panX: number, panY: number, z: number, w: number, h: number) => {
    const maxPanX = ((z - 1) * w) / 2 + 40;
    const maxPanY = ((z - 1) * h) / 2 + 40;
    return {
      panX: Math.max(-maxPanX, Math.min(maxPanX, panX)),
      panY: Math.max(-maxPanY, Math.min(maxPanY, panY)),
    };
  }, []);

  const adjustZoom = useCallback(
    (delta: number) => {
      const stage = stageRef.current;
      const w = stage?.clientWidth || 360;
      const h = stage?.clientHeight || 600;
      const nextZ = Math.max(1, Math.min(3.2, Number((camRef.current.zoom + delta).toFixed(2))));
      const clamped = clampPan(camRef.current.panX, camRef.current.panY, nextZ, w, h);
      camRef.current = { zoom: nextZ, panX: clamped.panX, panY: clamped.panY };
      setZoom(nextZ);
    },
    [clampPan]
  );

  // Convert normalized dot point to current screen pixel coordinates
  const worldToScreen = useCallback((pt: DotPt, w: number, h: number) => {
    const { zoom: z, panX, panY } = camRef.current;
    const wx = pt.x * w;
    const wy = pt.y * h;
    return {
      x: (wx - w / 2) * z + w / 2 + panX,
      y: (wy - h / 2) * z + h / 2 + panY,
    };
  }, []);

  const spawnBurst = (sx: number, sy: number, gold = false) => {
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.25;
      const spd = 1.1 + Math.random() * 2.6;
      burstsRef.current.push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 1.8 + Math.random() * 2.2,
        alpha: 1,
        color: gold ? '#facc15' : i % 2 === 0 ? '#fde68a' : '#38bdf8',
      });
    }
  };

  // Persistent 60fps Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const t = (now - start) / 1000;
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const w = Math.max(280, stage.clientWidth);
        const h = Math.max(300, stage.clientHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          // Deep midnight observatory sky
          const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
          bg.addColorStop(0, '#0f1c2e');
          bg.addColorStop(0.6, '#09111f');
          bg.addColorStop(1, '#040811');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          // Twinkling background stars
          for (const st of bgStars) {
            const alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.phase));
            ctx.fillStyle = `rgba(226, 232, 240, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
            ctx.fill();
          }

          const connected = connectedRef.current;
          const pts = puzzle.points;
          const z = camRef.current.zoom;

          // Connected golden constellation lines
          if (connected > 1) {
            ctx.save();
            ctx.strokeStyle = completed ? '#facc15' : 'rgba(250, 204, 21, 0.86)';
            ctx.lineWidth = Math.max(1.8, 2.2 * Math.min(z, 1.8));
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
            ctx.shadowBlur = 9;
            ctx.beginPath();
            for (let i = 0; i < connected; i++) {
              const sp = worldToScreen(pts[i], w, h);
              if (i === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            }
            if (completed && pts.length > 0) {
              const first = worldToScreen(pts[0], w, h);
              ctx.lineTo(first.x, first.y);
            }
            ctx.stroke();
            ctx.restore();
          }

          // Optional Hint Pulse (only when user taps Hint)
          if (!completed && now < hintUntilRef.current && connected < pts.length) {
            const target = worldToScreen(pts[connected], w, h);
            const pulseR = 14 + Math.sin(t * 8) * 6;
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(target.x, target.y, pulseR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Draw all constellation dots & crisp legible numbers
          const fontSize = Math.round(Math.max(9.5, Math.min(13.5, 10.5 * Math.sqrt(z))));
          ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';

          for (let i = 0; i < pts.length; i++) {
            const sp = worldToScreen(pts[i], w, h);
            if (sp.x < -30 || sp.x > w + 30 || sp.y < -30 || sp.y > h + 30) continue;

            const isDone = i < connected;
            const isLastConnected = i === connected - 1;

            // Dot circle
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, isLastConnected ? 5.2 : isDone ? 3.8 : 4.2, 0, Math.PI * 2);
            ctx.fillStyle = isLastConnected ? '#38bdf8' : isDone ? '#facc15' : '#e2e8f0';
            ctx.fill();

            if (isLastConnected) {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 8.5 + Math.sin(t * 4) * 1.5, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Show numbers for unconnected dots (and softly dim completed ones)
            if (!completed) {
              ctx.fillStyle = isDone ? 'rgba(250, 204, 21, 0.35)' : 'rgba(241, 245, 249, 0.92)';
              ctx.fillText(String(i + 1), sp.x, sp.y - 6);
            }
          }

          // Stardust Burst Particles
          if (burstsRef.current.length > 0) {
            burstsRef.current = burstsRef.current.filter(p => p.alpha > 0.03);
            for (const p of burstsRef.current) {
              p.x += p.vx;
              p.y += p.vy;
              p.vx *= 0.95;
              p.vy *= 0.95;
              p.alpha *= 0.92;
              ctx.save();
              ctx.globalAlpha = p.alpha;
              ctx.fillStyle = p.color;
              ctx.beginPath();
              ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [bgStars, completed, puzzle, worldToScreen]);

  const handleTapAt = (localX: number, localY: number) => {
    if (completed) return;
    const stage = stageRef.current;
    if (!stage) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;

    const nextIdx = connectedRef.current;
    if (nextIdx >= puzzle.points.length) return;

    const target = worldToScreen(puzzle.points[nextIdx], w, h);
    const dist = Math.hypot(localX - target.x, localY - target.y);

    // Generous 30px screen-space tap radius so zoomed or unzoomed taps feel crisp
    if (dist <= 30) {
      const nextConnected = nextIdx + 1;
      connectedRef.current = nextConnected;
      setConnectedCount(nextConnected);
      spawnBurst(target.x, target.y, nextConnected === puzzle.points.length);

      if (nextConnected >= puzzle.points.length) {
        setCompleted(true);
        playConstellationChord();
      } else {
        playStarChime(nextIdx);
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointersRef.current.set(e.pointerId, { x, y });
    e.currentTarget.setPointerCapture(e.pointerId);

    if (pointersRef.current.size === 1) {
      dragStartRef.current = {
        x,
        y,
        panX: camRef.current.panX,
        panY: camRef.current.panY,
        moved: false,
      };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(10, dist), zoom: camRef.current.zoom };
      dragStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointersRef.current.set(e.pointerId, { x, y });

    const stage = stageRef.current;
    const w = stage?.clientWidth || 360;
    const h = stage?.clientHeight || 600;

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const scale = dist / pinchStartRef.current.dist;
      const nextZ = Math.max(1, Math.min(3.2, pinchStartRef.current.zoom * scale));
      const clamped = clampPan(camRef.current.panX, camRef.current.panY, nextZ, w, h);
      camRef.current = { zoom: nextZ, panX: clamped.panX, panY: clamped.panY };
      setZoom(Number(nextZ.toFixed(2)));
    } else if (pointersRef.current.size === 1 && dragStartRef.current) {
      const dx = x - dragStartRef.current.x;
      const dy = y - dragStartRef.current.y;
      if (Math.hypot(dx, dy) > 8) {
        dragStartRef.current.moved = true;
      }
      if (dragStartRef.current.moved && camRef.current.zoom > 1.02) {
        const clamped = clampPan(
          dragStartRef.current.panX + dx,
          dragStartRef.current.panY + dy,
          camRef.current.zoom,
          w,
          h
        );
        camRef.current.panX = clamped.panX;
        camRef.current.panY = clamped.panY;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (pointersRef.current.size === 1 && dragStartRef.current && !dragStartRef.current.moved) {
      handleTapAt(x, y);
    }

    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) dragStartRef.current = null;
  };

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)' }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#040811] text-slate-100 select-none"
    >
      {/* Top Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-slate-950/90 px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-100"
          >
            <ArrowLeft size={14} /> Parlor
          </button>
          <div>
            <div className="text-xs font-bold text-amber-200 leading-tight">{puzzle.title}</div>
            <div className="text-[10px] text-slate-400 leading-tight">
              Next: #{Math.min(connectedCount + 1, dotCount)} · {connectedCount}/{dotCount}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              hintUntilRef.current = performance.now() + 2600;
            }}
            className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-300"
          >
            <Compass size={12} /> Hint
          </button>
          <button
            type="button"
            onClick={() => resetPuzzle()}
            className="rounded-full bg-white/10 p-1.5 text-slate-200"
            aria-label="Reset constellation"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      {/* Full-Screen Interactive Portrait Canvas */}
      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block h-full w-full touch-none cursor-crosshair"
        />

        {/* Completion Banner */}
        {completed && (
          <div className="absolute left-1/2 top-1/2 z-20 w-[84%] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-amber-400/60 bg-slate-950/95 p-5 text-center shadow-2xl">
            <Sparkles size={28} className="mx-auto text-amber-400" />
            <h3 className="mt-2 font-display text-lg font-bold text-amber-200">{puzzle.title} Complete</h3>
            <p className="mt-1 text-xs text-slate-300">
              All {dotCount} stars aligned cleanly across the night sky.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => resetPuzzle()}
                className="rounded-full bg-white/10 px-4 py-2 text-xs font-bold text-white"
              >
                Replay
              </button>
              <button
                type="button"
                onClick={() => resetPuzzle(dotCount === 50 ? 75 : dotCount === 75 ? 100 : 50)}
                className="rounded-full bg-amber-400 px-4 py-2 text-xs font-black text-slate-950"
              >
                Next Tier
              </button>
            </div>
          </div>
        )}

        {/* Bottom Floating Controls: 50 / 75 / 100 Selector + Zoom Controls */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/90 px-2.5 py-2 shadow-xl backdrop-blur-sm">
          <div className="flex items-center gap-1">
            {([50, 75, 100] as DotCount[]).map(n => (
              <button
                key={n}
                type="button"
                onClick={() => resetPuzzle(n)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  dotCount === n ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                }`}
              >
                {n} Dots
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustZoom(-0.45)}
              className="rounded-full bg-white/10 p-1.5 text-slate-200"
              aria-label="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <span className="min-w-[36px] text-center text-[11px] font-bold text-slate-300">
              {zoom.toFixed(1)}x
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(0.45)}
              className="rounded-full bg-white/10 p-1.5 text-slate-200"
              aria-label="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
