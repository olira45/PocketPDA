import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Star } from 'lucide-react';
import { playAppSound } from '../lib/sound-fx';
import { useTheme } from '../lib/theme';
import { speakUtterance } from '../lib/voice-service';

export interface KidShapeTracerProps {
  onBack: () => void;
}

interface Pt {
  x: number;
  y: number;
}

interface ShapeGuide {
  id: string;
  name: string;
  color: string;
  points: Pt[];
}

function makeCircle(n = 64): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * 0.78, y: Math.sin(a) * 0.78 };
  });
}

function makeEquilateralTriangle(): Pt[] {
  const r = 0.82;
  const angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6, -Math.PI / 2];
  return angles.map(a => ({ x: Math.cos(a) * r, y: Math.sin(a) * r + 0.08 }));
}

function makeSquare(): Pt[] {
  const s = 0.66;
  return [
    { x: -s, y: -s },
    { x: s, y: -s },
    { x: s, y: s },
    { x: -s, y: s },
    { x: -s, y: -s },
  ];
}

function makeStar(): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.82 : 0.35;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r + 0.04 });
  }
  return pts;
}

function makeHeart(n = 64): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push({ x: (x / 18) * 0.8, y: (y / 18) * 0.8 + 0.04 });
  }
  return pts;
}

function makeDiamond(): Pt[] {
  return [
    { x: 0, y: -0.82 },
    { x: 0.66, y: 0 },
    { x: 0, y: 0.82 },
    { x: -0.66, y: 0 },
    { x: 0, y: -0.82 },
  ];
}

function makeCrescentMoon(): Pt[] {
  const pts: Pt[] = [];
  const outerSteps = 36;
  for (let i = 0; i <= outerSteps; i++) {
    const a = -Math.PI * 0.38 + (i / outerSteps) * (Math.PI * 1.36);
    pts.push({ x: Math.cos(a) * 0.76 - 0.08, y: Math.sin(a) * 0.76 });
  }
  const start = pts[0];
  const end = pts[pts.length - 1];
  const innerSteps = 28;
  for (let i = 1; i <= innerSteps; i++) {
    const f = i / innerSteps;
    const cx = 0.08;
    const cy = 0.05;
    const x = (1 - f) * (1 - f) * end.x + 2 * (1 - f) * f * cx + f * f * start.x;
    const y = (1 - f) * (1 - f) * end.y + 2 * (1 - f) * f * cy + f * f * start.y;
    pts.push({ x, y });
  }
  return pts;
}

function makeCrown(): Pt[] {
  return [
    { x: -0.74, y: 0.5 },
    { x: -0.74, y: -0.28 },
    { x: -0.37, y: 0.12 },
    { x: 0, y: -0.52 },
    { x: 0.37, y: 0.12 },
    { x: 0.74, y: -0.28 },
    { x: 0.74, y: 0.5 },
    { x: -0.74, y: 0.5 },
  ];
}

const SHAPES: ShapeGuide[] = [
  { id: 'circle', name: 'Circle', color: '#38bdf8', points: makeCircle() },
  { id: 'triangle', name: 'Triangle', color: '#facc15', points: makeEquilateralTriangle() },
  { id: 'square', name: 'Square', color: '#34d399', points: makeSquare() },
  { id: 'star', name: 'Star', color: '#f472b6', points: makeStar() },
  { id: 'heart', name: 'Heart', color: '#fb7185', points: makeHeart() },
  { id: 'diamond', name: 'Diamond', color: '#c084fc', points: makeDiamond() },
  { id: 'moon', name: 'Moon', color: '#fde047', points: makeCrescentMoon() },
  { id: 'crown', name: 'Crown', color: '#fb923c', points: makeCrown() },
];

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  life: number;
}

interface SparkleMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface StartRipple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

const AUTO_COMPLETE_COVERAGE = 0.84;
const HIT_TOLERANCE_SQUARE = 0.25;

