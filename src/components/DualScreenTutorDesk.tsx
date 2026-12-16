import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Columns2,
  Eraser,
  ExternalLink,
  EyeOff,
  Lock,
  Monitor,
  Pencil,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';

export const TUTOR_BROADCAST_CHANNEL = 'pocket-pda-tutor-channel-v1';
const TUTOR_STORAGE_KEY = 'pocket-pda-tutor-state-v1';

export type TutorVisualKind = 'fractions' | 'ratios' | 'numberline' | 'symmetry';

export interface PlainWordClue {
  term: string;
  meaning: string;
}

export interface StudentLessonPayload {
  lessonId: string;
  lessonTitle: string;
  studentFocus: string;
  problemText: string;
  stepLabel: string;
  stepNumber: number;
  totalSteps: number;
  visualKind: TutorVisualKind;
  fractionLeft: [number, number];
  fractionRight: [number, number];
  numberLineMin: number;
  numberLineMax: number;
  numberLineHighlight: number;
  plainWords: [PlainWordClue, PlainWordClue, PlainWordClue];
  patternHint: string;
  updatedAt: number;
}

interface TutorPreset extends StudentLessonPayload {
  privateNotes: string;
  scaffoldingCues: string[];
  answerKey: string;
}

const TUTOR_PRESETS: readonly TutorPreset[] = [
  {
    lessonId: 'fractions-equivalent',
    lessonTitle: 'Fractions & Equivalent Parts',
    studentFocus: 'Cameron & Isaiah · Visual Fractions',
    problemText: 'Show why 1/2 and 2/4 cover the exact same amount of one whole bar, then find another equivalent fraction for 3/4.',
    stepLabel: 'Step 1: Compare the shaded length of 1/2 against 2/4 on the fraction bar.',
    stepNumber: 1,
    totalSteps: 3,
    visualKind: 'fractions',
    fractionLeft: [1, 2],
    fractionRight: [2, 4],
    numberLineMin: 0,
    numberLineMax: 8,
    numberLineHighlight: 4,
    plainWords: [
      { term: 'Numerator', meaning: 'Top number: how many pieces we are counting right now.' },
      { term: 'Denominator', meaning: 'Bottom number: how many equal pieces make 1 whole.' },
      { term: 'Equivalent', meaning: 'Two fractions that show the same size even with different cuts.' },
    ],
    patternHint: 'Pattern Clue: Multiply both the top and bottom numbers by the same counting number (like ×2 or ×3).',
    updatedAt: 0,
    privateNotes:
      'Have Cameron slice the second bar into fourths aloud before touching numbers. Reinforce that the whole bar size never shrinks—only the cut count doubles.',
    scaffoldingCues: [
      'Ask: "If we cut a half-sandwich cleanly in two, did we lose any bread?"',
      'Prompt: "Try ×2 on both 3 and 4. What top and bottom do you get?"',
    ],
    answerKey: '3/4 × (2/2) = 6/8; × (3/3) = 9/12.',
  },
  {
    lessonId: 'ratios-proportions',
    lessonTitle: 'Ratios & Proportions',
    studentFocus: 'New Hope & Trade Math · Proportional Scaling',
    problemText: 'A small batch needs 2 cups of oats for every 3 cups of water. How many cups of water match 6 cups of oats?',
    stepLabel: 'Step 1: Notice how 2 cups of oats grows to 6 cups of oats (×3).',
    stepNumber: 1,
    totalSteps: 3,
    visualKind: 'ratios',
    fractionLeft: [2, 3],
    fractionRight: [6, 9],
    numberLineMin: 0,
    numberLineMax: 12,
    numberLineHighlight: 6,
    plainWords: [
      { term: 'Ratio', meaning: 'A fair comparison between two amounts (like 2 to 3).' },
      { term: 'Scale Factor', meaning: 'The multiplier used to grow or shrink both sides fairly.' },
      { term: 'Proportion', meaning: 'Two ratios that stay balanced at the exact same recipe rate.' },
    ],
    patternHint: 'Pattern Clue: Whatever you multiply the first ingredient by, multiply the second ingredient by that same number.',
    updatedAt: 0,
    privateNotes:
      'Keep concrete kitchen / carpentry examples front and center. Watch for additive error (adding +4 instead of ×3).',
    scaffoldingCues: [
      'Gently check: "2 + 4 = 6 works for adding, but does a recipe keep the same taste if we add 4 instead of triple?"',
      'Line up three batches of (2 oats : 3 water) side by side.',
    ],
    answerKey: 'Scale ×3 -> 6 cups oats to 9 cups water.',
  },
  {
    lessonId: 'one-two-step-equations',
    lessonTitle: '1- & 2-Step Equations',
    studentFocus: 'Gyran & Middle School · Balanced Solving',
    problemText: 'Solve for x:   2x + 3 = 11',
    stepLabel: 'Step 1: Undo the loose "+ 3" from both sides first so 2x stands alone.',
    stepNumber: 1,
    totalSteps: 3,
    visualKind: 'numberline',
    fractionLeft: [1, 2],
    fractionRight: [4, 8],
    numberLineMin: 0,
    numberLineMax: 12,
    numberLineHighlight: 11,
    plainWords: [
      { term: 'Variable', meaning: 'A letter like x holding the spot for one mystery number.' },
      { term: 'Inverse', meaning: 'The opposite move (+ vs −, × vs ÷) that cleanly undoes a step.' },
      { term: 'Balance', meaning: 'Keep the left and right sides equal by doing the same move to both.' },
    ],
    patternHint: 'Pattern Clue: Undo adding/subtracting outside first, then undo multiplying/dividing right next to x.',
    updatedAt: 0,
    privateNotes:
      'Ask Gyran to cover "2x" with his thumb: "Something plus 3 equals 11 — what must that covered chunk equal?" Builds intuition before formal algebra notation.',
    scaffoldingCues: [
      'Thumb test: cover 2x -> ? + 3 = 11 -> 8.',
      'Then solve 2 × x = 8 -> check x = 4 back inside 2(4) + 3.',
    ],
    answerKey: '2x = 8 -> x = 4 (Check: 2×4 + 3 = 11).',
  },
  {
    lessonId: 'symmetry-reflections',
    lessonTitle: 'Symmetry Reflections',
    studentFocus: 'New Hope · Visual Mirror Geometry',
    problemText: 'If a triangle corner sits 3 units LEFT of the center mirror line, where does its reflection land on the RIGHT?',
    stepLabel: 'Step 1: Count squares from the center mirror line out to the point, then count the same steps across.',
    stepNumber: 1,
    totalSteps: 2,
    visualKind: 'symmetry',
    fractionLeft: [3, 6],
    fractionRight: [3, 6],
    numberLineMin: -5,
    numberLineMax: 5,
    numberLineHighlight: -3,
    plainWords: [
      { term: 'Mirror Line', meaning: 'The center fold line where both halves match up cleanly.' },
      { term: 'Equal Distance', meaning: 'Every flipped point lands the exact same steps away from the line.' },
      { term: 'Orientation', meaning: 'Left and right swap places across the fold, like hands clapping.' },
    ],
    patternHint: 'Pattern Clue: Flip the sign across 0 (3 steps left becomes 3 steps right) while keeping height the same.',
    updatedAt: 0,
    privateNotes:
      'Have student tap cells on the interactive symmetry board or fold scratch paper along the vertical center.',
    scaffoldingCues: [
      'Prompt: "Touch the center gold line first, then hop left 3. Now start at gold again and hop right 3."',
    ],
    answerKey: '3 units RIGHT (+3) at the exact same height.',
  },
  {
    lessonId: 'custom-problem',
    lessonTitle: 'Custom Guided Problem',
    studentFocus: 'Live 1-on-1 Session',
    problemText: 'Let us walk through this problem step by step together.',
    stepLabel: 'Step 1: Read the problem slowly and underline the numbers we already know.',
    stepNumber: 1,
    totalSteps: 3,
    visualKind: 'fractions',
    fractionLeft: [1, 3],
    fractionRight: [2, 6],
    numberLineMin: 0,
    numberLineMax: 10,
    numberLineHighlight: 5,
    plainWords: [
      { term: 'Known', meaning: 'The facts or numbers already given in the prompt.' },
      { term: 'Goal', meaning: 'What the question is asking us to find at the end.' },
      { term: 'Check', meaning: 'Plug our answer back in to make sure it makes everyday sense.' },
    ],
    patternHint: 'Pattern Clue: Break big problems into small calm steps and draw a picture when stuck.',
    updatedAt: 0,
    privateNotes: 'Custom session notes (only visible on Teacher monitor).',
    scaffoldingCues: [
      'Ask the student to read the prompt in their own words before solving.',
    ],
    answerKey: 'Teacher notes / answer key stays private here.',
  },
];

