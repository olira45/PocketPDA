import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Sparkles, Star } from 'lucide-react';
import { playAppSound } from '../lib/sound-fx';
import { speakUtterance } from '../lib/voice-service';

export interface KidShapeTracerProps {
  onBack: () => void;
}

interface ShapeGuide {
  id: string;
  name: string;
  color: string;
  points: { x: number; y: number }[];
}

function makeCircle(n = 36): { x: number; y: number }[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: 0.5 + Math.cos(a) * 0.3, y: 0.48 + Math.sin(a) * 0.28 };
  });
}

function makeStar(): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.32 : 0.14;
    pts.push({ x: 0.5 + Math.cos(a) * r, y: 0.48 + Math.sin(a) * r });
  }
  return pts;
}

const SHAPES: ShapeGuide[] = [
  { id: 'circle', name: 'Circle', color: '#38bdf8', points: makeCircle(36) },
  {
    id: 'triangle',
    name: 'Triangle',
    color: '#facc15',
    points: [
      { x: 0.5, y: 0.2 },
      { x: 0.78, y: 0.72 },
      { x: 0.22, y: 0.72 },
      { x: 0.5, y: 0.2 },
    ],
  },
  {
    id: 'square',
    name: 'Square',
    color: '#34d399',
    points: [
      { x: 0.24, y: 0.24 },
      { x: 0.76, y: 0.24 },
      { x: 0.76, y: 0.72 },
      { x: 0.24, y: 0.72 },
      { x: 0.24, y: 0.24 },
    ],
  },
  { id: 'star', name: 'Star', color: '#f472b6', points: makeStar() },
  {
    id: 'diamond',
    name: 'Diamond',
    color: '#c084fc',
    points: [
      { x: 0.5, y: 0.18 },
      { x: 0.78, y: 0.48 },
      { x: 0.5, y: 0.78 },
      { x: 0.22, y: 0.48 },
      { x: 0.5, y: 0.18 },
    ],
  },
  {
    id: 'crown',
    name: 'Royal Crown',
    color: '#fb923c',
    points: [
      { x: 0.2, y: 0.68 },
      { x: 0.2, y: 0.34 },
      { x: 0.35, y: 0.5 },
      { x: 0.5, y: 0.26 },
      { x: 0.65, y: 0.5 },
      { x: 0.8, y: 0.34 },
      { x: 0.8, y: 0.68 },
      { x: 0.2, y: 0.68 },
    ],
  },
];

