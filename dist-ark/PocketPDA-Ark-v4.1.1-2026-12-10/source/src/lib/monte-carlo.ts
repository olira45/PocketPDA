export type SimPresetId = 'fantasy' | 'head_to_head' | 'chess' | 'tolerance';

export interface FantasySlot { name: string; floor: number; proj: number; ceil: number; }
export interface FantasySimConfig { preset: 'fantasy'; trials: number; teamAName: string; teamBName: string; teamASlots: FantasySlot[]; teamBSlots: FantasySlot[]; seed?: number; }
export interface HeadToHeadAttribute { name: string; aScore: number; bScore: number; weight: number; }
export interface HeadToHeadSimConfig { preset: 'head_to_head'; trials: number; contenderA: string; contenderB: string; attributes: HeadToHeadAttribute[]; variancePct: number; situationalEdgeA: number; seed?: number; }
export interface ChessRiskSimConfig { preset: 'chess'; trials: number; lineLabel: string; evalEdgePawns: number; tacticalBlunderPct: number; opponentPrecisionPct: number; clockPressurePct: number; seed?: number; }
export interface ToleranceSimConfig { preset: 'tolerance'; trials: number; nominalMm: number; toleranceMm: number; minSpecMm: number; maxSpecMm: number; shape: 'circle' | 'length'; seed?: number; }
export type MonteCarloConfig = FantasySimConfig | HeadToHeadSimConfig | ChessRiskSimConfig | ToleranceSimConfig;

export interface HistogramBin { label: string; count: number; pct: number; }
export interface MonteCarloResult {
  preset: SimPresetId;
  trials: number;
  primaryPctLabel: string;
  primaryPct: number;
  secondaryPctLabel?: string;
  secondaryPct?: number;
  tertiaryPctLabel?: string;
  tertiaryPct?: number;
  metricUnit: string;
  median: number;
  p10: number;
  p90: number;
  mean: number;
  histogram: HistogramBin[];
  xFactor: { label: string; impactPct: number; explanation: string };
  summaryLines: string[];
}

function makeRng(seed?: number): () => number {
  if (typeof seed !== 'number') return Math.random;
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleNormal(rng: () => number): number {
  return Math.sqrt(-2 * Math.log(Math.max(1e-7, rng()))) * Math.cos(2 * Math.PI * rng());
}

function sampleTriangular(min: number, mode: number, max: number, rng: () => number): number {
  const lo = Math.min(min, mode, max);
  const hi = Math.max(min, mode, max);
  if (hi - lo < 1e-9) return lo;
  const m = Math.min(hi, Math.max(lo, mode));
  const f = (m - lo) / (hi - lo);
  const u = rng();
  return u < f ? lo + Math.sqrt(u * (hi - lo) * (m - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - m));
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const next = sorted[Math.min(sorted.length - 1, base + 1)];
  return sorted[base] + (pos - base) * (next - sorted[base]);
}

function pearsonAbs(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; }
  const mx = sx / n, my = sy / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  const den = Math.sqrt(dx2 * dy2);
  return den < 1e-12 ? 0 : Math.abs(num / den);
}

function buildHistogram(values: number[], binCount = 10, decimals = 1): HistogramBin[] {
  if (values.length === 0) return [];
  const min = Math.min(...values), max = Math.max(...values);
  const span = Math.max(1e-6, max - min);
  const counts = Array<number>(binCount).fill(0);
  for (const v of values) counts[Math.min(binCount - 1, Math.max(0, Math.floor(((v - min) / span) * binCount)))]++;
  return counts.map((count, i) => ({
    label: (min + ((i + 0.5) / binCount) * span).toFixed(decimals),
    count,
    pct: Number(((count / values.length) * 100).toFixed(1)),
  }));
}

