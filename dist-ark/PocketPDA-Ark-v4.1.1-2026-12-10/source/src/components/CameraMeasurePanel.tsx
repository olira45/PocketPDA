import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, CircleDot, Download, Image as ImageIcon, NotebookPen, RotateCcw, Ruler, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { exportForgeDocument } from '../lib/document-forge';
import { buildDocumentOfflineHtml, downloadOfflineHtmlFile } from '../lib/offline-html-export';
import {
  CALIBRATION_PRESETS,
  computeCalibratedMeasurement,
  downscaleImageFileToJpeg,
  parseNumbersFromScannedText,
  scanPhotoImage,
  type CalibrationPresetId,
  type Point2D,
} from '../lib/camera-measure';
import { useI18n } from '../lib/i18n';
import { loadGeminiApiKey, loadStudyPrefs } from '../lib/pda-db';
import { useTheme } from '../lib/theme';

interface CameraMeasurePanelProps {
  onSendToCalculator: (valueStr: string, label: string) => void;
  onSendToSim: (diameterMm: number, toleranceMm: number, shape: 'circle' | 'length') => void;
  onPostToNotes: (title: string, body: string) => void;
}

export function CameraMeasurePanel({ onSendToCalculator, onSendToSim, onPostToNotes }: CameraMeasurePanelProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [photoUrl, setPhotoUrl] = useState('');
  const [photoBase64, setPhotoBase64] = useState('');
  const [preset, setPreset] = useState<CalibrationPresetId>('quarter');
  const [customMm, setCustomMm] = useState('50');
  const [targetMode, setTargetMode] = useState<'circle' | 'line'>('circle');
  const [activeLayer, setActiveLayer] = useState<'target' | 'ref' | 'pan'>('target');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point2D>({ x: 0, y: 0 });
  const [refPts, setRefPts] = useState<[Point2D, Point2D]>([{ x: 70, y: 190 }, { x: 145, y: 190 }]);
  const [targetPts, setTargetPts] = useState<[Point2D, Point2D]>([{ x: 220, y: 110 }, { x: 340, y: 110 }]);
  const [dragState, setDragState] = useState<{ kind: 'ref' | 'target' | 'pan'; idx?: 0 | 1; start: Point2D; origPan: Point2D } | null>(null);
  const [activePin, setActivePin] = useState<{ kind: 'ref' | 'target'; idx: 0 | 1 }>({ kind: 'target', idx: 1 });
  const [nudgeStep, setNudgeStep] = useState<1 | 5>(1);

  const [scanBusy, setScanBusy] = useState(false);
  const [scanModeLabel, setScanModeLabel] = useState('');
  const [scanText, setScanText] = useState('');
  const [scanMsg, setScanMsg] = useState('');

  const refMm = preset === 'custom' ? Math.max(0.1, Number(customMm) || 50) : CALIBRATION_PRESETS[preset].mm;
  const metrics = useMemo(
    () => computeCalibratedMeasurement({ refA: refPts[0], refB: refPts[1], refLengthMm: refMm, targetA: targetPts[0], targetB: targetPts[1], targetMode }),
    [refPts, refMm, targetPts, targetMode]
  );
  const parsedScan = useMemo(() => parseNumbersFromScannedText(scanText), [scanText]);

  const toCanvasLocal = (clientX: number, clientY: number): Point2D => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * 520, y: ((clientY - r.top) / r.height) * 280 };
  };
  const toWorld = (p: Point2D): Point2D => ({ x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = 520, H = 280;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = isDark ? '#121c17' : '#f4efe3';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    if (imgRef.current && photoUrl) {
      const im = imgRef.current;
      const scale = Math.min(W / im.width, H / im.height);
      const dw = im.width * scale, dh = im.height * scale;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(38,62,55,0.1)';
      for (let gx = 0; gx <= W; gx += 26) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy <= H; gy += 26) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
      ctx.fillStyle = isDark ? '#9db0a5' : '#4a6258';
      ctx.font = '13px sans-serif';
      ctx.fillText('Snap or load a photo with a reference coin/card, or drag calipers on the grid', 36, 42);
    }

    // Reference segment (gold/amber)
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2.5 / zoom;
    ctx.beginPath(); ctx.moveTo(refPts[0].x, refPts[0].y); ctx.lineTo(refPts[1].x, refPts[1].y); ctx.stroke();
    refPts.forEach(p => {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6 / zoom, 0, Math.PI * 2); ctx.fill();
    });

    // Target segment or circle ring (emerald)
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.5 / zoom;
    ctx.beginPath(); ctx.moveTo(targetPts[0].x, targetPts[0].y); ctx.lineTo(targetPts[1].x, targetPts[1].y); ctx.stroke();
    if (targetMode === 'circle') {
      const cx = (targetPts[0].x + targetPts[1].x) / 2, cy = (targetPts[0].y + targetPts[1].y) / 2;
      const rad = Math.hypot(targetPts[1].x - targetPts[0].x, targetPts[1].y - targetPts[0].y) / 2;
      ctx.setLineDash([5 / zoom, 4 / zoom]);
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    targetPts.forEach(p => {
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6 / zoom, 0, Math.PI * 2); ctx.fill();
    });

    ctx.restore();

    // 3x Corner Magnifier Loupe around active pin so thumb never hides edges
    const focusPt = activePin.kind === 'ref' ? refPts[activePin.idx] : targetPts[activePin.idx];
    const loupeSize = 86;
    const lx = W - loupeSize - 8;
    const ly = 8;
    ctx.save();
    ctx.beginPath();
    ctx.rect(lx, ly, loupeSize, loupeSize);
    ctx.clip();
    ctx.fillStyle = isDark ? '#121c17' : '#f4efe3';
    ctx.fillRect(lx, ly, loupeSize, loupeSize);
    ctx.translate(lx + loupeSize / 2, ly + loupeSize / 2);
    ctx.scale(3, 3);
    ctx.translate(-focusPt.x, -focusPt.y);
    if (imgRef.current && photoUrl) {
      const im = imgRef.current;
      const scale = Math.min(W / im.width, H / im.height);
      const dw = im.width * scale, dh = im.height * scale;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(38,62,55,0.12)';
      for (let gx = 0; gx <= W; gx += 26) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = 0; gy <= H; gy += 26) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    }
    ctx.restore();
    ctx.strokeStyle = activePin.kind === 'ref' ? '#f59e0b' : '#10b981';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, ly, loupeSize, loupeSize);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(lx + loupeSize / 2 - 10, ly + loupeSize / 2); ctx.lineTo(lx + loupeSize / 2 + 10, ly + loupeSize / 2);
    ctx.moveTo(lx + loupeSize / 2, ly + loupeSize / 2 - 10); ctx.lineTo(lx + loupeSize / 2, ly + loupeSize / 2 + 10);
    ctx.stroke();
  }, [photoUrl, zoom, pan, refPts, targetPts, targetMode, isDark, activePin]);

  const handlePointerDown = (clientX: number, clientY: number) => {
    const loc = toCanvasLocal(clientX, clientY);
    const w = toWorld(loc);
    if (activeLayer === 'pan') {
      setDragState({ kind: 'pan', start: loc, origPan: pan });
      return;
    }
    const checkPts = (pts: [Point2D, Point2D]) => {
      const d0 = Math.hypot(w.x - pts[0].x, w.y - pts[0].y);
      const d1 = Math.hypot(w.x - pts[1].x, w.y - pts[1].y);
      return d0 < d1 ? { idx: 0 as const, d: d0 } : { idx: 1 as const, d: d1 };
    };
    const rHit = checkPts(refPts);
    const tHit = checkPts(targetPts);
    const threshold = 22 / zoom;
    if (activeLayer === 'ref' && rHit.d <= threshold) { setActivePin({ kind: 'ref', idx: rHit.idx }); setDragState({ kind: 'ref', idx: rHit.idx, start: loc, origPan: pan }); }
    else if (tHit.d <= threshold) { setActivePin({ kind: 'target', idx: tHit.idx }); setDragState({ kind: 'target', idx: tHit.idx, start: loc, origPan: pan }); }
    else if (rHit.d <= threshold) { setActivePin({ kind: 'ref', idx: rHit.idx }); setDragState({ kind: 'ref', idx: rHit.idx, start: loc, origPan: pan }); }
    else setDragState({ kind: 'pan', start: loc, origPan: pan });
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!dragState) return;
    const loc = toCanvasLocal(clientX, clientY);
    if (dragState.kind === 'pan') {
      setPan({ x: dragState.origPan.x + (loc.x - dragState.start.x), y: dragState.origPan.y + (loc.y - dragState.start.y) });
      return;
    }
    const w = toWorld(loc);
    const clamped = { x: Math.max(4, Math.min(516, w.x)), y: Math.max(4, Math.min(276, w.y)) };
    if (dragState.kind === 'ref' && dragState.idx !== undefined) {
      setRefPts(p => (dragState.idx === 0 ? [clamped, p[1]] : [p[0], clamped]));
    } else if (dragState.kind === 'target' && dragState.idx !== undefined) {
      setTargetPts(p => (dragState.idx === 0 ? [clamped, p[1]] : [p[0], clamped]));
    }
  };

  async function handleFileSelect(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setScanMsg('');
    try {
      const { dataUrl, base64 } = await downscaleImageFileToJpeg(file);
      const im = new Image();
      im.onload = () => {
        imgRef.current = im;
        setPhotoUrl(dataUrl);
        setPhotoBase64(base64);
        setZoom(1);
        setPan({ x: 0, y: 0 });
      };
      im.src = dataUrl;
    } catch (e) {
      setScanMsg((e as Error).message || 'Could not load image.');
    }
  }

  async function runPhotoExtractor() {
    if (!photoBase64) {
      setScanMsg('Snap or upload a photo first, or type numbers below.');
      return;
    }
    setScanBusy(true);
    setScanMsg('');
    const prefs = loadStudyPrefs();
    const res = await scanPhotoImage({ base64: photoBase64, focus: 'numbers-table', apiKey: loadGeminiApiKey(), localOnly: prefs.localOnly });
    setScanBusy(false);
    setScanModeLabel(res.modeLabel);
    if (res.extractedText) setScanText(res.extractedText);
    if (res.error) setScanMsg(res.error);
    else if (!res.usedAi && !res.extractedText) setScanMsg('Offline Quick Assist active — enter numbers or labels below to extract.');
    else if (!res.usedAi && res.extractedText) setScanMsg(`${res.modeLabel} extracted text cleanly.`);
  }

  const inputCls = isDark ? 'border-white/15 bg-black/25 text-[#e6e4d8]' : 'border-[#dfd9c7] bg-white text-[#263e37]';

  return (
    <div className="space-y-3 text-xs">
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => void handleFileSelect(e.target.files)} />
      <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={e => void handleFileSelect(e.target.files)} />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => cameraRef.current?.click()} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 font-semibold text-white">
            <Camera size={13} /> Take Photo
          </button>
          <button type="button" onClick={() => galleryRef.current?.click()} className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1.5 font-semibold">
            <ImageIcon size={13} /> Load Photo
          </button>
          <button type="button" onClick={() => setTargetMode(m => (m === 'circle' ? 'line' : 'circle'))} className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1.5 font-semibold">
            {targetMode === 'circle' ? <CircleDot size={13} /> : <Ruler size={13} />} {targetMode === 'circle' ? 'Circle / Diameter' : '2-Point Line'}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom(z => Math.max(0.5, Number((z - 0.25).toFixed(2))))} className="rounded-lg border border-current/20 p-1.5"><ZoomOut size={13} /></button>
          <span className="px-1 font-mono text-[11px]">{zoom.toFixed(2)}x</span>
          <button type="button" onClick={() => setZoom(z => Math.min(4, Number((z + 0.25).toFixed(2))))} className="rounded-lg border border-current/20 p-1.5"><ZoomIn size={13} /></button>
          <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="rounded-lg border border-current/20 p-1.5"><RotateCcw size={13} /></button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1.35fr_0.95fr]">
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {([['target', 'Drag Target (Green)'], ['ref', 'Drag Reference (Amber)'], ['pan', 'Pan Canvas']] as const).map(([k, lbl]) => (
              <button key={k} type="button" onClick={() => setActiveLayer(k)} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${activeLayer === k ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>
                {lbl}
              </button>
            ))}
          </div>
          <canvas
            ref={canvasRef}
            width={520}
            height={280}
            onMouseDown={e => handlePointerDown(e.clientX, e.clientY)}
            onMouseMove={e => handlePointerMove(e.clientX, e.clientY)}
            onMouseUp={() => setDragState(null)}
            onMouseLeave={() => setDragState(null)}
            onTouchStart={e => { const t0 = e.touches[0]; if (t0) handlePointerDown(t0.clientX, t0.clientY); }}
            onTouchMove={e => { const t0 = e.touches[0]; if (t0) handlePointerMove(t0.clientX, t0.clientY); }}
            onTouchEnd={() => setDragState(null)}
            className="w-full touch-none rounded-2xl border border-current/20"
          />
          <div className="flex flex-wrap items-center gap-2">
            <select value={preset} onChange={e => setPreset(e.target.value as CalibrationPresetId)} className={`rounded-xl border px-2.5 py-1.5 text-xs ${inputCls}`}>
              {Object.values(CALIBRATION_PRESETS).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            {preset === 'custom' && (
              <input type="number" step="0.1" value={customMm} onChange={e => setCustomMm(e.target.value)} className={`w-24 rounded-xl border px-2 py-1.5 font-mono ${inputCls}`} placeholder="mm" />
            )}
            <span className="text-[11px] opacity-75">Scale: {metrics.pxPerMm} px/mm</span>
          </div>
          {/* Precision Micro-Nudge Pad */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 px-2.5 py-1.5 text-[11px]">
            <div className="flex items-center gap-1">
              <span className="font-semibold opacity-75">Pin:</span>
              {([['target', 0, 'T1'], ['target', 1, 'T2'], ['ref', 0, 'R1'], ['ref', 1, 'R2']] as const).map(([k, i, lbl]) => (
                <button key={lbl} type="button" onClick={() => setActivePin({ kind: k, idx: i })} className={`rounded-full px-2 py-0.5 font-bold ${activePin.kind === k && activePin.idx === i ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>{lbl}</button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setNudgeStep(s => (s === 1 ? 5 : 1))} className="rounded-lg border border-current/20 px-2 py-0.5 font-mono font-bold">{nudgeStep}px</button>
              {([['L', -1, 0, ArrowLeft], ['U', 0, -1, ArrowUp], ['D', 0, 1, ArrowDown], ['R', 1, 0, ArrowRight]] as const).map(([id, dx, dy, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-label={`Nudge ${id}`}
                  onClick={() => {
                    const move = (p: Point2D) => ({ x: Math.max(4, Math.min(516, p.x + dx * nudgeStep)), y: Math.max(4, Math.min(276, p.y + dy * nudgeStep)) });
                    if (activePin.kind === 'ref') setRefPts(p => activePin.idx === 0 ? [move(p[0]), p[1]] : [p[0], move(p[1])]);
                    else setTargetPts(p => activePin.idx === 0 ? [move(p[0]), p[1]] : [p[0], move(p[1])]);
                  }}
                  className="rounded-lg border border-current/20 p-1 hover:bg-black/5"
                >
                  <Icon size={12} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="rounded-2xl border border-current/15 p-3 space-y-1">
            <p className="text-[10px] font-bold uppercase opacity-70">Live Calibrated Readout</p>
            <p className="font-mono text-base font-bold text-[#45695a]">
              {targetMode === 'circle' ? `Ø ${metrics.diameterMm} mm (${metrics.diameterIn} in)` : `L ${metrics.lengthMm} mm (${metrics.lengthIn} in)`}
            </p>
            <p className="font-mono text-[11px]">Radius: {metrics.radiusMm} mm · Circ: {metrics.circumferenceMm} mm</p>
            <p className="font-mono text-[11px]">Area: {metrics.areaMm2} mm² · Est. Tol: ±{metrics.toleranceBandMm} mm</p>
            <div className="mt-2 flex flex-wrap gap-1.5 pt-1">
              <button type="button" onClick={() => onSendToCalculator(String(metrics.diameterMm), targetMode === 'circle' ? 'Measured Diameter (mm)' : 'Measured Length (mm)')} className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">
                {t('sendToCalc')}
              </button>
              <button type="button" onClick={() => onSendToSim(metrics.diameterMm, metrics.toleranceBandMm, targetMode === "circle" ? "circle" : "length")} className="rounded-full border border-[#45695a] px-3 py-1 text-[11px] font-semibold text-[#45695a]">
                {t('sendToSim')}
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-current/15 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">Photo Scan / Number Extractor</span>
              <button type="button" disabled={scanBusy} onClick={() => void runPhotoExtractor()} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50">
                <Sparkles size={11} /> {scanBusy ? 'Scanning…' : t('scanPhoto')}
              </button>
            </div>
            {scanModeLabel && <p className="text-[10px] font-semibold opacity-70">{scanModeLabel}</p>}
            {scanMsg && <p className="text-[11px] text-[#b24b3a]">{scanMsg}</p>}
            <textarea rows={3} value={scanText} onChange={e => setScanText(e.target.value)} placeholder="Extracted numbers/tables appear here (or type/paste values offline)…" className={`w-full rounded-xl border p-2 font-mono text-[11px] ${inputCls}`} />
            {parsedScan.numbers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {parsedScan.numbers.slice(0, 6).map((n, i) => (
                  <button key={i} type="button" onClick={() => onSendToCalculator(String(n), 'Scanned Value')} className="rounded-full border border-current/20 px-2 py-0.5 font-mono text-[10px] hover:bg-black/5">
                    → Calc: {n}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onPostToNotes('Camera Measure & Scan', `Measured: ${metrics.diameterMm} mm (±${metrics.toleranceBandMm} mm), Area: ${metrics.areaMm2} mm²${scanText ? `\n\nScanned:\n${scanText}` : ''}`)} className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold">
                <NotebookPen size={11} /> + Post to Notes
              </button>
              <button
                type="button"
                onClick={() => {
                  const html = buildDocumentOfflineHtml({
                    eyebrow: 'Pocket PDA · Camera Measure & Scan Report',
                    title: targetMode === 'circle' ? `Diameter: ${metrics.diameterMm} mm` : `Length: ${metrics.lengthMm} mm`,
                    subtitle: `Calibration: ${CALIBRATION_PRESETS[preset].label} (${metrics.pxPerMm} px/mm)`,
                    badgeText: `Tolerance ±${metrics.toleranceBandMm} mm`,
                    sections: [
                      {
                        heading: 'Calibrated Geometry',
                        body: '',
                        bullets: [
                          `Diameter / Length: ${metrics.diameterMm} mm (${metrics.diameterIn} in)`,
                          `Radius: ${metrics.radiusMm} mm · Circumference: ${metrics.circumferenceMm} mm`,
                          `Area: ${metrics.areaMm2} mm²`,
                        ],
                      },
                      ...(scanText ? [{ heading: 'Extracted Photo Numbers / Text', body: scanText }] : []),
                    ],
                  });
                  downloadOfflineHtmlFile('camera-measure-report.html', html);
                }}
                className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold"
              >
                <Download size={11} /> .HTML
              </button>
              {(['pdf', 'docx'] as const).map(fmt => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    const doc = {
                      title: targetMode === 'circle' ? `Diameter: ${metrics.diameterMm} mm` : `Length: ${metrics.lengthMm} mm`,
                      subtitle: `Calibration: ${CALIBRATION_PRESETS[preset].label} (${metrics.pxPerMm} px/mm) · Tolerance ±${metrics.toleranceBandMm} mm`,
                      summary: `Calibrated geometry report from Camera Measure & Scan Lab.`,
                      sections: [
                        {
                          heading: 'Calibrated Geometry',
                          bullets: [
                            `Diameter / Length: ${metrics.diameterMm} mm (${metrics.diameterIn} in)`,
                            `Radius: ${metrics.radiusMm} mm · Circumference: ${metrics.circumferenceMm} mm`,
                            `Area: ${metrics.areaMm2} mm²`,
                          ],
                        },
                        ...(scanText ? [{ heading: 'Extracted Photo Numbers / Text', bullets: scanText.split(/\r?\n/).filter(Boolean) }] : []),
                      ],
                      sources: ['Pocket PDA — Camera Measure & Scan'],
                    };
                    void exportForgeDocument(fmt, 'camera-measure-report', doc);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold"
                >
                  <Download size={11} /> .{fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
