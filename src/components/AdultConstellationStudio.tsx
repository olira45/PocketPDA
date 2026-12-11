import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Compass, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';

export interface AdultConstellationStudioProps {
  onBack: () => void;
  isDark?: boolean;
}

type DotCount = 25 | 40 | 55;

interface DotPt {
  x: number; // normalized [0.10..0.90]
  y: number; // normalized [0.10..0.86]
}

interface FacetPoly {
  indices: number[];
  fill: string;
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
  accent: string;
  points: DotPt[];
  facets: FacetPoly[];
}

let sharedAudioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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

const SCALE_HZ = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];

function playDotChime(stepIndex: number) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = SCALE_HZ[stepIndex % SCALE_HZ.length];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

function playCompleteChord() {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [329.63, 440.0, 554.37, 659.25].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    gain.gain.setValueAtTime(0.0001, now + i * 0.06);
    gain.gain.linearRampToValueAtTime(0.075, now + i * 0.06 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.74);
  });
}

function normalizeArtwork(raw: [number, number][]): DotPt[] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of raw) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const span = Math.max(0.001, Math.max(maxX - minX, maxY - minY));
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  return raw.map(([x, y]) => ({
    x: 0.5 + ((x - midX) / span) * 0.78,
    y: 0.48 + ((y - midY) / span) * 0.72,
  }));
}

/**
 * 25 Dots — Abstract Cubist Owl
 * Continuous path weaves across brow facets, beak diamond, internal chest planes,
 * and angular wing geometry so neighboring numbers cluster naturally like real geometric art.
 */
const OWL_25_RAW: [number, number][] = [
  [50, 26], // 1 crown center
  [36, 14], // 2 left ear tip
  [28, 28], // 3 left temple
  [41, 31], // 4 left brow inner
  [33, 41], // 5 left eye outer
  [44, 43], // 6 left cheek inner
  [50, 36], // 7 brow bridge
  [56, 43], // 8 right cheek inner
  [67, 41], // 9 right eye outer
  [59, 31], // 10 right brow inner
  [72, 28], // 11 right temple
  [64, 14], // 12 right ear tip
  [50, 49], // 13 beak tip
  [22, 48], // 14 left shoulder
  [36, 58], // 15 left chest facet
  [18, 72], // 16 left wing tip
  [34, 78], // 17 left lower wing
  [50, 66], // 18 sternum diamond
  [42, 86], // 19 left tail plume
  [50, 94], // 20 tail point
  [58, 86], // 21 right tail plume
  [66, 78], // 22 right lower wing
  [82, 72], // 23 right wing tip
  [64, 58], // 24 right chest facet
  [78, 48], // 25 right shoulder
];

/**
 * 40 Dots — Low-Poly Origami Fox
 * Intersecting triangular face planes, sharp muzzle, folded collar, and sweeping geometric tail.
 */
const FOX_40_RAW: [number, number][] = [
  [50, 40], // 1 forehead center
  [32, 14], // 2 left ear peak
  [24, 34], // 3 left ear outer
  [39, 30], // 4 left ear inner
  [20, 48], // 5 left cheek flare
  [35, 47], // 6 left eye inner
  [29, 58], // 7 left jaw
  [44, 54], // 8 left bridge
  [50, 68], // 9 nose tip
  [56, 54], // 10 right bridge
  [71, 58], // 11 right jaw
  [65, 47], // 12 right eye inner
  [80, 48], // 13 right cheek flare
  [61, 30], // 14 right ear inner
  [76, 34], // 15 right ear outer
  [68, 14], // 16 right ear peak
  [50, 26], // 17 crown apex
  [42, 62], // 18 left muzzle
  [58, 62], // 19 right muzzle
  [50, 77], // 20 chin point
  [34, 71], // 21 left collar
  [22, 82], // 22 left shoulder
  [37, 83], // 23 left chest facet
  [50, 89], // 24 chest apex
  [63, 83], // 25 right chest facet
  [78, 82], // 26 right shoulder
  [66, 71], // 27 right collar
  [45, 76], // 28 inner left throat
  [55, 76], // 29 inner right throat
  [26, 94], // 30 left paw base
  [42, 97], // 31 left foreleg
  [58, 97], // 32 right foreleg
  [74, 94], // 33 right paw base
  [88, 76], // 34 tail swell low
  [93, 62], // 35 tail ridge
  [84, 56], // 36 tail inner fold
  [95, 44], // 37 tail tip
  [82, 40], // 38 tail upper edge
  [74, 66], // 39 tail join
  [62, 91], // 40 lower hip facet
];