function toStudentPayload(preset: TutorPreset, updatedAt = Date.now()): StudentLessonPayload {
  return {
    lessonId: preset.lessonId,
    lessonTitle: preset.lessonTitle,
    studentFocus: preset.studentFocus,
    problemText: preset.problemText,
    stepLabel: preset.stepLabel,
    stepNumber: preset.stepNumber,
    totalSteps: preset.totalSteps,
    visualKind: preset.visualKind,
    fractionLeft: preset.fractionLeft,
    fractionRight: preset.fractionRight,
    numberLineMin: preset.numberLineMin,
    numberLineMax: preset.numberLineMax,
    numberLineHighlight: preset.numberLineHighlight,
    plainWords: preset.plainWords,
    patternHint: preset.patternHint,
    updatedAt,
  };
}

function readPersistedStudentPayload(): StudentLessonPayload {
  try {
    const raw = localStorage.getItem(TUTOR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudentLessonPayload>;
      if (parsed && typeof parsed.lessonTitle === 'string' && typeof parsed.problemText === 'string') {
        const base = toStudentPayload(TUTOR_PRESETS[0]);
        return {
          ...base,
          ...parsed,
          plainWords:
            Array.isArray(parsed.plainWords) && parsed.plainWords.length === 3
              ? (parsed.plainWords as [PlainWordClue, PlainWordClue, PlainWordClue])
              : base.plainWords,
        };
      }
    }
  } catch {
    // fallback below
  }
  return toStudentPayload(TUTOR_PRESETS[0]);
}

