// src/components/NewHopeLearningHub.tsx — Mark VII.2: Stage-Aware New Hope Studio Wrapper
// Eagerly unifies SymmetryMirrorStudio, BiblicalTimelineStudio, and NewHopeMentorKit. Zero AI/LLM calls.

import { useState } from 'react';
import { ArrowLeft, BookOpen, FlipHorizontal2, HeartHandshake, Sparkles } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { getDueRetentionReviews } from '../lib/new-hope-pedagogy';
import SymmetryMirrorStudio from './SymmetryMirrorStudio';
import BiblicalTimelineStudio from './BiblicalTimelineStudio';
import NewHopeMentorKit from './NewHopeMentorKit';

export type NewHopeStudioTab = 'symmetry' | 'timeline' | 'mentor';

export interface NewHopeLearningHubProps {
  educationStage: EducationStage;
  initialTab?: NewHopeStudioTab;
  embeddedInShell?: boolean;
  onOpenVerse?: (ref: string) => void;
  onNotify?: (msg: string) => void;
  onBack?: () => void;
}

function defaultTabForStage(stage: EducationStage): NewHopeStudioTab {
  if (stage === 'kids' || stage === 'elem_lower' || stage === 'elementary') {
    return 'symmetry';
  }
  return 'mentor';
}

export default function NewHopeLearningHub({
  educationStage,
  initialTab,
  embeddedInShell = false,
  onOpenVerse,
  onNotify,
  onBack,
}: NewHopeLearningHubProps) {
  const [tab, setTab] = useState<NewHopeStudioTab>(() => initialTab ?? defaultTabForStage(educationStage));
  const [dueCount, setDueCount] = useState<number>(() => getDueRetentionReviews().length);

  const refreshDue = () => {
    setDueCount(getDueRetentionReviews().length);
  };

  const handleNotify = (msg: string) => {
    refreshDue();
    onNotify?.(msg);
  };

  return (
    <div className="space-y-4">
      {/* Header + 3-Tab Switcher + Due Recall Badge */}
      {!embeddedInShell ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#51326b]/30 bg-gradient-to-r from-[#51326b]/15 via-[#51326b]/5 to-transparent p-3.5 dark:border-[#a78bfa]/25">
          <div className="flex items-center gap-2.5">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold hover:bg-black/5"
              >
                <ArrowLeft size={13} /> Back
              </button>
            )}
            <div>
              <h2 className="flex items-center gap-1.5 text-base font-bold text-[#51326b] dark:text-[#d8b4fe]">
                <Sparkles size={17} /> New Hope Studio
              </h2>
              <p className="text-xs opacity-75">
                STEM Symmetry, 10-Era Biblical Timeline &amp; New Hope Mentor Kit
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                dueCount > 0
                  ? 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
                  : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              {dueCount > 0 ? `Due for Recall: ${dueCount}` : 'Recall Caught Up'}
            </span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('symmetry')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'symmetry'
                ? 'bg-[#51326b] text-white shadow-sm'
                : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            <FlipHorizontal2 size={14} /> Symmetry &amp; Retention
          </button>
          <button
            type="button"
            onClick={() => setTab('timeline')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'timeline'
                ? 'bg-[#51326b] text-white shadow-sm'
                : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            <BookOpen size={14} /> Biblical Timeline
          </button>
          <button
            type="button"
            onClick={() => setTab('mentor')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tab === 'mentor'
                ? 'bg-[#51326b] text-white shadow-sm'
                : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            <HeartHandshake size={14} /> Pre-Teach &amp; Mentor Kit
          </button>
        </div>
        {embeddedInShell && (
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              dueCount > 0
                ? 'bg-amber-500/20 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            {dueCount > 0 ? `Due for Recall: ${dueCount}` : 'Recall Caught Up'}
          </span>
        )}
      </div>

      {tab === 'symmetry' && (
        <SymmetryMirrorStudio
          compactKindergarten={educationStage === 'kids'}
          onNotify={handleNotify}
        />
      )}
      {tab === 'timeline' && (
        <BiblicalTimelineStudio
          educationStage={educationStage}
          onOpenVerse={onOpenVerse}
        />
      )}
      {tab === 'mentor' && (
        <NewHopeMentorKit
          educationStage={educationStage}
          onNotify={handleNotify}
        />
      )}
    </div>
  );
}
