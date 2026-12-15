// src/components/NewHopeMentorKit.tsx — Mark VII.2: New Hope Teacher, Counselor & Tutor Companion
// 100% deterministic offline mentor & classroom toolkit. Zero AI/LLM calls.

import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  HeartHandshake,
  ListChecks,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import {
  INTERACTIVE_BIBLE_CLASS_FLOW,
  PRE_TEACHING_WARMUPS,
  loadNewHopeMentorStore,
  loadRetentionLedger,
  pickNextFairChild,
  recordRetentionCheck,
  saveNewHopeMentorStore,
  type CheckInTiming,
  type NewHopeMentorStore,
  type RestorativePlanEntry,
  type StudentCheckInEntry,
  type UnderlyingNeedKind,
} from '../lib/new-hope-pedagogy';
import { playAppSound } from '../lib/sound-fx';

export interface NewHopeMentorKitProps {
  educationStage: EducationStage;
  onNotify?: (msg: string) => void;
  onBack?: () => void;
}

type MentorTab = 'pre-teach' | 'check-in' | 'restorative' | 'bible-fair';

const NEED_OPTIONS: ReadonlyArray<{ id: UnderlyingNeedKind; label: string }> = [
  { id: 'hungry', label: 'Hungry / Thirsty' },
  { id: 'tired', label: 'Tired / Sleepy' },
  { id: 'frustrated', label: 'Frustrated / Overwhelmed' },
  { id: 'hurt', label: 'Hurt Feelings / Conflict' },
  { id: 'confused', label: 'Confused on Task' },
  { id: 'outside-event', label: 'Outside / Home Stress' },
  { id: 'other', label: 'Other Need' },
];

