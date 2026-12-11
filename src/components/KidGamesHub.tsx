import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Award, CheckCircle2, RotateCcw, Shapes, Sparkles, Trophy, Volume2, XCircle } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

type GameId = 'hoops' | 'shapes';
type GradeBand = 'k1' | 'g2_5' | 'g6_8' | 'g9_12';

interface HoopQuestion {
  prompt: string;
  spokenHint: string;
  choices: [string, string, string];
  answer: string;
  badge: string;
}

interface ShapeSpec {
  id: string;
  name: string;
  sidesLabel: string;
  gradeBand: GradeBand;
  fact: string;
  closed: boolean;
  /** Normalized 0..100 coordinates */
  dots: Array<{ x: number; y: number; label: string }>;
}

const BEST_STREAK_KEY = 'pocket-pda-hoops-best-streak-v1';

const HOOPS_BANK: Record<GradeBand, HoopQuestion[]> = {
  k1: [
    { prompt: 'C _ T', spokenHint: 'C blank T. What letter makes the short a sound in cat?', choices: ['A', 'E', 'O'], answer: 'A', badge: 'K–1 Phonics' },
    { prompt: 'D _ G', spokenHint: 'D blank G. What letter is in dog?', choices: ['U', 'O', 'I'], answer: 'O', badge: 'K–1 Phonics' },
    { prompt: 'S _ N', spokenHint: 'S blank N. What letter is in sun?', choices: ['U', 'A', 'E'], answer: 'U', badge: 'K–1 Phonics' },
    { prompt: 'H A _', spokenHint: 'H A blank. Finish the word hat.', choices: ['T', 'P', 'M'], answer: 'T', badge: 'K–1 Spelling' },
    { prompt: 'B E _', spokenHint: 'B E blank. Finish the word bed.', choices: ['D', 'G', 'N'], answer: 'D', badge: 'K–1 Spelling' },
    { prompt: 'P I _', spokenHint: 'P I blank. Finish the word pig.', choices: ['G', 'T', 'B'], answer: 'G', badge: 'K–1 Spelling' },
    { prompt: 'Sight Word: T H E', spokenHint: 'Tap the word THE.', choices: ['THE', 'TEN', 'TOP'], answer: 'THE', badge: 'K–1 Sight Word' },
    { prompt: 'Sight Word: A N D', spokenHint: 'Tap the word AND.', choices: ['ANT', 'AND', 'ALL'], answer: 'AND', badge: 'K–1 Sight Word' },
    { prompt: 'Sight Word: G O', spokenHint: 'Tap the word GO.', choices: ['SO', 'GO', 'NO'], answer: 'GO', badge: 'K–1 Sight Word' },
    { prompt: 'M _ P', spokenHint: 'M blank P. What letter is in map?', choices: ['A', 'I', 'U'], answer: 'A', badge: 'K–1 Phonics' },
    { prompt: 'F _ X', spokenHint: 'F blank X. What letter is in fox?', choices: ['O', 'A', 'E'], answer: 'O', badge: 'K–1 Phonics' },
    { prompt: 'J E _', spokenHint: 'J E blank. Finish the word jet.', choices: ['T', 'M', 'P'], answer: 'T', badge: 'K–1 Spelling' },
  ],
  g2_5: [
    { prompt: 'S H _ P', spokenHint: 'S H blank P. What vowel completes ship?', choices: ['I', 'A', 'O'], answer: 'I', badge: 'Digraphs (2–5)' },
    { prompt: 'T R A _ N', spokenHint: 'T R A blank N. Finish the blend word train.', choices: ['I', 'E', 'U'], answer: 'I', badge: 'Blends (2–5)' },
    { prompt: 'C A K _ (Silent E)', spokenHint: 'Long a sound in cake uses silent E at the end.', choices: ['E', 'A', 'I'], answer: 'E', badge: 'Silent E (2–5)' },
    { prompt: 'B I R T H _ A Y', spokenHint: 'Compound word birthday: B I R T H D A Y.', choices: ['D', 'T', 'B'], answer: 'D', badge: 'Compound (2–5)' },
    { prompt: 'C H _ E S E', spokenHint: 'C H blank E S E. What vowel is in cheese?', choices: ['E', 'A', 'U'], answer: 'E', badge: 'Vowel Team (2–5)' },
    { prompt: 'S T _ R', spokenHint: 'S T blank R. Finish the word star.', choices: ['A', 'O', 'E'], answer: 'A', badge: 'R-Controlled (2–5)' },
  ],
  g6_8: [
    { prompt: 'Prefix "UN-" + HAPPY', spokenHint: 'Adding un before happy means not happy.', choices: ['UNHAPPY', 'DISHAPPY', 'MISHAPPY'], answer: 'UNHAPPY', badge: 'Prefixes (6–8)' },
    { prompt: 'R E C _ I V E', spokenHint: 'I before E except after C: R E C E I V E.', choices: ['E', 'I', 'A'], answer: 'E', badge: 'Spelling Rule (6–8)' },
    { prompt: 'Root "CHRON" means...', spokenHint: 'Chronology and chronic relate to time.', choices: ['TIME', 'STONE', 'LIGHT'], answer: 'TIME', badge: 'Greek Roots (6–8)' },
    { prompt: 'E M B A R R _ S S', spokenHint: 'Embarrass has double r and double s.', choices: ['A', 'E', 'O'], answer: 'A', badge: 'Spelling (6–8)' },
  ],
  g9_12: [
    { prompt: 'A C Q U _ R E', spokenHint: 'Spell acquire: A C Q U I R E.', choices: ['I', 'E', 'A'], answer: 'I', badge: 'Rhetoric & Lexicon (9–12)' },
    { prompt: 'C O N S C _ E N C E', spokenHint: 'Spell conscience: C O N S C I E N C E.', choices: ['I', 'A', 'U'], answer: 'I', badge: 'Precision Spelling (9–12)' },
    { prompt: 'Prefix "BENE-" means...', spokenHint: 'Benevolent and benefactor mean good or well.', choices: ['GOOD / WELL', 'AGAINST', 'UNDER'], answer: 'GOOD / WELL', badge: 'Latin Stems (9–12)' },
    { prompt: 'E P H _ M E R A L', spokenHint: 'Spell ephemeral: lasting a very short time.', choices: ['E', 'A', 'I'], answer: 'E', badge: 'Vocabulary (9–12)' },
  ],
};