function StudentVisualHelper({
  payload,
  compact = false,
}: {
  payload: StudentLessonPayload;
  compact?: boolean;
}) {
  const [selectedNumber, setSelectedNumber] = useState<number>(payload.numberLineHighlight);
  const [symCells, setSymCells] = useState<boolean[]>(() => Array(24).fill(false));

  useEffect(() => {
    setSelectedNumber(payload.numberLineHighlight);
  }, [payload.numberLineHighlight, payload.lessonId]);

  if (payload.visualKind === 'fractions' || payload.visualKind === 'ratios') {
    const [n1, d1] = payload.fractionLeft;
    const [n2, d2] = payload.fractionRight;
    const safeD1 = Math.max(1, Math.min(12, d1));
    const safeD2 = Math.max(1, Math.min(12, d2));
    return (
      <div className={`space-y-3 rounded-2xl border border-emerald-500/25 bg-[#0f1915] ${compact ? 'p-3' : 'p-4'} text-slate-100`}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-emerald-300">
          <span>{payload.visualKind === 'ratios' ? 'Visual Ratio Bars' : 'Visual Fraction Bars'}</span>
          <span className="font-mono text-amber-300">
            {n1}/{safeD1} &nbsp;↔&nbsp; {n2}/{safeD2}
          </span>
        </div>

        <div className="space-y-2">
          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
              <span>{payload.visualKind === 'ratios' ? `First (${n1})` : `${n1} of ${safeD1} parts`}</span>
              <span>{Math.round((Math.min(n1, safeD1) / safeD1) * 100)}%</span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${safeD1}, minmax(0, 1fr))` }}>
              {Array.from({ length: safeD1 }, (_, idx) => (
                <div
                  key={idx}
                  className={`h-7 rounded-md border ${
                    idx < n1
                      ? 'border-emerald-300 bg-emerald-500/80'
                      : 'border-white/15 bg-white/5'
                  }`}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
              <span>{payload.visualKind === 'ratios' ? `Scaled (${n2})` : `${n2} of ${safeD2} parts`}</span>
              <span>{Math.round((Math.min(n2, safeD2) / safeD2) * 100)}%</span>
            </div>
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${safeD2}, minmax(0, 1fr))` }}>
              {Array.from({ length: safeD2 }, (_, idx) => (
                <div
                  key={idx}
                  className={`h-7 rounded-md border ${
                    idx < n2
                      ? 'border-amber-300 bg-amber-400/85'
                      : 'border-white/15 bg-white/5'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (payload.visualKind === 'symmetry') {
    const cols = 6;
    const rows = 4;
    const toggleSymCell = (r: number, c: number) => {
      const mirrorCol = cols - 1 - c;
      setSymCells((prev) => {
        const next = [...prev];
        const val = !next[r * cols + c];
        next[r * cols + c] = val;
        next[r * cols + mirrorCol] = val;
        return next;
      });
    };
    return (
      <div className={`space-y-2.5 rounded-2xl border border-cyan-500/30 bg-[#0f191d] ${compact ? 'p-3' : 'p-4'} text-slate-100`}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-cyan-300">
          <span>Interactive Mirror Grid (Tap Any Square)</span>
          <button
            type="button"
            onClick={() => setSymCells(Array(24).fill(false))}
            className="rounded border border-white/20 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
          >
            Reset Grid
          </button>
        </div>
        <div className="relative mx-auto grid max-w-xs grid-cols-6 gap-1">
          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-amber-400" />
          {Array.from({ length: rows * cols }, (_, idx) => {
            const r = Math.floor(idx / cols);
            const c = idx % cols;
            const active = symCells[idx];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => toggleSymCell(r, c)}
                className={`h-8 rounded border transition ${
                  active
                    ? c < cols / 2
                      ? 'border-cyan-300 bg-cyan-500/80'
                      : 'border-amber-300 bg-amber-400/80'
                    : 'border-white/15 bg-white/5 hover:bg-white/15'
                }`}
              />
            );
          })}
        </div>
      </div>
    );
  }

  // Interactive Number Line
  const minVal = payload.numberLineMin;
  const maxVal = payload.numberLineMax > minVal ? payload.numberLineMax : minVal + 10;
  const span = Math.min(16, maxVal - minVal);
  const ticks = Array.from({ length: span + 1 }, (_, i) => minVal + i);

  return (
    <div className={`space-y-2.5 rounded-2xl border border-amber-500/30 bg-[#121916] ${compact ? 'p-3' : 'p-4'} text-slate-100`}>
      <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-300">
        <span>Interactive Number Line (Tap a Number)</span>
        <span className="font-mono text-emerald-300">Active: {selectedNumber}</span>
      </div>
      <div className="flex items-center justify-between gap-1 overflow-x-auto pt-1 pb-1">
        {ticks.map((val) => {
          const isSelected = val === selectedNumber;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setSelectedNumber(val)}
              className={`flex min-w-[30px] flex-1 flex-col items-center rounded-lg border py-1.5 text-xs font-extrabold transition ${
                isSelected
                  ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-sm'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
              }`}
            >
              <span>{val}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function StudentBoardView({
  payload,
  compact = false,
  onPingTeacher,
}: {
  payload: StudentLessonPayload;
  compact?: boolean;
  onPingTeacher?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [penColor, setPenColor] = useState<'#0f766e' | '#d97706' | '#1d4ed8' | '#ffffff'>('#0f766e');
  const [eraserOn, setEraserOn] = useState(false);

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    drawingRef.current = true;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getCanvasCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = eraserOn ? '#fffdf7' : penColor;
    ctx.lineWidth = eraserOn ? 18 : 4;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getCanvasCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearScratchpad = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div
      data-testid="student-board-view"
      className={`flex flex-col bg-[#f4f1e6] text-[#1d2e28] ${
        compact ? 'rounded-2xl border border-[#cfc8b4] p-3.5 shadow-sm' : 'min-h-[100dvh] p-4 sm:p-6'
      }`}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3.5">
        {/* 1. Header + Lesson & Problem Step */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#d6cfba] bg-[#fffdf7] px-4 py-3 shadow-sm">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#3b6e5c]">
              Student Workspace · {payload.studentFocus}
            </p>
            <h1 className="font-display text-xl font-black sm:text-2xl">{payload.lessonTitle}</h1>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#e6efe9] px-3 py-1 text-xs font-extrabold text-[#234e3f]">
              Step {payload.stepNumber} of {payload.totalSteps}
            </span>
            {onPingTeacher && (
              <button
                type="button"
                onClick={onPingTeacher}
                className="rounded-full border border-[#3b6e5c]/30 bg-white px-3 py-1 text-xs font-bold text-[#234e3f] hover:bg-[#e6efe9]"
              >
                Refresh Lesson
              </button>
            )}
          </div>
        </header>

        {/* Active Problem Statement */}
        <section className="rounded-2xl border-2 border-[#3b6e5c]/35 bg-[#fffdf7] p-4 shadow-sm">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#b4690e]">Today’s Problem</p>
          <p className="mt-1.5 text-lg font-extrabold leading-snug sm:text-xl">{payload.problemText}</p>
          <div className="mt-3 rounded-xl border border-emerald-700/20 bg-emerald-50 px-3.5 py-2.5 text-sm font-bold text-emerald-950">
            {payload.stepLabel}
          </div>
        </section>

        {/* 2. Interactive Visual Helper + Student Drawable Scratchpad */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <StudentVisualHelper payload={payload} compact={compact} />

            {/* 3. Gentle Pre-Teach 3 Plain-English Words + Pattern Hint (NO answer key!) */}
            <section className="rounded-2xl border border-[#d6cfba] bg-[#fffdf7] p-3.5 shadow-sm">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#3b6e5c]">
                3 Plain-English Words
              </p>
              <div className="mt-2 space-y-2">
                {payload.plainWords.map((w) => (
                  <div key={w.term} className="rounded-xl border border-[#e6e0ce] bg-[#faf7ee] px-3 py-2 text-xs">
                    <span className="font-black text-[#234e3f]">{w.term}: </span>
                    <span className="font-medium text-[#344941]">{w.meaning}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-950">
                {payload.patternHint}
              </div>
            </section>
          </div>

          <section className="flex flex-col rounded-2xl border border-[#d6cfba] bg-[#fffdf7] p-3.5 shadow-sm lg:col-span-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#3b6e5c]">
                <Pencil size={14} /> Interactive Step Whiteboard
              </span>
              <div className="flex items-center gap-1.5">
                {(['#0f766e', '#d97706', '#1d4ed8'] as const).map((clr) => (
                  <button
                    key={clr}
                    type="button"
                    aria-label={`Ink ${clr}`}
                    onClick={() => {
                      setEraserOn(false);
                      setPenColor(clr);
                    }}
                    className={`h-6 w-6 rounded-full border-2 ${
                      !eraserOn && penColor === clr ? 'border-slate-900 scale-110' : 'border-white shadow'
                    }`}
                    style={{ backgroundColor: clr }}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setEraserOn((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    eraserOn
                      ? 'border-amber-600 bg-amber-100 text-amber-950'
                      : 'border-[#d6cfba] bg-white text-[#234e3f]'
                  }`}
                >
                  <Eraser size={12} /> Eraser
                </button>
                <button
                  type="button"
                  onClick={clearScratchpad}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800 hover:bg-rose-100"
                >
                  <Trash2 size={12} /> Clear
                </button>
              </div>
            </div>
            <canvas
              ref={canvasRef}
              width={760}
              height={380}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="h-64 w-full flex-1 cursor-crosshair rounded-xl border border-dashed border-[#c7bea6] bg-[#fffdf7] sm:h-80"
            />
          </section>
        </div>
      </div>
    </div>
  );
}

export interface DualScreenTutorDeskProps {
  isStudentWindow?: boolean;
}

export const DualScreenTutorDesk: React.FC<DualScreenTutorDeskProps> = ({
  isStudentWindow = false,
}) => {
  const [studentPayload, setStudentPayload] = useState<StudentLessonPayload>(() =>
    readPersistedStudentPayload()
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => TUTOR_PRESETS[0].lessonId);
  const [draft, setDraft] = useState<TutorPreset>(() => ({
    ...TUTOR_PRESETS[0],
    updatedAt: Date.now(),
  }));
  const [splitPreview, setSplitPreview] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('Ready');
  const studentWinRef = useRef<Window | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const broadcastStudentLesson = useCallback((payload: StudentLessonPayload) => {
    const clean: StudentLessonPayload = { ...payload, updatedAt: Date.now() };
    try {
      localStorage.setItem(TUTOR_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
    try {
      channelRef.current?.postMessage({ type: 'LESSON_UPDATE', payload: clean });
    } catch {
      // ignore closed channel
    }
    setStudentPayload(clean);
    setLastSyncedLabel(
      `Sent ${new Date(clean.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
    );
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(TUTOR_BROADCAST_CHANNEL);
    channelRef.current = ch;

    ch.onmessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; payload?: StudentLessonPayload } | null;
      if (!msg) return;
      if (msg.type === 'LESSON_UPDATE' && msg.payload) {
        setStudentPayload(msg.payload);
        try {
          localStorage.setItem(TUTOR_STORAGE_KEY, JSON.stringify(msg.payload));
        } catch {}
      } else if (msg.type === 'STUDENT_READY' && !isStudentWindow) {
        ch.postMessage({ type: 'LESSON_UPDATE', payload: toStudentPayload(draft) });
        setLastSyncedLabel('Student monitor connected');
      }
    };

    if (isStudentWindow) {
      ch.postMessage({ type: 'STUDENT_READY' });
    }

    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [isStudentWindow, draft]);

  if (isStudentWindow) {
    return (
      <StudentBoardView
        payload={studentPayload}
        onPingTeacher={() => {
          channelRef.current?.postMessage({ type: 'STUDENT_READY' });
          setStudentPayload(readPersistedStudentPayload());
        }}
      />
    );
  }

  const selectPreset = (preset: TutorPreset) => {
    setSelectedPresetId(preset.lessonId);
    const next = { ...preset, updatedAt: Date.now() };
    setDraft(next);
    broadcastStudentLesson(toStudentPayload(next));
  };

  const launchStudentMonitorWindow = () => {
    const clean = toStudentPayload(draft);
    broadcastStudentLesson(clean);
    if (typeof window === 'undefined') return;
    const win = window.open(
      '/?mode=student-board',
      'PocketPdaStudentBoard',
      'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no'
    );
    if (win) {
      studentWinRef.current = win;
      setLastSyncedLabel('Student monitor window opened — drag to 15.6" USB-C display');
      window.setTimeout(() => {
        channelRef.current?.postMessage({ type: 'LESSON_UPDATE', payload: clean });
      }, 450);
    } else {
      setSplitPreview(true);
      setLastSyncedLabel('Popup blocked — opened Split Preview here');
    }
  };

  return (
    <div data-testid="dual-screen-tutor-desk" className="space-y-4 text-[#f3f1e7]">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-4">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#e0a23b]">
            Pixelbook Go Dual-Screen Tutoring Desk · Teacher Console
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 text-lg font-black">
            <BookOpen size={18} className="text-[#8fd0b0]" />
            <span>Interactive Whiteboard &amp; Student Monitor Broadcast</span>
          </h2>
          <p className="mt-0.5 text-xs text-[#a8b5ae]">
            Sync Status: <span className="font-bold text-[#8fd0b0]">{lastSyncedLabel}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="launch-student-monitor"
            onClick={launchStudentMonitorWindow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#e0a23b] px-3.5 py-2 text-xs font-black text-slate-950 shadow-sm hover:bg-[#eab65c]"
          >
            <ExternalLink size={14} /> Launch Student Monitor Window
          </button>
          <button
            type="button"
            data-testid="toggle-split-preview"
            onClick={() => setSplitPreview((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              splitPreview
                ? 'border-[#8fd0b0] bg-[#1c3329] text-[#8fd0b0]'
                : 'border-[#33463d] bg-[#0b100e] text-[#d6d3c4] hover:border-[#8fd0b0]/50'
            }`}
          >
            <Columns2 size={14} /> {splitPreview ? 'Hide Split Preview' : 'Split Preview Here'}
          </button>
        </div>
      </div>

      {/* Quick Presets */}
      <div className="flex flex-wrap gap-2">
        {TUTOR_PRESETS.map((preset) => (
          <button
            key={preset.lessonId}
            type="button"
            onClick={() => selectPreset(preset)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              selectedPresetId === preset.lessonId
                ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]'
                : 'border-[#33463d] bg-[#111a16] text-[#d6d3c4] hover:bg-[#192721]'
            }`}
          >
            {preset.lessonTitle}
          </button>
        ))}
      </div>

      {/* Main Layout: Teacher Controls + Private Notes (+ Optional Live Split Preview) */}
      <div className={`grid grid-cols-1 gap-4 ${splitPreview ? 'xl:grid-cols-12' : 'lg:grid-cols-12'}`}>
        {/* Broadcaster Editor */}
        <section
          className={`space-y-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-4 ${
            splitPreview ? 'xl:col-span-4' : 'lg:col-span-7'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#8fd0b0]">
              <Monitor size={15} /> Live Problem &amp; Step Broadcaster
            </h3>
            <span className="text-[11px] font-bold text-[#a8b5ae]">Channel: {TUTOR_BROADCAST_CHANNEL}</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="text-xs font-bold text-[#d6d3c4]">
              Lesson Title
              <input
                value={draft.lessonTitle}
                onChange={(e) => setDraft((d) => ({ ...d, lessonTitle: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
              />
            </label>
            <label className="text-xs font-bold text-[#d6d3c4]">
              Student Focus
              <input
                value={draft.studentFocus}
                onChange={(e) => setDraft((d) => ({ ...d, studentFocus: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
              />
            </label>
          </div>

          <label className="block text-xs font-bold text-[#d6d3c4]">
            Problem Prompt (Shown Big on Student Screen)
            <textarea
              rows={2}
              value={draft.problemText}
              onChange={(e) => setDraft((d) => ({ ...d, problemText: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
            />
          </label>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="text-xs font-bold text-[#d6d3c4] sm:col-span-2">
              Current Step Instruction
              <input
                value={draft.stepLabel}
                onChange={(e) => setDraft((d) => ({ ...d, stepLabel: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
              />
            </label>
            <label className="text-xs font-bold text-[#d6d3c4]">
              Visual Helper
              <select
                value={draft.visualKind}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, visualKind: e.target.value as TutorVisualKind }))
                }
                className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
              >
                <option value="fractions">Fraction Bars</option>
                <option value="ratios">Ratio Bars</option>
                <option value="numberline">Number Line</option>
                <option value="symmetry">Symmetry Grid</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-xs font-bold text-[#d6d3c4]">
              Step #
              <input
                type="number"
                min={1}
                max={draft.totalSteps}
                value={draft.stepNumber}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, stepNumber: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-1.5 text-xs text-[#f3f1e7]"
              />
            </label>
            <label className="text-xs font-bold text-[#d6d3c4]">
              Left Bar (a/b)
              <div className="mt-1 flex gap-1">
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={draft.fractionLeft[0]}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      fractionLeft: [Number(e.target.value) || 0, d.fractionLeft[1]],
                    }))
                  }
                  className="w-1/2 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={draft.fractionLeft[1]}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      fractionLeft: [d.fractionLeft[0], Math.max(1, Number(e.target.value) || 1)],
                    }))
                  }
                  className="w-1/2 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2 py-1.5 text-xs"
                />
              </div>
            </label>
            <label className="text-xs font-bold text-[#d6d3c4]">
              Right Bar (c/d)
              <div className="mt-1 flex gap-1">
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={draft.fractionRight[0]}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      fractionRight: [Number(e.target.value) || 0, d.fractionRight[1]],
                    }))
                  }
                  className="w-1/2 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={draft.fractionRight[1]}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      fractionRight: [d.fractionRight[0], Math.max(1, Number(e.target.value) || 1)],
                    }))
                  }
                  className="w-1/2 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2 py-1.5 text-xs"
                />
              </div>
            </label>
          </div>

          <label className="block text-xs font-bold text-[#d6d3c4]">
            Pattern Hint (Gentle Clue Shown to Student)
            <input
              value={draft.patternHint}
              onChange={(e) => setDraft((d) => ({ ...d, patternHint: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              data-testid="send-to-student-monitor"
              onClick={() => broadcastStudentLesson(toStudentPayload(draft))}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2f6e58] px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-[#3a846a]"
            >
              <Send size={14} /> Send to Student Monitor
            </button>
            <button
              type="button"
              onClick={() => {
                const nextStep = draft.stepNumber >= draft.totalSteps ? 1 : draft.stepNumber + 1;
                const nextDraft = { ...draft, stepNumber: nextStep };
                setDraft(nextDraft);
                broadcastStudentLesson(toStudentPayload(nextDraft));
              }}
              className="rounded-xl border border-[#33463d] bg-[#0b100e] px-3 py-2 text-xs font-bold text-[#e0a23b] hover:bg-[#192721]"
            >
              Advance Step &amp; Sync
            </button>
          </div>
        </section>

        {/* Private Teacher Notes & Scaffolding Cues (NEVER sent to Student Board) */}
        <section
          className={`space-y-3 rounded-2xl border border-[#e0a23b]/40 bg-[#141b17] p-4 ${
            splitPreview ? 'xl:col-span-3' : 'lg:col-span-5'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#e0a23b]">
              <Lock size={15} /> Private Mentor Cues
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/30 px-2 py-0.5 text-[10px] font-bold text-[#8fd0b0]">
              <EyeOff size={10} /> Teacher Only
            </span>
          </div>

          <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8fd0b0]">
              Gentle Scaffolding Cues
            </p>
            <ul className="mt-1.5 space-y-1.5 text-xs text-[#e3e0d3]">
              {draft.scaffoldingCues.map((cue, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <Sparkles size={12} className="mt-0.5 shrink-0 text-[#e0a23b]" />
                  <span>{cue}</span>
                </li>
              ))}
            </ul>
          </div>

          <label className="block text-xs font-bold text-[#d6d3c4]">
            Private Teacher Notes (Never Broadcast)
            <textarea
              rows={3}
              value={draft.privateNotes}
              onChange={(e) => setDraft((d) => ({ ...d, privateNotes: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-[#2f4239] bg-[#0b100e] px-3 py-2 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
            />
          </label>

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/35 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Private Answer Key
            </p>
            <p className="mt-1 text-xs font-bold text-emerald-100">{draft.answerKey}</p>
          </div>
        </section>

        {/* Live Split Preview Pane */}
        {splitPreview && (
          <section className="xl:col-span-5">
            <StudentBoardView payload={studentPayload} compact />
          </section>
        )}
      </div>
    </div>
  );
};

export default DualScreenTutorDesk;
