import React from 'react';
import { Calculator, Flame, Sparkles } from 'lucide-react';
import type { StudyActionKind } from '../lib/study-helper';

export const WednesdayCommandDeck: React.FC<{
  identityLine: string;
  stageLabel: string;
  focusLabel: string;
  streakDays: number;
  activeContextLabel?: string;
  busy?: boolean;
  mathCoachOpen?: boolean;
  onToggleMathCoach?: () => void;
  onSaveNote: (title: string, body: string) => void;
  onDeployVeronica: (prompt: string) => void;
  onRunStudyAction?: (kind: StudyActionKind) => void;
}> = ({
  identityLine,
  stageLabel,
  focusLabel,
  streakDays,
  activeContextLabel,
  busy,
  mathCoachOpen,
  onToggleMathCoach,
  onDeployVeronica,
  onRunStudyAction,
}) => (
  <div className="space-y-2 rounded-2xl border border-[#45695a]/30 bg-gradient-to-br from-[#45695a]/12 via-transparent to-amber-500/8 p-3 text-xs">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <p className="font-bold text-[#36594d] dark:text-[#b7d6c6]">
          W.E.D.N.E.S.D.A.Y. · Two-Track Orthopraxy Partner
        </p>
        <p className="mt-0.5 text-[11px] leading-snug opacity-85">{identityLine}</p>
        <p className="mt-1 text-[10px] opacity-70">
          Level: {stageLabel} · Focus: {focusLabel}
          {activeContextLabel ? ` · ${activeContextLabel}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-800 dark:text-amber-300">
        <Flame size={12} /> {streakDays}d Streak
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-1.5 border-t border-current/10 pt-2 text-[11px]">
      <button
        type="button"
        disabled={busy}
        onClick={() => onDeployVeronica('Spin the Golden Orb')}
        className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-bold text-slate-950 shadow-sm hover:bg-amber-400 disabled:opacity-50"
      >
        <Sparkles size={11} /> Golden Orb (100 Wonders)
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onDeployVeronica('Brief me for today')}
        className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-2.5 py-1 font-semibold text-[#36594d] hover:bg-[#45695a]/15 disabled:opacity-50 dark:text-[#b7d6c6]"
      >
        Track 1 · Daily Brief
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onDeployVeronica('Audi Q5 roadside vitals')}
        className="rounded-full border border-current/20 px-2.5 py-1 font-semibold hover:bg-black/5 disabled:opacity-50"
      >
        Q5 Vitals
      </button>
      {onToggleMathCoach && (
        <button
          type="button"
          onClick={onToggleMathCoach}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
            mathCoachOpen
              ? 'bg-[#45695a] text-white'
              : 'border border-[#45695a]/35 bg-[#45695a]/10 text-[#36594d] dark:text-[#b7d6c6]'
          }`}
        >
          <Calculator size={11} /> Math Coach (Show Work)
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => onDeployVeronica('Teach It Back')}
        className="rounded-full border border-[#45695a]/35 px-2.5 py-1 font-semibold hover:bg-black/5 disabled:opacity-50"
      >
        Teach It Back
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => onDeployVeronica('Test My Grasp')}
        className="rounded-full border border-[#a66854]/40 bg-[#a66854]/10 px-2.5 py-1 font-semibold text-[#8c4b37] hover:bg-[#a66854]/15 disabled:opacity-50 dark:text-[#e3b2a3]"
      >
        Test My Grasp
      </button>
      {onRunStudyAction && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onRunStudyAction('quiz')}
          className="rounded-full border border-current/20 px-2.5 py-1 font-semibold hover:bg-black/5 disabled:opacity-50"
        >
          Quiz Me
        </button>
      )}
    </div>
  </div>
);