/**
 * 55 Dots — Abstract Faceted Wolf Portrait
 * Dense geometric planes across ears, brow ridges, muzzle prism, neck ruff, and shoulders.
 */
const WOLF_55_RAW: [number, number][] = [
  [50, 22], // 1 top crown
  [36, 10], // 2 left ear tip
  [26, 26], // 3 left ear outer
  [40, 26], // 4 left ear base
  [20, 39], // 5 left upper ruff
  [34, 36], // 6 left brow outer
  [44, 34], // 7 left brow inner
  [50, 31], // 8 forehead diamond
  [56, 34], // 9 right brow inner
  [66, 36], // 10 right brow outer
  [60, 26], // 11 right ear base
  [64, 10], // 12 right ear tip
  [74, 26], // 13 right ear outer
  [80, 39], // 14 right upper ruff
  [69, 44], // 15 right eye outer
  [59, 44], // 16 right eye inner
  [50, 42], // 17 nose bridge top
  [41, 44], // 18 left eye inner
  [31, 44], // 19 left eye outer
  [14, 52], // 20 left cheek spike
  [27, 54], // 21 left cheekbone
  [39, 53], // 22 left snout side
  [50, 52], // 23 nose bridge mid
  [61, 53], // 24 right snout side
  [73, 54], // 25 right cheekbone
  [86, 52], // 26 right cheek spike
  [78, 64], // 27 right lower ruff
  [65, 62], // 28 right jaw facet
  [57, 61], // 29 right muzzle
  [50, 63], // 30 nose top
  [43, 61], // 31 left muzzle
  [35, 62], // 32 left jaw facet
  [22, 64], // 33 left lower ruff
  [31, 72], // 34 left beard edge
  [43, 70], // 35 left lip plane
  [50, 72], // 36 nose bottom
  [57, 70], // 37 right lip plane
  [69, 72], // 38 right beard edge
  [50, 79], // 39 chin point
  [38, 79], // 40 left chin facet
  [24, 78], // 41 left neck outer
  [17, 89], // 42 left shoulder outer
  [33, 87], // 43 left collarbone
  [44, 86], // 44 left sternum
  [50, 94], // 45 chest base point
  [56, 86], // 46 right sternum
  [67, 87], // 47 right collarbone
  [83, 89], // 48 right shoulder outer
  [76, 78], // 49 right neck outer
  [62, 79], // 50 right chin facet
  [50, 86], // 51 throat diamond
  [36, 95], // 52 left chest wing
  [25, 96], // 53 left base corner
  [64, 95], // 54 right chest wing
  [75, 96], // 55 right base corner
];

function buildPuzzle(count: DotCount): PuzzleSpec {
  if (count === 25) {
    return {
      count: 25,
      title: 'Cubist Owl',
      subtitle: 'Abstract geometric art · 25 points',
      accent: '#f59e0b',
      points: normalizeArtwork(OWL_25_RAW),
      facets: [
        { indices: [0, 1, 2, 3], fill: 'rgba(245, 158, 11, 0.22)' },
        { indices: [0, 9, 10, 11], fill: 'rgba(251, 191, 36, 0.22)' },
        { indices: [3, 4, 5, 6], fill: 'rgba(56, 189, 248, 0.24)' },
        { indices: [6, 7, 8, 9], fill: 'rgba(56, 189, 248, 0.24)' },
        { indices: [5, 6, 7, 12], fill: 'rgba(244, 114, 182, 0.26)' },
        { indices: [13, 14, 16, 15], fill: 'rgba(52, 211, 153, 0.20)' },
        { indices: [24, 23, 21, 22], fill: 'rgba(52, 211, 153, 0.20)' },
        { indices: [14, 17, 23, 12], fill: 'rgba(251, 191, 36, 0.16)' },
        { indices: [17, 18, 19, 20], fill: 'rgba(192, 132, 252, 0.22)' },
      ],
    };
  }
  if (count === 40) {
    return {
      count: 40,
      title: 'Origami Fox',
      subtitle: 'Abstract geometric art · 40 points',
      accent: '#fb923c',
      points: normalizeArtwork(FOX_40_RAW),
      facets: [
        { indices: [1, 2, 3, 16], fill: 'rgba(251, 146, 60, 0.28)' },
        { indices: [13, 14, 15, 16], fill: 'rgba(249, 115, 22, 0.26)' },
        { indices: [0, 4, 5, 7], fill: 'rgba(251, 191, 36, 0.22)' },
        { indices: [0, 9, 11, 12], fill: 'rgba(251, 191, 36, 0.22)' },
        { indices: [7, 8, 9, 18, 17], fill: 'rgba(244, 63, 94, 0.22)' },
        { indices: [20, 21, 22, 23, 24, 25, 26], fill: 'rgba(251, 146, 60, 0.16)' },
        { indices: [33, 34, 35, 36, 37, 38], fill: 'rgba(253, 224, 71, 0.22)' },
      ],
    };
  }
  return {
    count: 55,
    title: 'Faceted Wolf',
    subtitle: 'Abstract geometric art · 55 points',
    accent: '#38bdf8',
    points: normalizeArtwork(WOLF_55_RAW),
    facets: [
      { indices: [0, 1, 2, 3], fill: 'rgba(56, 189, 248, 0.24)' },
      { indices: [0, 10, 11, 12], fill: 'rgba(56, 189, 248, 0.24)' },
      { indices: [5, 6, 7, 8, 9, 16], fill: 'rgba(129, 140, 248, 0.22)' },
      { indices: [17, 18, 20, 21, 22], fill: 'rgba(45, 212, 191, 0.20)' },
      { indices: [15, 14, 24, 23, 22], fill: 'rgba(45, 212, 191, 0.20)' },
      { indices: [21, 22, 23, 28, 29, 30], fill: 'rgba(248, 250, 252, 0.16)' },
      { indices: [33, 38, 37, 45, 44, 43], fill: 'rgba(56, 189, 248, 0.18)' },
    ],
  };
}

