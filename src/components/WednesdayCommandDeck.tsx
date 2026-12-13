import React, { useState } from 'react';
import { GoldenOrbCompanion, type OrbVisualState } from './GoldenOrbCompanion';
import { Native64BitEngineStrip } from './Native64BitEngineStrip';
import { sharedGentlemanVoice } from '../lib/voice-service-v61';
import type { LearnerTier, WednesdayGear } from '../lib/wednesday-identity';
import { buildWednesdayCapabilityReceipt, formatCapabilityReceiptMarkdown } from '../lib/wednesday-capability-receipt';

const TIERS: ReadonlyArray<{ id: LearnerTier; badge: string; role: string; ans: string; princ: string; analogy: string; step: string }> = [
  { id: 'K_5', badge: '1 🌱 K-5', role: 'Wonder Storyteller',
    ans: 'Your Audi engine has tiny metal wiper rings that clean oil off cylinder walls, and they slowly get sticky over time.',
    princ: 'Moving metal needs clean oil so parts never grind hot.',
    analogy: 'Like squeezing toothpaste with a loose cap—a tiny bit sneaks past every press.',
    step: 'Park flat, open MMI Car -> Oil Level, and check the bar.' },
  { id: 'G6_8', badge: '2 ⛰️ 6-8', role: 'Honest Coach',
    ans: 'The 2013 Audi Q5 2.0T uses oil when thin piston scraper rings let tiny droplets enter combustion.',
    princ: 'High heat bakes carbon into oil-ring drain holes.',
    analogy: 'Like squeegeeing glass with dried soap stuck to the rubber blade.',
    step: 'Keep 1 qt VW 502 00 5W-40 in the trunk and check MMI every 1,000 miles.' },
  { id: 'G9_12', badge: '3 🚩 9-12', role: 'Mentor',
    ans: 'The EA888 Gen 2 trades low ring friction for economy, making rings prone to coking on 10k-mile intervals.',
    princ: 'Skipped small discipline compounds into mechanical debt.',
    analogy: 'Like ignoring a tiny roof drip until the rafters rot.',
    step: 'Shorten oil changes to 5,000 miles sharp and log the MMI bar.' },
  { id: 'UNDERGRAD_TRADE', badge: '4 🔧 Trade', role: 'Master Craftsman',
    ans: 'On EA888 Gen 2 2.0T TFSI (WA1LFAFP6DA093851), oil burn traces to coked scraper rings or a torn PCV diaphragm.',
    princ: 'Excess crankcase vacuum pulls oil mist past combustion seals on decel.',
    analogy: 'A torn PCV valve acts like drinking through a cracked straw under vacuum.',
    step: 'Warm to 90C, rest 2 min level for MMI level, and check oil-cap vacuum at idle.' },
  { id: 'POST_GRAD', badge: '5 📜 Post-Grad', role: 'Quiet Colleague',
    ans: 'EA888 Gen 2 oil consumption (>0.5 qt/1k mi) reflects thermal polymerization in 1.5mm ring lands plus PCV delta.',
    princ: 'Boundary-layer lubrication degrades non-linearly under soot oxidation.',
    analogy: 'Silted weir channels force overflow regardless of upstream gate tolerances.',
    step: 'Measure crankcase vacuum at dipstick (-25 to -100 mbar) before condemning rings.' },
];

const GATES = [
  { label: '1: Bible', priv: false }, { label: '2: 86 Books', priv: false }, { label: '3: 100k Lexicon', priv: false },
  { label: '4: Schedule', priv: true }, { label: '5: Stillness', priv: true }, { label: '6: Audi Q5', priv: false },
  { label: '7: AES Vault', priv: true },
] as const;

