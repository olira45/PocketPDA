import { useEffect, useMemo, useRef, useState } from 'react';
import {
  NotebookPen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import {
  UNIT_FACTORS,
  analyzeGraphFeatures,
  bitwiseCalc,
  calcBreakEven,
  calcMarginVsMarkup,
  calcRoi,
  complexOp,
  complexToPolar,
  convertUnit,
  evaluateMathExpression,
  formatAllBases,
  formatCleanNumber,
  formatEngNotation,
  matrixDet,
  matrixInverse,
  matrixTranspose,
  polarToComplex,
  sampleGraphCurve,
  solveLinearSystem,
  solveOhmsLaw,
  solveProjectile,
  solveRlcResonance,
  solveTvm,
  toMixedFraction,
  vectorOps,
  type UnitCategory,
} from '../lib/calculator-engine';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { CameraMeasurePanel } from './CameraMeasurePanel';
import { MonteCarloSimPanel } from './MonteCarloSimPanel';

export type CalcMode =
  | 'standard'
  | 'scientific'
  | 'graphing'
  | 'engineering'
  | 'business'
  | 'programmer';

interface HistoryItem {
  id: string;
  expr: string;
  result: string;
}

const HISTORY_KEY = 'pocket-library-calc-history-v1';
const MEM_KEY = 'pocket-library-calc-mem-v1';

interface CalculatorModalProps {
  onClose: () => void;
  onPostToNotes: (title: string, body: string) => void;
  onAskWednesday: (prompt: string) => void;
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export default function CalculatorModal({
  onClose,
  onPostToNotes,
  onAskWednesday,
}: CalculatorModalProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [workbenchTab, setWorkbenchTab] = useState<'calc' | 'measure' | 'sim'>('calc');
  const [incomingSimTol, setIncomingSimTol] = useState<{ nominalMm: number; toleranceMm: number; shape: 'circle' | 'length' } | null>(null);
  const [mode, setMode] = useState<CalcMode>('standard');

  // Shared Standard / Scientific expression state
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [ans, setAns] = useState(0);
  const [errMsg, setErrMsg] = useState('');
  const [deg, setDeg] = useState(true);
  const [showFraction, setShowFraction] = useState(false);
  const [memoryVal, setMemoryVal] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem(MEM_KEY) || '0');
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  });
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);

  // Graphing state
  const [y1, setY1] = useState('x^2 - 4');
  const [y2, setY2] = useState('2*x - 1');
  const [y3, setY3] = useState('');
  const [xRange, setXRange] = useState(8);
  const [showTable, setShowTable] = useState(false);
  const [tracePt, setTracePt] = useState<{ x: number; y: number | null } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Engineering state
  const [engTab, setEngTab] = useState<'complex' | 'matrix' | 'vector' | 'solvers' | 'units'>('complex');
  const [c1Re, setC1Re] = useState('3');
  const [c1Im, setC1Im] = useState('4');
  const [c2Re, setC2Re] = useState('1');
  const [c2Im, setC2Im] = useState('-2');
  const [cOp, setCOp] = useState<'add' | 'sub' | 'mul' | 'div'>('add');
  const [polR, setPolR] = useState('5');
  const [polDeg, setPolDeg] = useState('53.13');
  const [matSize, setMatSize] = useState<2 | 3>(2);
  const [matA, setMatA] = useState<string[]>([
    '2', '1', '0',
    '1', '3', '0',
    '0', '0', '1',
  ]);
  const [matBVec, setMatBVec] = useState<string[]>(['5', '7', '1']);
  const [matAction, setMatAction] = useState<'det' | 'inv' | 'trans' | 'solve'>('solve');
  const [vecA, setVecA] = useState<[string, string, string]>(['1', '2', '3']);
  const [vecB, setVecB] = useState<[string, string, string]>(['4', '-5', '6']);
  const [ohmV, setOhmV] = useState('12');
  const [ohmI, setOhmI] = useState('');
  const [ohmR, setOhmR] = useState('4');
  const [rlcL, setRlcL] = useState('0.01');
  const [rlcC, setRlcC] = useState('0.000001');
  const [rlcR, setRlcR] = useState('10');
  const [projV0, setProjV0] = useState('20');
  const [projDeg, setProjDeg] = useState('45');
  const [unitCat, setUnitCat] = useState<UnitCategory>('length');
  const [unitVal, setUnitVal] = useState('10');
  const [unitFrom, setUnitFrom] = useState('ft');
  const [unitTo, setUnitTo] = useState('m');

  // Business state
  const [tvmN, setTvmN] = useState('60');
  const [tvmIy, setTvmIy] = useState('0.5');
  const [tvmPv, setTvmPv] = useState('-20000');
  const [tvmPmt, setTvmPmt] = useState('377.42');
  const [tvmFv, setTvmFv] = useState('0');
  const [tvmResult, setTvmResult] = useState('');
  const [bizCost, setBizCost] = useState('60');
  const [bizPrice, setBizPrice] = useState('100');
  const [bizFixed, setBizFixed] = useState('5000');
  const [bizVar, setBizVar] = useState('40');

  // Programmer state
  const [progBits, setProgBits] = useState<8 | 16 | 32>(32);
  const [progA, setProgA] = useState('42');
  const [progB, setProgB] = useState('15');
  const [progOp, setProgOp] = useState<'NONE' | 'AND' | 'OR' | 'XOR' | 'NOT' | 'LSH' | 'RSH'>('AND');

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 30)));
    } catch {}
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(MEM_KEY, String(memoryVal));
    } catch {}
  }, [memoryVal]);

  function evaluateNow(raw = expr) {
    if (!raw.trim()) return;
    try {
      const out = evaluateMathExpression(raw, { deg, ans });
      setResult(out.formatted);
      setAns(out.value);
      setErrMsg('');
      setHistory(prev => [{ id: `h-${Date.now()}`, expr: raw, result: out.formatted }, ...prev.slice(0, 24)]);
    } catch (e) {
      setErrMsg((e as Error).message || 'Error');
    }
  }

  function appendToken(tok: string) {
    setErrMsg('');
    setExpr(prev => `${prev}${tok}`);
  }

  // Graphing Analysis
  const graphAnalysis = useMemo(() => {
    if (mode !== 'graphing') return null;
    return analyzeGraphFeatures(y1, y2, -xRange, xRange, deg);
  }, [mode, y1, y2, xRange, deg]);

  // Render Graphing Canvas scaled to devicePixelRatio for razor-sharp retina lines
  useEffect(() => {
    if (mode !== 'graphing' || showTable) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = typeof window !== 'undefined' ? Math.max(1, window.devicePixelRatio || 1) : 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 560));
    const h = Math.max(180, Math.round(rect.height || 250));
    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const xMin = -xRange;
    const xMax = xRange;
    const yMin = -(xRange * (h / w));
    const yMax = -yMin;

    const toPx = (x: number, y: number) => ({
      px: ((x - xMin) / (xMax - xMin)) * w,
      py: h - ((y - yMin) / (yMax - yMin)) * h,
    });

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#141f1a' : '#fffdf7';
    ctx.fillRect(0, 0, w, h);

    // Gridlines
    const step = xRange <= 5 ? 1 : xRange <= 14 ? 2 : 5;
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(38,62,55,0.09)';
    ctx.lineWidth = 1;
    for (let gx = Math.ceil(xMin / step) * step; gx <= xMax; gx += step) {
      const { px } = toPx(gx, 0);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
    }
    for (let gy = Math.ceil(yMin / step) * step; gy <= yMax; gy += step) {
      const { py } = toPx(0, gy);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Axes
    const origin = toPx(0, 0);
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.35)' : 'rgba(38,62,55,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, origin.py);
    ctx.lineTo(w, origin.py);
    ctx.moveTo(origin.px, 0);
    ctx.lineTo(origin.px, h);
    ctx.stroke();

    const curves: Array<[string, string]> = [
      [y1, '#45695a'],
      [y2, '#c06c4e'],
      [y3, '#4e6b8a'],
    ];
    for (const [formula, color] of curves) {
      if (!formula.trim()) continue;
      const pts = sampleGraphCurve(formula, xMin, xMax, 420, deg);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      let penDown = false;
      for (const p of pts) {
        if (p.y === null || p.y < yMin * 2 || p.y > yMax * 2) {
          penDown = false;
          continue;
        }
        const { px, py } = toPx(p.x, p.y);
        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }

    if (graphAnalysis) {
      for (const rx of graphAnalysis.roots.slice(0, 8)) {
        const { px, py } = toPx(rx, 0);
        ctx.fillStyle = '#45695a';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pt of graphAnalysis.intersections.slice(0, 6)) {
        const { px, py } = toPx(pt.x, pt.y);
        ctx.fillStyle = '#2d7ff9';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (tracePt && tracePt.y !== null) {
      const { px, py } = toPx(tracePt.x, tracePt.y);
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(38,62,55,0.28)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#c06c4e';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [mode, showTable, y1, y2, y3, xRange, deg, isDark, tracePt, graphAnalysis]);

  function handleCanvasTrace(clientX: number) {
    const canvas = canvasRef.current;
    if (!canvas || !y1.trim()) return;
    const rect = canvas.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const x = -xRange + frac * (xRange * 2);
    try {
      const r = evaluateMathExpression(y1, { deg, x });
      setTracePt({ x: Number(x.toFixed(3)), y: Number(r.value.toFixed(4)) });
    } catch {
      setTracePt({ x: Number(x.toFixed(3)), y: null });
    }
  }

  // Computed Engineering summary strings for UI + Notes export
  const complexOutput = useMemo(() => {
    try {
      const a = { re: Number(c1Re) || 0, im: Number(c1Im) || 0 };
      const b = { re: Number(c2Re) || 0, im: Number(c2Im) || 0 };
      const res = complexOp(cOp, a, b);
      const pol = complexToPolar(res);
      const polConv = polarToComplex(Number(polR) || 0, Number(polDeg) || 0);
      return {
        rect: `${formatCleanNumber(res.re)} ${res.im >= 0 ? '+' : '-'} ${formatCleanNumber(Math.abs(res.im))}i`,
        polar: `${formatCleanNumber(pol.r)} ∠ ${formatCleanNumber(pol.thetaDeg)}°`,
        polarToRect: `${formatCleanNumber(polConv.re)} ${polConv.im >= 0 ? '+' : '-'} ${formatCleanNumber(Math.abs(polConv.im))}i`,
      };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [c1Re, c1Im, c2Re, c2Im, cOp, polR, polDeg]);

  const matrixOutput = useMemo(() => {
    try {
      const grid: number[][] = [];
      for (let r = 0; r < matSize; r++) {
        const row: number[] = [];
        for (let c = 0; c < matSize; c++) {
          row.push(Number(matA[r * 3 + c]) || 0);
        }
        grid.push(row);
      }
      if (matAction === 'det') {
        return `det(A) = ${formatCleanNumber(matrixDet(grid))}`;
      }
      if (matAction === 'trans') {
        return matrixTranspose(grid)
          .map(row => `[ ${row.map(formatCleanNumber).join(', ')} ]`)
          .join('\n');
      }
      if (matAction === 'inv') {
        return matrixInverse(grid)
          .map(row => `[ ${row.map(formatCleanNumber).join(', ')} ]`)
          .join('\n');
      }
      const bVec = matBVec.slice(0, matSize).map(v => Number(v) || 0);
      const sol = solveLinearSystem(grid, bVec);
      return sol.map((v, i) => `x${i + 1} = ${formatCleanNumber(v)}`).join(' · ');
    } catch (e) {
      return (e as Error).message;
    }
  }, [matSize, matA, matBVec, matAction]);

  const vectorResult = useMemo(() => {
    const a: [number, number, number] = [Number(vecA[0]) || 0, Number(vecA[1]) || 0, Number(vecA[2]) || 0];
    const b: [number, number, number] = [Number(vecB[0]) || 0, Number(vecB[1]) || 0, Number(vecB[2]) || 0];
    return vectorOps(a, b);
  }, [vecA, vecB]);

  const unitOptions = useMemo(
    () => (unitCat === 'temperature' ? ['°C', '°F', 'K'] : Object.keys(UNIT_FACTORS[unitCat])),
    [unitCat]
  );

  const unitConvertedText = useMemo(() => {
    try {
      const from = unitOptions.includes(unitFrom) ? unitFrom : unitOptions[0];
      const to = unitOptions.includes(unitTo) ? unitTo : unitOptions[1] || unitOptions[0];
      const v = convertUnit(unitCat, Number(unitVal) || 0, from, to);
      return `${unitVal || 0} ${from} = ${formatCleanNumber(v)} ${to}`;
    } catch {
      return 'Select matching units';
    }
  }, [unitCat, unitVal, unitFrom, unitTo, unitOptions]);

  const programmerEval = useMemo(() => {
    const aNum = parseInt(progA.trim() || '0', 10) || 0;
    const bNum = parseInt(progB.trim() || '0', 10) || 0;
    const activeVal = progOp === 'NONE' ? aNum : bitwiseCalc(progOp, aNum, bNum, progBits);
    return formatAllBases(activeVal, progBits);
  }, [progA, progB, progOp, progBits]);

  function buildCurrentBridgeSummary(): { title: string; body: string; prompt: string } {
    if (mode === 'standard' || mode === 'scientific') {
      const topHist = history.slice(0, 6).map(h => `• ${h.expr} = ${h.result}`).join('\n');
      return {
        title: `Calculator Tape (${mode === 'scientific' ? 'Scientific' : 'Standard'})`,
        body: `Active Expression: ${expr || result} = ${result}${
          showFraction ? ` (${toMixedFraction(Number(result) || 0)})` : ''
        }${topHist ? `\n\nRecent Tape:\n${topHist}` : ''}`,
        prompt: `Explain simply the math behind ${expr || result} = ${result} step by step.`,
      };
    }
    if (mode === 'graphing') {
      return {
        title: `Graph Plot: y1 = ${y1}`,
        body: `y1 = ${y1}${y2 ? `\ny2 = ${y2}` : ''}${y3 ? `\ny3 = ${y3}` : ''}\nWindow: [-${xRange}, ${xRange}]\nY-Intercept: ${
          graphAnalysis?.yIntercept ?? 'None'
        }\nRoots: ${graphAnalysis?.roots.join(', ') || 'None in window'}\nIntersections: ${
          graphAnalysis?.intersections.map(p => `(${p.x}, ${p.y})`).join(', ') || 'None'
        }`,
        prompt: `Explain simply the behavior, roots, and intercepts of y = ${y1}${y2 ? ` compared with y = ${y2}` : ''}.`,
      };
    }
    if (mode === 'engineering') {
      return {
        title: `Engineering Calculation (${engTab.toUpperCase()})`,
        body:
          engTab === 'complex'
            ? `Complex Op: ${'rect' in complexOutput ? `${complexOutput.rect} | Polar: ${complexOutput.polar}` : complexOutput.error}`
            : engTab === 'matrix'
              ? `Matrix (${matSize}x${matSize} ${matAction}):\n${matrixOutput}`
              : engTab === 'vector'
                ? `3D Vectors Dot: ${formatCleanNumber(vectorResult.dot)} | Cross: (${vectorResult.cross.map(formatCleanNumber).join(', ')})`
                : engTab === "solvers" ? "Ohm / RLC / Projectile Solver" : unitConvertedText,
        prompt: `Explain simply how this engineering ${engTab} calculation works in real life.`,
      };
    }
    if (mode === 'business') {
      const m = calcMarginVsMarkup(Number(bizCost) || 0, Number(bizPrice) || 0);
      return {
        title: 'Business & Financial Snapshot',
        body: `TVM Summary: ${tvmResult || `N=${tvmN}, I/Y=${tvmIy}%, PV=${tvmPv}, PMT=${tvmPmt}, FV=${tvmFv}`}\nMargin vs Markup (Cost ${bizCost}, Price ${bizPrice}): Margin ${m.marginPct.toFixed(2)}% | Markup ${m.markupPct.toFixed(2)}%`,
        prompt: `Explain simply the difference between profit margin (${m.marginPct.toFixed(1)}%) and markup (${m.markupPct.toFixed(1)}%), plus Time Value of Money.`,
      };
    }
    return {
      title: `Programmer (${progBits}-bit Base Conversion)`,
      body: `Input A=${progA}, B=${progB}, Op=${progOp}\nDEC: ${programmerEval.signedDec} (unsigned ${programmerEval.unsignedDec})\nHEX: 0x${programmerEval.hex}\nOCT: 0o${programmerEval.oct}\nBIN: ${programmerEval.bin}`,
      prompt: `Explain simply binary representation and bitwise ${progOp} on ${progA} and ${progB}.`,
    };
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  const MODES: Array<[CalcMode, string]> = [
    ['standard', t('calcModeStandard')],
    ['scientific', t('calcModeScientific')],
    ['graphing', t('calcModeGraphing')],
    ['engineering', t('calcModeEngineering')],
    ['business', t('calcModeBusiness')],
    ['programmer', t('calcModeProgrammer')],
  ];

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('calcBreadcrumb')]}
      title={t('calcRoomTitle')}
      subtitle={t('calcRoomSubtitle')}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >
        {/* Shared 3-Tab Workbench Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-current/15 bg-black/[0.03] p-1 dark:bg-white/[0.04]">
          <button type="button" onClick={() => setWorkbenchTab('calc')} className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${workbenchTab === 'calc' ? 'bg-[#45695a] text-white shadow-sm' : 'opacity-80 hover:opacity-100'}`}>
            {t('tabStandardCalc')}
          </button>
          <button type="button" onClick={() => setWorkbenchTab('measure')} className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${workbenchTab === 'measure' ? 'bg-[#45695a] text-white shadow-sm' : 'opacity-80 hover:opacity-100'}`}>
            {t('tabCameraMeasure')}
          </button>
          <button type="button" onClick={() => setWorkbenchTab('sim')} className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${workbenchTab === 'sim' ? 'bg-[#45695a] text-white shadow-sm' : 'opacity-80 hover:opacity-100'}`}>
            {t('tabMonteCarloSim')}
          </button>
        </div>

        {workbenchTab === 'measure' ? (
          <CameraMeasurePanel
            onSendToCalculator={(valStr) => {
              setMode('standard');
              setWorkbenchTab('calc');
              setExpr(valStr);
              setResult(valStr);
              const n = Number(valStr);
              if (Number.isFinite(n)) setAns(n);
            }}
            onSendToSim={(diameterMm, toleranceMm, shape) => {
              setIncomingSimTol({ nominalMm: diameterMm, toleranceMm, shape });
              setWorkbenchTab('sim');
            }}
            onPostToNotes={onPostToNotes}
          />
        ) : workbenchTab === 'sim' ? (
          <MonteCarloSimPanel
            incomingTolerance={incomingSimTol}
            onSendToCalculator={(valStr) => {
              setMode('standard');
              setWorkbenchTab('calc');
              setExpr(valStr);
              setResult(valStr);
              const n = Number(valStr);
              if (Number.isFinite(n)) setAns(n);
            }}
            onPostToNotes={onPostToNotes}
          />
        ) : (
        <>
        {/* 6-Mode Switcher */}
        <div className="flex flex-wrap gap-1.5">
          {MODES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                mode === id ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80 hover:opacity-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="space-y-3 text-xs">
          {(mode === 'standard' || mode === 'scientific') && (
            <div className="grid gap-3 md:grid-cols-[1.35fr_0.9fr]">
              <div className="space-y-2.5">
                <div className="rounded-2xl border border-current/15 p-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase opacity-70">
                    <span>Mem: {memoryVal} · ANS: {ans}</span>
                    {mode === 'scientific' && (
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setDeg(d => !d)} className="rounded bg-[#45695a] px-2 py-0.5 text-white">
                          {deg ? 'DEG' : 'RAD'}
                        </button>
                        <button type="button" onClick={() => setShowFraction(f => !f)} className="rounded border border-current/25 px-2 py-0.5">
                          F↔D
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    aria-label="Calculator expression"
                    value={expr}
                    onChange={e => setExpr(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        evaluateNow();
                      }
                    }}
                    placeholder={t('calcExprPlaceholder')}
                    className={`mt-1.5 w-full rounded-xl border px-3 py-2 font-mono text-sm outline-none ${inputCls}`}
                  />
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="text-[11px] text-[#b24b3a]">{errMsg}</span>
                    <div className="text-right">
                      <p className="font-mono text-xl font-bold text-[#45695a]">
                        {showFraction ? toMixedFraction(Number(result) || 0) : result}
                      </p>
                      {mode === 'scientific' && (
                        <p className={`font-mono text-[10px] ${subText}`}>ENG: {formatEngNotation(Number(result) || 0)}</p>
                      )}
                    </div>
                  </div>
                </div>

                {mode === 'scientific' && (
                  <div className="grid grid-cols-5 gap-1.5">
                    {[
                      ['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['log(', 'log'], ['ln(', 'ln'],
                      ['asin(', 'sin⁻¹'], ['acos(', 'cos⁻¹'], ['atan(', 'tan⁻¹'], ['sqrt(', '√'], ['cbrt(', '∛'],
                      ['sinh(', 'sinh'], ['cosh(', 'cosh'], ['nCr(', 'nCr'], ['nPr(', 'nPr'], ['!', 'n!'],
                      ['pi', 'π'], ['e', 'e'], ['c', 'c'], ['g', 'g'], ['^', 'xʸ'],
                    ].map(([tok, lbl]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => appendToken(tok)}
                        className="rounded-xl border border-current/15 py-1.5 font-semibold hover:bg-black/5"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}

                {/* Memory Bar + Standard Keypad */}
                <div className="grid grid-cols-5 gap-1.5">
                  <button type="button" onClick={() => setMemoryVal(0)} className="rounded-xl border border-current/15 py-1.5 font-semibold">MC</button>
                  <button type="button" onClick={() => appendToken(String(memoryVal))} className="rounded-xl border border-current/15 py-1.5 font-semibold">MR</button>
                  <button type="button" onClick={() => setMemoryVal(m => m + (Number(result) || 0))} className="rounded-xl border border-current/15 py-1.5 font-semibold">M+</button>
                  <button type="button" onClick={() => setMemoryVal(m => m - (Number(result) || 0))} className="rounded-xl border border-current/15 py-1.5 font-semibold">M-</button>
                  <button type="button" onClick={() => appendToken('ANS')} className="rounded-xl border border-current/15 py-1.5 font-semibold">ANS</button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    '(', ')', '%', '/',
                    '7', '8', '9', '*',
                    '4', '5', '6', '-',
                    '1', '2', '3', '+',
                  ].map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => appendToken(k)}
                      className="rounded-xl border border-current/15 py-2.5 text-sm font-semibold hover:bg-black/5"
                    >
                      {k}
                    </button>
                  ))}
                  <button type="button" onClick={() => appendToken('0')} className="rounded-xl border border-current/15 py-2.5 text-sm font-semibold hover:bg-black/5">0</button>
                  <button type="button" onClick={() => appendToken('.')} className="rounded-xl border border-current/15 py-2.5 text-sm font-semibold hover:bg-black/5">.</button>
                  <button
                    type="button"
                    onClick={() => setExpr(prev => prev.slice(0, -1))}
                    className="rounded-xl border border-current/15 py-2.5 text-xs font-semibold hover:bg-black/5"
                  >
                    ⌫ / Back
                  </button>
                  <button
                    type="button"
                    onClick={() => evaluateNow()}
                    className="rounded-xl bg-[#45695a] py-2.5 text-sm font-bold text-white"
                  >
                    =
                  </button>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setExpr('');
                      setResult('0');
                      setErrMsg('');
                    }}
                    className="flex-1 rounded-xl border border-current/15 py-1.5 font-semibold"
                  >
                    {t('clearAll')}
                  </button>
                  <button type="button" onClick={() => appendToken(',')} className="rounded-xl border border-current/15 px-3 py-1.5 font-semibold">
                    , (arg)
                  </button>
                </div>
              </div>

              {/* Clickable History Tape */}
              <div className="rounded-2xl border border-current/15 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">{t('historyLabel')}</span>
                  {history.length > 0 && (
                    <button type="button" onClick={() => setHistory([])} className="inline-flex items-center gap-1 text-[10px] opacity-65 hover:opacity-100">
                      <Trash2 size={11} /> Clear
                    </button>
                  )}
                </div>
                {history.length === 0 ? (
                  <p className={`py-6 text-center text-[11px] ${subText}`}>{t('noCalcYet')}</p>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {history.map(h => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          setExpr(h.expr);
                          setResult(h.result);
                        }}
                        className="w-full rounded-xl border border-current/10 px-2.5 py-1.5 text-left hover:border-[#45695a]"
                      >
                        <p className={`truncate font-mono text-[10px] ${subText}`}>{h.expr}</p>
                        <p className="font-mono text-xs font-bold text-[#45695a]">= {h.result}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {mode === 'graphing' && (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold text-[#45695a]">y1(x) =</span>
                  <input value={y1} onChange={e => setY1(e.target.value)} className={`w-full rounded-xl border px-2.5 py-1.5 font-mono ${inputCls}`} />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#c06c4e]">y2(x) =</span>
                  <input value={y2} onChange={e => setY2(e.target.value)} className={`w-full rounded-xl border px-2.5 py-1.5 font-mono ${inputCls}`} />
                </label>
                <label className="space-y-1">
                  <span className="font-bold text-[#4e6b8a]">y3(x) =</span>
                  <input value={y3} onChange={e => setY3(e.target.value)} placeholder="sin(x)" className={`w-full rounded-xl border px-2.5 py-1.5 font-mono ${inputCls}`} />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => setXRange(r => Math.max(2, Math.round(r * 0.7)))} className="rounded-full border border-current/20 px-2.5 py-1 font-semibold">+ Zoom In</button>
                  <button type="button" onClick={() => setXRange(r => Math.min(50, Math.round(r * 1.4)))} className="rounded-full border border-current/20 px-2.5 py-1 font-semibold">- Zoom Out</button>
                  <button type="button" onClick={() => setXRange(8)} className="rounded-full border border-current/20 px-2.5 py-1 font-semibold">Reset View</button>
                  <button type="button" onClick={() => setShowTable(t => !t)} className="rounded-full bg-[#45695a] px-3 py-1 font-semibold text-white">
                    {showTable ? 'Plot Canvas' : 'Table of Values'}
                  </button>
                </div>
                {tracePt && (
                  <span className="font-mono text-[11px] font-semibold text-[#c06c4e]">
                    Trace: x={tracePt.x}, y1={tracePt.y ?? 'undef'}
                  </span>
                )}
              </div>

              {!showTable ? (
                <canvas
                  ref={canvasRef}
                  onPointerDown={e => handleCanvasTrace(e.clientX)}
                  onPointerMove={e => { if (e.buttons === 1) handleCanvasTrace(e.clientX); }}
                  className="h-[250px] w-full cursor-crosshair rounded-2xl border border-current/15 touch-none"
                />
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-2xl border border-current/15 p-2">
                  <table className="w-full font-mono text-[11px]">
                    <thead>
                      <tr className="border-b border-current/15 text-left opacity-70">
                        <th className="py-1">x</th>
                        <th>y1(x)</th>
                        <th>y2(x)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[-5, -3, -2, -1, 0, 1, 2, 3, 5].map(xv => {
                        const evalSafely = (f: string) => {
                          if (!f.trim()) return '—';
                          try { return evaluateMathExpression(f, { deg, x: xv }).formatted; } catch { return 'undef'; }
                        };
                        return (
                          <tr key={xv} className="border-b border-current/10">
                            <td className="py-1 font-bold">{xv}</td>
                            <td>{evalSafely(y1)}</td>
                            <td>{evalSafely(y2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {graphAnalysis && (
                <div className="flex flex-wrap gap-2 rounded-xl border border-current/15 p-2.5 text-[11px]">
                  <span><strong>{t('yInterceptLabel')}</strong> {graphAnalysis.yIntercept ?? '—'}</span>
                  <span><strong>{t('rootsLabel')}</strong> {graphAnalysis.roots.join(', ') || 'None in window'}</span>
                  <span><strong>y1 ∩ y2:</strong> {graphAnalysis.intersections.map(p => `(${p.x}, ${p.y})`).join(', ') || 'None'}</span>
                </div>
              )}
            </div>
          )}

          {mode === 'engineering' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {([
                  ['complex', 'Complex (a+bi / r∠θ)'],
                  ['matrix', '2x2 / 3x3 Matrix'],
                  ['vector', '3D Vectors'],
                  ['solvers', 'Ohm / RLC / Projectile'],
                  ['units', 'Unit Converter'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setEngTab(id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      engTab === id ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {engTab === 'complex' && (
                <div className="space-y-2.5 rounded-2xl border border-current/15 p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <span>z₁:</span>
                      <input value={c1Re} onChange={e => setC1Re(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <span>+</span>
                      <input value={c1Im} onChange={e => setC1Im(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <span>i</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span>z₂:</span>
                      <input value={c2Re} onChange={e => setC2Re(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <span>+</span>
                      <input value={c2Im} onChange={e => setC2Im(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <span>i</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {(['add', 'sub', 'mul', 'div'] as const).map(op => (
                      <button key={op} type="button" onClick={() => setCOp(op)} className={`rounded-lg px-2.5 py-1 font-bold uppercase ${cOp === op ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>
                        {op}
                      </button>
                    ))}
                  </div>
                  {'error' in complexOutput ? (
                    <p className="text-[#b24b3a]">{complexOutput.error}</p>
                  ) : (
                    <p className="font-mono font-bold text-[#45695a]">
                      Rect: {complexOutput.rect} &nbsp;|&nbsp; Polar: {complexOutput.polar}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 border-t border-current/10 pt-2">
                    <span>Polar r∠θ° → Rect:</span>
                    <input value={polR} onChange={e => setPolR(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                    <span>∠</span>
                    <input value={polDeg} onChange={e => setPolDeg(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                    <span className="font-mono font-semibold">= {'polarToRect' in complexOutput ? complexOutput.polarToRect : ''}</span>
                  </div>
                </div>
              )}

              {engTab === 'matrix' && (
                <div className="space-y-2.5 rounded-2xl border border-current/15 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => setMatSize(2)} className={`rounded-full px-3 py-1 font-semibold ${matSize === 2 ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>2x2</button>
                      <button type="button" onClick={() => setMatSize(3)} className={`rounded-full px-3 py-1 font-semibold ${matSize === 3 ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>3x3</button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {([['solve', 'Ax=b'], ['det', 'det(A)'], ['inv', 'A⁻¹'], ['trans', 'Aᵀ']] as const).map(([a, l]) => (
                        <button key={a} type="button" onClick={() => setMatAction(a)} className={`rounded-lg px-2.5 py-1 font-semibold ${matAction === a ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>
                          {l}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${matSize}, 3.5rem)` }}>
                      {Array.from({ length: matSize }).map((_, r) =>
                        Array.from({ length: matSize }).map((__, c) => (
                          <input
                            key={`${r}-${c}`}
                            value={matA[r * 3 + c]}
                            onChange={e => {
                              const next = [...matA];
                              next[r * 3 + c] = e.target.value;
                              setMatA(next);
                            }}
                            className={`rounded-lg border px-2 py-1 text-center font-mono ${inputCls}`}
                          />
                        ))
                      )}
                    </div>
                    {matAction === 'solve' && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase opacity-70">b vector:</span>
                        <div className="flex flex-col gap-1">
                          {Array.from({ length: matSize }).map((_, r) => (
                            <input
                              key={r}
                              value={matBVec[r]}
                              onChange={e => {
                                const next = [...matBVec];
                                next[r] = e.target.value;
                                setMatBVec(next);
                              }}
                              className={`w-14 rounded-lg border px-2 py-1 text-center font-mono ${inputCls}`}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <pre className="whitespace-pre-wrap rounded-xl bg-black/[0.04] p-2.5 font-mono text-xs font-bold text-[#45695a] dark:bg-white/[0.04]">
                    {matrixOutput}
                  </pre>
                </div>
              )}

              {engTab === 'vector' && (
                <div className="space-y-2 rounded-2xl border border-current/15 p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex items-center gap-1">
                      <span>A:</span>
                      {[0, 1, 2].map(idx => (
                        <input
                          key={idx}
                          value={vecA[idx]}
                          onChange={e => {
                            const next: [string, string, string] = [...vecA];
                            next[idx] = e.target.value;
                            setVecA(next);
                          }}
                          className={`w-14 rounded-lg border px-2 py-1 ${inputCls}`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <span>B:</span>
                      {[0, 1, 2].map(idx => (
                        <input
                          key={idx}
                          value={vecB[idx]}
                          onChange={e => {
                            const next: [string, string, string] = [...vecB];
                            next[idx] = e.target.value;
                            setVecB(next);
                          }}
                          className={`w-14 rounded-lg border px-2 py-1 ${inputCls}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl bg-black/[0.04] p-2.5 font-mono text-[11px] dark:bg-white/[0.04]">
                    <p><strong>A · B:</strong> {formatCleanNumber(vectorResult.dot)} &nbsp;|&nbsp; <strong>Angle:</strong> {vectorResult.angleDeg !== null ? `${vectorResult.angleDeg.toFixed(2)}°` : '—'}</p>
                    <p><strong>A × B:</strong> ({vectorResult.cross.map(formatCleanNumber).join(', ')})</p>
                    <p><strong>|A|:</strong> {formatCleanNumber(vectorResult.magA)} &nbsp;|&nbsp; <strong>|B|:</strong> {formatCleanNumber(vectorResult.magB)}</p>
                  </div>
                </div>
              )}

              {engTab === 'solvers' && (
                <div className="space-y-2.5">
                  <div className="rounded-2xl border border-current/15 p-3 space-y-1.5">
                    <p className="font-bold">Ohm’s Law &amp; Electrical Power (leave 1 blank)</p>
                    <div className="flex flex-wrap gap-2">
                      <input placeholder="V (volts)" value={ohmV} onChange={e => setOhmV(e.target.value)} className={`w-24 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <input placeholder="I (amps)" value={ohmI} onChange={e => setOhmI(e.target.value)} className={`w-24 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <input placeholder="R (ohms)" value={ohmR} onChange={e => setOhmR(e.target.value)} className={`w-24 rounded-lg border px-2 py-1 ${inputCls}`} />
                    </div>
                    <p className="font-mono text-[11px] text-[#45695a]">
                      {(() => {
                        try {
                          const r = solveOhmsLaw(
                            ohmV.trim() ? Number(ohmV) : undefined,
                            ohmI.trim() ? Number(ohmI) : undefined,
                            ohmR.trim() ? Number(ohmR) : undefined
                          );
                          return `V=${formatCleanNumber(r.voltageV)}V · I=${formatCleanNumber(r.currentA)}A · R=${formatCleanNumber(r.resistanceOhm)}Ω · P=${formatCleanNumber(r.powerW)}W`;
                        } catch (e) {
                          return (e as Error).message;
                        }
                      })()}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-current/15 p-3 space-y-1.5">
                    <p className="font-bold">RLC Resonance &amp; Projectile Kinematics</p>
                    <div className="flex flex-wrap gap-2">
                      <input placeholder="L (H)" value={rlcL} onChange={e => setRlcL(e.target.value)} className={`w-20 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <input placeholder="C (F)" value={rlcC} onChange={e => setRlcC(e.target.value)} className={`w-24 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <input placeholder="R (Ω)" value={rlcR} onChange={e => setRlcR(e.target.value)} className={`w-20 rounded-lg border px-2 py-1 ${inputCls}`} />
                    </div>
                    <p className="font-mono text-[11px] text-[#45695a]">
                      {(() => {
                        try {
                          const r = solveRlcResonance(Number(rlcL), Number(rlcC), Number(rlcR));
                          return `f₀ = ${formatEngNotation(r.resonantHz)} Hz · ω₀ = ${formatCleanNumber(r.omegaRadS)} rad/s${r.qFactor ? ` · Q = ${formatCleanNumber(r.qFactor)}` : ''}`;
                        } catch (e) {
                          return (e as Error).message;
                        }
                      })()}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span>Projectile v₀(m/s), θ°:</span>
                      <input value={projV0} onChange={e => setProjV0(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <input value={projDeg} onChange={e => setProjDeg(e.target.value)} className={`w-16 rounded-lg border px-2 py-1 ${inputCls}`} />
                      <span className="font-mono text-[11px] text-[#45695a]">
                        {(() => {
                          const p = solveProjectile(Number(projV0) || 0, Number(projDeg) || 0);
                          return `R=${p.rangeM.toFixed(2)}m · H=${p.maxHeightM.toFixed(2)}m · t=${p.flightTimeS.toFixed(2)}s`;
                        })()}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {engTab === 'units' && (
                <div className="space-y-2.5 rounded-2xl border border-current/15 p-3">
                  <div className="flex flex-wrap gap-2">
                    <select value={unitCat} onChange={e => {
                      const cat = e.target.value as UnitCategory;
                      setUnitCat(cat);
                      const opts = cat === 'temperature' ? ['°C', '°F', 'K'] : Object.keys(UNIT_FACTORS[cat]);
                      setUnitFrom(opts[0]);
                      setUnitTo(opts[1] || opts[0]);
                    }} className={`rounded-xl border px-2.5 py-1.5 ${inputCls}`}>
                      {['length', 'area', 'volume', 'mass', 'force', 'pressure', 'torque', 'energy', 'power', 'temperature', 'electrical'].map(c => (
                        <option key={c} value={c}>{c.toUpperCase()}</option>
                      ))}
                    </select>
                    <input value={unitVal} onChange={e => setUnitVal(e.target.value)} className={`w-24 rounded-xl border px-2.5 py-1.5 font-mono ${inputCls}`} />
                    <select value={unitOptions.includes(unitFrom) ? unitFrom : unitOptions[0]} onChange={e => setUnitFrom(e.target.value)} className={`rounded-xl border px-2.5 py-1.5 ${inputCls}`}>
                      {unitOptions.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <span className="self-center">→</span>
                    <select value={unitOptions.includes(unitTo) ? unitTo : unitOptions[0]} onChange={e => setUnitTo(e.target.value)} className={`rounded-xl border px-2.5 py-1.5 ${inputCls}`}>
                      {unitOptions.map(u => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                  <p className="font-mono text-sm font-bold text-[#45695a]">{unitConvertedText}</p>
                </div>
              )}
            </div>
          )}

          {mode === 'business' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-current/15 p-3 space-y-2">
                <p className="font-bold">Time Value of Money (TVM) &amp; Loan Payment Solver</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <label>N (periods)<input value={tvmN} onChange={e => setTvmN(e.target.value)} className={`mt-0.5 w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  <label>I/Y (% per period)<input value={tvmIy} onChange={e => setTvmIy(e.target.value)} className={`mt-0.5 w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  <label>PV ($)<input value={tvmPv} onChange={e => setTvmPv(e.target.value)} className={`mt-0.5 w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  <label>PMT ($)<input value={tvmPmt} onChange={e => setTvmPmt(e.target.value)} className={`mt-0.5 w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  <label>FV ($)<input value={tvmFv} onChange={e => setTvmFv(e.target.value)} className={`mt-0.5 w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['PMT', 'FV', 'PV', 'N', 'I/Y'] as const).map(target => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => {
                        try {
                          const solved = solveTvm({
                            n: Number(tvmN) || 0,
                            iyPct: Number(tvmIy) || 0,
                            pv: Number(tvmPv) || 0,
                            pmt: Number(tvmPmt) || 0,
                            fv: Number(tvmFv) || 0,
                            solveFor: target,
                          });
                          setTvmResult(`Solved ${target} = ${solved.toFixed(4)}`);
                        } catch (e) {
                          setTvmResult((e as Error).message);
                        }
                      }}
                      className="rounded-full bg-[#45695a] px-3 py-1 font-semibold text-white"
                    >
                      Solve {target}
                    </button>
                  ))}
                </div>
                {tvmResult && <p className="font-mono font-bold text-[#45695a]">{tvmResult}</p>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-current/15 p-3 space-y-1.5">
                  <p className="font-bold">Profit Margin vs. Markup &amp; ROI</p>
                  <div className="flex gap-2">
                    <label className="flex-1">Cost ($)<input value={bizCost} onChange={e => setBizCost(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                    <label className="flex-1">Revenue ($)<input value={bizPrice} onChange={e => setBizPrice(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  </div>
                  {(() => {
                    const m = calcMarginVsMarkup(Number(bizCost) || 0, Number(bizPrice) || 0);
                    let roiStr = '';
                    try {
                      roiStr = ` · ROI: ${calcRoi(Number(bizCost) || 0, Number(bizPrice) || 0).roiPct.toFixed(2)}%`;
                    } catch {}
                    return (
                      <p className="font-mono text-[11px] font-semibold text-[#45695a]">
                        Profit: ${m.profit.toFixed(2)} · Margin: {m.marginPct.toFixed(2)}% · Markup: {m.markupPct.toFixed(2)}%{roiStr}
                      </p>
                    );
                  })()}
                </div>

                <div className="rounded-2xl border border-current/15 p-3 space-y-1.5">
                  <p className="font-bold">Break-Even Units</p>
                  <div className="flex gap-2">
                    <label className="flex-1">Fixed ($)<input value={bizFixed} onChange={e => setBizFixed(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                    <label className="flex-1">Var/u ($)<input value={bizVar} onChange={e => setBizVar(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
                  </div>
                  <p className="font-mono text-[11px] font-semibold text-[#45695a]">
                    {(() => {
                      try {
                        const be = calcBreakEven(Number(bizFixed) || 0, Number(bizPrice) || 0, Number(bizVar) || 0);
                        return `${Math.ceil(be.units)} units ($${be.revenue.toFixed(2)} rev at $${bizPrice}/u)`;
                      } catch (e) {
                        return (e as Error).message;
                      }
                    })()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {mode === 'programmer' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {([8, 16, 32] as const).map(b => (
                    <button key={b} type="button" onClick={() => setProgBits(b)} className={`rounded-full px-3 py-1 font-semibold ${progBits === b ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>
                      {b}-bit
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['NONE', 'AND', 'OR', 'XOR', 'NOT', 'LSH', 'RSH'] as const).map(op => (
                    <button key={op} type="button" onClick={() => setProgOp(op)} className={`rounded-lg px-2 py-1 font-bold ${progOp === op ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>
                      {op}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label>Operand A (DEC)<input value={progA} onChange={e => setProgA(e.target.value)} className={`w-full rounded-xl border px-3 py-1.5 font-mono ${inputCls}`} /></label>
                <label>Operand B (DEC / shift)<input value={progB} onChange={e => setProgB(e.target.value)} className={`w-full rounded-xl border px-3 py-1.5 font-mono ${inputCls}`} /></label>
              </div>
              <div className="space-y-1.5 rounded-2xl border border-current/15 p-3 font-mono text-xs">
                <p><strong>HEX:</strong> 0x{programmerEval.hex}</p>
                <p><strong>DEC:</strong> {programmerEval.signedDec} (unsigned: {programmerEval.unsignedDec})</p>
                <p><strong>OCT:</strong> 0o{programmerEval.oct}</p>
                <p className="break-all"><strong>BIN:</strong> {programmerEval.bin}</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Bridges */}
        <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-current/10 pt-3">
          <button
            type="button"
            onClick={() => {
              const info = buildCurrentBridgeSummary();
              onPostToNotes(info.title, info.body);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-[#45695a] hover:bg-[#45695a]/10"
          >
            <NotebookPen size={13} /> {t('postToNotes')}
          </button>
          <button
            type="button"
            onClick={() => {
              const info = buildCurrentBridgeSummary();
              onClose();
              onAskWednesday(info.prompt);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-1.5 text-xs font-semibold text-white"
          >
            <Sparkles size={13} /> {t('askWednesdayExplain')}
          </button>
        </div>
        </>
        )}
    </SpatialRoomShell>
  );
}
