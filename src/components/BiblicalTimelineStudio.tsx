// src/components/BiblicalTimelineStudio.tsx — Mark VII.2: 10-Era Chronological Biblical Timeline + John 1:14 Interactive Card
// 100% offline deterministic Scripture & retention module. Direct-to-God Scripture ONLY.

import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Hand,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import {
  BIBLICAL_TIMELINE_ERAS,
  loadRetentionLedger,
  recordRetentionCheck,
  type BiblicalTimelineEra,
} from '../lib/new-hope-pedagogy';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';

export interface BiblicalTimelineStudioProps {
  educationStage: EducationStage;
  onOpenVerse?: (ref: string) => void;
  onBack?: () => void;
}

function getStageSummary(era: BiblicalTimelineEra, stage: EducationStage): string {
  if (stage === 'kids' || stage === 'elem_lower') return era.summaryEarly;
  if (stage === 'elementary') return era.summaryElem;
  return era.summaryMiddlePlus;
}

export default function BiblicalTimelineStudio({
  educationStage,
  onOpenVerse,
  onBack,
}: BiblicalTimelineStudioProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<[number | null, number | null]>([null, null]);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [masteredIds, setMasteredIds] = useState<string[]>(() =>
    loadRetentionLedger()
      .filter(r => r.domain === 'bible-timeline' && r.scorePct >= 80)
      .map(r => r.topicId)
  );

  const era = BIBLICAL_TIMELINE_ERAS[selectedIdx] ?? BIBLICAL_TIMELINE_ERAS[0];
  const summary = getStageSummary(era, educationStage);
  const isJohn114 = era.id === 'incarnation-john-1-14';

  const selectEra = (idx: number) => {
    stopSpeaking();
    setSpeaking(false);
    setSelectedIdx(idx);
    setQuizAnswers([null, null]);
    setQuizSubmitted(false);
  };

  const handleReadAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakUtterance({
      text: `${era.title}. ${era.kjvRef}. ${era.kjvText} ${summary} Movement cue: ${era.handsMotionCue}`,
      source: 'bible-timeline',
      onEnd: () => setSpeaking(false),
    });
  };

  const handleSubmitQuiz = () => {
    if (quizAnswers[0] === null || quizAnswers[1] === null) return;
    let correct = 0;
    if (quizAnswers[0] === era.retentionQuestions[0].correctIndex) correct++;
    if (quizAnswers[1] === era.retentionQuestions[1].correctIndex) correct++;
    const scorePct = Math.round((correct / 2) * 100);
    recordRetentionCheck({
      topicId: era.id,
      topicTitle: era.title,
      domain: 'bible-timeline',
      scorePct,
      answeredCount: 2,
    });
    setQuizSubmitted(true);
    setMasteredIds(
      loadRetentionLedger()
        .filter(r => r.domain === 'bible-timeline' && r.scorePct >= 80)
        .map(r => r.topicId)
    );
    playAppSound(scorePct >= 80 ? 'cheer' : 'tap');
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[#dfd9c7] bg-[#fcfbf7] p-4 text-[#263e37] dark:border-white/15 dark:bg-[#101815] dark:text-[#e6e4d8]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onBack();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold hover:bg-black/5"
            >
              <ArrowLeft size={13} /> Back
            </button>
          )}
          <div>
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              <BookOpen size={17} className="text-amber-600 dark:text-amber-400" />
              Chronological Biblical Timeline (10 Eras)
            </h3>
            <p className="text-xs opacity-75">
              Genesis to New Creation · Mastered: <strong>{masteredIds.length}/10</strong> eras
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => selectEra(7)}
          className="inline-flex items-center gap-1.5 rounded-full bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-700"
        >
          <Hand size={13} /> Jump to Era 8: John 1:14
        </button>
      </div>

      {/* Horizontal Scrollable Timeline Strip */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {BIBLICAL_TIMELINE_ERAS.map((item, idx) => {
          const active = idx === selectedIdx;
          const mastered = masteredIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectEra(idx)}
              className={`min-w-[155px] shrink-0 rounded-xl border p-2.5 text-left transition ${
                active
                  ? 'border-transparent text-white shadow-md'
                  : 'border-current/15 bg-white/80 hover:bg-white dark:bg-black/25 dark:hover:bg-black/40'
              }`}
              style={active ? { backgroundColor: item.accentHex } : undefined}
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider opacity-85">
                <span>Era {item.order}</span>
                {mastered && <CheckCircle2 size={12} />}
              </div>
              <p className="mt-0.5 line-clamp-2 text-xs font-bold leading-snug">{item.title}</p>
              <p className="mt-1 text-[10px] opacity-80">{item.spanLabel}</p>
            </button>
          );
        })}
      </div>

      {/* Active Era Card */}
      <div
        className="space-y-3 rounded-2xl border-2 bg-white/90 p-4 dark:bg-black/30"
        style={{ borderColor: era.accentHex }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span
              className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white"
              style={{ backgroundColor: era.accentHex }}
            >
              Era {era.order} · {era.spanLabel}
            </span>
            <h4 className="mt-1 text-lg font-bold">{era.title}</h4>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={handleReadAloud}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
            >
              {speaking ? <Square size={12} /> : <Volume2 size={13} />}
              {speaking ? 'Stop' : 'Read Aloud'}
            </button>
            {onOpenVerse && (
              <button
                type="button"
                onClick={() => onOpenVerse(era.kjvRef)}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
              >
                <BookOpen size={13} /> Open {era.kjvRef}
              </button>
            )}
          </div>
        </div>

        {/* KJV Anchor Verse */}
        <blockquote className="rounded-xl border-l-4 bg-black/[0.03] p-3 text-xs italic leading-relaxed dark:bg-white/[0.04]" style={{ borderColor: era.accentHex }}>
          &ldquo;{era.kjvText}&rdquo; — <strong className="not-italic">{era.kjvRef} (KJV)</strong>
        </blockquote>

        {/* Stage-tailored Narrative */}
        <p className="text-sm leading-relaxed">{summary}</p>

        {/* Interactive Hands & Movement Cue (extra highlight on Era 8 — John 1:14) */}
        <div
          className={`flex items-start gap-2.5 rounded-xl p-3 text-xs ${
            isJohn114
              ? 'border-2 border-orange-500/60 bg-orange-500/15 font-semibold text-orange-950 dark:text-orange-100'
              : 'border border-current/15 bg-black/[0.03] dark:bg-white/[0.04]'
          }`}
        >
          <Hand size={16} className="mt-0.5 shrink-0 text-orange-600 dark:text-orange-400" />
          <div>
            <p className="font-bold uppercase tracking-wider text-[10px] opacity-80">
              {isJohn114 ? 'Interactive Hands & Movement — John 1:14 Spotlight' : 'Interactive Hands & Movement Cue'}
            </p>
            <p className="mt-0.5 leading-relaxed">{era.handsMotionCue}</p>
          </div>
        </div>
      </div>

      {/* Instant 2-Question "Did It Stick?" Flashcard Quiz */}
      <div className="space-y-2.5 rounded-2xl border border-amber-500/35 bg-amber-50/70 p-3.5 dark:bg-amber-950/20">
        <h5 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
          <Sparkles size={14} /> Did It Stick? — Era {era.order} Flashcard Quiz
        </h5>

        {era.retentionQuestions.map((q, qIdx) => (
          <div key={q.prompt} className="space-y-1.5 rounded-xl border border-current/10 bg-white/85 p-3 dark:bg-black/25">
            <p className="text-xs font-semibold">
              {qIdx + 1}. {q.prompt}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {q.choices.map((choice, cIdx) => {
                const chosen = quizAnswers[qIdx] === cIdx;
                const showRight = quizSubmitted && cIdx === q.correctIndex;
                const showWrong = quizSubmitted && chosen && cIdx !== q.correctIndex;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={quizSubmitted}
                    onClick={() =>
                      setQuizAnswers(prev => (qIdx === 0 ? [cIdx, prev[1]] : [prev[0], cIdx]))
                    }
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      showRight
                        ? 'bg-emerald-600 text-white'
                        : showWrong
                          ? 'bg-rose-600 text-white'
                          : chosen
                            ? 'bg-sky-600 text-white'
                            : 'border border-current/20 hover:bg-black/5'
                    }`}
                  >
                    {choice}
                  </button>
                );
              })}
            </div>
            {quizSubmitted && (
              <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                Why it sticks: {q.whyItSticks}
              </p>
            )}
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {!quizSubmitted ? (
            <button
              type="button"
              disabled={quizAnswers[0] === null || quizAnswers[1] === null}
              onClick={handleSubmitQuiz}
              className="rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              Check Answers &amp; Save Streak
            </button>
          ) : (
            <button
              type="button"
              onClick={() => selectEra((selectedIdx + 1) % BIBLICAL_TIMELINE_ERAS.length)}
              className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white"
            >
              Next Era ({((selectedIdx + 1) % BIBLICAL_TIMELINE_ERAS.length) + 1}/10)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