export default function NewHopeMentorKit({
  educationStage,
  onNotify,
  onBack,
}: NewHopeMentorKitProps) {
  const [tab, setTab] = useState<MentorTab>(
    educationStage === 'middle_school' || educationStage === 'elementary' ? 'pre-teach' : 'bible-fair'
  );

  // Tab 1: Pre-Teach Warm-Ups state
  const [warmupIdx, setWarmupIdx] = useState(0);
  const [warmupChoice, setWarmupChoice] = useState<number | null>(null);
  const [warmupChecked, setWarmupChecked] = useState(false);
  const [recallAck, setRecallAck] = useState(false);
  const [preTeachMasteredCount, setPreTeachMasteredCount] = useState<number>(() =>
    loadRetentionLedger().filter(r => r.domain === 'pre-teach' && r.scorePct >= 80).length
  );

  // Persistent Mentor Store (Check-Ins, Restorative, Fair-Call Roster)
  const [mentorStore, setMentorStore] = useState<NewHopeMentorStore>(loadNewHopeMentorStore);

  const persistStore = (next: NewHopeMentorStore) => {
    setMentorStore(next);
    saveNewHopeMentorStore(next);
  };

  // Tab 2: 5-Step Student Check-In Form
  const [ciName, setCiName] = useState('');
  const [ciTiming, setCiTiming] = useState<CheckInTiming>('Pre-Weekend');
  const [ciOpening, setCiOpening] = useState('');
  const [ciProbe, setCiProbe] = useState('');
  const [ciRecap, setCiRecap] = useState('');
  const [ciConclusion, setCiConclusion] = useState('');
  const [ciFuturePlan, setCiFuturePlan] = useState('');
  const [ciQcc, setCiQcc] = useState('');

  // Tab 3: Restorative Plan Form
  const [resName, setResName] = useState('');
  const [resWhat, setResWhat] = useState('');
  const [resNeed, setResNeed] = useState<UnderlyingNeedKind>('frustrated');
  const [resPlan, setResPlan] = useState('');
  const [resReturned, setResReturned] = useState(true);

  // Tab 4: Bible Class Checklist & Fair-Call Roster
  const [checkedFlowSteps, setCheckedFlowSteps] = useState<number[]>([]);
  const [newStudentName, setNewStudentName] = useState('');
  const [fairNotice, setFairNotice] = useState('');

  const activeWarmup = PRE_TEACHING_WARMUPS[warmupIdx] ?? PRE_TEACHING_WARMUPS[0];

  const selectWarmup = (idx: number) => {
    setWarmupIdx(idx);
    setWarmupChoice(null);
    setWarmupChecked(false);
    setRecallAck(false);
  };

  const handleLogPreTeachMastery = () => {
    if (warmupChoice === null) return;
    const isRight = warmupChoice === activeWarmup.guidedWarmup.correctIndex;
    const scorePct = isRight ? (recallAck ? 100 : 85) : 50;
    recordRetentionCheck({
      topicId: activeWarmup.id,
      topicTitle: activeWarmup.title,
      domain: 'pre-teach',
      scorePct,
      answeredCount: 1,
    });
    setWarmupChecked(true);
    setPreTeachMasteredCount(
      loadRetentionLedger().filter(r => r.domain === 'pre-teach' && r.scorePct >= 80).length
    );
    playAppSound(isRight ? 'cheer' : 'tap');
    onNotify?.(`Pre-Teach Warm-Up logged (${scorePct}%): ${activeWarmup.title}`);
  };

  const handleSaveCheckIn = () => {
    const cleanName = ciName.trim();
    if (!cleanName) return;
    const entry: StudentCheckInEntry = {
      id: `ci-${Date.now()}`,
      studentFirstName: cleanName,
      createdAt: Date.now(),
      timing: ciTiming,
      opening: ciOpening.trim(),
      investigatingProbingInsight: ciProbe.trim(),
      recap: ciRecap.trim(),
      conclusion: ciConclusion.trim(),
      futurePlan: ciFuturePlan.trim(),
      questionsCommentsConcerns: ciQcc.trim(),
    };
    persistStore({
      ...mentorStore,
      checkIns: [entry, ...mentorStore.checkIns].slice(0, 60),
    });
    setCiName('');
    setCiOpening('');
    setCiProbe('');
    setCiRecap('');
    setCiConclusion('');
    setCiFuturePlan('');
    setCiQcc('');
    playAppSound('cheer');
    onNotify?.(`Saved 5-Step Check-In for ${cleanName} (${ciTiming})`);
  };

  const handleSaveRestorative = () => {
    const cleanName = resName.trim();
    if (!cleanName || !resWhat.trim()) return;
    const entry: RestorativePlanEntry = {
      id: `res-${Date.now()}`,
      studentFirstName: cleanName,
      createdAt: Date.now(),
      whatHappened: resWhat.trim(),
      underlyingNeed: resNeed,
      selfCorrectionPlan: resPlan.trim() || 'Pause, breathe, and rejoin step-by-step.',
      backInLessonConfirmed: resReturned,
    };
    persistStore({
      ...mentorStore,
      restorativePlans: [entry, ...mentorStore.restorativePlans].slice(0, 60),
    });
    setResName('');
    setResWhat('');
    setResPlan('');
    setResReturned(true);
    playAppSound('cheer');
    onNotify?.(`Saved Restorative Plan for ${cleanName}`);
  };

  const handleToggleReturned = (id: string) => {
    persistStore({
      ...mentorStore,
      restorativePlans: mentorStore.restorativePlans.map(p =>
        p.id === id ? { ...p, backInLessonConfirmed: !p.backInLessonConfirmed } : p
      ),
    });
  };

  const handleCallNextChild = () => {
    const res = pickNextFairChild(mentorStore.fairCall);
    persistStore({
      ...mentorStore,
      fairCall: res.nextState,
    });
    if (res.nextChild) {
      setFairNotice(
        res.roundReset
          ? `New full-class round started! Up now: ${res.nextChild}`
          : `Up now: ${res.nextChild}`
      );
      playAppSound('cheer');
    }
  };

  const handleAddRosterStudent = () => {
    const clean = newStudentName.trim();
    if (!clean) return;
    if (mentorStore.fairCall.roster.some(r => r.toLowerCase() === clean.toLowerCase())) {
      setNewStudentName('');
      return;
    }
    persistStore({
      ...mentorStore,
      fairCall: {
        ...mentorStore.fairCall,
        roster: [...mentorStore.fairCall.roster, clean],
      },
    });
    setNewStudentName('');
  };

  const handleRemoveRosterStudent = (name: string) => {
    persistStore({
      ...mentorStore,
      fairCall: {
        ...mentorStore.fairCall,
        roster: mentorStore.fairCall.roster.filter(r => r !== name),
        calledInRound: mentorStore.fairCall.calledInRound.filter(r => r !== name),
      },
    });
  };

  const handleResetFairRound = () => {
    persistStore({
      ...mentorStore,
      fairCall: {
        ...mentorStore.fairCall,
        calledInRound: [],
        lastCalled: undefined,
      },
    });
    setFairNotice('Round reset — ready to call on every child!');
  };

  const uncalledCount = mentorStore.fairCall.roster.filter(
    name => !mentorStore.fairCall.calledInRound.includes(name)
  ).length;

  return (
    <div className="space-y-4 rounded-2xl border border-[#dfd9c7] bg-[#fcfbf7] p-4 text-[#263e37] dark:border-white/15 dark:bg-[#101815] dark:text-[#e6e4d8]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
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
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              <HeartHandshake size={18} className="text-emerald-600 dark:text-emerald-400" />
              New Hope Teacher, Mentor &amp; Tutor Kit
            </h3>
            <p className="text-xs opacity-75">
              100% Offline LocalStorage · Pre-Teaching, 5-Step Check-Ins, Restorative Care &amp; Fair-Call
            </p>
          </div>
        </div>
      </div>

      {/* 4 Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['pre-teach', 'Pre-Teach Warm-Ups'],
            ['check-in', '5-Step Check-In'],
            ['restorative', 'Restorative Plan'],
            ['bible-fair', 'Bible Class & Fair-Call'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              tab === id ? 'bg-emerald-600 text-white' : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: PRE-TEACH WARM-UPS */}
      {tab === 'pre-teach' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 bg-white/75 p-2.5 dark:bg-black/25">
            <span className="text-xs font-semibold">
              Confidence Pre-Teaching (Grades 3–5 &amp; Middle School 6–8) · Mastered: <strong>{preTeachMasteredCount}/6</strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRE_TEACHING_WARMUPS.map((pack, idx) => (
              <button
                key={pack.id}
                type="button"
                onClick={() => selectWarmup(idx)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  idx === warmupIdx ? 'bg-sky-600 text-white' : 'border border-current/20 hover:bg-black/5'
                }`}
              >
                {pack.title}
              </button>
            ))}
          </div>

          <div className="space-y-3 rounded-2xl border border-sky-500/35 bg-white/90 p-4 dark:bg-black/30">
            <div>
              <span className="rounded-full bg-sky-600/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
                {activeWarmup.subjectLabel}
              </span>
              <h4 className="mt-1 text-base font-bold">{activeWarmup.title}</h4>
            </div>

            {/* 3 Plain-English Words */}
            <div className="grid gap-2 sm:grid-cols-3">
              {activeWarmup.threePlainWords.map((w, i) => (
                <div key={w.term} className="rounded-xl border border-current/15 bg-black/[0.02] p-2.5 dark:bg-white/[0.04]">
                  <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                    {i + 1}. {w.term}
                  </p>
                  <p className="mt-1 text-xs leading-snug">{w.plainMeaning}</p>
                  <p className="mt-1 text-[11px] italic opacity-75">Ex: {w.everydayExample}</p>
                </div>
              ))}
            </div>

            {/* Visual Pattern Rule */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
              <strong>Visual Pattern Rule:</strong> {activeWarmup.visualPatternRule}
            </div>

            {/* Guided Warm-Up Question */}
            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-xs font-bold">Guided Warm-Up Win:</p>
              <p className="text-xs">{activeWarmup.guidedWarmup.question}</p>
              <p className="text-[11px] opacity-75">Hint: {activeWarmup.guidedWarmup.hint}</p>
              <div className="flex flex-wrap gap-1.5">
                {activeWarmup.guidedWarmup.choices.map((choice, cIdx) => {
                  const chosen = warmupChoice === cIdx;
                  const showRight = warmupChecked && cIdx === activeWarmup.guidedWarmup.correctIndex;
                  const showWrong = warmupChecked && chosen && cIdx !== activeWarmup.guidedWarmup.correctIndex;
                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={warmupChecked}
                      onClick={() => setWarmupChoice(cIdx)}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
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

              <label className="mt-2 flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={recallAck}
                  onChange={e => setRecallAck(e.target.checked)}
                />
                <span>
                  <strong>Recall Check:</strong> {activeWarmup.retentionRecallPrompt}
                </span>
              </label>

              {warmupChecked && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {activeWarmup.guidedWarmup.encouragement}
                </p>
              )}

              {!warmupChecked && (
                <button
                  type="button"
                  disabled={warmupChoice === null}
                  onClick={handleLogPreTeachMastery}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Sparkles size={13} /> Check &amp; Log Pre-Teach Mastery
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 5-STEP CHECK-IN */}
      {tab === 'check-in' && (
        <div className="space-y-3">
          {/* Eye-contact & tailored-tone mentor banner */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
            <Eye size={16} className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-300" />
            <div>
              <strong>Mentor Presence Cue:</strong> Keep calm, friendly eye contact at the student&apos;s eye level, tailor your tone to their age &amp; readiness, and always check in thoughtfully before weekends and school breaks.
            </div>
          </div>

          <div className="grid gap-2.5 rounded-2xl border border-current/15 bg-white/80 p-3.5 dark:bg-black/25">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={ciName}
                onChange={e => setCiName(e.target.value)}
                placeholder="Student first name..."
                className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
              />
              <select
                value={ciTiming}
                onChange={e => setCiTiming(e.target.value as CheckInTiming)}
                aria-label="Check-in timing"
                className="rounded-xl border border-current/20 bg-white px-3 py-1.5 text-xs outline-none dark:bg-slate-900"
              >
                <option value="Pre-Weekend">Pre-Weekend Check-In</option>
                <option value="Pre-Break">Pre-Break / Holiday Check-In</option>
                <option value="Weekly">Weekly Rhythm Check-In</option>
                <option value="Ad-Hoc">Same-Day Care Check-In</option>
              </select>
            </div>

            <input
              type="text"
              value={ciOpening}
              onChange={e => setCiOpening(e.target.value)}
              placeholder="1. Opening — warm welcome & how they arrived today..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={ciProbe}
              onChange={e => setCiProbe(e.target.value)}
              placeholder="2. Investigating / Probing / Insight — gentle curiosity & what surfaced..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={ciRecap}
              onChange={e => setCiRecap(e.target.value)}
              placeholder="3. Recap — repeat back what you heard so they feel understood..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={ciConclusion}
              onChange={e => setCiConclusion(e.target.value)}
              placeholder="4. Conclusion — clear encouragement & shared takeaway..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={ciFuturePlan}
              onChange={e => setCiFuturePlan(e.target.value)}
              placeholder="5. Plan for the Future — concrete next step for weekend / week..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={ciQcc}
              onChange={e => setCiQcc(e.target.value)}
              placeholder='Questions, comments, or concerns ("Anything on your heart before we wrap?")'
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />

            <button
              type="button"
              disabled={!ciName.trim()}
              onClick={handleSaveCheckIn}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              <ClipboardCheck size={14} /> Save 5-Step Check-In
            </button>
          </div>

          {mentorStore.checkIns.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider opacity-70">
                Recent Check-Ins ({mentorStore.checkIns.length})
              </p>
              {mentorStore.checkIns.slice(0, 6).map(item => (
                <div key={item.id} className="rounded-xl border border-current/15 bg-white/75 p-2.5 text-xs dark:bg-black/25">
                  <div className="flex items-center justify-between font-bold">
                    <span>{item.studentFirstName} · {item.timing}</span>
                    <span className="text-[10px] opacity-70">{new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                  {item.futurePlan && <p className="mt-1"><strong>Plan:</strong> {item.futurePlan}</p>}
                  {item.questionsCommentsConcerns && (
                    <p className="mt-0.5 opacity-80"><strong>Q/C/C:</strong> {item.questionsCommentsConcerns}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RESTORATIVE PLAN ("CONVERSATION BEFORE CONSEQUENCE") */}
      {tab === 'restorative' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs">
            <strong>Conversation Before Consequence:</strong> Pause calmly, ask what is underneath (hungry, tired, hurt, confused, or carrying something from outside), build a self-correction step together, and make sure the child returns to the lesson without missing out.
          </div>

          <div className="grid gap-2.5 rounded-2xl border border-current/15 bg-white/80 p-3.5 dark:bg-black/25">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={resName}
                onChange={e => setResName(e.target.value)}
                placeholder="Student first name..."
                className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
              />
              <select
                value={resNeed}
                onChange={e => setResNeed(e.target.value as UnderlyingNeedKind)}
                aria-label="Underlying need"
                className="rounded-xl border border-current/20 bg-white px-3 py-1.5 text-xs outline-none dark:bg-slate-900"
              >
                {NEED_OPTIONS.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    Underlying Need: {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              value={resWhat}
              onChange={e => setResWhat(e.target.value)}
              placeholder="1. What happened? (brief, non-shaming observation)"
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />
            <input
              type="text"
              value={resPlan}
              onChange={e => setResPlan(e.target.value)}
              placeholder="2. Self-correction plan agreed together..."
              className="rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
            />

            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={resReturned}
                onChange={e => setResReturned(e.target.checked)}
              />
              Returned to Lesson (Never Miss Out)
            </label>

            <button
              type="button"
              disabled={!resName.trim() || !resWhat.trim()}
              onClick={handleSaveRestorative}
              className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              <CheckCircle2 size={14} /> Log Restorative Plan
            </button>
          </div>

          {mentorStore.restorativePlans.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider opacity-70">
                Restorative Log ({mentorStore.restorativePlans.length})
              </p>
              {mentorStore.restorativePlans.slice(0, 6).map(p => (
                <div key={p.id} className="rounded-xl border border-current/15 bg-white/75 p-2.5 text-xs dark:bg-black/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{p.studentFirstName} · Need: {p.underlyingNeed}</strong>
                    <button
                      type="button"
                      onClick={() => handleToggleReturned(p.id)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        p.backInLessonConfirmed
                          ? 'bg-emerald-600 text-white'
                          : 'border border-amber-500 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {p.backInLessonConfirmed ? 'Returned to Lesson' : 'Mark Returned'}
                    </button>
                  </div>
                  <p className="mt-1"><strong>Happened:</strong> {p.whatHappened}</p>
                  <p className="mt-0.5 opacity-80"><strong>Plan:</strong> {p.selfCorrectionPlan}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: BIBLE CLASS FLOW & FAIR-CALL ROSTER */}
      {tab === 'bible-fair' && (
        <div className="grid gap-4 md:grid-cols-2">
          {/* 5-Step Bible Class Checklist */}
          <div className="space-y-2.5 rounded-2xl border border-current/15 bg-white/80 p-3.5 dark:bg-black/25">
            <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <ListChecks size={15} /> 5-Step Interactive Bible Class Flow
            </h4>
            {INTERACTIVE_BIBLE_CLASS_FLOW.map(step => {
              const done = checkedFlowSteps.includes(step.stepNumber);
              return (
                <label
                  key={step.stepNumber}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-xs transition ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-current/10 hover:bg-black/[0.02]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() =>
                      setCheckedFlowSteps(prev =>
                        done ? prev.filter(n => n !== step.stepNumber) : [...prev, step.stepNumber]
                      )
                    }
                    className="mt-0.5"
                  />
                  <div>
                    <p className="font-bold">
                      {step.stepNumber}. {step.title}
                    </p>
                    <p className="mt-0.5 text-[11px] opacity-80">{step.guidance}</p>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Call On All Children Fair-Call Roster */}
          <div className="space-y-3 rounded-2xl border border-current/15 bg-white/80 p-3.5 dark:bg-black/25">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                <Users size={15} /> Call On All Children (Fair-Call)
              </h4>
              <span className="rounded-full bg-sky-600/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-800 dark:text-sky-300">
                {uncalledCount} left in round
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCallNextChild}
                disabled={mentorStore.fairCall.roster.length === 0}
                className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-40"
              >
                <UserCheck size={14} /> Call Next Child
              </button>
              <button
                type="button"
                onClick={handleResetFairRound}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold"
              >
                <RotateCcw size={12} /> Reset Round
              </button>
            </div>

            {(mentorStore.fairCall.lastCalled || fairNotice) && (
              <div className="rounded-xl border border-sky-500/40 bg-sky-500/15 p-2.5 text-xs font-bold text-sky-900 dark:text-sky-200">
                {fairNotice || `Currently Called: ${mentorStore.fairCall.lastCalled}`}
              </div>
            )}

            {/* Add student */}
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newStudentName}
                onChange={e => setNewStudentName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddRosterStudent();
                  }
                }}
                placeholder="Add student first name..."
                className="flex-1 rounded-xl border border-current/20 bg-transparent px-3 py-1.5 text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleAddRosterStudent}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus size={13} /> Add
              </button>
            </div>

            {/* Roster pills */}
            <div className="flex flex-wrap gap-1.5">
              {mentorStore.fairCall.roster.map(name => {
                const called = mentorStore.fairCall.calledInRound.includes(name);
                const isLast = mentorStore.fairCall.lastCalled === name;
                return (
                  <span
                    key={name}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      isLast
                        ? 'bg-sky-600 text-white ring-2 ring-sky-300'
                        : called
                          ? 'bg-emerald-600/20 text-emerald-900 dark:text-emerald-200'
                          : 'border border-current/20'
                    }`}
                  >
                    {name}
                    {called && <CheckCircle2 size={11} />}
                    <button
                      type="button"
                      aria-label={`Remove ${name}`}
                      onClick={() => handleRemoveRosterStudent(name)}
                      className="opacity-65 hover:opacity-100"
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