export default function AdultConstellationStudio({ onBack }: AdultConstellationStudioProps) {
  const [dotCount, setDotCount] = useState<DotCount>(25);
  const [connectedCount, setConnectedCount] = useState<number>(1);
  const [completed, setCompleted] = useState(false);
  const [zoom, setZoom] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const camRef = useRef({ zoom: 1, panX: 0, panY: 0 });
  const connectedRef = useRef(1);
  const hintUntilRef = useRef(0);
  const burstsRef = useRef<BurstParticle[]>([]);
  const lastTouchMsRef = useRef(0);

  const dragRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const puzzle = useMemo(() => buildPuzzle(dotCount), [dotCount]);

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
    const maxX = Math.max(0, (w * (z - 1)) / 2 + 44);
    const maxY = Math.max(0, (h * (z - 1)) / 2 + 44);
    return {
      panX: Math.max(-maxX, Math.min(maxX, panX)),
      panY: Math.max(-maxY, Math.min(maxY, panY)),
    };
  }, []);

  const worldToScreen = useCallback((pt: DotPt, w: number, h: number) => {
    const { zoom: z, panX, panY } = camRef.current;
    const baseX = pt.x * w;
    const baseY = pt.y * h;
    return {
      x: (baseX - w / 2) * z + w / 2 + panX,
      y: (baseY - h / 2) * z + h / 2 + panY,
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

  const spawnBurst = useCallback((sx: number, sy: number, big = false) => {
    const count = big ? 44 : 12;
    const colors = ['#f59e0b', '#38bdf8', '#f472b6', '#34d399', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = (big ? 2.4 : 1.1) + Math.random() * (big ? 4.4 : 2.1);
      burstsRef.current.push({
        x: sx,
        y: sy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: big ? 2.4 + Math.random() * 2.5 : 1.5 + Math.random() * 1.6,
        alpha: 1,
        color: colors[i % colors.length],
      });
    }
  }, []);

  const handleTapAt = useCallback(
    (localX: number, localY: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const nextIdx = connectedRef.current;
      if (nextIdx >= puzzle.points.length) return;

      const target = worldToScreen(puzzle.points[nextIdx], w, h);
      const dist = Math.hypot(localX - target.x, localY - target.y);

      // Crisp 34px screen-space hit radius for Android fingers
      if (dist <= 34) {
        const nextConnected = nextIdx + 1;
        connectedRef.current = nextConnected;
        setConnectedCount(nextConnected);
        spawnBurst(target.x, target.y, nextConnected === puzzle.points.length);

        if (nextConnected >= puzzle.points.length) {
          setCompleted(true);
          playCompleteChord();
        } else {
          playDotChime(nextIdx);
        }
      }
    },
    [puzzle.points, spawnBurst, worldToScreen]
  );

  // Native non-passive touch & mouse handlers for rock-solid Android WebView interaction
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getLocal = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      if (e.touches.length === 1) {
        const p = getLocal(e.touches[0].clientX, e.touches[0].clientY);
        dragRef.current = {
          x: p.x,
          y: p.y,
          panX: camRef.current.panX,
          panY: camRef.current.panY,
          moved: false,
        };
        pinchRef.current = null;
      } else if (e.touches.length === 2) {
        const p0 = getLocal(e.touches[0].clientX, e.touches[0].clientY);
        const p1 = getLocal(e.touches[1].clientX, e.touches[1].clientY);
        pinchRef.current = {
          dist: Math.max(12, Math.hypot(p1.x - p0.x, p1.y - p0.y)),
          zoom: camRef.current.zoom,
        };
        dragRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      const stage = stageRef.current;
      const w = stage?.clientWidth || 360;
      const h = stage?.clientHeight || 600;

      if (e.touches.length === 2 && pinchRef.current) {
        const p0 = getLocal(e.touches[0].clientX, e.touches[0].clientY);
        const p1 = getLocal(e.touches[1].clientX, e.touches[1].clientY);
        const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        const nextZ = Math.max(1, Math.min(3.2, pinchRef.current.zoom * (dist / pinchRef.current.dist)));
        const clamped = clampPan(camRef.current.panX, camRef.current.panY, nextZ, w, h);
        camRef.current = { zoom: nextZ, panX: clamped.panX, panY: clamped.panY };
        setZoom(Number(nextZ.toFixed(2)));
      } else if (e.touches.length === 1 && dragRef.current) {
        const p = getLocal(e.touches[0].clientX, e.touches[0].clientY);
        const dx = p.x - dragRef.current.x;
        const dy = p.y - dragRef.current.y;
        if (Math.hypot(dx, dy) > 12) dragRef.current.moved = true;
        if (dragRef.current.moved && camRef.current.zoom > 1.02) {
          const clamped = clampPan(
            dragRef.current.panX + dx,
            dragRef.current.panY + dy,
            camRef.current.zoom,
            w,
            h
          );
          camRef.current.panX = clamped.panX;
          camRef.current.panY = clamped.panY;
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      if (e.touches.length === 0 && dragRef.current && !dragRef.current.moved) {
        const t = e.changedTouches[0];
        if (t) {
          const p = getLocal(t.clientX, t.clientY);
          handleTapAt(p.x, p.y);
        }
      }
      if (e.touches.length < 2) pinchRef.current = null;
      if (e.touches.length === 0) dragRef.current = null;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      const p = getLocal(e.clientX, e.clientY);
      dragRef.current = {
        x: p.x,
        y: p.y,
        panX: camRef.current.panX,
        panY: camRef.current.panY,
        moved: false,
      };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      if (!dragRef.current) return;
      const p = getLocal(e.clientX, e.clientY);
      const dx = p.x - dragRef.current.x;
      const dy = p.y - dragRef.current.y;
      if (Math.hypot(dx, dy) > 8) dragRef.current.moved = true;
      if (dragRef.current.moved && camRef.current.zoom > 1.02) {
        const stage = stageRef.current;
        const clamped = clampPan(
          dragRef.current.panX + dx,
          dragRef.current.panY + dy,
          camRef.current.zoom,
          stage?.clientWidth || 360,
          stage?.clientHeight || 600
        );
        camRef.current.panX = clamped.panX;
        camRef.current.panY = clamped.panY;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      if (dragRef.current && !dragRef.current.moved) {
        const p = getLocal(e.clientX, e.clientY);
        handleTapAt(p.x, p.y);
      }
      dragRef.current = null;
    };

    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [clampPan, handleTapAt]);

  // 60fps Drafting-Board Abstract Art Render Loop
  useEffect(() => {
    let rafId = 0;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (canvas && stage) {
        const w = Math.max(280, Math.floor(stage.clientWidth));
        const h = Math.max(320, Math.floor(stage.clientHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(w * dpr);
        const targetH = Math.round(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // Gallery drafting board backdrop (no constellations / no stars)
          ctx.fillStyle = '#0e1318';
          ctx.fillRect(0, 0, w, h);

          // Subtle architectural drafting grid
          const gridStep = 28;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let gx = 0; gx < w; gx += gridStep) {
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          for (let gy = 0; gy < h; gy += gridStep) {
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
          }
          ctx.stroke();

          const pts = puzzle.points;
          const connected = connectedRef.current;
          const screenPts = pts.map(p => worldToScreen(p, w, h));

          // Reveal abstract geometric color facets once all dots are connected
          if (connected >= pts.length) {
            for (const facet of puzzle.facets) {
              ctx.save();
              ctx.fillStyle = facet.fill;
              ctx.beginPath();
              facet.indices.forEach((idx, i) => {
                const sp = screenPts[idx];
                if (!sp) return;
                if (i === 0) ctx.moveTo(sp.x, sp.y);
                else ctx.lineTo(sp.x, sp.y);
              });
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }

          // Connected crisp geometric strokes
          if (connected > 1) {
            ctx.save();
            ctx.strokeStyle = puzzle.accent;
            ctx.lineWidth = 2.6;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.shadowColor = puzzle.accent;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            for (let i = 0; i < connected; i++) {
              const sp = screenPts[i];
              if (i === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            }
            if (connected === pts.length) {
              ctx.lineTo(screenPts[0].x, screenPts[0].y);
            }
            ctx.stroke();
            ctx.restore();
          }

          // Hint pulse ring around the next target dot (only when Hint button pressed)
          if (now < hintUntilRef.current && connected < pts.length) {
            const target = screenPts[connected];
            const prev = screenPts[connected - 1];
            const pulse = 14 + Math.sin(now * 0.012) * 6;
            ctx.save();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(target.x, target.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(target.x, target.y, pulse, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Draw dots & numbers (clean numbered nodes, zero spoilers on next target)
          const z = camRef.current.zoom;
          const fontSize = Math.max(10, Math.min(13, Math.round(11 + (z - 1) * 1.4)));
          ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';

          for (let i = 0; i < pts.length; i++) {
            const sp = screenPts[i];
            const isConnected = i < connected;
            const isCurrentAnchor = i === connected - 1 && connected < pts.length;

            if (isCurrentAnchor) {
              const glowR = 11 + Math.sin(now * 0.008) * 2.5;
              ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, glowR, 0, Math.PI * 2);
              ctx.fill();
            }

            ctx.fillStyle = isCurrentAnchor ? '#38bdf8' : isConnected ? puzzle.accent : '#e2e8f0';
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, isCurrentAnchor ? 5.2 : isConnected ? 3.8 : 4.2, 0, Math.PI * 2);
            ctx.fill();

            if (!isConnected || connected < pts.length) {
              // Alternate vertical offset slightly for dense interior facets to prevent label collisions
              const yOff = i % 3 === 0 ? -7 : i % 3 === 1 ? -9 : 16;
              ctx.fillStyle = isConnected ? 'rgba(251, 191, 36, 0.55)' : '#f8fafc';
              ctx.fillText(String(i + 1), sp.x, sp.y + yOff);
            }
          }

          // Tap burst particles
          if (burstsRef.current.length > 0) {
            burstsRef.current = burstsRef.current.filter(b => b.alpha > 0.03);
            for (const b of burstsRef.current) {
              b.x += b.vx;
              b.y += b.vy;
              b.vx *= 0.94;
              b.vy *= 0.94;
              b.alpha *= 0.92;
              ctx.save();
              ctx.globalAlpha = b.alpha;
              ctx.fillStyle = b.color;
              ctx.beginPath();
              ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [puzzle, worldToScreen]);

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)', touchAction: 'none' }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-[#0e1318] text-slate-100 select-none"
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-slate-950/95 px-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-slate-100"
          >
            <ArrowLeft size={14} /> Parlor
          </button>
          <div>
            <div className="text-xs font-bold text-amber-200 leading-tight">
              Connect the Dots · {puzzle.title}
            </div>
            <div className="text-[10px] text-slate-400 leading-tight">
              Find #{Math.min(connectedCount + 1, dotCount)} · {connectedCount}/{dotCount}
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
            aria-label="Reset puzzle"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      <div ref={stageRef} style={{ touchAction: 'none' }} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          style={{ touchAction: 'none', WebkitUserSelect: 'none' }}
          className="block h-full w-full touch-none cursor-crosshair"
        />

        {completed && (
          <div className="absolute left-1/2 top-1/2 z-20 w-[84%] max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-amber-400/60 bg-slate-950/95 p-5 text-center shadow-2xl">
            <Sparkles size={28} className="mx-auto text-amber-400" />
            <h3 className="mt-2 font-display text-lg font-bold text-amber-200">{puzzle.title} Revealed</h3>
            <p className="mt-1 text-xs text-slate-300">
              All {dotCount} geometric points connected into the finished abstract artwork.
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
                onClick={() => resetPuzzle(dotCount === 25 ? 40 : dotCount === 40 ? 55 : 25)}
                className="rounded-full bg-amber-400 px-4 py-2 text-xs font-black text-slate-950"
              >
                Next Artwork
              </button>
            </div>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/90 px-2.5 py-2 shadow-xl backdrop-blur-sm">
          <div className="flex items-center gap-1">
            {([25, 40, 55] as DotCount[]).map(n => (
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
