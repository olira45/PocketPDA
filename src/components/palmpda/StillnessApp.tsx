import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface BreathingPattern {
  id: string;
  name: string;
  desc: string;
  phases: Array<{ label: string; seconds: number; scale: number }>;
}

const PATTERNS: BreathingPattern[] = [
  {
    id: 'box',
    name: 'Box (4-4-4-4)',
    desc: 'Steady focus & grounding',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.18 },
      { label: 'Hold', seconds: 4, scale: 1.18 },
      { label: 'Exhale', seconds: 4, scale: 0.86 },
      { label: 'Rest', seconds: 4, scale: 0.86 },
    ],
  },
  {
    id: 'calm',
    name: 'Calm (4-7-8)',
    desc: 'Unwind & slow down',
    phases: [
      { label: 'Inhale', seconds: 4, scale: 1.18 },
      { label: 'Hold', seconds: 7, scale: 1.18 },
      { label: 'Exhale', seconds: 8, scale: 0.86 },
    ],
  },
  {
    id: 'resonance',
    name: 'Resonance (5-5)',
    desc: 'Even, unhurried rhythm',
    phases: [
      { label: 'Inhale', seconds: 5, scale: 1.18 },
      { label: 'Exhale', seconds: 5, scale: 0.86 },
    ],
  },
];

export function StillnessApp() {
  const [patternId, setPatternId] = useState('box');
  const [running, setRunning] = useState(false);
  const [elapsedTotal, setElapsedTotal] = useState(0);

  const pattern = PATTERNS.find((p) => p.id === patternId) ?? PATTERNS[0];
  const cycleSeconds = pattern.phases.reduce((sum, ph) => sum + ph.seconds, 0);
  const posInCycle = elapsedTotal % cycleSeconds;

  let acc = 0;
  let activePhase = pattern.phases[0];
  let phaseRemaining = activePhase.seconds;
  for (const ph of pattern.phases) {
    if (posInCycle < acc + ph.seconds) {
      activePhase = ph;
      phaseRemaining = acc + ph.seconds - posInCycle;
      break;
    }
    acc += ph.seconds;
  }

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsedTotal((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const selectPattern = (id: string) => {
    setPatternId(id);
    setRunning(false);
    setElapsedTotal(0);
  };

  const reset = () => {
    setRunning(false);
    setElapsedTotal(0);
  };

  const mins = Math.floor(elapsedTotal / 60);
  const secs = elapsedTotal % 60;

  return (
    <div className="mx-auto max-w-md space-y-6 text-center">
      <div className="flex flex-wrap justify-center gap-2">
        {PATTERNS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPattern(p.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              pattern.id === p.id
                ? 'bg-emerald-400 text-slate-950'
                : 'border border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      <p className="text-xs text-white/60">{pattern.desc}</p>

      <div className="flex h-60 items-center justify-center">
        <div
          className="flex h-44 w-44 flex-col items-center justify-center rounded-full border border-emerald-300/40 bg-emerald-400/15 shadow-inner transition-transform duration-1000 ease-in-out"
          style={{ transform: `scale(${running ? activePhase.scale : 1})` }}
        >
          <span className="text-lg font-semibold text-emerald-100">
            {running ? activePhase.label : 'Ready'}
          </span>
          <span className="mt-1 font-mono text-3xl font-bold text-white">
            {running ? phaseRemaining : pattern.phases[0].seconds}
          </span>
        </div>
      </div>

      <div className="font-mono text-xs text-white/55">
        Session: {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-6 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-300"
        >
          {running ? <Pause size={15} /> : <Play size={15} />}
          {running ? 'Pause' : 'Begin'}
        </button>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white/85 hover:bg-white/10"
        >
          <RotateCcw size={14} /> Reset
        </button>
      </div>
    </div>
  );
}