const SHAPES_BANK: ShapeSpec[] = [
  {
    id: 'triangle',
    name: 'Triangle',
    sidesLabel: '3 sides',
    gradeBand: 'k1',
    fact: 'A triangle has 3 straight sides and 3 corners.',
    closed: true,
    dots: [
      { x: 50, y: 18, label: '1' },
      { x: 82, y: 78, label: '2' },
      { x: 18, y: 78, label: '3' },
    ],
  },
  {
    id: 'square',
    name: 'Square',
    sidesLabel: '4 equal sides',
    gradeBand: 'k1',
    fact: 'A square has 4 straight sides of the same length.',
    closed: true,
    dots: [
      { x: 24, y: 24, label: '1' },
      { x: 76, y: 24, label: '2' },
      { x: 76, y: 76, label: '3' },
      { x: 24, y: 76, label: '4' },
    ],
  },
  {
    id: 'rectangle',
    name: 'Rectangle',
    sidesLabel: '4 sides (2 long, 2 short)',
    gradeBand: 'k1',
    fact: 'A rectangle has 4 straight sides with opposite sides equal.',
    closed: true,
    dots: [
      { x: 16, y: 30, label: '1' },
      { x: 84, y: 30, label: '2' },
      { x: 84, y: 72, label: '3' },
      { x: 16, y: 72, label: '4' },
    ],
  },
  {
    id: 'diamond',
    name: 'Diamond (Rhombus)',
    sidesLabel: '4 sides',
    gradeBand: 'k1',
    fact: 'A diamond or rhombus has 4 equal slanted sides.',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 82, y: 50, label: '2' },
      { x: 50, y: 84, label: '3' },
      { x: 18, y: 50, label: '4' },
    ],
  },
  {
    id: 'circle',
    name: 'Circle',
    sidesLabel: '1 curved path (0 corners)',
    gradeBand: 'k1',
    fact: 'A circle goes smoothly all the way around with no corners.',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 74, y: 26, label: '2' },
      { x: 84, y: 50, label: '3' },
      { x: 74, y: 74, label: '4' },
      { x: 50, y: 84, label: '5' },
      { x: 26, y: 74, label: '6' },
      { x: 16, y: 50, label: '7' },
      { x: 26, y: 26, label: '8' },
    ],
  },
  {
    id: 'pentagon',
    name: 'Pentagon',
    sidesLabel: '5 sides',
    gradeBand: 'k1',
    fact: 'A pentagon is a 5-sided polygon—like home plate in baseball.',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 83, y: 40, label: '2' },
      { x: 70, y: 80, label: '3' },
      { x: 30, y: 80, label: '4' },
      { x: 17, y: 40, label: '5' },
    ],
  },
  {
    id: 'hexagon',
    name: 'Hexagon',
    sidesLabel: '6 sides',
    gradeBand: 'k1',
    fact: 'A hexagon has 6 sides—just like a honeycomb cell!',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 80, y: 33, label: '2' },
      { x: 80, y: 67, label: '3' },
      { x: 50, y: 84, label: '4' },
      { x: 20, y: 67, label: '5' },
      { x: 20, y: 33, label: '6' },
    ],
  },
  {
    id: 'octagon',
    name: 'Octagon',
    sidesLabel: '8 sides',
    gradeBand: 'k1',
    fact: 'An octagon has 8 sides—like a stop sign!',
    closed: true,
    dots: [
      { x: 36, y: 16, label: '1' },
      { x: 64, y: 16, label: '2' },
      { x: 84, y: 36, label: '3' },
      { x: 84, y: 64, label: '4' },
      { x: 64, y: 84, label: '5' },
      { x: 36, y: 84, label: '6' },
      { x: 16, y: 64, label: '7' },
      { x: 16, y: 36, label: '8' },
    ],
  },
  {
    id: 'star',
    name: 'Star Polygon',
    sidesLabel: '10-point polygon',
    gradeBand: 'k1',
    fact: 'Connecting alternating points creates a 5-pointed star polygon.',
    closed: true,
    dots: [
      { x: 50, y: 14, label: '1' },
      { x: 61, y: 38, label: '2' },
      { x: 87, y: 40, label: '3' },
      { x: 67, y: 57, label: '4' },
      { x: 74, y: 83, label: '5' },
      { x: 50, y: 69, label: '6' },
      { x: 26, y: 83, label: '7' },
      { x: 33, y: 57, label: '8' },
      { x: 13, y: 40, label: '9' },
      { x: 39, y: 38, label: '10' },
    ],
  },
  {
    id: 'polygon-open',
    name: 'Zigzag Polygon Path',
    sidesLabel: '5-vertex polyline',
    gradeBand: 'g2_5',
    fact: 'An open polygon path connects vertices step-by-step without closing back to start.',
    closed: false,
    dots: [
      { x: 16, y: 74, label: '1' },
      { x: 32, y: 28, label: '2' },
      { x: 50, y: 68, label: '3' },
      { x: 68, y: 24, label: '4' },
      { x: 86, y: 64, label: '5' },
    ],
  },
];