export default function KidShapeTracer({ onBack }: KidShapeTracerProps) {
  const [shapeIdx, setShapeIdx] = useState(0);
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const [gradeResult, setGradeResult] = useState<{ score: number; label: string } | null>(null);
  const [starsEarned, setStarsEarned] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);

  const shape = SHAPES[shapeIdx % SHAPES.length];

  // Sample dense guide points along segments for steady-hand grading
  const denseGuide = useMemo(() => {
    const out: { x: number; y: number }[] = [];
    for (let i = 0; i < shape.points.length - 1; i++) {
      const a = shape.points[i];
      const b = shape.points[i + 1];
      const steps = 16;
      for (let s = 0; s <= steps; s++) {
        out.push({ x: a.x + ((b.x - a.x) * s) / steps, y: a.y + ((b.y - a.y) * s) / steps });
      }
    }
    return out;
  }, [shape]);

  const redraw = () => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(r.width));
    const h = Math.max(300, Math.floor(r.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Chalkboard background
    ctx.fillStyle = '#10201a';
    ctx.fillRect(0, 0, w, h);

    // Dotted shape guide
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 12]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    shape.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
      else ctx.lineTo(pt.x * w, pt.y * h);
    });
    ctx.stroke();
    ctx.restore();

    // Start dot cue
    const start = shape.points[0];
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(start.x * w, start.y * h, 10, 0, Math.PI * 2);
    ctx.fill();

    // Kid's multi-stroke tracing (lift finger anytime without losing progress!)
    ctx.strokeStyle = shape.color;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = shape.color;
    ctx.shadowBlur = 10;
    strokes.forEach(st => {
      if (st.length < 2) return;
      ctx.beginPath();
      st.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      ctx.stroke();
    });
    ctx.restore();
  };

  useEffect(() => {
    redraw();
  }, [shape, strokes]);

  const getNormPt = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return { x: 0.5, y: 0.5 };
    const r = stage.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width))),
      y: Math.max(0, Math.min(1, (clientY - r.top) / Math.max(1, r.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    setGradeResult(null);
    const pt = getNormPt(e.clientX, e.clientY);
    setStrokes(prev => [...prev, [pt]]);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = getNormPt(e.clientX, e.clientY);
    setStrokes(prev => {
      if (prev.length === 0) return [[pt]];
      const copy = [...prev];
      copy[copy.length - 1] = [...copy[copy.length - 1], pt];
      return copy;
    });
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleCheckShape = () => {
    const allPts = strokes.flat();
    if (allPts.length < 8) {
      speakUtterance({ text: `Trace along the dotted ${shape.name} first!`, rate: 0.94, source: 'shape-tracer' });
      return;
    }

    // 1. Accuracy: average distance of drawn points to nearest guide point
    let distSum = 0;
    allPts.forEach(p => {
      let minD = 999;
      for (const g of denseGuide) {
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < minD) minD = d;
      }
      distSum += minD;
    });
    const avgDist = distSum / allPts.length;
    const steadiness = Math.max(50, Math.min(100, Math.round(100 - avgDist * 260)));

    // 2. Coverage: how much of the shape guide was traced
    let covered = 0;
    denseGuide.forEach(g => {
      const hit = allPts.some(p => Math.hypot(p.x - g.x, p.y - g.y) < 0.085);
      if (hit) covered++;
    });
    const coverageRatio = covered / Math.max(1, denseGuide.length);
    const finalScore = Math.max(55, Math.min(100, Math.round(steadiness * 0.65 + coverageRatio * 100 * 0.35)));

    const label =
      finalScore >= 90
        ? 'Super Steady Hand! 3 Gold Stars!'
        : finalScore >= 78
          ? 'Awesome Tracing! 2 Gold Stars!'
          : 'Great Effort! Keep Practicing!';

    setGradeResult({ score: finalScore, label });
    setStarsEarned(s => s + (finalScore >= 90 ? 3 : finalScore >= 78 ? 2 : 1));
    playAppSound('cheer', { kidMode: true });
    speakUtterance({
      text: `${finalScore} percent steady hand on your ${shape.name}! ${label}`,
      rate: 0.94,
      source: 'shape-tracer',
    });
  };

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)' }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-950 select-none"
    >
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-white/15 bg-slate-900 px-3 text-white">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              onBack();
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold"
          >
            <ArrowLeft size={14} /> Kid Home
          </button>
          <span className="font-display text-sm font-extrabold text-amber-200">
            Trace: {shape.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-black text-slate-950">
            <Star size={12} /> {starsEarned}
          </span>
          <button
            type="button"
            onClick={() => {
              setStrokes([]);
              setGradeResult(null);
            }}
            className="rounded-full bg-white/15 p-2"
            aria-label="Clear shape"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </header>

      <div ref={stageRef} className="relative flex-1 overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block h-full w-full touch-none cursor-crosshair"
        />

        {/* Lift-your-finger helper note inside canvas */}
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-slate-900/80 px-3.5 py-1 text-[11px] font-bold text-amber-200">
          Trace the dotted {shape.name} — lift your finger anytime!
        </div>

        {gradeResult && (
          <div className="absolute left-1/2 top-14 z-20 w-[88%] max-w-xs -translate-x-1/2 rounded-3xl border-2 border-amber-400 bg-slate-900/95 p-4 text-center text-white shadow-2xl">
            <div className="font-display text-3xl font-black text-amber-300">{gradeResult.score}%</div>
            <p className="mt-1 text-sm font-extrabold">{gradeResult.label}</p>
            <button
              type="button"
              onClick={() => {
                setStrokes([]);
                setGradeResult(null);
                setShapeIdx(i => (i + 1) % SHAPES.length);
              }}
              className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-500 px-5 py-2 text-xs font-black text-slate-950"
            >
              <Sparkles size={14} /> Next Shape
            </button>
          </div>
        )}

        {/* Bottom Floating Shape & Check Bar */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900/90 p-2 text-white shadow-xl">
          <div className="flex flex-wrap gap-1">
            {SHAPES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setShapeIdx(idx);
                  setStrokes([]);
                  setGradeResult(null);
                }}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                  shapeIdx === idx ? 'bg-pink-600 text-white' : 'bg-white/10'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCheckShape}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-black text-slate-950"
          >
            <CheckCircle2 size={14} /> Check My Shape!
          </button>
        </div>
      </div>
    </div>
  );
}
