import { useEffect, useMemo, useState } from 'react';
import { BarChart3, Download, NotebookPen, Play } from 'lucide-react';
import { exportForgeDocument } from '../lib/document-forge';
import { buildDocumentOfflineHtml, downloadOfflineHtmlFile } from '../lib/offline-html-export';
import { useI18n } from '../lib/i18n';
import { runMonteCarloSimulation, type MonteCarloResult, type SimPresetId } from '../lib/monte-carlo';
import { useTheme } from '../lib/theme';

interface MonteCarloSimPanelProps {
  incomingTolerance?: { nominalMm: number; toleranceMm: number; shape: 'circle' | 'length' } | null;
  onSendToCalculator: (valueStr: string, label: string) => void;
  onPostToNotes: (title: string, body: string) => void;
}

export function MonteCarloSimPanel({ incomingTolerance, onSendToCalculator, onPostToNotes }: MonteCarloSimPanelProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [preset, setPreset] = useState<SimPresetId>(incomingTolerance ? 'tolerance' : 'fantasy');
  const [trials, setTrials] = useState<number>(2500);

  // Fantasy state
  const [teamAName, setTeamAName] = useState('Patriots Stack');
  const [teamBName, setTeamBName] = useState('Opponent Core');
  const [aFloor, setAFloor] = useState('82');
  const [aProj, setAProj] = useState('108');
  const [aCeil, setACeil] = useState('138');
  const [bFloor, setBFloor] = useState('86');
  const [bProj, setBProj] = useState('105');
  const [bCeil, setBCeil] = useState('129');

  // Head-to-Head state
  const [contA, setContA] = useState('Contender A');
  const [contB, setContB] = useState('Contender B');
  const [aSkill, setASkill] = useState('82');
  const [bSkill, setBSkill] = useState('78');
  const [aClutch, setAClutch] = useState('85');
  const [bClutch, setBClutch] = useState('76');
  const [h2hVar, setH2hVar] = useState('18');

  // Chess state
  const [chessLine, setChessLine] = useState('Sharp Tactical Gambit');
  const [evalEdge, setEvalEdge] = useState('0.45');
  const [blunderPct, setBlunderPct] = useState('16');
  const [oppPrec, setOppPrec] = useState('78');
  const [clockPct, setClockPct] = useState('22');

  // Tolerance state
  const [nomMm, setNomMm] = useState(String(incomingTolerance?.nominalMm ?? 24.26));
  const [tolMm, setTolMm] = useState(String(incomingTolerance?.toleranceMm ?? 0.35));
  const [minSpec, setMinSpec] = useState(String(Number(((incomingTolerance?.nominalMm ?? 24.26) - 0.6).toFixed(2))));
  const [maxSpec, setMaxSpec] = useState(String(Number(((incomingTolerance?.nominalMm ?? 24.26) + 0.6).toFixed(2))));
  const [shape, setShape] = useState<'circle' | 'length'>(incomingTolerance?.shape ?? 'circle');

  const [runNonce, setRunNonce] = useState(0);

  useEffect(() => {
    if (incomingTolerance) {
      setPreset('tolerance');
      setNomMm(String(incomingTolerance.nominalMm));
      setTolMm(String(incomingTolerance.toleranceMm));
      setMinSpec(String(Number((incomingTolerance.nominalMm - Math.max(0.5, incomingTolerance.toleranceMm * 1.8)).toFixed(2))));
      setMaxSpec(String(Number((incomingTolerance.nominalMm + Math.max(0.5, incomingTolerance.toleranceMm * 1.8)).toFixed(2))));
      setShape(incomingTolerance.shape);
      setRunNonce(n => n + 1);
    }
  }, [incomingTolerance]);

  const result: MonteCarloResult = useMemo(() => {
    void runNonce;
    if (preset === 'fantasy') {
      const af = Number(aFloor) || 70, ap = Number(aProj) || 100, ac = Number(aCeil) || 130;
      const bf = Number(bFloor) || 70, bp = Number(bProj) || 100, bc = Number(bCeil) || 130;
      return runMonteCarloSimulation({
        preset: 'fantasy', trials, teamAName, teamBName,
        teamASlots: [{ name: 'Core QB/Lead', floor: af * 0.45, proj: ap * 0.45, ceil: ac * 0.45 }, { name: 'Skill Flex', floor: af * 0.55, proj: ap * 0.55, ceil: ac * 0.55 }],
        teamBSlots: [{ name: 'Opp Lead', floor: bf * 0.5, proj: bp * 0.5, ceil: bc * 0.5 }, { name: 'Opp Flex', floor: bf * 0.5, proj: bp * 0.5, ceil: bc * 0.5 }],
      });
    }
    if (preset === 'head_to_head') {
      return runMonteCarloSimulation({
        preset: 'head_to_head', trials, contenderA: contA, contenderB: contB,
        attributes: [
          { name: 'Skill & Technique', aScore: Number(aSkill) || 75, bScore: Number(bSkill) || 75, weight: 1.3 },
          { name: 'Clutch & Strategy', aScore: Number(aClutch) || 75, bScore: Number(bClutch) || 75, weight: 1.0 },
        ],
        variancePct: Number(h2hVar) || 18, situationalEdgeA: 0,
      });
    }
    if (preset === 'chess') {
      return runMonteCarloSimulation({
        preset: 'chess', trials, lineLabel: chessLine,
        evalEdgePawns: Number(evalEdge) || 0, tacticalBlunderPct: Number(blunderPct) || 15,
        opponentPrecisionPct: Number(oppPrec) || 75, clockPressurePct: Number(clockPct) || 20,
      });
    }
    return runMonteCarloSimulation({
      preset: 'tolerance', trials, nominalMm: Number(nomMm) || 24.26, toleranceMm: Number(tolMm) || 0.35,
      minSpecMm: Number(minSpec) || 23.6, maxSpecMm: Number(maxSpec) || 24.9, shape,
    });
  }, [preset, trials, teamAName, teamBName, aFloor, aProj, aCeil, bFloor, bProj, bCeil, contA, contB, aSkill, bSkill, aClutch, bClutch, h2hVar, chessLine, evalEdge, blunderPct, oppPrec, clockPct, nomMm, tolMm, minSpec, maxSpec, shape, runNonce]);

  const maxBin = Math.max(1, ...result.histogram.map(b => b.count));
  const inputCls = isDark ? 'border-white/15 bg-black/25 text-[#e6e4d8]' : 'border-[#dfd9c7] bg-white text-[#263e37]';

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([['fantasy', 'Fantasy Matchup'], ['head_to_head', 'Head-to-Head'], ['chess', 'Chess Line Risk'], ['tolerance', 'Tolerance & Fit']] as const).map(([id, lbl]) => (
            <button key={id} type="button" onClick={() => setPreset(id)} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${preset === id ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>
              {lbl}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <select value={trials} onChange={e => setTrials(Number(e.target.value))} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${inputCls}`}>
            {[1000, 2500, 5000, 10000].map(n => <option key={n} value={n}>{n.toLocaleString()} trials</option>)}
          </select>
          <button type="button" onClick={() => setRunNonce(n => n + 1)} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">
            <Play size={11} /> {t('runSimulation')}
          </button>
        </div>
      </div>

      {preset === 'fantasy' && (
        <div className="grid gap-2 rounded-2xl border border-current/15 p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <input value={teamAName} onChange={e => setTeamAName(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-semibold ${inputCls}`} />
            <div className="grid grid-cols-3 gap-1.5">
              <label>Floor<input value={aFloor} onChange={e => setAFloor(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
              <label>Proj<input value={aProj} onChange={e => setAProj(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
              <label>Ceil<input value={aCeil} onChange={e => setACeil(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
            </div>
          </div>
          <div className="space-y-1.5">
            <input value={teamBName} onChange={e => setTeamBName(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-semibold ${inputCls}`} />
            <div className="grid grid-cols-3 gap-1.5">
              <label>Floor<input value={bFloor} onChange={e => setBFloor(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
              <label>Proj<input value={bProj} onChange={e => setBProj(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
              <label>Ceil<input value={bCeil} onChange={e => setBCeil(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
            </div>
          </div>
        </div>
      )}

      {preset === 'head_to_head' && (
        <div className="grid gap-2 rounded-2xl border border-current/15 p-3 sm:grid-cols-3">
          <label>Contender A<input value={contA} onChange={e => setContA(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
          <label>Contender B<input value={contB} onChange={e => setContB(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
          <label>Variance %<input value={h2hVar} onChange={e => setH2hVar(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>A Skill (1-100)<input value={aSkill} onChange={e => setASkill(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>B Skill (1-100)<input value={bSkill} onChange={e => setBSkill(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>A/B Clutch ({aClutch}/{bClutch})<div className="grid grid-cols-2 gap-1"><input value={aClutch} onChange={e => setAClutch(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /><input value={bClutch} onChange={e => setBClutch(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></div></label>
        </div>
      )}

      {preset === 'chess' && (
        <div className="grid gap-2 rounded-2xl border border-current/15 p-3 sm:grid-cols-5">
          <label className="sm:col-span-2">Line Name<input value={chessLine} onChange={e => setChessLine(e.target.value)} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`} /></label>
          <label>Eval Edge<input value={evalEdge} onChange={e => setEvalEdge(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>Blunder %<input value={blunderPct} onChange={e => setBlunderPct(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>Opp / Clock %<div className="grid grid-cols-2 gap-1"><input value={oppPrec} onChange={e => setOppPrec(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /><input value={clockPct} onChange={e => setClockPct(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></div></label>
        </div>
      )}

      {preset === 'tolerance' && (
        <div className="grid gap-2 rounded-2xl border border-current/15 p-3 sm:grid-cols-5">
          <label>Nominal (mm)<input value={nomMm} onChange={e => setNomMm(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>± Tol (mm)<input value={tolMm} onChange={e => setTolMm(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>Min Spec<input value={minSpec} onChange={e => setMinSpec(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>Max Spec<input value={maxSpec} onChange={e => setMaxSpec(e.target.value)} className={`w-full rounded-lg border px-2 py-1 font-mono ${inputCls}`} /></label>
          <label>Geometry<select value={shape} onChange={e => setShape(e.target.value as 'circle' | 'length')} className={`w-full rounded-lg border px-2 py-1 ${inputCls}`}><option value="circle">Circle (Ø)</option><option value="length">Length</option></select></label>
        </div>
      )}

      {/* Results + Distribution Bar Chart */}
      <div className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
        <div className="rounded-2xl border border-current/15 p-3 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase opacity-70">{result.primaryPctLabel}</p>
              <p className="font-mono text-2xl font-bold text-[#45695a]">{result.primaryPct}%</p>
            </div>
            <div className="text-right font-mono text-[11px]">
              <p>Median: <strong>{result.median}</strong> {result.metricUnit}</p>
              <p className="opacity-75">P10–P90: {result.p10} to {result.p90}</p>
            </div>
          </div>
          {result.secondaryPctLabel && (
            <p className="text-[11px] font-semibold opacity-80">
              {result.secondaryPctLabel}: {result.secondaryPct}%{result.tertiaryPctLabel ? ` · ${result.tertiaryPctLabel}: ${result.tertiaryPct}%` : ''}
            </p>
          )}
          <div className="flex h-24 items-end gap-1 pt-2">
            {result.histogram.map((b, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
                <div className="w-full rounded-t bg-[#45695a]/80" style={{ height: `${Math.max(4, Math.round((b.count / maxBin) * 76))}px` }} title={`${b.label}: ${b.pct}%`} />
                <span className="text-[8px] opacity-65">{b.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-current/15 p-3 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase opacity-70"><BarChart3 size={12} /> Sensitivity X-Factor</p>
            <p className="font-bold text-[#45695a]">{result.xFactor.label} ({result.xFactor.impactPct}%)</p>
            <p className="text-[11px] leading-relaxed opacity-85">{result.xFactor.explanation}</p>
            {result.summaryLines.map((l, i) => <p key={i} className="text-[11px] opacity-80">• {l}</p>)}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => onSendToCalculator(String(result.median), `Sim Median (${result.metricUnit})`)} className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">
              {t('sendToCalc')}
            </button>
            <button type="button" onClick={() => onPostToNotes(`Monte Carlo: ${result.preset}`, [...result.summaryLines, `X-Factor: ${result.xFactor.explanation}`].join('\n'))} className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold">
              <NotebookPen size={11} /> + Post to Notes
            </button>
            <button
              type="button"
              onClick={() => {
                const html = buildDocumentOfflineHtml({
                  eyebrow: 'Pocket PDA · Monte Carlo Simulation Lab',
                  title: `${result.primaryPctLabel}: ${result.primaryPct}%`,
                  subtitle: `${result.trials.toLocaleString()} client-side trials · Median ${result.median} ${result.metricUnit} (P10–P90: ${result.p10} to ${result.p90})`,
                  badgeText: `X-Factor: ${result.xFactor.label} (${result.xFactor.impactPct}%)`,
                  sections: [
                    { heading: 'Simulation Summary', body: result.xFactor.explanation, bullets: result.summaryLines },
                  ],
                });
                downloadOfflineHtmlFile(`monte-carlo-${result.preset}.html`, html);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold"
            >
              <Download size={11} /> .HTML
            </button>
            {(['pdf', 'docx', 'pptx'] as const).map(fmt => (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  const doc = {
                    title: `${result.primaryPctLabel}: ${result.primaryPct}%`,
                    subtitle: `${result.trials.toLocaleString()} client-side trials · Median ${result.median} ${result.metricUnit} (P10–P90: ${result.p10} to ${result.p90})`,
                    summary: `X-Factor: ${result.xFactor.label} (${result.xFactor.impactPct}%) — ${result.xFactor.explanation}`,
                    sections: [{ heading: 'Simulation Summary', bullets: result.summaryLines }],
                    sources: ['Pocket PDA — Monte Carlo Simulation Lab'],
                  };
                  void exportForgeDocument(fmt, `monte-carlo-${result.preset}`, doc);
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
  );
}