function stageToGradeBand(stage?: EducationStage): GradeBand {
  if (stage === 'middle_school') return 'g6_8';
  if (stage === 'high_school' || stage === 'undergraduate' || stage === 'post_graduate') return 'g9_12';
  return 'k1';
}

function speakKid(text: string): void {
  try {
    speakUtterance({ text, rate: 0.92, source: 'kid-games' });
  } catch {}
}

export default function KidGamesHub({
  educationStage,
  defaultGame = 'hoops',
  showGradeSelector = true,
  isDark = false,
}: {
  educationStage?: EducationStage;
  defaultGame?: GameId;
  showGradeSelector?: boolean;
  isDark?: boolean;
}) {
  const [game, setGame] = useState<GameId>(defaultGame);
  const [gradeBand, setGradeBand] = useState<GradeBand>(() => stageToGradeBand(educationStage));

  // Reading & Spelling Hoops streak state (stops immediately on first missed shot)
  const bank = HOOPS_BANK[gradeBand];
  const [qIndex, setQIndex] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_STREAK_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [shotAnim, setShotAnim] = useState<'idle' | 'swish' | 'miss'>('idle');
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState('Tap the matching letter or word to shoot!');

  // Connect-the-Dots Shape Builder state
  const availableShapes = useMemo(() => {
    if (gradeBand === 'k1') return SHAPES_BANK;
    return SHAPES_BANK;
  }, [gradeBand]);
  const [shapeIdx, setShapeIdx] = useState(0);
  const [nextDotIdx, setNextDotIdx] = useState(0);
  const [freeDrawPoints, setFreeDrawPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [shapeNotice, setShapeNotice] = useState('Tap Dot 1, then connect in order!');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (educationStage) {
      setGradeBand(stageToGradeBand(educationStage));
    }
  }, [educationStage]);

  useEffect(() => () => stopSpeaking(), []);

  const currentQuestion = bank[qIndex % bank.length];
  const currentShape = availableShapes[shapeIdx % availableShapes.length];
  const isShapeComplete = nextDotIdx >= currentShape.dots.length;

  const resetHoopsRound = (nextBand: GradeBand = gradeBand) => {
    setGradeBand(nextBand);
    setQIndex(0);
    setStreak(0);
    setShotAnim('idle');
    setGameOverReason(null);
    setLastFeedback('New round! Tap the right answer to shoot.');
  };

  const handleShootChoice = (choice: string) => {
    if (gameOverReason || shotAnim !== 'idle') return;
    if (choice === currentQuestion.answer) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setShotAnim('swish');
      setLastFeedback(`SWISH! "${choice}" is right — ${nextStreak} in a row!`);
      speakKid(`Swish! ${choice}.`);
      setBestStreak(prev => {
        const updated = Math.max(prev, nextStreak);
        try {
          localStorage.setItem(BEST_STREAK_KEY, String(updated));
        } catch {}
        return updated;
      });
      window.setTimeout(() => {
        setShotAnim('idle');
        setQIndex(i => i + 1);
      }, 650);
    } else {
      setShotAnim('miss');
      const msg = `Missed shot! The answer was "${currentQuestion.answer}". Round over at ${streak} ${streak === 1 ? 'goal' : 'goals'}.`;
      setLastFeedback(msg);
      speakKid(`Missed shot. The answer was ${currentQuestion.answer}.`);
      window.setTimeout(() => {
        setShotAnim('idle');
        setGameOverReason(msg);
      }, 650);
    }
  };

  const selectShape = (idx: number) => {
    setShapeIdx(idx);
    setNextDotIdx(0);
    setFreeDrawPoints([]);
    const target = availableShapes[idx % availableShapes.length];
    const msg = `Let's make a ${target.name} (${target.sidesLabel}). Tap dot 1!`;
    setShapeNotice(msg);
    speakKid(msg);
  };

  const handleDotTap = (idx: number) => {
    if (idx === nextDotIdx) {
      const updated = nextDotIdx + 1;
      setNextDotIdx(updated);
      if (updated >= currentShape.dots.length) {
        const doneMsg = `Awesome job! You made a ${currentShape.name} — ${currentShape.sidesLabel}. ${currentShape.fact}`;
        setShapeNotice(doneMsg);
        speakKid(doneMsg);
      } else {
        const nextLabel = currentShape.dots[updated].label;
        const msg = `Connected ${currentShape.dots[idx].label}! Next: dot ${nextLabel}.`;
        setShapeNotice(msg);
      }
    } else if (idx < nextDotIdx) {
      setShapeNotice(`Dot ${currentShape.dots[idx].label} is already connected.`);
    } else {
      const expected = currentShape.dots[nextDotIdx].label;
      const msg = `Look for dot ${expected} next!`;
      setShapeNotice(msg);
      speakKid(msg);
    }
  };

  const toSvgCoords = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 50, y: 50 };
    return {
      x: Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const onCanvasPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    drawingRef.current = true;
    const pt = toSvgCoords(e);
    setFreeDrawPoints([pt]);
  };

  const onCanvasPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawingRef.current) return;
    const pt = toSvgCoords(e);
    setFreeDrawPoints(prev => [...prev, pt]);
  };

  const onCanvasPointerUp = () => {
    drawingRef.current = false;
  };

  const cardSurface = isDark
    ? 'border-white/15 bg-[#1b2b25] text-[#eef2ee]'
    : 'border-[#dfd9c7] bg-[#fffdf7] text-[#223830]';

  return (
    <div className="space-y-4">
      {/* Game Switcher + Grade Scaling Bar */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 ${cardSurface}`}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="kid-game-hoops"
            onClick={() => setGame('hoops')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              game === 'hoops' ? 'bg-[#d96b27] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Trophy size={14} /> Reading &amp; Spelling Hoops
          </button>
          <button
            type="button"
            data-testid="kid-game-shapes"
            onClick={() => setGame('shapes')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              game === 'shapes' ? 'bg-[#366b58] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Shapes size={14} /> Connect-the-Dots Shapes
          </button>
        </div>

        {showGradeSelector && (
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            <span className="font-semibold opacity-70">Level:</span>
            {(
              [
                ['k1', 'K–1 (Default)'],
                ['g2_5', '2–5'],
                ['g6_8', '6–8'],
                ['g9_12', '9–12'],
              ] as Array<[GradeBand, string]>
            ).map(([band, label]) => (
              <button
                key={band}
                type="button"
                onClick={() => {
                  resetHoopsRound(band);
                  selectShape(0);
                }}
                className={`rounded-full px-2.5 py-1 font-semibold ${
                  gradeBand === band ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-75'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {game === 'hoops' ? (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          {/* Streak & Best Scoreboard */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#d96b27]/15 px-3 py-1 text-xs font-bold text-[#c25614]">
                Streak: {streak} {streak === 1 ? 'Goal' : 'Goals'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#45695a]/15 px-3 py-1 text-xs font-bold text-[#366b58]">
                <Award size={13} /> Best: {bestStreak}
              </span>
              <span className="rounded-full border border-current/15 px-2.5 py-1 text-[11px] font-semibold opacity-75">
                {currentQuestion.badge}
              </span>
            </div>
            <button
              type="button"
              onClick={() => speakKid(`${currentQuestion.spokenHint} Choices: ${currentQuestion.choices.join(', ')}`)}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs font-bold hover:bg-black/5"
            >
              <Volume2 size={14} /> Read Aloud
            </button>
          </div>

          {/* Basketball Hoop & Ball Animation */}
          <div className="my-4 flex flex-col items-center rounded-2xl border border-current/10 bg-gradient-to-b from-[#f8f3e6] to-[#efe7d2] p-4 dark:from-[#15221d] dark:to-[#101a16]">
            <svg viewBox="0 0 260 125" className="h-28 w-60 overflow-visible" aria-label="Basketball hoop">
              {/* Backboard */}
              <rect x="155" y="10" width="10" height="58" rx="2" fill="#d96b27" />
              <rect x="149" y="22" width="6" height="26" fill="none" stroke="#c25614" strokeWidth="2" />
              {/* Rim */}
              <line x1="112" y1="54" x2="155" y2="54" stroke="#e04f1f" strokeWidth="4" strokeLinecap="round" />
              {/* Net */}
              <path
                d="M114 55 L120 88 L146 88 L152 55 M124 55 L128 88 M134 55 L134 88 M142 55 L138 88"
                fill="none"
                stroke={isDark ? '#cbd5e1' : '#64748b'}
                strokeWidth="1.6"
              />
              {/* Basketball */}
              <g
                style={{
                  transform:
                    shotAnim === 'swish'
                      ? 'translate(88px, -14px) scale(0.92)'
                      : shotAnim === 'miss'
                        ? 'translate(68px, -24px) rotate(35deg)'
                        : 'translate(0px, 0px)',
                  transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <circle cx="52" cy="88" r="16" fill="#e87a24" stroke="#7c2d12" strokeWidth="2" />
                <path d="M36 88 Q52 80 68 88 M52 72 L52 104" fill="none" stroke="#7c2d12" strokeWidth="1.5" />
              </g>
            </svg>

            <p className="mt-1 text-center text-xs font-semibold opacity-85">{lastFeedback}</p>
          </div>

          {gameOverReason ? (
            <div className="rounded-2xl border border-[#d96b27]/40 bg-[#d96b27]/10 p-5 text-center">
              <p className="font-display text-2xl font-bold">Round Over — {streak} {streak === 1 ? 'Goal' : 'Goals'}!</p>
              <p className="mt-1 text-xs opacity-85">{gameOverReason}</p>
              <button
                type="button"
                data-testid="hoops-play-again"
                onClick={() => resetHoopsRound(gradeBand)}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d96b27] px-6 py-3 text-sm font-bold text-white shadow-sm"
              >
                <RotateCcw size={16} /> Play Again
              </button>
            </div>
          ) : (
            <>
              <div className="text-center">
                <p className="font-display text-3xl sm:text-4xl font-bold tracking-wide">{currentQuestion.prompt}</p>
                <p className="mt-1 text-xs opacity-75">{currentQuestion.spokenHint}</p>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {currentQuestion.choices.map(choice => (
                  <button
                    key={choice}
                    type="button"
                    data-testid={`hoops-choice-${choice}`}
                    onClick={() => handleShootChoice(choice)}
                    className="rounded-2xl border-2 border-[#45695a]/30 bg-[#45695a]/10 px-4 py-4 text-xl font-bold transition hover:-translate-y-0.5 hover:border-[#d96b27] hover:bg-[#d96b27]/15 active:scale-95"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          {/* Shape Selector Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {availableShapes.map((sp, i) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => selectShape(i)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    i === shapeIdx ? 'bg-[#366b58] text-white' : 'border border-current/20 opacity-80'
                  }`}
                >
                  {sp.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speakKid(`${currentShape.name}, ${currentShape.sidesLabel}. ${shapeNotice}`)}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
              >
                <Volume2 size={13} /> Speak
              </button>
              <button
                type="button"
                onClick={() => selectShape(shapeIdx)}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
              >
                <RotateCcw size={13} /> Reset Dots
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-bold">{currentShape.name}</span>{' '}
              <span className="opacity-75">({currentShape.sidesLabel})</span>
            </div>
            <span className="font-semibold text-[#366b58] dark:text-[#7cc4a9]">{shapeNotice}</span>
          </div>

          {/* Interactive Connect-the-Dots + Freehand Trace Board */}
          <div className="mt-3 overflow-hidden rounded-2xl border border-current/15 bg-[#f9f6ee] dark:bg-[#121d19]">
            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              className="h-72 w-full touch-none select-none sm:h-80"
              aria-label={`Connect the dots to form ${currentShape.name}`}
            >
              {/* Faint guide outline */}
              {currentShape.dots.length > 1 && (
                <polygon
                  points={currentShape.dots.map(d => `${d.x},${d.y}`).join(' ')}
                  fill={isShapeComplete && currentShape.closed ? 'rgba(54, 107, 88, 0.24)' : 'none'}
                  stroke={isDark ? 'rgba(255,255,255,0.14)' : 'rgba(34,56,48,0.14)'}
                  strokeDasharray="2 2"
                  strokeWidth="0.9"
                />
              )}

              {/* Connected segments */}
              {nextDotIdx > 1 && (
                <polyline
                  points={currentShape.dots
                    .slice(0, nextDotIdx)
                    .map(d => `${d.x},${d.y}`)
                    .join(' ')}
                  fill="none"
                  stroke="#366b58"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {isShapeComplete && currentShape.closed && currentShape.dots.length > 2 && (
                <line
                  x1={currentShape.dots[currentShape.dots.length - 1].x}
                  y1={currentShape.dots[currentShape.dots.length - 1].y}
                  x2={currentShape.dots[0].x}
                  y2={currentShape.dots[0].y}
                  stroke="#366b58"
                  strokeWidth="2.2"
                />
              )}

              {/* Optional child freehand pencil stroke */}
              {freeDrawPoints.length > 1 && (
                <polyline
                  points={freeDrawPoints.map(p => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#d96b27"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.7"
                />
              )}

              {/* Numbered Dots */}
              {currentShape.dots.map((dot, i) => {
                const done = i < nextDotIdx;
                const isNext = i === nextDotIdx && !isShapeComplete;
                return (
                  <g
                    key={dot.label}
                    onClick={e => {
                      e.stopPropagation();
                      handleDotTap(i);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={dot.x}
                      cy={dot.y}
                      r={isNext ? 5.6 : 4.5}
                      fill={done ? '#366b58' : isNext ? '#d96b27' : '#ffffff'}
                      stroke={done ? '#234a3c' : isNext ? '#7c2d12' : '#366b58'}
                      strokeWidth="1.4"
                    />
                    <text
                      x={dot.x}
                      y={dot.y + 1.4}
                      textAnchor="middle"
                      fontSize="4.2"
                      fontWeight="700"
                      fill={done || isNext ? '#ffffff' : '#223830'}
                    >
                      {dot.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 opacity-80">
              <Sparkles size={13} className="text-[#d96b27]" /> {currentShape.fact}
            </span>
            {isShapeComplete && (
              <button
                type="button"
                onClick={() => selectShape((shapeIdx + 1) % availableShapes.length)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#366b58] px-4 py-1.5 font-bold text-white"
              >
                <CheckCircle2 size={14} /> Next Shape
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
