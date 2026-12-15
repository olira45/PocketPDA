// src/components/SymmetryMirrorStudio.tsx — Mark VII.2: STEM Mirrors + "Did It Stick?" Retention Gate
// 100% deterministic offline geometry & canvas studio. Zero AI/LLM calls.

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eraser,
  FlipHorizontal2,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  loadRetentionLedger,
  recordRetentionCheck,
  type RetentionQuestion,
} from '../lib/new-hope-pedagogy';
import { playAppSound } from '../lib/sound-fx';

export interface SymmetryMirrorStudioProps {
  compactKindergarten?: boolean;
  onNotify?: (msg: string) => void;
  onBack?: () => void;
}

type MirrorMode = 'vertical' | 'horizontal' | 'quad' | 'kaleidoscope';

const SWATCHES = [
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#0ea5e9',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#1e293b',
];

interface SymmetryPuzzle {
  readonly id: string;
  readonly title: string;
  readonly color: string;
  /** Left half rows (each string has length = halfCols, e.g., 8 for 16x16 or 5 for 10x10; '#' = filled) */
  readonly leftHalf16: readonly string[];
  readonly retentionQuestions: readonly [RetentionQuestion, RetentionQuestion];
}

const SYMMETRY_PUZZLES: ReadonlyArray<SymmetryPuzzle> = [
  {
    id: 'butterfly',
    title: 'Butterfly Wings',
    color: '#ec4899',
    leftHalf16: [
      '........',
      '.....#..',
      '.###..#.',
      '####..#.',
      '#####.##',
      '#####.##',
      '.#####.#',
      '..####.#',
      '...###.#',
      '..####.#',
      '.####..#',
      '.###...#',
      '..##....',
      '........',
      '........',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'If a pink wing tip is 5 squares LEFT of the center mirror line, where is its twin?',
        choices: ['5 squares to the RIGHT of the mirror line', '5 squares UP', '2 squares to the RIGHT'],
        correctIndex: 0,
        whyItSticks: 'A vertical mirror line reflects every point the exact same distance across to the right.',
      },
      {
        prompt: 'In vertical reflection, what happens to the row (up/down height) of a square?',
        choices: ['It stays on the exact same row', 'It flips to the bottom', 'It moves one row right'],
        correctIndex: 0,
        whyItSticks: 'A vertical mirror flips left <-> right while keeping height unchanged.',
      },
    ],
  },
  {
    id: 'new-hope-shield',
    title: 'New Hope Shield',
    color: '#0ea5e9',
    leftHalf16: [
      '........',
      '.#######',
      '.#######',
      '.##...##',
      '.##...##',
      '.##.####',
      '.##.####',
      '.##...##',
      '..##..##',
      '..##..##',
      '...#####',
      '....####',
      '.....###',
      '......##',
      '.......#',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'How many vertical lines of symmetry divide the New Hope Shield into matching halves?',
        choices: ['1 center vertical mirror line', '4 diagonal lines', '0 lines'],
        correctIndex: 0,
        whyItSticks: 'A shield has bilateral symmetry along one central vertical axis.',
      },
      {
        prompt: 'What happens if you paint a square 1 step closer to the mirror than the left side?',
        choices: ['The two halves no longer match cleanly', 'It still stays symmetric', 'It turns into 4-way symmetry'],
        correctIndex: 0,
        whyItSticks: 'Symmetry requires matching exact distance from the mirror axis on both sides.',
      },
    ],
  },
  {
    id: 'arch-bridge',
    title: 'Arch Bridge',
    color: '#f59e0b',
    leftHalf16: [
      '........',
      '........',
      '....####',
      '..######',
      '.#######',
      '.###....',
      '.##.....',
      '########',
      '########',
      '.##...##',
      '.##...##',
      '.##...##',
      '###...##',
      '........',
      '........',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'Why do engineers use symmetric arches on bridges?',
        choices: ['Weight balances evenly across both sides', 'To make one side heavier', 'To erase the center'],
        correctIndex: 0,
        whyItSticks: 'Balanced symmetry spreads forces evenly down both bridge piers.',
      },
      {
        prompt: 'When you reflect across a vertical line, which direction flips?',
        choices: ['Left flips to Right', 'Top flips to Bottom', 'Diagonal flips only'],
        correctIndex: 0,
        whyItSticks: 'Vertical axis = left/right mirror; horizontal axis = top/bottom mirror.',
      },
    ],
  },
  {
    id: 'royal-crown',
    title: 'Royal Crown',
    color: '#8b5cf6',
    leftHalf16: [
      '........',
      '.......#',
      '.#....##',
      '.##..###',
      '.##..###',
      '.#######',
      '.#######',
      '.#######',
      '.##.#.##',
      '.#######',
      '.#######',
      '........',
      '........',
      '........',
      '........',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'How many mirror lines did 4-Way Quad mode use on the Free Canvas?',
        choices: ['2 mirror lines (vertical + horizontal)', '1 mirror line', '6 mirror lines'],
        correctIndex: 0,
        whyItSticks: '4-Way Quad intersects 1 vertical axis and 1 horizontal axis to make 4 quadrants.',
      },
      {
        prompt: 'If a crown jewel is at the very edge (column 1 on a 16-wide grid), which column holds its mirror twin?',
        choices: ['Column 14 (the matching far right edge)', 'Column 8', 'Column 2'],
        correctIndex: 0,
        whyItSticks: 'Symmetric columns always add up to (gridWidth - 1): 1 + 14 = 15.',
      },
    ],
  },
  {
    id: 'cedar-leaf',
    title: 'Cedar Leaf',
    color: '#10b981',
    leftHalf16: [
      '........',
      '.......#',
      '......##',
      '.....###',
      '....####',
      '...#####',
      '..######',
      '..######',
      '...#####',
      '....####',
      '.....###',
      '......##',
      '.......#',
      '.......#',
      '.......#',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'Where do we see mirror symmetry outdoors in nature?',
        choices: ['Leaf veins, butterfly wings, and pinecones', 'Only in rectangles', 'Never in plants'],
        correctIndex: 0,
        whyItSticks: 'Botanical leaves and wings naturally grow around balanced central axes.',
      },
      {
        prompt: 'If the left half of a leaf has 24 filled squares, how many filled squares must the right half have?',
        choices: ['24 filled squares', '12 filled squares', '48 filled squares'],
        correctIndex: 0,
        whyItSticks: 'Every reflection preserves size and count—half A equals half B.',
      },
    ],
  },
  {
    id: 'star-cross',
    title: 'Star Cross',
    color: '#14b8a6',
    leftHalf16: [
      '........',
      '.......#',
      '......##',
      '.....###',
      '....####',
      '.#######',
      '..######',
      '...#####',
      '...#####',
      '..######',
      '.#######',
      '....####',
      '.....###',
      '......##',
      '.......#',
      '........',
    ],
    retentionQuestions: [
      {
        prompt: 'Which mirror mode adds diagonal lines ON TOP of vertical and horizontal lines?',
        choices: ['Kaleidoscope (4-Axis)', 'Vertical only', 'Horizontal only'],
        correctIndex: 0,
        whyItSticks: 'Kaleidoscope symmetry combines vertical, horizontal, and both 45-degree diagonals.',
      },
      {
        prompt: 'In Kaleidoscope 4-axis symmetry, tapping 1 corner cell can light up how many cells?',
        choices: ['Up to 8 symmetric cells', 'Only 1 cell', 'At most 2 cells'],
        correctIndex: 0,
        whyItSticks: '4 axes split a square into 8 wedge sectors, mirroring every point up to 8 times.',
      },
    ],
  },
];