export function runMonteCarloSimulation(config: MonteCarloConfig): MonteCarloResult {
  const trials = Math.min(10000, Math.max(1000, Math.round(config.trials || 2500)));
  const rng = makeRng(config.seed);

  if (config.preset === 'fantasy') {
    const margins: number[] = [];
    const slotCols: number[][] = [...config.teamASlots.map(() => []), ...config.teamBSlots.map(() => [])];
    let winsA = 0, totalA = 0, totalB = 0, upsets = 0;
    const favIsA = config.teamASlots.reduce((s, p) => s + p.proj, 0) >= config.teamBSlots.reduce((s, p) => s + p.proj, 0);

    for (let t = 0; t < trials; t++) {
      let scoreA = 0, scoreB = 0;
      config.teamASlots.forEach((s, i) => { const v = sampleTriangular(s.floor, s.proj, s.ceil, rng); scoreA += v; slotCols[i].push(v); });
      config.teamBSlots.forEach((s, i) => { const v = sampleTriangular(s.floor, s.proj, s.ceil, rng); scoreB += v; slotCols[config.teamASlots.length + i].push(v); });
      const margin = scoreA - scoreB;
      margins.push(margin); totalA += scoreA; totalB += scoreB;
      if (margin > 0) winsA++;
      if ((favIsA && margin < 0) || (!favIsA && margin > 0)) upsets++;
    }
    const sorted = margins.slice().sort((a, b) => a - b);
    const allSlots = [...config.teamASlots.map(s => `${config.teamAName}: ${s.name}`), ...config.teamBSlots.map(s => `${config.teamBName}: ${s.name}`)];
    let topIdx = 0, topR = -1;
    slotCols.forEach((col, i) => { const r = pearsonAbs(col, margins); if (r > topR) { topR = r; topIdx = i; } });
    const winPct = Number(((winsA / trials) * 100).toFixed(1));
    const upsetPct = Number(((upsets / trials) * 100).toFixed(1));
    const med = Number(quantile(sorted, 0.5).toFixed(1)), p10 = Number(quantile(sorted, 0.1).toFixed(1)), p90 = Number(quantile(sorted, 0.9).toFixed(1));
    return {
      preset: 'fantasy', trials, primaryPctLabel: `${config.teamAName} Win %`, primaryPct: winPct,
      secondaryPctLabel: 'Upset Odds', secondaryPct: upsetPct, metricUnit: 'pts margin',
      median: med, p10, p90, mean: Number((margins.reduce((a, b) => a + b, 0) / trials).toFixed(1)),
      histogram: buildHistogram(margins, 10, 1),
      xFactor: { label: allSlots[topIdx] || 'Lead Slot', impactPct: Number((topR * 100).toFixed(0)), explanation: `${allSlots[topIdx]} drives the largest outcome swing (${(topR * 100).toFixed(0)}% correlation).` },
      summaryLines: [
        `${config.teamAName} avg ${(totalA / trials).toFixed(1)} vs ${config.teamBName} avg ${(totalB / trials).toFixed(1)} (${trials.toLocaleString()} trials).`,
        `Median margin: ${med >= 0 ? '+' : ''}${med} pts (10th–90th: ${p10} to ${p90}). Upset odds: ${upsetPct}%.`,
      ],
    };
  }

  if (config.preset === 'head_to_head') {
    const gaps: number[] = [];
    const attrCols: number[][] = config.attributes.map(() => []);
    let winsA = 0;
    const totalWeight = Math.max(1, config.attributes.reduce((s, a) => s + Math.max(0.1, a.weight), 0));
    const sigma = Math.max(2, config.variancePct * 0.45);
    for (let t = 0; t < trials; t++) {
      let sumGap = config.situationalEdgeA;
      config.attributes.forEach((attr, i) => {
        const w = Math.max(0.1, attr.weight) / totalWeight;
        const delta = ((attr.aScore + sampleNormal(rng) * sigma) - (attr.bScore + sampleNormal(rng) * sigma)) * w;
        attrCols[i].push(delta); sumGap += delta;
      });
      gaps.push(sumGap); if (sumGap > 0) winsA++;
    }
    const sorted = gaps.slice().sort((a, b) => a - b);
    let topIdx = 0, topR = -1;
    attrCols.forEach((col, i) => { const r = pearsonAbs(col, gaps); if (r > topR) { topR = r; topIdx = i; } });
    const winPct = Number(((winsA / trials) * 100).toFixed(1));
    const med = Number(quantile(sorted, 0.5).toFixed(1)), p10 = Number(quantile(sorted, 0.1).toFixed(1)), p90 = Number(quantile(sorted, 0.9).toFixed(1));
    const xf = config.attributes[topIdx]?.name || 'Primary Attribute';
    return {
      preset: 'head_to_head', trials, primaryPctLabel: `${config.contenderA} Win %`, primaryPct: winPct,
      secondaryPctLabel: `${config.contenderB} Win %`, secondaryPct: Number((100 - winPct).toFixed(1)), metricUnit: 'score gap',
      median: med, p10, p90, mean: Number((gaps.reduce((a, b) => a + b, 0) / trials).toFixed(1)),
      histogram: buildHistogram(gaps, 10, 1),
      xFactor: { label: xf, impactPct: Number((topR * 100).toFixed(0)), explanation: `${xf} swings the matchup most strongly (${(topR * 100).toFixed(0)}% correlation).` },
      summaryLines: [
        `${config.contenderA} wins ${winPct}% vs ${config.contenderB} ${(100 - winPct).toFixed(1)}% (${trials.toLocaleString()} runs).`,
        `Median gap: ${med >= 0 ? '+' : ''}${med} (10th–90th: ${p10} to ${p90}).`,
      ],
    };
  }

  if (config.preset === 'chess') {
    const scores: number[] = [], blunderCol: number[] = [], oppCol: number[] = [], clockCol: number[] = [];
    let wins = 0, draws = 0, losses = 0;
    for (let t = 0; t < trials; t++) {
      const blunder = rng() * 100 < config.tacticalBlunderPct ? -(1.4 + rng() * 1.8) : 0;
      const oppSlip = rng() * 100 > config.opponentPrecisionPct ? 0.9 + rng() * 1.1 : 0;
      const clock = (sampleNormal(rng) * config.clockPressurePct) / 100;
      const evalEnd = config.evalEdgePawns + blunder + oppSlip + clock;
      blunderCol.push(blunder); oppCol.push(oppSlip); clockCol.push(clock);
      if (evalEnd >= 0.85) wins++; else if (evalEnd <= -0.85) losses++; else draws++;
      scores.push(evalEnd);
    }
    const sorted = scores.slice().sort((a, b) => a - b);
    const factors = [
      { label: 'Tactical Blunder Risk', r: pearsonAbs(blunderCol, scores) },
      { label: 'Opponent Accuracy', r: pearsonAbs(oppCol, scores) },
      { label: 'Clock Pressure Swing', r: pearsonAbs(clockCol, scores) },
    ].sort((a, b) => b.r - a.r);
    const winPct = Number(((wins / trials) * 100).toFixed(1));
    const drawPct = Number(((draws / trials) * 100).toFixed(1));
    const lossPct = Number(((losses / trials) * 100).toFixed(1));
    const med = Number(quantile(sorted, 0.5).toFixed(2)), p10 = Number(quantile(sorted, 0.1).toFixed(2)), p90 = Number(quantile(sorted, 0.9).toFixed(2));
    return {
      preset: 'chess', trials, primaryPctLabel: 'Practical Win %', primaryPct: winPct,
      secondaryPctLabel: 'Draw %', secondaryPct: drawPct, tertiaryPctLabel: 'Loss %', tertiaryPct: lossPct,
      metricUnit: 'pawns eval', median: med, p10, p90, mean: Number((scores.reduce((a, b) => a + b, 0) / trials).toFixed(2)),
      histogram: buildHistogram(scores, 10, 2),
      xFactor: { label: factors[0].label, impactPct: Number((factors[0].r * 100).toFixed(0)), explanation: `${factors[0].label} is the top swing in "${config.lineLabel}" (${(factors[0].r * 100).toFixed(0)}%).` },
      summaryLines: [
        `"${config.lineLabel}": Win ${winPct}% · Draw ${drawPct}% · Loss ${lossPct}% (${trials.toLocaleString()} runs).`,
        `Median eval: ${med >= 0 ? '+' : ''}${med} pawns (10th–90th: ${p10} to ${p90}).`,
      ],
    };
  }

  const readings: number[] = [], noiseCol: number[] = [];
  let passCount = 0;
  const sigma = Math.max(0.01, config.toleranceMm / 1.96);
  for (let t = 0; t < trials; t++) {
    const err = sampleNormal(rng) * sigma;
    const val = Math.max(0.01, config.nominalMm + err);
    readings.push(val); noiseCol.push(Math.abs(err));
    if (val >= config.minSpecMm && val <= config.maxSpecMm) passCount++;
  }
  const sorted = readings.slice().sort((a, b) => a - b);
  const passPct = Number(((passCount / trials) * 100).toFixed(1));
  const med = Number(quantile(sorted, 0.5).toFixed(2)), p10 = Number(quantile(sorted, 0.1).toFixed(2)), p90 = Number(quantile(sorted, 0.9).toFixed(2));
  const nominalGap = Math.min(Math.abs(config.nominalMm - config.minSpecMm), Math.abs(config.maxSpecMm - config.nominalMm));
  const tight = config.toleranceMm > nominalGap;
  const areaMed = config.shape === 'circle' ? Math.PI * (med / 2) * (med / 2) : med * med;
  return {
    preset: 'tolerance', trials, primaryPctLabel: 'Spec Pass / Fit Rate', primaryPct: passPct,
    secondaryPctLabel: 'Out-of-Spec Rate', secondaryPct: Number((100 - passPct).toFixed(1)), metricUnit: 'mm',
    median: med, p10, p90, mean: Number((readings.reduce((a, b) => a + b, 0) / trials).toFixed(2)),
    histogram: buildHistogram(readings, 10, 2),
    xFactor: {
      label: tight ? 'Tolerance Spread (± mm)' : 'Nominal Center vs Spec Limit',
      impactPct: Number((pearsonAbs(noiseCol, readings) * 100).toFixed(0)),
      explanation: tight ? `±${config.toleranceMm} mm exceeds nearest spec margin (${nominalGap.toFixed(2)} mm).` : `Nominal ${config.nominalMm} mm sits safely inside [${config.minSpecMm}, ${config.maxSpecMm}] mm.`,
    },
    summaryLines: [
      `Pass rate: ${passPct}% inside [${config.minSpecMm}, ${config.maxSpecMm}] mm (${trials.toLocaleString()} runs).`,
      `Median: ${med} mm (${config.shape === 'circle' ? `area ${areaMed.toFixed(1)} mm²` : `${(med / 25.4).toFixed(3)} in`}) · P10–P90: ${p10}–${p90} mm.`,
    ],
  };
}
