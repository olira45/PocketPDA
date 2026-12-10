import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser, Sparkles, Undo2 } from 'lucide-react';
import { callAndroidAsync, isRunningInAndroidApp, type InkStroke } from '../lib/pda-db';

interface InkPadProps {
  strokes: InkStroke[];
  onChange: (nextStrokes: InkStroke[], pngDataUrl: string) => void;
  onRecognizedText: (text: string) => void;
  isDark: boolean;
}

const PEN_COLORS = [
  { label: 'Ink', value: '#1f2937' },
  { label: 'Sage', value: '#36594d' },
  { label: 'Navy', value: '#1e3a8a' },
  { label: 'Rust', value: '#9a3412' },
];

const PEN_WIDTHS = [2, 3.5, 5.5];

export default function InkPad({ strokes, onChange, onRecognizedText, isDark }: InkPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeStrokeRef = useRef<InkStroke | null>(null);
  const [penColor, setPenColor] = useState(PEN_COLORS[0].value);
  const [penWidth, setPenWidth] = useState(PEN_WIDTHS[1]);
  const [recognizing, setRecognizing] = useState(false);
  const [inkStatus, setInkStatus] = useState('');

  const drawAll = useCallback((list: InkStroke[], draft?: InkStroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 320;
    const cssH = canvas.clientHeight || 220;
    if (canvas.width !== Math.floor(cssW * dpr) || canvas.height !== Math.floor(cssH * dpr)) {
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, cssW, cssH);

    // Ruled notebook lines for comfortable stylus/finger writing
    ctx.strokeStyle = 'rgba(69, 105, 90, 0.10)';
    ctx.lineWidth = 1;
    for (let y = 32; y < cssH; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cssW, y);
      ctx.stroke();
    }

    const renderStroke = (st: InkStroke) => {
      if (st.points.length === 0) return;
      ctx.strokeStyle = st.color;
      ctx.fillStyle = st.color;
      ctx.lineWidth = st.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (st.points.length === 1) {
        const p = st.points[0];
        ctx.beginPath();
        ctx.arc(p.x, p.y, st.width * 0.55, 0, Math.PI * 2);
        ctx.fill();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length; i++) {
        const prev = st.points[i - 1];
        const cur = st.points[i];
        const midX = (prev.x + cur.x) / 2;
        const midY = (prev.y + cur.y) / 2;
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      }
      const last = st.points[st.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    for (const s of list) renderStroke(s);
    if (draft) renderStroke(draft);
    ctx.restore();
  }, []);

  useEffect(() => {
    drawAll(strokes);
  }, [strokes, drawAll]);

  function exportPng(): string {
    const canvas = canvasRef.current;
    if (!canvas) return '';
    try {
      return canvas.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  function getPoint(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left) * 10) / 10,
      y: Math.round((e.clientY - rect.top) * 10) / 10,
      t: Date.now(),
    };
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    activeStrokeRef.current = { color: penColor, width: penWidth, points: [pt] };
    drawAll(strokes, activeStrokeRef.current);
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (!activeStrokeRef.current) return;
    e.preventDefault();
    activeStrokeRef.current.points.push(getPoint(e));
    drawAll(strokes, activeStrokeRef.current);
  }

  function finishStroke(e: PointerEvent<HTMLCanvasElement>) {
    if (!activeStrokeRef.current) return;
    e.preventDefault();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    const next = [...strokes, finished];
    drawAll(next);
    onChange(next, exportPng());
  }

  function handleUndo() {
    if (strokes.length === 0) return;
    const next = strokes.slice(0, -1);
    drawAll(next);
    onChange(next, next.length ? exportPng() : '');
  }

  function handleClear() {
    if (strokes.length === 0) return;
    drawAll([]);
    onChange([], '');
    setInkStatus('');
  }

  async function handleRecognize() {
    if (strokes.length === 0) {
      setInkStatus('Write something on the pad first.');
      return;
    }
    setInkStatus('');
    if (isRunningInAndroidApp() && window.AndroidBridge?.recognizeInk) {
      setRecognizing(true);
      try {
        const res = await callAndroidAsync<{ ok?: boolean; text?: string; error?: string }>(
          reqId => window.AndroidBridge?.recognizeInk?.(reqId, JSON.stringify(strokes)),
          45000
        );
        if (res.ok && res.text?.trim()) {
          onRecognizedText(res.text.trim());
          setInkStatus('Converted handwriting to editable text below (original ink kept).');
        } else {
          setInkStatus(res.error || 'Could not recognize handwriting yet—your ink strokes are safely saved.');
        }
      } catch (err) {
        setInkStatus((err as Error).message || 'Handwriting recognition failed; ink saved.');
      } finally {
        setRecognizing(false);
      }
    } else {
      setInkStatus(
        'Offline handwriting recognition uses ML Kit inside the Pixel APK. Your handwritten pad is saved as-is, and you can type or edit text below.'
      );
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {PEN_COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              aria-label={`Pen color ${c.label}`}
              onClick={() => setPenColor(c.value)}
              className={`h-6 w-6 rounded-full border-2 ${
                penColor === c.value ? 'scale-110 border-[#45695a] ring-2 ring-[#45695a]/40' : 'border-black/20'
              }`}
              style={{ backgroundColor: c.value }}
            />
          ))}
          <span className="mx-1 h-4 w-px bg-current/15" />
          {PEN_WIDTHS.map((w, idx) => (
            <button
              key={w}
              type="button"
              aria-label={`Pen size ${idx + 1}`}
              onClick={() => setPenWidth(w)}
              className={`grid h-6 w-6 place-items-center rounded-full border ${
                penWidth === w ? 'border-[#45695a] bg-[#45695a]/15' : 'border-current/15'
              }`}
            >
              <span
                className="rounded-full bg-current"
                style={{ width: `${Math.max(4, w * 2)}px`, height: `${Math.max(4, w * 2)}px` }}
              />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokes.length === 0}
            className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
          >
            <Undo2 size={12} /> Undo
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokes.length === 0}
            className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
          >
            <Eraser size={12} /> Clear
          </button>
        </div>
      </div>

      <div className={`overflow-hidden rounded-2xl border ${isDark ? 'border-white/20' : 'border-[#d6d0bd]'}`}>
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="block h-[210px] w-full cursor-crosshair touch-none select-none bg-[#fffdf8]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => void handleRecognize()}
          disabled={recognizing || strokes.length === 0}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 text-[11px] font-semibold text-white disabled:opacity-45"
        >
          <Sparkles size={12} />
          {recognizing ? 'Recognizing ink…' : 'Convert Ink to Text'}
        </button>
        <span className="text-[10px] opacity-65">Stylus &amp; touch · Raw ink always preserved</span>
      </div>

      {inkStatus && <p className="rounded-xl bg-black/5 px-3 py-2 text-[11px] leading-snug">{inkStatus}</p>}
    </div>
  );
}