const FREE_CANVAS_RETENTION: readonly [RetentionQuestion, RetentionQuestion] = [
  {
    prompt: 'How many mirror lines did 4-Way Quad use?',
    choices: ['2 mirror lines (one vertical + one horizontal)', '1 mirror line', '4 diagonal lines'],
    correctIndex: 0,
    whyItSticks: 'Vertical + horizontal axes cross in the middle to reflect into 4 equal quadrants.',
  },
  {
    prompt: 'If a square is 3 steps LEFT of the vertical mirror, where is its reflection?',
    choices: ['3 steps RIGHT of the vertical mirror', '3 steps BELOW the horizontal mirror', '6 steps RIGHT'],
    correctIndex: 0,
    whyItSticks: 'Mirror reflections always keep the exact same distance on the opposite side.',
  },
];

function createEmptyGrid(size: number): (string | null)[][] {
  return Array.from({ length: size }, () => Array<string | null>(size).fill(null));
}

function getMirrorCoords(r: number, c: number, size: number, mode: MirrorMode): Array<[number, number]> {
  const mr = size - 1 - r;
  const mc = size - 1 - c;
  const coords: Array<[number, number]> = [[r, c]];
  if (mode === 'vertical') {
    coords.push([r, mc]);
  } else if (mode === 'horizontal') {
    coords.push([mr, c]);
  } else if (mode === 'quad') {
    coords.push([r, mc], [mr, c], [mr, mc]);
  } else {
    coords.push([r, mc], [mr, c], [mr, mc], [c, r], [c, mr], [mc, r], [mc, mr]);
  }
  const seen = new Set<string>();
  return coords.filter(([rr, cc]) => {
    const k = `${rr},${cc}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function buildPuzzleTargetGrid(puzzle: SymmetryPuzzle, size: number): boolean[][] {
  const half = size / 2;
  const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (let r = 0; r < size; r++) {
    const srcRow = size === 16 ? r : Math.min(15, Math.floor((r * 16) / size));
    const rowStr = puzzle.leftHalf16[srcRow] || '........';
    for (let c = 0; c < half; c++) {
      const srcCol = size === 16 ? c : Math.min(7, Math.floor((c * 8) / half));
      const filled = rowStr[srcCol] === '#';
      grid[r][c] = filled;
      grid[r][size - 1 - c] = filled;
    }
  }
  return grid;
}

export default function SymmetryMirrorStudio({
  compactKindergarten = false,
  onNotify,
  onBack,
}: SymmetryMirrorStudioProps) {
  const gridSize = compactKindergarten ? 10 : 16;
  const [tab, setTab] = useState<'canvas' | 'puzzle'>('canvas');
  const [mirrorMode, setMirrorMode] = useState<MirrorMode>('vertical');
  const [activeColor, setActiveColor] = useState<string>(SWATCHES[0]);
  const [isErasing, setIsErasing] = useState(false);
  const [isPointerDown, setIsPointerDown] = useState(false);

  const [grid, setGrid] = useState<(string | null)[][]>(() => createEmptyGrid(gridSize));
  const [undoStack, setUndoStack] = useState<(string | null)[][][]>([]);

  // Puzzle state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const activePuzzle = SYMMETRY_PUZZLES[puzzleIdx];
  const targetGrid = useMemo(() => buildPuzzleTargetGrid(activePuzzle, gridSize), [activePuzzle, gridSize]);
  const [userRightGrid, setUserRightGrid] = useState<boolean[][]>(() =>
    Array.from({ length: gridSize }, () => Array<boolean>(gridSize).fill(false))
  );
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);

  // Retention gate state
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [retentionDomainTopic, setRetentionDomainTopic] = useState<{ id: string; title: string }>({
    id: 'free-canvas',
    title: 'Mirror Canvas Geometry',
  });
  const [retentionQuestions, setRetentionQuestions] = useState<readonly [RetentionQuestion, RetentionQuestion]>(
    FREE_CANVAS_RETENTION
  );
  const [answers, setAnswers] = useState<[number | null, number | null]>([null, null]);
  const [retentionSubmitted, setRetentionSubmitted] = useState(false);
  const [streakCount, setStreakCount] = useState<number>(() =>
    loadRetentionLedger().filter(r => r.domain === 'symmetry' && r.scorePct >= 80).length
  );

  const pushUndo = (snapshot: (string | null)[][]) => {
    setUndoStack(prev => [...prev.slice(-19), snapshot.map(row => [...row])]);
  };

  const paintCanvasCell = (r: number, c: number, saveUndo: boolean) => {
    setGrid(prev => {
      if (saveUndo) pushUndo(prev);
      const next = prev.map(row => [...row]);
      const coords = getMirrorCoords(r, c, gridSize, mirrorMode);
      const fillVal = isErasing ? null : activeColor;
      for (const [rr, cc] of coords) {
        if (rr >= 0 && rr < gridSize && cc >= 0 && cc < gridSize) {
          next[rr][cc] = fillVal;
        }
      }
      return next;
    });
  };

  const handleUndo = () => {
    setUndoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setGrid(last);
      return prev.slice(0, -1);
    });
  };

  const handleClearCanvas = () => {
    pushUndo(grid);
    setGrid(createEmptyGrid(gridSize));
  };

  const handleDownloadPng = () => {
    try {
      const cellPx = 28;
      const cvs = document.createElement('canvas');
      cvs.width = gridSize * cellPx;
      cvs.height = gridSize * cellPx;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          const val = grid[r][c];
          if (val) {
            ctx.fillStyle = val;
            ctx.fillRect(c * cellPx, r * cellPx, cellPx, cellPx);
          }
          ctx.strokeStyle = '#e2e8f0';
          ctx.strokeRect(c * cellPx, r * cellPx, cellPx, cellPx);
        }
      }
      const link = document.createElement('a');
      link.download = `symmetry-mirror-${mirrorMode}.png`;
      link.href = cvs.toDataURL('image/png');
      link.click();
      playAppSound('cheer');
      onNotify?.('Saved Symmetry PNG artwork!');
    } catch {
      onNotify?.('Unable to export PNG on this screen.');
    }
  };

  // Puzzle calculations
  const halfCols = gridSize / 2;
  const puzzleStats = useMemo(() => {
    let totalTarget = 0;
    let matchedTarget = 0;
    let extraWrong = 0;
    for (let r = 0; r < gridSize; r++) {
      for (let c = halfCols; c < gridSize; c++) {
        const want = targetGrid[r][c];
        const got = userRightGrid[r][c];
        if (want) {
          totalTarget++;
          if (got) matchedTarget++;
        } else if (got) {
          extraWrong++;
        }
      }
    }
    const rawPct = totalTarget === 0 ? 0 : Math.round(((matchedTarget - extraWrong * 0.5) / totalTarget) * 100);
    const accuracyPct = Math.max(0, Math.min(100, rawPct));
    const solved = totalTarget > 0 && matchedTarget === totalTarget && extraWrong === 0;
    return { totalTarget, matchedTarget, extraWrong, accuracyPct, solved };
  }, [gridSize, halfCols, targetGrid, userRightGrid]);

  const togglePuzzleCell = (r: number, c: number) => {
    if (c < halfCols) return;
    setHintCell(null);
    setUserRightGrid(prev => {
      const next = prev.map(row => [...row]);
      next[r][c] = !next[r][c];
      return next;
    });
    playAppSound('tap');
  };

  const selectPuzzle = (idx: number) => {
    setPuzzleIdx(idx);
    setUserRightGrid(Array.from({ length: gridSize }, () => Array<boolean>(gridSize).fill(false)));
    setHintCell(null);
  };

  const handleGiveHint = () => {
    for (let r = 0; r < gridSize; r++) {
      for (let c = halfCols; c < gridSize; c++) {
        if (targetGrid[r][c] && !userRightGrid[r][c]) {
          setHintCell([r, c]);
          playAppSound('tap');
          return;
        }
        if (!targetGrid[r][c] && userRightGrid[r][c]) {
          setHintCell([r, c]);
          playAppSound('tap');
          return;
        }
      }
    }
    setHintCell(null);
  };

  const openRetentionGate = (topicId: string, title: string, qs: readonly [RetentionQuestion, RetentionQuestion]) => {
    setRetentionDomainTopic({ id: topicId, title });
    setRetentionQuestions(qs);
    setAnswers([null, null]);
    setRetentionSubmitted(false);
    setRetentionOpen(true);
  };

  const submitRetentionGate = () => {
    if (answers[0] === null || answers[1] === null) return;
    let correct = 0;
    if (answers[0] === retentionQuestions[0].correctIndex) correct++;
    if (answers[1] === retentionQuestions[1].correctIndex) correct++;
    const scorePct = Math.round((correct / 2) * 100);
    recordRetentionCheck({
      topicId: retentionDomainTopic.id,
      topicTitle: retentionDomainTopic.title,
      domain: 'symmetry',
      scorePct,
      answeredCount: 2,
    });
    setRetentionSubmitted(true);
    setStreakCount(loadRetentionLedger().filter(r => r.domain === 'symmetry' && r.scorePct >= 80).length);
    playAppSound(scorePct >= 80 ? 'cheer' : 'tap');
    onNotify?.(`Retention Check logged: ${scorePct}% (${retentionDomainTopic.title})`);
  };

  return (
    <div
      className="space-y-4 rounded-2xl border border-[#dfd9c7] bg-[#fcfbf7] p-4 text-[#263e37] dark:border-white/15 dark:bg-[#101815] dark:text-[#e6e4d8]"
      onPointerUp={() => setIsPointerDown(false)}
      onPointerLeave={() => setIsPointerDown(false)}
    >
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
              <FlipHorizontal2 size={18} className="text-sky-600 dark:text-sky-400" />
              Symmetry &amp; Mirror Lab
            </h3>
            <p className="text-xs opacity-75">
              STEM Reflections ({gridSize}×{gridSize}) · Streak: <strong>{streakCount}</strong> mastered
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab('canvas')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
              tab === 'canvas' ? 'bg-sky-600 text-white' : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            Free Mirror Canvas
          </button>
          <button
            type="button"
            onClick={() => setTab('puzzle')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
              tab === 'puzzle' ? 'bg-emerald-600 text-white' : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            Find the Reflection
          </button>
        </div>
      </div>

      {tab === 'canvas' ? (
        <div className="space-y-3">
          {/* Mirror Mode + Swatches */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 bg-white/70 p-2.5 dark:bg-black/20">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['vertical', 'Vertical (1-Axis)'],
                  ['horizontal', 'Horizontal (1-Axis)'],
                  ['quad', '4-Way Quad (2-Axis)'],
                  ['kaleidoscope', 'Kaleidoscope (4-Axis)'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMirrorMode(m)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    mirrorMode === m ? 'bg-sky-600 text-white' : 'border border-current/20 opacity-80'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {SWATCHES.map(hex => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Color ${hex}`}
                  onClick={() => {
                    setActiveColor(hex);
                    setIsErasing(false);
                  }}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    !isErasing && activeColor === hex ? 'scale-110 border-slate-900 dark:border-white' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <button
                type="button"
                onClick={() => setIsErasing(e => !e)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  isErasing ? 'bg-amber-600 text-white' : 'border border-current/20'
                }`}
              >
                <Eraser size={12} /> Eraser
              </button>
            </div>
          </div>

          {/* Interactive Mirror Grid */}
          <div className="flex justify-center">
            <div
              className="relative select-none rounded-xl border-2 border-slate-300 bg-white p-1 shadow-inner dark:border-white/20 dark:bg-slate-900"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                width: 'min(100%, 420px)',
                aspectRatio: '1 / 1',
              }}
            >
              {/* Visible Mirror Axis Overlay */}
              {(mirrorMode === 'vertical' || mirrorMode === 'quad' || mirrorMode === 'kaleidoscope') && (
                <div className="pointer-events-none absolute inset-y-1 left-1/2 z-10 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-sky-500/80" />
              )}
              {(mirrorMode === 'horizontal' || mirrorMode === 'quad' || mirrorMode === 'kaleidoscope') && (
                <div className="pointer-events-none absolute inset-x-1 top-1/2 z-10 h-0.5 -translate-y-1/2 border-t-2 border-dashed border-amber-500/80" />
              )}
              {mirrorMode === 'kaleidoscope' && (
                <svg className="pointer-events-none absolute inset-1 z-10 h-[calc(100%-8px)] w-[calc(100%-8px)]" viewBox="0 0 100 100">
                  <line x1="0" y1="0" x2="100" y2="100" stroke="#a855f7" strokeWidth="0.8" strokeDasharray="2 2" />
                  <line x1="100" y1="0" x2="0" y2="100" stroke="#a855f7" strokeWidth="0.8" strokeDasharray="2 2" />
                </svg>
              )}

              {grid.map((row, r) =>
                row.map((cellColor, c) => (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    aria-label={`Grid cell ${r + 1},${c + 1}`}
                    onPointerDown={e => {
                      e.preventDefault();
                      setIsPointerDown(true);
                      paintCanvasCell(r, c, true);
                    }}
                    onPointerEnter={() => {
                      if (isPointerDown) paintCanvasCell(r, c, false);
                    }}
                    className="border border-slate-200/70 transition-colors dark:border-white/10"
                    style={{ backgroundColor: cellColor ?? 'transparent' }}
                  />
                ))
              )}
            </div>
          </div>

          {/* Canvas Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                <RotateCcw size={13} /> Undo
              </button>
              <button
                type="button"
                onClick={handleClearCanvas}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold"
              >
                <Trash2 size={13} /> Clear
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold"
              >
                <Download size={13} /> Save PNG
              </button>
            </div>
            <button
              type="button"
              onClick={() => openRetentionGate('free-canvas', 'Mirror Canvas Geometry', FREE_CANVAS_RETENTION)}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Sparkles size={13} /> Check Retention (&quot;Did It Stick?&quot;)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Puzzle Selector */}
          <div className="flex flex-wrap gap-1.5">
            {SYMMETRY_PUZZLES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPuzzle(idx)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  idx === puzzleIdx ? 'bg-emerald-600 text-white' : 'border border-current/20 hover:bg-black/5'
                }`}
              >
                {idx + 1}. {p.title}
              </button>
            ))}
          </div>

          {/* Accuracy & Hint Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 bg-white/70 p-2.5 dark:bg-black/20">
            <div className="text-xs">
              <strong>{activePuzzle.title}</strong> · Paint the exact mirror image on the RIGHT half!
              <span className="ml-2 font-bold text-emerald-700 dark:text-emerald-400">
                Accuracy: {puzzleStats.accuracyPct}% ({puzzleStats.matchedTarget}/{puzzleStats.totalTarget})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGiveHint}
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300"
              >
                <Lightbulb size={13} /> Hint Next Square
              </button>
              <button
                type="button"
                onClick={() => selectPuzzle(puzzleIdx)}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          {/* Puzzle Split Grid */}
          <div className="flex justify-center">
            <div
              className="relative select-none rounded-xl border-2 border-slate-300 bg-white p-1 shadow-inner dark:border-white/20 dark:bg-slate-900"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                width: 'min(100%, 420px)',
                aspectRatio: '1 / 1',
              }}
            >
              <div className="pointer-events-none absolute inset-y-1 left-1/2 z-10 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-rose-500" />
              {targetGrid.map((row, r) =>
                row.map((isTarget, c) => {
                  const isLeft = c < halfCols;
                  const filled = isLeft ? isTarget : userRightGrid[r][c];
                  const isHint = hintCell && hintCell[0] === r && hintCell[1] === c;
                  const bg = filled
                    ? activePuzzle.color
                    : isLeft
                      ? 'rgba(148,163,184,0.12)'
                      : 'transparent';
                  return (
                    <button
                      key={`p-${r}-${c}`}
                      type="button"
                      disabled={isLeft}
                      aria-label={`Puzzle cell ${r + 1},${c + 1}`}
                      onClick={() => togglePuzzleCell(r, c)}
                      className={`border border-slate-200/70 dark:border-white/10 ${
                        isLeft ? 'cursor-default opacity-90' : 'cursor-pointer hover:bg-emerald-500/20'
                      } ${isHint ? 'ring-2 ring-amber-400 animate-pulse' : ''}`}
                      style={{ backgroundColor: bg }}
                    />
                  );
                })
              )}
            </div>
          </div>

          {puzzleStats.solved && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 size={18} />
                Mirror Match Complete! Now lock it in with a 30-second &quot;Did It Stick?&quot; check.
              </div>
              <button
                type="button"
                onClick={() =>
                  openRetentionGate(activePuzzle.id, activePuzzle.title, activePuzzle.retentionQuestions)
                }
                className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Did It Stick? (2 Questions)
              </button>
            </div>
          )}
        </div>
      )}

      {/* 30-Second "Did It Stick?" Retention Gate */}
      {retentionOpen && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-500/40 bg-amber-50/90 p-4 dark:bg-amber-950/30">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Did It Stick? — {retentionDomainTopic.title}
            </h4>
            <button
              type="button"
              onClick={() => setRetentionOpen(false)}
              className="rounded-full border border-current/20 px-2.5 py-0.5 text-[11px] font-semibold"
            >
              Close
            </button>
          </div>
          {retentionQuestions.map((q, qIdx) => (
            <div key={q.prompt} className="space-y-1.5 rounded-xl border border-current/10 bg-white/80 p-3 dark:bg-black/25">
              <p className="text-xs font-semibold">
                {qIdx + 1}. {q.prompt}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {q.choices.map((choice, cIdx) => {
                  const chosen = answers[qIdx] === cIdx;
                  const showRight = retentionSubmitted && cIdx === q.correctIndex;
                  const showWrong = retentionSubmitted && chosen && cIdx !== q.correctIndex;
                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={retentionSubmitted}
                      onClick={() =>
                        setAnswers(prev => (qIdx === 0 ? [cIdx, prev[1]] : [prev[0], cIdx]))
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
              {retentionSubmitted && (
                <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                  Why it sticks: {q.whyItSticks}
                </p>
              )}
            </div>
          ))}
          {!retentionSubmitted && (
            <button
              type="button"
              disabled={answers[0] === null || answers[1] === null}
              onClick={submitRetentionGate}
              className="rounded-full bg-amber-600 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              Lock In Mastery
            </button>
          )}
        </div>
      )}
    </div>
  );
}
