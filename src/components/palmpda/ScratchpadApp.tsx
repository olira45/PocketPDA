import { useRef, useState, type PointerEvent } from 'react';
import { Download, Save, Trash2 } from 'lucide-react';
import type { PalmSketch } from '../../lib/palm-data-v2';

const COLORS = ['#f8fafc', '#34d399', '#fbbf24', '#38bdf8', '#fb7185'];
const SIZES = [2, 4, 8];

interface ScratchpadAppProps {
  sketches: PalmSketch[];
  onSaveSketch: (sketch: PalmSketch) => void;
}

export function ScratchpadApp({ sketches, onSaveSketch }: ScratchpadAppProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [color, setColor] = useState(COLORS[0]);
  const [lineWidth, setLineWidth] = useState(4);
  const [title, setTitle] = useState('Quick Sketch');
  const [savedNotice, setSavedNotice] = useState('');

  const getPoint = (ev: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (ev: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(ev.pointerId);
    const { x, y } = getPoint(ev);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    drawingRef.current = true;
  };

  const handleMove = (ev: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getPoint(ev);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSavedNotice('');
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSaveSketch({
      id: `sketch-${Date.now()}`,
      title: title.trim() || 'Quick Sketch',
      dataUrl,
      updatedAt: Date.now(),
    });
    setSavedNotice('Saved to palm_data_v2.');
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${(title.trim() || 'sketch').toLowerCase().replace(/[^a-z0-9-]+/g, '-')}.png`;
    a.click();
  };

  const loadSketch = (sketch: PalmSketch) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setTitle(sketch.title);
    };
    img.src = sketch.dataUrl;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Sketch title"
          className="rounded-lg border border-white/15 bg-[#141820] px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-400"
        />
        <div className="flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              aria-label={`Color ${c}`}
              className={`h-6 w-6 rounded-full border-2 transition ${
                color === c ? 'border-white scale-110' : 'border-transparent'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setLineWidth(s)}
              className={`rounded-full px-2.5 py-1 text-xs ${
                lineWidth === s ? 'bg-emerald-400 text-slate-950 font-semibold' : 'bg-white/10 text-white/80'
              }`}
            >
              {s}px
            </button>
          ))}
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={900}
        height={480}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className="w-full touch-none rounded-2xl border border-white/15 bg-[#0f131b] shadow-inner"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={save}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
          >
            <Save size={13} /> Save
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/85 hover:bg-white/10"
          >
            <Download size={13} /> PNG
          </button>
          <button
            type="button"
            onClick={clearCanvas}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/85 hover:bg-white/10"
          >
            <Trash2 size={13} /> Clear
          </button>
        </div>
        {savedNotice && <span className="text-xs text-emerald-300">{savedNotice}</span>}
      </div>

      {sketches.length > 0 && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <div className="text-xs font-medium text-white/60">Saved Sketches ({sketches.length})</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {sketches.map((sk) => (
              <button
                key={sk.id}
                type="button"
                onClick={() => loadSketch(sk)}
                className="overflow-hidden rounded-xl border border-white/10 bg-[#141820] text-left transition hover:border-emerald-400/50"
              >
                <img src={sk.dataUrl} alt={sk.title} className="aspect-video w-full object-cover" />
                <div className="truncate px-2 py-1 text-[10px] text-white/75">{sk.title}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