export default function KidShapeTracer({ onBack }: KidShapeTracerProps) {
  const { isDark } = useTheme();
  void isDark;
  const [shapeIdx, setShapeIdx] = useState(0);
  const [coveragePct, setCoveragePct] = useState(0);
  const [gradeResult, setGradeResult] = useState<{ score: number; stars: number; label: string } | null>(null);
  const [starsEarned, setStarsEarned] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const drawingRef = useRef(false);
  const strokesRef = useRef<Pt[][]>([]);
  const litFlagsRef = useRef<boolean[]>([]);
  const litCountRef = useRef(0);
  const coverageRatioRef = useRef(0);
  const startLockedRef = useRef(false);
  const gradedRef = useRef(false);
  const autoGradeTimerRef = useRef<number | null>(null);
  const lastTouchMsRef = useRef(0);

  const confettiRef = useRef<ConfettiPiece[]>([]);
  const sparklesRef = useRef<SparkleMote[]>([]);
  const ripplesRef = useRef<StartRipple[]>([]);

  const shape = SHAPES[shapeIdx % SHAPES.length];

  const denseGuide = useMemo(() => {
    const out: Pt[] = [];
    const targetStep = 0.045;
    for (let i = 0; i < shape.points.length - 1; i++) {
      const a = shape.points[i];
      const b = shape.points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(2, Math.ceil(segLen / targetStep));
      for (let s = 0; s < steps; s++) {
        const f = s / steps;
        out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      }
    }
    if (shape.points.length > 0) {
      out.push(shape.points[shape.points.length - 1]);
    }
    return out;
  }, [shape]);

  const getStageBox = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return { w: 360, h: 520, cx: 180, cy: 245, halfSide: 135 };
    const r = stage.getBoundingClientRect();
    const w = Math.max(280, Math.floor(r.width));
    const h = Math.max(280, Math.floor(r.height));
    const topPad = 52;
    const bottomPad = 82;
    const usableH = Math.max(200, h - topPad - bottomPad);
    const side = Math.min(w * 0.84, usableH * 0.9);
    const cx = w / 2;
    const cy = topPad + usableH / 2;
    return { w, h, cx, cy, halfSide: side / 2 };
  }, []);

  const clearAutoTimer = () => {
    if (autoGradeTimerRef.current !== null) {
      window.clearTimeout(autoGradeTimerRef.current);
      autoGradeTimerRef.current = null;
    }
  };

  const resetShapeState = useCallback((guideLen: number) => {
    clearAutoTimer();
    drawingRef.current = false;
    strokesRef.current = [];
    litFlagsRef.current = new Array(guideLen).fill(false);
    litCountRef.current = 0;
    coverageRatioRef.current = 0;
    startLockedRef.current = false;
    gradedRef.current = false;
    confettiRef.current = [];
    sparklesRef.current = [];
    ripplesRef.current = [];
    setCoveragePct(0);
    setGradeResult(null);
  }, []);

  useEffect(() => {
    resetShapeState(denseGuide.length);
  }, [denseGuide.length, resetShapeState, shapeIdx]);

  const spawnConfetti = useCallback(() => {
    const { cx, cy } = getStageBox();
    const palette = ['#facc15', '#38bdf8', '#f472b6', '#34d399', '#c084fc', '#fb923c'];
    const pieces: ConfettiPiece[] = [];
    for (let i = 0; i < 68; i++) {
      const angle = (Math.PI * 2 * i) / 68 + (Math.random() - 0.5) * 0.3;
      const speed = 2.6 + Math.random() * 6.6;
      pieces.push({
        x: cx,
        y: cy - 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.6,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        color: palette[i % palette.length],
        life: 90 + Math.floor(Math.random() * 35),
      });
    }
    confettiRef.current = pieces;
  }, [getStageBox]);

  const runGrade = useCallback(() => {
    if (gradedRef.current) return;
    const allPts = strokesRef.current.flat();
    if (allPts.length < 6) return;

    gradedRef.current = true;
    clearAutoTimer();

    let distSum = 0;
    for (const p of allPts) {
      let minD = 999;
      for (const g of denseGuide) {
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < minD) minD = d;
      }
      distSum += minD;
    }
    const avgDist = distSum / allPts.length;
    const cov = coverageRatioRef.current;

    const precisionScore = Math.max(55, Math.min(100, Math.round(104 - avgDist * 180)));
    const finalScore = Math.max(
      60,
      Math.min(100, Math.round(precisionScore * 0.72 + Math.min(1, cov / 0.88) * 100 * 0.28))
    );

    const stars = finalScore >= 88 ? 3 : finalScore >= 75 ? 2 : 1;
    const label =
      stars === 3
        ? 'Super Steady Hand! 3 Gold Stars!'
        : stars === 2
          ? 'Awesome Tracing! 2 Gold Stars!'
          : 'Great Effort! 1 Gold Star!';

    setGradeResult({ score: finalScore, stars, label });
    setStarsEarned(s => s + stars);
    spawnConfetti();
    playAppSound('cheer', { kidMode: true });
    speakUtterance({
      text: `${finalScore} percent steady hand on your ${shape.name}! ${label}`,
      rate: 0.94,
      source: 'shape-tracer',
    });
  }, [denseGuide, shape.name, spawnConfetti]);

  const recordPointCoverage = useCallback(
    (pt: Pt, screenX: number, screenY: number) => {
      const flags = litFlagsRef.current;
      let newlyLit = 0;
      for (let i = 0; i < denseGuide.length; i++) {
        if (!flags[i]) {
          const g = denseGuide[i];
          if (Math.hypot(pt.x - g.x, pt.y - g.y) <= HIT_TOLERANCE_SQUARE) {
            flags[i] = true;
            newlyLit++;
          }
        }
      }
      if (newlyLit > 0) {
        litCountRef.current += newlyLit;
        const ratio = litCountRef.current / Math.max(1, denseGuide.length);
        coverageRatioRef.current = ratio;
        const nextPct = Math.min(100, Math.round(ratio * 100));
        setCoveragePct(prev => (prev === nextPct ? prev : nextPct));
      }

      if (!startLockedRef.current && denseGuide.length > 0) {
        const s0 = denseGuide[0];
        if (Math.hypot(pt.x - s0.x, pt.y - s0.y) <= 0.28) {
          startLockedRef.current = true;
          const { cx, cy, halfSide } = getStageBox();
          ripplesRef.current.push({
            x: cx + s0.x * halfSide,
            y: cy + s0.y * halfSide,
            r: 12,
            alpha: 1,
          });
          playAppSound('tap', { kidMode: true });
        }
      }

      for (let i = 0; i < 2; i++) {
        const maxLife = 20 + Math.floor(Math.random() * 14);
        sparklesRef.current.push({
          x: screenX + (Math.random() - 0.5) * 8,
          y: screenY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 1.6,
          vy: -0.4 - Math.random() * 1.3,
          r: 1.8 + Math.random() * 2.4,
          color: i === 0 ? '#ffffff' : shape.color,
          life: maxLife,
          maxLife,
        });
      }
    },
    [denseGuide, getStageBox, shape.color]
  );

  // Persistent 60fps canvas render loop with integer DPR guard
  useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      const t = (now - start) / 1000;
      const canvas = canvasRef.current;
      if (canvas) {
        const { w, h, cx, cy, halfSide } = getStageBox();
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

          const toScreen = (pt: Pt) => ({
            x: cx + pt.x * halfSide,
            y: cy + pt.y * halfSide,
          });

          const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(w, h) * 0.75);
          bg.addColorStop(0, '#142921');
          bg.addColorStop(1, '#0b1713');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, w, h);

          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.lineWidth = 7;
          ctx.setLineDash([12, 12]);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          shape.points.forEach((pt, idx) => {
            const sp = toScreen(pt);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.stroke();
          ctx.restore();

          const flags = litFlagsRef.current;
          ctx.save();
          ctx.fillStyle = 'rgba(52, 211, 153, 0.45)';
          for (let i = 0; i < denseGuide.length; i += 2) {
            if (!flags[i]) continue;
            const sp = toScreen(denseGuide[i]);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          if (!gradedRef.current && denseGuide.length > 4) {
            const s0 = toScreen(denseGuide[0]);
            const s1 = toScreen(denseGuide[4]);
            const angle = Math.atan2(s1.y - s0.y, s1.x - s0.x);
            const pulse = 1 + Math.sin(t * 4.2) * 0.16;

            const arrowDist = 26;
            const ax = s0.x + Math.cos(angle) * arrowDist;
            const ay = s0.y + Math.sin(angle) * arrowDist;
            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(angle);
            ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-5, -6);
            ctx.lineTo(-5, 6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            ctx.save();
            ctx.fillStyle = startLockedRef.current
              ? 'rgba(52, 211, 153, 0.32)'
              : 'rgba(250, 204, 21, 0.28)';
            ctx.beginPath();
            ctx.arc(s0.x, s0.y, 17 * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = startLockedRef.current ? '#34d399' : '#facc15';
            ctx.beginPath();
            ctx.arc(s0.x, s0.y, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
          }

          if (ripplesRef.current.length > 0) {
            ripplesRef.current = ripplesRef.current.filter(rp => rp.alpha > 0.02);
            ripplesRef.current.forEach(rp => {
              rp.r += 1.9;
              rp.alpha *= 0.91;
              ctx.save();
              ctx.strokeStyle = `rgba(250, 204, 21, ${rp.alpha})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
          }

          ctx.save();
          ctx.strokeStyle = shape.color;
          ctx.lineWidth = 11;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.shadowColor = shape.color;
          ctx.shadowBlur = 12;
          strokesRef.current.forEach(st => {
            if (st.length === 1) {
              const sp = toScreen(st[0]);
              ctx.fillStyle = shape.color;
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 5.5, 0, Math.PI * 2);
              ctx.fill();
              return;
            }
            if (st.length < 2) return;
            ctx.beginPath();
            st.forEach((pt, idx) => {
              const sp = toScreen(pt);
              if (idx === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            });
            ctx.stroke();
          });
          ctx.restore();

          if (sparklesRef.current.length > 0) {
            sparklesRef.current = sparklesRef.current.filter(m => m.life > 0);
            sparklesRef.current.forEach(m => {
              m.x += m.vx;
              m.y += m.vy;
              m.life -= 1;
              ctx.save();
              ctx.globalAlpha = m.life / m.maxLife;
              ctx.fillStyle = m.color;
              ctx.beginPath();
              ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            });
          }

          if (confettiRef.current.length > 0) {
            confettiRef.current = confettiRef.current.filter(c => c.life > 0);
            confettiRef.current.forEach(c => {
              c.x += c.vx;
              c.y += c.vy;
              c.vy += 0.14;
              c.vx *= 0.985;
              c.rot += c.vRot;
              c.life -= 1;
              ctx.save();
              ctx.translate(c.x, c.y);
              ctx.rotate(c.rot);
              ctx.globalAlpha = Math.min(1, c.life / 25);
              ctx.fillStyle = c.color;
              ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.66);
              ctx.restore();
            });
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [denseGuide, getStageBox, shape]);

  const getPointerCoords = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      const rect = (canvas || stage)?.getBoundingClientRect();
      if (!rect) return { pt: { x: 0, y: 0 }, sx: 0, sy: 0 };
      const { cx, cy, halfSide } = getStageBox();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        pt: {
          x: (sx - cx) / Math.max(1, halfSide),
          y: (sy - cy) / Math.max(1, halfSide),
        },
        sx,
        sy,
      };
    },
    [getStageBox]
  );

  const beginStrokeAt = useCallback(
    (clientX: number, clientY: number) => {
      if (gradedRef.current) return;
      clearAutoTimer();
      drawingRef.current = true;
      const { pt, sx, sy } = getPointerCoords(clientX, clientY);
      strokesRef.current.push([pt]);
      recordPointCoverage(pt, sx, sy);
    },
    [getPointerCoords, recordPointCoverage]
  );

  const extendStrokeAt = useCallback(
    (clientX: number, clientY: number) => {
      if (!drawingRef.current || gradedRef.current) return;
      const { pt, sx, sy } = getPointerCoords(clientX, clientY);
      const strokes = strokesRef.current;
      if (strokes.length === 0) {
        strokes.push([pt]);
        recordPointCoverage(pt, sx, sy);
        return;
      }
      const current = strokes[strokes.length - 1];
      const prevPt = current[current.length - 1];
      if (prevPt) {
        const dist = Math.hypot(pt.x - prevPt.x, pt.y - prevPt.y);
        if (dist < 0.008) return;
        // Interpolate fast swipes so checkpoints are never skipped
        const steps = Math.min(12, Math.max(1, Math.ceil(dist / 0.04)));
        for (let s = 1; s <= steps; s++) {
          const f = s / steps;
          const ip = { x: prevPt.x + (pt.x - prevPt.x) * f, y: prevPt.y + (pt.y - prevPt.y) * f };
          current.push(ip);
          if (s === steps || s % 2 === 0) recordPointCoverage(ip, sx, sy);
        }
      } else {
        current.push(pt);
        recordPointCoverage(pt, sx, sy);
      }
    },
    [getPointerCoords, recordPointCoverage]
  );

  const finishStroke = useCallback(() => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (!gradedRef.current && coverageRatioRef.current >= AUTO_COMPLETE_COVERAGE) {
      clearAutoTimer();
      autoGradeTimerRef.current = window.setTimeout(() => {
        runGrade();
      }, 450);
    }
  }, [runGrade]);

  // Native non-passive touch + mouse listeners for 100% Android WebView reliability
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onTouchStart = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      const t = e.touches[0] || e.changedTouches[0];
      if (!t) return;
      beginStrokeAt(t.clientX, t.clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      const t = e.touches[0] || e.changedTouches[0];
      if (!t) return;
      extendStrokeAt(t.clientX, t.clientY);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.cancelable) e.preventDefault();
      lastTouchMsRef.current = performance.now();
      finishStroke();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      beginStrokeAt(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      extendStrokeAt(e.clientX, e.clientY);
    };

    const onMouseUp = () => {
      if (performance.now() - lastTouchMsRef.current < 500) return;
      finishStroke();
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
  }, [beginStrokeAt, extendStrokeAt, finishStroke]);

  return (
    <div
      style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)', touchAction: 'none' }}
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen flex-col overflow-hidden bg-slate-950 select-none"
    >
      <style>{`
        @keyframes tracerCardSpring {
          0% { transform: translate(-50%, -50%) scale(0.58); opacity: 0; }
          70% { transform: translate(-50%, -50%) scale(1.06); opacity: 1; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
        }
        @keyframes tracerStarPop {
          0% { transform: scale(0) rotate(-25deg); opacity: 0; }
          75% { transform: scale(1.28) rotate(6deg); opacity: 1; }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
      `}</style>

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
          <span className="font-display text-sm font-extrabold text-amber-200">{shape.name}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300">
            {coveragePct}% Traced
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-1 text-xs font-black text-slate-950">
            <Star size={12} /> {starsEarned}
          </span>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              resetShapeState(denseGuide.length);
            }}
            className="rounded-full bg-white/15 p-2"
            aria-label="Clear shape"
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

        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/85 px-4 py-1 text-[11px] font-bold text-amber-200 shadow-md">
          Touch the yellow dot — lift your finger anytime!
        </div>

        {gradeResult && (
          <div
            style={{ animation: 'tracerCardSpring 380ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards' }}
            className="absolute left-1/2 top-1/2 z-20 w-[86%] max-w-xs rounded-3xl border-2 border-amber-400 bg-slate-900/95 p-5 text-center text-white shadow-2xl"
          >
            <div className="flex justify-center gap-2 text-amber-400">
              {Array.from({ length: 3 }, (_, idx) => {
                const earned = idx < gradeResult.stars;
                return (
                  <div
                    key={idx}
                    style={
                      earned
                        ? {
                            opacity: 0,
                            animation: `tracerStarPop 360ms cubic-bezier(0.22, 1.3, 0.36, 1) ${120 + idx * 130}ms forwards`,
                          }
                        : undefined
                    }
                  >
                    <Star
                      size={30}
                      className={earned ? 'fill-amber-400 text-amber-400 drop-shadow' : 'text-slate-600'}
                    />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 font-display text-4xl font-black text-amber-300">{gradeResult.score}%</div>
            <p className="mt-1 text-sm font-extrabold">{gradeResult.label}</p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap', { kidMode: true });
                  resetShapeState(denseGuide.length);
                }}
                className="rounded-full bg-white/15 px-4 py-2 text-xs font-extrabold text-white"
              >
                Trace Again
              </button>
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap', { kidMode: true });
                  setShapeIdx(i => (i + 1) % SHAPES.length);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-5 py-2 text-xs font-black text-slate-950 shadow-md"
              >
                <Sparkles size={14} /> Next Shape
              </button>
            </div>
          </div>
        )}

        <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center gap-2 rounded-2xl bg-slate-900/90 px-2.5 py-2 text-white shadow-xl backdrop-blur-sm">
          <div className="flex flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto">
            {SHAPES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playAppSound('tap', { kidMode: true });
                  if (idx === shapeIdx) resetShapeState(denseGuide.length);
                  else setShapeIdx(idx);
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  idx === shapeIdx ? 'bg-pink-600 text-white shadow' : 'bg-white/10 text-white/85'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