export const WednesdayCommandDeck: React.FC<{
  onSaveNote: (title: string, body: string) => void;
  onDeployVeronica: (prompt: string) => void;
}> = ({ onSaveNote, onDeployVeronica }) => {
  const [tier, setTier] = useState<LearnerTier>('UNDERGRAD_TRADE');
  const [gear, setGear] = useState<WednesdayGear>('LESSON');
  const [guest, setGuest] = useState(false);
  const [orbState, setOrbState] = useState<OrbVisualState>('IDLE');
  const [receipt, setReceipt] = useState('Steward Ready · 0ms Offline Vault');
  const plate = TIERS.find((t) => t.id === tier) ?? TIERS[3];

  const speakPlate = async () => {
    setOrbState('SPEAKING');
    setReceipt(`Baritone Speaking (${gear} · ${plate.role})`);
    await sharedGentlemanVoice.speakGentleman(`${plate.ans} ${plate.analogy} ${plate.step}`, {
      callbacks: { onEnd: () => setOrbState('IDLE') },
    });
    setOrbState('IDLE');
  };

  const fireVeronica = () => {
    setOrbState('VERONICA');
    setReceipt(guest ? 'Veronica 4 Open Rooms (Guest Sealed)' : 'Veronica 7-Gate House Synthesis Lit');
    onDeployVeronica('Deploy Veronica: open the whole house for my daily briefing and Q5 readiness');
    window.setTimeout(() => setOrbState('IDLE'), 4500);
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-amber-500/45 bg-[#0b101b] p-3 text-zinc-100 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 pb-2">
        <div>
          <div className="text-xs font-black tracking-wide text-amber-300">◈ W.E.D.N.E.S.D.A.Y. STEWARD OS v6.1.6</div>
          <div className="text-[10px] text-zinc-400">{plate.role} · {receipt}</div>
        </div>
        <button type="button" onClick={() => setGuest((g) => !g)}
          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${guest ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-zinc-600 bg-zinc-900 text-zinc-300'}`}>
          {guest ? '🔒 Guest Mode ON' : '🔓 Guest Mode OFF'}
        </button>
      </div>

      <Native64BitEngineStrip subsystem="86 BOOKS · 100K MATRIX" lookupMs={11} ramMb={41.8} compact />

      <div className="grid grid-cols-5 gap-1">
        {TIERS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTier(t.id)}
            className={`rounded-lg border px-1 py-1.5 text-[10px] font-bold transition ${tier === t.id ? 'border-amber-400 bg-amber-500/25 text-amber-200' : 'border-zinc-700 bg-zinc-900/80 text-zinc-400'}`}>
            {t.badge}
          </button>
        ))}
      </div>

      <div className="flex flex-col items-center gap-2 rounded-xl border border-amber-500/25 bg-gradient-to-b from-amber-950/35 to-[#0b101b] p-3">
        <GoldenOrbCompanion state={orbState} sizePx={76} onActivate={() => void speakPlate()} onSpinWonder={fireVeronica} label="Speak with W.E.D.N.E.S.D.A.Y." />
        <div className="flex flex-wrap justify-center gap-1">
          {GATES.map((g) => {
            const sealed = guest && g.priv;
            return (
              <span key={g.label} className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${sealed ? 'border-rose-500/60 bg-rose-950/50 text-rose-300' : orbState === 'VERONICA' ? 'border-amber-400 bg-amber-500/25 text-amber-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}>
                {sealed ? `🔒 ${g.label}` : g.label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1">
        {([['ERRAND', '🚗 Errand'], ['LESSON', '📖 Lesson'], ['VOLLEY', '⚔️ Volley'], ['PASTORAL_BROTHER', '🕊️ Pastoral']] as const).map(([id, lbl]) => (
          <button key={id} type="button" onClick={() => setGear(id)}
            className={`rounded-lg border py-1.5 text-[10px] font-bold ${gear === id ? 'border-sky-400 bg-sky-500/20 text-sky-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}>
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-zinc-800 bg-[#121826] p-2.5"><div className="text-[9px] font-black text-amber-300">1. DIRECT ANSWER</div><p className="mt-1 text-[11px] leading-snug">{plate.ans}</p></div>
        <div className="rounded-xl border border-zinc-800 bg-[#121826] p-2.5"><div className="text-[9px] font-black text-sky-300">2. CORE PRINCIPLE</div><p className="mt-1 text-[11px] leading-snug">{plate.princ}</p></div>
        <div className="rounded-xl border border-zinc-800 bg-[#121826] p-2.5"><div className="text-[9px] font-black text-violet-300">3. EVERYDAY ANALOGY</div><p className="mt-1 text-[11px] leading-snug">{plate.analogy}</p></div>
        <div className="rounded-xl border border-zinc-800 bg-[#121826] p-2.5"><div className="text-[9px] font-black text-emerald-300">4. CONCRETE ACTION</div><p className="mt-1 text-[11px] leading-snug">{plate.step}</p></div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => void speakPlate()} className="flex-1 rounded-xl bg-amber-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-amber-500">🎙️ Speak Baritone</button>
        <button type="button" onClick={fireVeronica} className="flex-1 rounded-xl bg-sky-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-sky-500">⚡ Deploy Veronica</button>
        <button type="button" onClick={() => { onSaveNote(`Wednesday (${plate.role})`, `${plate.ans}\n\nPrinciple: ${plate.princ}\nAnalogy: ${plate.analogy}\nNext Step: ${plate.step}`); setReceipt('Saved 4-Quadrant Card to Notes'); }}
          className="rounded-xl border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-[11px] font-bold text-amber-200">📌 Save Card</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-amber-500/30 bg-[#090d16] px-2.5 py-2">
        <span className="text-[10px] font-bold text-amber-200">
          🧾 DB Receipt · NotebookLM · AI Studios · Aggie · Alpha · Air
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(JSON.stringify(buildWednesdayCapabilityReceipt(), null, 2));
              setReceipt('Copied v6.1.6 JSON Receipt for Alpha / Air / Aggie');
            }}
            className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
          >
            📋 JSON
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(formatCapabilityReceiptMarkdown());
              setReceipt('Copied v6.1.6 Markdown Receipt for NotebookLM / AI Studios');
            }}
            className="rounded-lg border border-sky-400/50 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/25"
          >
            📝 Markdown
          </button>
        </div>
      </div>
    </div>
  );
};
