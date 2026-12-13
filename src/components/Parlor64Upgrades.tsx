import React, { useState } from 'react';
import { sharedGentlemanVoice } from '../lib/voice-service-v61';
import type { LearnerTier } from '../lib/wednesday-identity';

const COACH_TIERS: ReadonlyArray<{ id: LearnerTier; label: string }> = [
  { id: 'K_5', label: '1 🌱 K-5' }, { id: 'G6_8', label: '2 ⛰️ 6-8' },
  { id: 'G9_12', label: '3 🚩 9-12' }, { id: 'UNDERGRAD_TRADE', label: '4 🔧 Trade' },
  { id: 'POST_GRAD', label: '5 📜 PG' },
];

export const ChessCornerCoachCard: React.FC<{
  status: string; movesCount: number; turnLabel: string; remark: string;
}> = ({ status, movesCount, turnLabel, remark }) => {
  const [tier, setTier] = useState<LearnerTier>('G6_8');
  const tip = status === 'check'
    ? tier === 'K_5' ? 'Your King is under attack. Block the lane, capture the attacker, or step to a safe square.'
      : tier === 'POST_GRAD' ? 'King in check: evaluate forced interposition, capture, or flight squares before conceding tempo.'
      : 'Check alert: look for a capture or block that protects your King while keeping your pieces active.'
    : movesCount < 6
      ? tier === 'K_5' ? 'Bring your Knights and Bishops off the back row and guard the four middle squares.'
        : tier === 'POST_GRAD' ? 'Opening phase: prioritize central pawn leverage, minor-piece tempo, and King safety via castling.'
        : 'Opening discipline: develop Knights before Bishops, claim the center, and prepare to castle.'
      : tier === 'K_5' ? 'Before you move, check if any of your pieces is standing alone without a friend guarding it.'
        : tier === 'POST_GRAD' ? 'Middlegame scan: audit loose pieces, pin geometry, and open files before committing pawn breaks.'
        : 'Tactical scan: look for undefended pieces, Knight forks, and open files before committing your move.';
  const questDone = movesCount >= 6;

  return (
    <div className="space-y-2 rounded-2xl border border-amber-500/40 bg-[#0d1320] p-3 text-zinc-100 shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-black tracking-wide text-amber-300">✦ WEDNESDAY CORNER COACH · {turnLabel}</span>
        <button type="button" onClick={() => void sharedGentlemanVoice.speakGentleman(`${tip} ${remark}`)}
          className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
          🎙️ Hear Coach
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1">
        {COACH_TIERS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTier(t.id)}
            className={`rounded-md border py-1 text-[9px] font-bold ${tier === t.id ? 'border-amber-400 bg-amber-500/25 text-amber-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <p className="text-[11px] leading-relaxed text-zinc-200">{tip}</p>
      <div className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#141b2d] px-2.5 py-1.5 text-[10px]">
        <span>🎯 <strong>TODAY&apos;S QUEST:</strong> Play 6 disciplined moves ({Math.min(6, movesCount)}/6)</span>
        <span className={questDone ? 'font-bold text-emerald-400' : 'font-bold text-amber-300'}>
          {questDone ? '✓ +140 XP' : 'IN PROGRESS'}
        </span>
      </div>
    </div>
  );
};

export const WordsKodreeProgressCard: React.FC<{
  score: number; foundCount: number; totalPlayable: number; lastWord?: string;
}> = ({ score, foundCount, totalPlayable, lastWord }) => {
  const xp = Math.min(500, 120 + score * 5 + foundCount * 25);
  const pct = Math.min(100, Math.round((foundCount / Math.max(1, totalPlayable)) * 100));
  const questHits = Math.min(3, foundCount);

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div className="rounded-2xl border border-amber-500/35 bg-[#0d1320] p-3 text-zinc-100">
        <div className="flex items-center justify-between text-[10px] font-black text-amber-300">
          <span>YOUR PROGRESS · LV. {Math.max(1, Math.floor(xp / 120) + 1)}</span>
          <span className="text-zinc-300">{xp} / 500 XP</span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400" style={{ width: `${Math.round((xp / 500) * 100)}%` }} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
          <div className="rounded-lg bg-zinc-900 py-1.5"><div className="font-black text-amber-300">🔥 {Math.max(1, foundCount)}</div><div className="opacity-70">STREAK</div></div>
          <div className="rounded-lg bg-zinc-900 py-1.5"><div className="font-black text-sky-300">{foundCount}</div><div className="opacity-70">WORDS</div></div>
          <div className="rounded-lg bg-zinc-900 py-1.5"><div className="font-black text-emerald-300">{pct}%</div><div className="opacity-70">RACK</div></div>
        </div>
      </div>
      <div className="flex flex-col justify-between rounded-2xl border border-emerald-500/35 bg-[#0d1320] p-3 text-zinc-100">
        <div>
          <div className="text-[10px] font-black text-emerald-300">🎯 TODAY&apos;S QUEST</div>
          <p className="mt-1 text-[11px] text-zinc-200">Find 3 verified offline lexicon words on this 7-letter rack ({questHits}/3 done).</p>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className={`text-[10px] font-bold ${questHits >= 3 ? 'text-emerald-400' : 'text-amber-300'}`}>
            {questHits >= 3 ? '✓ QUEST COMPLETE (+140 XP)' : 'TAP TILES TO BUILD'}
          </span>
          {lastWord && (
            <button type="button" onClick={() => void sharedGentlemanVoice.speakGentleman(`Word claimed: ${lastWord}. Clean placement on the rack.`)}
              className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
              🔊 {lastWord}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const PalmFolioHardwareDeckBar: React.FC<{
  solved: number; total: number; symbols: number; obsidian: boolean; onToggleInk: () => void; onSyncWidget: () => void;
}> = ({ solved, total, symbols, obsidian, onToggleInk, onSyncWidget }) => (
  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/45 bg-[#090d16] px-3 py-2 font-mono text-[10px] text-emerald-300 shadow-inner">
    <span>✒️ PALM FOLIO 64 · {solved}/{total} SEALS · {symbols}/6 SYMBOLS · AES-256 SEALED</span>
    <div className="flex items-center gap-1.5">
      <button type="button" onClick={onToggleInk}
        className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 font-sans text-[10px] font-bold text-amber-200">
        {obsidian ? '☀️ Warm E-Paper' : '🌙 Obsidian Ink'}
      </button>
      <button type="button" onClick={onSyncWidget}
        className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-0.5 font-sans text-[10px] font-bold text-emerald-200">
        📌 Sync to Widget
      </button>
    </div>
  </div>
);
