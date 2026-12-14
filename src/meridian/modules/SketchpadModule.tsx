import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Download,
  Eraser,
  Highlighter,
  PenTool,
  Redo2,
  Save,
  Trash2,
  Undo2,
  RotateCcw,
} from 'lucide-react';
import type {PaperStyle, SketchItem} from '../types/pda';

interface SketchpadModuleProps {
  sketches: SketchItem[];
  onSaveSketch: (sketch: SketchItem) => void;
  onDeleteSketch: (id: string) => void;
}

const INK_COLORS = [
  {name: 'Ink Black', hex: '#0F172A'},
  {name: 'Cobalt Blue', hex: '#1D4ED8'},
  {name: 'Crimson', hex: '#DC2626'},
  {name: 'Forest', hex: '#15803D'},
  {name: 'Amber', hex: '#D97706'},
];

const PAPER_STYLES: Array<{id: PaperStyle; label: string}> = [
  {id: 'lined', label: 'Ruled'},
  {id: 'dots', label: 'Dot Grid'},
  {id: 'grid', label: 'Graph'},
  {id: 'blank', label: 'Blank'},
];

export const SketchpadModule: React.FC<SketchpadModuleProps> = ({
  sketches,
  onSaveSketch,
  onDeleteSketch,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [inkColor, setInkColor] = useState('#0F172A');
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('lined');
  const [sketchTitle, setSketchTitle] = useState('Quick Sketch');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{x: number; y: number} | null>(null);
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const drawPaperBackground = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, style: PaperStyle) => {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      if (style === 'lined') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let y = 40; y < height; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FECACA';
        ctx.beginPath();
        ctx.moveTo(64, 0);
        ctx.lineTo(64, height);
        ctx.stroke();
      } else if (style === 'grid') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let x = 28; x < width; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = 28; y < height; y += 28) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }
      } else if (style === 'dots') {
        ctx.fillStyle = '#CBD5E1';
        for (let x = 24; x < width; x += 24) {
          for (let y = 24; y < height; y += 24) {
            ctx.beginPath();
            ctx.arc(x, y, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },
    [],
  );

  const pushSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const nextStack = historyRef.current.slice(0, historyIndexRef.current + 1);
    nextStack.push(url);
    if (nextStack.length > 25) nextStack.shift();
    historyRef.current = nextStack;
    historyIndexRef.current = nextStack.length - 1;
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const initCanvas = useCallback(
    (style: PaperStyle) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      drawPaperBackground(ctx, canvas.width, canvas.height, style);
      historyRef.current = [canvas.toDataURL('image/png')];
      historyIndexRef.current = 0;
      syncHistoryFlags();
    },
    [drawPaperBackground, syncHistoryFlags],
  );

  useEffect(() => {
    initCanvas('lined');
  }, [initCanvas]);

  const restoreDataUrl = useCallback((url: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = url;
  }, []);

  const handleUndo = () => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    restoreDataUrl(historyRef.current[historyIndexRef.current]);
    syncHistoryFlags();
  };

  const handleRedo = () => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    restoreDataUrl(historyRef.current[historyIndexRef.current]);
    syncHistoryFlags();
  };

  const getClientPos = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = getClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const nativeEv = e.nativeEvent as PointerEvent;
    const samples =
      typeof nativeEv.getCoalescedEvents === 'function' && nativeEv.getCoalescedEvents().length > 0
        ? nativeEv.getCoalescedEvents()
        : [nativeEv];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const sample of samples) {
      const pt = getClientPos(sample.clientX, sample.clientY);
      const pressure =
        sample.pointerType === 'pen' && sample.pressure > 0
          ? Math.max(0.4, sample.pressure * 1.6)
          : 1;

      if (tool === 'eraser') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = strokeWidth * 5;
        ctx.globalAlpha = 1;
      } else if (tool === 'highlighter') {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = strokeWidth * 4.5;
        ctx.globalAlpha = 0.22;
      } else {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = strokeWidth * pressure;
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPointRef.current = pt;
    }

    ctx.restore();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    pushSnapshot();
  };

  const handleClear = () => {
    initCanvas(paperStyle);
  };

  const handleChangePaper = (nextStyle: PaperStyle) => {
    setPaperStyle(nextStyle);
    initCanvas(nextStyle);
  };

  const handleSaveToGallery = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const now = Date.now();
    const id = activeId ?? `sk-${now}`;
    onSaveSketch({
      id,
      title: sketchTitle.trim() || `Sketch ${new Date().toLocaleDateString()}`,
      dataUrl: canvas.toDataURL('image/png'),
      paperStyle,
      createdAt: now,
      updatedAt: now,
    });
    setActiveId(id);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleDownloadPNG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${(sketchTitle || 'meridian-sketch').toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const handleLoadSketch = (sketch: SketchItem) => {
    setActiveId(sketch.id);
    setSketchTitle(sketch.title);
    setPaperStyle(sketch.paperStyle);
    restoreDataUrl(sketch.dataUrl);
    historyRef.current = [sketch.dataUrl];
    historyIndexRef.current = 0;
    syncHistoryFlags();
  };

  return (
    <div className="space-y-5">
      {/* Stylus Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={sketchTitle}
            onChange={(e) => setSketchTitle(e.target.value)}
            aria-label="Sketch title"
            className="h-9 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-medium text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
          />

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setTool('pen')}
              title="Stylus Pen"
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                tool === 'pen'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              Pen
            </button>
            <button
              type="button"
              onClick={() => setTool('highlighter')}
              title="Highlighter"
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                tool === 'highlighter'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
              Mark
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              title="Eraser"
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                tool === 'eraser'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Erase
            </button>
          </div>

          {/* Ink Colors */}
          <div className="flex items-center gap-1.5 px-1">
            {INK_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => {
                  setInkColor(c.hex);
                  if (tool === 'eraser') setTool('pen');
                }}
                aria-label={c.name}
                style={{backgroundColor: c.hex}}
                className={`h-6 w-6 rounded-full cursor-pointer transition-transform ${
                  inkColor === c.hex && tool !== 'eraser'
                    ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-slate-900 scale-110'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {/* Stroke Width */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="stroke-size" className="text-xs text-slate-500 dark:text-slate-400">
              Tip
            </label>
            <input
              id="stroke-size"
              type="range"
              min={1}
              max={10}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-20 accent-blue-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PAPER_STYLES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleChangePaper(p.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                paperStyle === p.id
                  ? 'bg-slate-900 dark:bg-slate-700 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}

          <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700" />

          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            aria-label="Undo"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            aria-label="Redo"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear canvas"
            className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleDownloadPNG}
            aria-label="Download PNG"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            PNG
          </button>
          <button
            type="button"
            onClick={handleSaveToGallery}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            {savedNotice ? 'Saved' : 'Save Pad'}
          </button>
        </div>
      </div>

      {/* Interactive Canvas */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white shadow-xs">
        <canvas
          ref={canvasRef}
          width={1200}
          height={640}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="block w-full h-[380px] sm:h-[480px] touch-none cursor-crosshair"
        />
      </div>

      {/* Saved Sketch Gallery */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Saved Pads ({sketches.length})
          </h3>
          {activeId && (
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setSketchTitle('Quick Sketch');
                initCanvas(paperStyle);
              }}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Start Blank Pad
            </button>
          )}
        </div>

        {sketches.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Draw with mouse, touch, or stylus above and tap Save Pad to keep handwriting sheets offline.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sketches.map((sk) => (
              <div
                key={sk.id}
                className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]"
              >
                <button
                  type="button"
                  onClick={() => handleLoadSketch(sk)}
                  className="block w-full aspect-[16/10] bg-white overflow-hidden border-b border-slate-100 dark:border-slate-800 cursor-pointer"
                >
                  <img
                    src={sk.dataUrl}
                    alt={sk.title}
                    className="h-full w-full object-cover"
                  />
                </button>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {sk.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {new Date(sk.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteSketch(sk.id)}
                    aria-label={`Delete ${sk.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
