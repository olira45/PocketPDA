import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, Shapes, Sparkles, Star, Trophy, Volume2 } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

type GameId = 'hoops' | 'shapes';
type GradeBand = 'k1' | 'g2_5' | 'g6_8' | 'g9_12';
type HoopsMode = 'mix' | 'math' | 'letters';
type PlayKind = 'crossover' | 'jumpshot';

interface HoopQuestion {
  prompt: string;
  spokenHint: string;
  choices: [string, string];
  answer: string;
  badge: string;
  topic: 'math' | 'letters';
}

interface BallSkin {
  id: string;
  name: string;
  unlockAt: number;
  primary: string;
  stripe: string;
  glow: string;
}

interface ShapeSpec {
  id: string;
  name: string;
  sidesLabel: string;
  revealName: string;
  revealEmoji: string;
  fact: string;
  closed: boolean;
  dots: Array<{ x: number; y: number; label: string }>;
}

const BEST_STREAK_KEY = 'pocket-pda-hoops-best-streak-v2';
const TOTAL_GOALS_KEY = 'pocket-pda-hoops-total-goals-v2';
const STICKERS_KEY = 'pocket-pda-shape-stickers-v2';

const BALL_SKINS: BallSkin[] = [
  { id: 'classic', name: 'Classic', unlockAt: 0, primary: '#f97316', stripe: '#7c2d12', glow: 'rgba(249,115,22,0.45)' },
  { id: 'thunder', name: 'Blue Thunder', unlockAt: 3, primary: '#0ea5e9', stripe: '#0c4a6e', glow: 'rgba(14,165,233,0.55)' },
  { id: 'gold', name: 'Gold Champ', unlockAt: 6, primary: '#eab308', stripe: '#713f12', glow: 'rgba(234,179,8,0.65)' },
  { id: 'galaxy', name: 'Galaxy Star', unlockAt: 10, primary: '#a855f7', stripe: '#3b0764', glow: 'rgba(168,85,247,0.65)' },
];

// Offline Web Audio Arcade Synthesizer
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSfx(kind: 'swish' | 'miss' | 'crossover' | 'dot' | 'fanfare'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  try {
    if (kind === 'dot') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (kind === 'crossover') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.16);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === 'swish') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.16, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.19);
      });
    } else if (kind === 'miss') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.25);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (kind === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.18, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.3);
      });
    }
  } catch {}
}

const HOOPS_BANK: Record<GradeBand, HoopQuestion[]> = {
  k1: [
    { prompt: '1 + 1 = ?', spokenHint: 'What is 1 plus 1?', choices: ['2', '3'], answer: '2', badge: 'K–1 Math', topic: 'math' },
    { prompt: '2 + 2 = ?', spokenHint: 'What is 2 plus 2?', choices: ['4', '5'], answer: '4', badge: 'K–1 Math', topic: 'math' },
    { prompt: '3 + 1 = ?', spokenHint: 'What is 3 plus 1?', choices: ['4', '2'], answer: '4', badge: 'K–1 Math', topic: 'math' },
    { prompt: '2 + 1 = ?', spokenHint: 'What is 2 plus 1?', choices: ['3', '5'], answer: '3', badge: 'K–1 Math', topic: 'math' },
    { prompt: '3 + 2 = ?', spokenHint: 'What is 3 plus 2?', choices: ['5', '4'], answer: '5', badge: 'K–1 Math', topic: 'math' },
    { prompt: '4 + 1 = ?', spokenHint: 'What is 4 plus 1?', choices: ['5', '3'], answer: '5', badge: 'K–1 Math', topic: 'math' },
    { prompt: '3 + 3 = ?', spokenHint: 'What is 3 plus 3?', choices: ['6', '4'], answer: '6', badge: 'K–1 Math', topic: 'math' },
    { prompt: '5 - 1 = ?', spokenHint: 'What is 5 minus 1?', choices: ['4', '2'], answer: '4', badge: 'K–1 Math', topic: 'math' },
    { prompt: 'C _ T', spokenHint: 'What letter finishes CAT?', choices: ['A', 'O'], answer: 'A', badge: 'K–1 Letters', topic: 'letters' },
    { prompt: 'D _ G', spokenHint: 'What letter finishes DOG?', choices: ['O', 'I'], answer: 'O', badge: 'K–1 Letters', topic: 'letters' },
    { prompt: 'S _ N', spokenHint: 'What letter finishes SUN?', choices: ['U', 'E'], answer: 'U', badge: 'K–1 Letters', topic: 'letters' },
    { prompt: 'B A L _', spokenHint: 'What letter finishes BALL?', choices: ['L', 'P'], answer: 'L', badge: 'K–1 Letters', topic: 'letters' },
    { prompt: 'Find the letter B', spokenHint: 'Tap the letter B for Basketball!', choices: ['B', 'M'], answer: 'B', badge: 'K–1 Letters', topic: 'letters' },
    { prompt: 'Find the word GO', spokenHint: 'Tap the word GO!', choices: ['GO', 'NO'], answer: 'GO', badge: 'K–1 Sight Word', topic: 'letters' },
  ],
  g2_5: [
    { prompt: '7 + 5 = ?', spokenHint: 'What is 7 plus 5?', choices: ['12', '11'], answer: '12', badge: 'Math (2–5)', topic: 'math' },
    { prompt: '4 × 3 = ?', spokenHint: 'What is 4 times 3?', choices: ['12', '9'], answer: '12', badge: 'Math (2–5)', topic: 'math' },
    { prompt: '15 - 6 = ?', spokenHint: 'What is 15 minus 6?', choices: ['9', '8'], answer: '9', badge: 'Math (2–5)', topic: 'math' },
    { prompt: 'S H _ P', spokenHint: 'Complete the word SHIP.', choices: ['I', 'A'], answer: 'I', badge: 'Digraphs (2–5)', topic: 'letters' },
    { prompt: 'T R A _ N', spokenHint: 'Complete the word TRAIN.', choices: ['I', 'E'], answer: 'I', badge: 'Blends (2–5)', topic: 'letters' },
    { prompt: 'C A K _', spokenHint: 'Silent E at the end of CAKE.', choices: ['E', 'A'], answer: 'E', badge: 'Silent E (2–5)', topic: 'letters' },
  ],
  g6_8: [
    { prompt: '12 × 9 = ?', spokenHint: 'What is 12 times 9?', choices: ['108', '96'], answer: '108', badge: 'Math (6–8)', topic: 'math' },
    { prompt: '144 ÷ 12 = ?', spokenHint: 'What is 144 divided by 12?', choices: ['12', '14'], answer: '12', badge: 'Math (6–8)', topic: 'math' },
    { prompt: 'R E C _ I V E', spokenHint: 'I before E except after C: RECEIVE.', choices: ['E', 'I'], answer: 'E', badge: 'Spelling (6–8)', topic: 'letters' },
    { prompt: 'Root "CHRON" =', spokenHint: 'Chronology relates to what?', choices: ['TIME', 'LIGHT'], answer: 'TIME', badge: 'Roots (6–8)', topic: 'letters' },
  ],
  g9_12: [
    { prompt: '2x + 4 = 12 → x = ?', spokenHint: 'Solve 2x plus 4 equals 12.', choices: ['4', '6'], answer: '4', badge: 'Algebra (9–12)', topic: 'math' },
    { prompt: '√169 = ?', spokenHint: 'Square root of 169.', choices: ['13', '14'], answer: '13', badge: 'Math (9–12)', topic: 'math' },
    { prompt: 'A C Q U _ R E', spokenHint: 'Spell ACQUIRE.', choices: ['I', 'E'], answer: 'I', badge: 'Lexicon (9–12)', topic: 'letters' },
    { prompt: 'Prefix "BENE-" =', spokenHint: 'Benevolent means what?', choices: ['GOOD', 'AGAINST'], answer: 'GOOD', badge: 'Latin (9–12)', topic: 'letters' },
  ],
};

const SHAPES_BANK: ShapeSpec[] = [
  {
    id: 'triangle',
    name: 'Triangle',
    sidesLabel: '3 sides',
    revealName: 'Blast-Off Rocket!',
    revealEmoji: '🚀',
    fact: 'A triangle has 3 sides—just like the nose of a rocket ship!',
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
    revealName: 'Gold Treasure Chest!',
    revealEmoji: '🎁',
    fact: 'A square has 4 equal sides—and you unlocked a treasure chest!',
    closed: true,
    dots: [
      { x: 24, y: 24, label: '1' },
      { x: 76, y: 24, label: '2' },
      { x: 76, y: 76, label: '3' },
      { x: 24, y: 76, label: '4' },
    ],
  },
  {
    id: 'circle',
    name: 'Circle',
    sidesLabel: 'Round with 0 corners',
    revealName: 'Super Basketball!',
    revealEmoji: '🏀',
    fact: 'A circle is smooth all the way around—just like a basketball!',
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
    id: 'rectangle',
    name: 'Rectangle',
    sidesLabel: '2 long + 2 short sides',
    revealName: 'Express Train!',
    revealEmoji: '🚂',
    fact: 'A rectangle has 2 long sides and 2 short sides—like a train car!',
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
    name: 'Diamond',
    sidesLabel: '4 slanted sides',
    revealName: 'Sky Kite!',
    revealEmoji: '🪁',
    fact: 'A diamond has 4 equal slanted sides—ready to fly like a kite!',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 82, y: 50, label: '2' },
      { x: 50, y: 84, label: '3' },
      { x: 18, y: 50, label: '4' },
    ],
  },
  {
    id: 'pentagon',
    name: 'Pentagon',
    sidesLabel: '5 sides',
    revealName: 'Home Plate!',
    revealEmoji: '⚾',
    fact: 'A pentagon has 5 sides—just like home plate in baseball!',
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
    revealName: 'Busy Bee Honeycomb!',
    revealEmoji: '🐝',
    fact: 'A hexagon has 6 sides—just like a bee honeycomb!',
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
    revealName: 'Super Stop Sign!',
    revealEmoji: '🛑',
    fact: 'An octagon has 8 sides—just like a red stop sign!',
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
    name: 'Star',
    sidesLabel: '10-point star',
    revealName: 'Superstar Fireworks!',
    revealEmoji: '🌟',
    fact: 'You built a shining 5-pointed star!',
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
];

function stageToGradeBand(stage?: EducationStage): GradeBand {
  if (stage === 'middle_school') return 'g6_8';
  if (stage === 'high_school' || stage === 'undergraduate' || stage === 'post_graduate') return 'g9_12';
  return 'k1';
}

function speakKid(text: string): void {
  try {
    speakUtterance({ text, rate: 0.96, source: 'kid-games' });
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
  const [hoopsMode, setHoopsMode] = useState<HoopsMode>('mix');

  // Hoops 2.0 State
  const [qIndex, setQIndex] = useState(0);
  const [playKind, setPlayKind] = useState<PlayKind>('crossover');
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_STREAK_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [totalGoals, setTotalGoals] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(TOTAL_GOALS_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [selectedSkinId, setSelectedSkinId] = useState<string>('classic');
  const [animPhase, setAnimPhase] = useState<'ready' | 'crossover_win' | 'swish' | 'blocked'>('ready');
  const [gameOverReason, setGameOverReason] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState('Defender incoming! Pick the right lane to juke him!');

  // Live 60fps Canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animStateRef = useRef({
    phase: 'ready' as 'ready' | 'crossover_win' | 'swish' | 'blocked',
    phaseTime: 0,
    playKind: 'crossover' as PlayKind,
    streak: 0,
    skin: BALL_SKINS[0],
    confetti: [] as Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number }>,
  });

  // Shapes 2.0 State
  const [shapeIdx, setShapeIdx] = useState(0);
  const [nextDotIdx, setNextDotIdx] = useState(0);
  const [freeDrawPoints, setFreeDrawPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [shapeNotice, setShapeNotice] = useState('Tap Dot 1 to start your magic picture!');
  const [unlockedStickers, setUnlockedStickers] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STICKERS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawingRef = useRef(false);

  const filteredBank = useMemo(() => {
    const all = HOOPS_BANK[gradeBand];
    if (hoopsMode === 'mix') return all;
    const sub = all.filter(q => q.topic === hoopsMode);
    return sub.length ? sub : all;
  }, [gradeBand, hoopsMode]);

  const currentQuestion = filteredBank[qIndex % filteredBank.length];
  const currentShape = SHAPES_BANK[shapeIdx % SHAPES_BANK.length];
  const isShapeComplete = nextDotIdx >= currentShape.dots.length;
  const activeSkin = BALL_SKINS.find(s => s.id === selectedSkinId) ?? BALL_SKINS[0];

  useEffect(() => {
    if (educationStage) setGradeBand(stageToGradeBand(educationStage));
  }, [educationStage]);

  useEffect(() => () => stopSpeaking(), []);

  // Sync ref for 60fps canvas loop
  useEffect(() => {
    animStateRef.current.phase = animPhase;
    animStateRef.current.playKind = playKind;
    animStateRef.current.streak = streak;
    animStateRef.current.skin = activeSkin;
  }, [animPhase, playKind, streak, activeSkin]);

  // 60fps Basketball Court Animation Loop
  useEffect(() => {
    if (game !== 'hoops') return;
    let rafId = 0;
    let t = 0;

    const render = () => {
      t += 0.016;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const W = canvas.width;
      const H = canvas.height;
      const st = animStateRef.current;
      st.phaseTime += 0.016;

      // Court background
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, isDark ? '#14241e' : '#f5e6c8');
      grad.addColorStop(0.62, isDark ? '#1a2e26' : '#e8cfa0');
      grad.addColorStop(0.62, isDark ? '#273c33' : '#d6a56c');
      grad.addColorStop(1, isDark ? '#1d2f28' : '#c68f52');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Court hardwood lines
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.62);
      ctx.lineTo(W, H * 0.62);
      ctx.stroke();

      // Backboard & Hoop (right side)
      const hoopX = W - 62;
      const hoopY = 66;
      ctx.fillStyle = '#334155';
      ctx.fillRect(W - 22, 26, 8, H * 0.62 - 26); // pole
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#d96b27';
      ctx.lineWidth = 3;
      ctx.fillRect(W - 36, 22, 16, 54);
      ctx.strokeRect(W - 36, 22, 16, 54);

      // Net
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(hoopX - 18, hoopY);
      ctx.lineTo(hoopX - 12, hoopY + 30);
      ctx.lineTo(hoopX + 12, hoopY + 30);
      ctx.lineTo(hoopX + 18, hoopY);
      ctx.moveTo(hoopX - 6, hoopY);
      ctx.lineTo(hoopX - 4, hoopY + 30);
      ctx.moveTo(hoopX + 6, hoopY);
      ctx.lineTo(hoopX + 4, hoopY + 30);
      ctx.stroke();

      // Rim
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hoopX - 20, hoopY);
      ctx.lineTo(hoopX + 24, hoopY);
      ctx.stroke();

      // Player & Defender positions
      const floorY = H * 0.78;
      let playerX = st.playKind === 'crossover' ? 88 : 148;
      let playerY = floorY;
      let defX = st.playKind === 'crossover' ? 168 : 220;
      let defY = floorY;

      // Active-pause defender slide-in
      if (st.phase === 'ready') {
        const approach = Math.min(1, st.phaseTime * 1.4);
        defX = (W - 95) - approach * (st.playKind === 'crossover' ? 115 : 65);
        defY = floorY - Math.abs(Math.sin(t * 7)) * 6;
      } else if (st.phase === 'crossover_win') {
        const p = Math.min(1, st.phaseTime / 0.65);
        playerX = 88 + p * 85;
        playerY = floorY - Math.sin(p * Math.PI) * 18;
        defX = 168 - p * 35;
        defY = floorY + p * 12; // defender falls back!
      } else if (st.phase === 'swish') {
        const p = Math.min(1, st.phaseTime / 0.75);
        playerY = floorY - Math.sin(Math.min(1, p * 1.6) * Math.PI) * 34;
        defY = floorY - Math.sin(Math.min(1, p * 1.4) * Math.PI) * 20;
      } else if (st.phase === 'blocked') {
        const p = Math.min(1, st.phaseTime / 0.65);
        defY = floorY - Math.sin(p * Math.PI) * 42;
      }

      // Draw Defender (Red jersey)
      ctx.save();
      ctx.translate(defX, defY);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-12, -38, 24, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#fcd34d';
      ctx.beginPath();
      ctx.arc(0, -48, 10, 0, Math.PI * 2);
      ctx.fill();
      // Defender arms up
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, -32);
      ctx.lineTo(-22, -48);
      ctx.moveTo(12, -32);
      ctx.lineTo(20, -48);
      ctx.stroke();
      ctx.restore();

      // Draw Kid Hooper (Green/Gold jersey)
      ctx.save();
      ctx.translate(playerX, playerY);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(-12, -38, 24, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -48, 10, 0, Math.PI * 2);
      ctx.fill();
      // Smile
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(3, -49, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Basketball position (dribbling vs parabolic arc vs blocked)
      let ballX = playerX + 20;
      let ballY = playerY - 12 - Math.abs(Math.sin(t * 9)) * 22;

      if (st.phase === 'swish') {
        const p = Math.min(1, st.phaseTime / 0.72);
        const startX = playerX + 16;
        const startY = playerY - 46;
        ballX = startX + (hoopX - startX) * p;
        const arc = Math.sin(p * Math.PI) * 78;
        ballY = startY + (hoopY + 10 - startY) * p - arc;
      } else if (st.phase === 'blocked') {
        const p = Math.min(1, st.phaseTime / 0.65);
        ballX = playerX + 20 + p * 45 - p * p * 75;
        ballY = playerY - 40 - Math.sin(p * Math.PI) * 35;
      }

      // Fire trail when streak >= 3!
      if (st.streak >= 3) {
        ctx.save();
        ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.beginPath();
        ctx.arc(ballX - 8, ballY + 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
        ctx.beginPath();
        ctx.arc(ballX - 4, ballY + 1, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Basketball with active skin
      ctx.save();
      ctx.shadowColor = st.skin.glow;
      ctx.shadowBlur = st.streak >= 3 ? 14 : 6;
      ctx.fillStyle = st.skin.primary;
      ctx.strokeStyle = st.skin.stripe;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ballX, ballY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ballX - 12, ballY);
      ctx.lineTo(ballX + 12, ballY);
      ctx.moveTo(ballX, ballY - 12);
      ctx.lineTo(ballX, ballY + 12);
      ctx.stroke();
      ctx.restore();

      // Confetti particles
      for (let i = st.confetti.length - 1; i >= 0; i--) {
        const c = st.confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.14;
        c.life -= 0.016;
        if (c.life <= 0) {
          st.confetti.splice(i, 1);
          continue;
        }
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x, c.y, 6, 6);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [game, isDark]);

  const spawnConfetti = (originX = 280, originY = 70) => {
    const colors = ['#f97316', '#eab308', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
    for (let i = 0; i < 28; i++) {
      animStateRef.current.confetti.push({
        x: originX,
        y: originY,
        vx: (Math.random() - 0.5) * 6,
        vy: -Math.random() * 5 - 1.5,
        color: colors[i % colors.length],
        life: 1.1 + Math.random() * 0.5,
      });
    }
  };

  const resetHoopsRound = (nextBand: GradeBand = gradeBand) => {
    setGradeBand(nextBand);
    setQIndex(0);
    setPlayKind('crossover');
    setStreak(0);
    setAnimPhase('ready');
    animStateRef.current.phaseTime = 0;
    setGameOverReason(null);
    setLastFeedback('Defender incoming! Pick the right lane to juke him!');
  };

  const handlePlayMove = (choice: string) => {
    if (gameOverReason || animPhase !== 'ready') return;
    animStateRef.current.phaseTime = 0;

    if (choice === currentQuestion.answer) {
      if (playKind === 'crossover') {
        playSfx('crossover');
        setAnimPhase('crossover_win');
        setLastFeedback(`ANKLE BREAKER! Nice crossover! Now rise up for the JUMP SHOT!`);
        speakKid('Nice crossover! Now shoot!');
        window.setTimeout(() => {
          setPlayKind('jumpshot');
          setAnimPhase('ready');
          animStateRef.current.phaseTime = 0;
          setQIndex(i => i + 1);
        }, 700);
      } else {
        const nextStreak = streak + 1;
        const nextTotal = totalGoals + 1;
        setStreak(nextStreak);
        setTotalGoals(nextTotal);
        setAnimPhase('swish');
        playSfx(nextStreak % 3 === 0 ? 'fanfare' : 'swish');
        spawnConfetti(280, 68);

        const fireMsg = nextStreak >= 3 ? ' 🔥 ON FIRE!' : '';
        setLastFeedback(`SWISH!! ${nextStreak} in a row!${fireMsg}`);
        speakKid(nextStreak >= 3 ? `Swish! You are on fire! ${nextStreak} goals!` : `Swish! ${nextStreak}!`);

        try {
          localStorage.setItem(TOTAL_GOALS_KEY, String(nextTotal));
        } catch {}
        setBestStreak(prev => {
          const updated = Math.max(prev, nextStreak);
          try {
            localStorage.setItem(BEST_STREAK_KEY, String(updated));
          } catch {}
          return updated;
        });

        window.setTimeout(() => {
          setPlayKind('crossover');
          setAnimPhase('ready');
          animStateRef.current.phaseTime = 0;
          setQIndex(i => i + 1);
        }, 850);
      }
    } else {
      playSfx('miss');
      setAnimPhase('blocked');
      const msg = `Blocked by the defender! The right answer was ${currentQuestion.answer}. You scored ${streak} ${streak === 1 ? 'goal' : 'goals'}!`;
      setLastFeedback(msg);
      speakKid(`Blocked! The answer was ${currentQuestion.answer}.`);
      window.setTimeout(() => {
        setAnimPhase('ready');
        setGameOverReason(msg);
      }, 750);
    }
  };

  const selectShape = (idx: number) => {
    setShapeIdx(idx);
    setNextDotIdx(0);
    setFreeDrawPoints([]);
    const target = SHAPES_BANK[idx % SHAPES_BANK.length];
    const msg = `Connect the dots to reveal the magic ${target.name}! Tap dot 1!`;
    setShapeNotice(msg);
    speakKid(msg);
  };

  const handleDotTap = (idx: number) => {
    if (idx === nextDotIdx) {
      const updated = nextDotIdx + 1;
      setNextDotIdx(updated);
      if (updated >= currentShape.dots.length) {
        playSfx('fanfare');
        const doneMsg = `BOOM! ${currentShape.revealName} You unlocked the ${currentShape.name} sticker!`;
        setShapeNotice(doneMsg);
        speakKid(`Awesome! You unlocked the ${currentShape.revealName}`);
        setUnlockedStickers(prev => {
          if (prev.includes(currentShape.id)) return prev;
          const next = [...prev, currentShape.id];
          try {
            localStorage.setItem(STICKERS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      } else {
        playSfx('dot');
        setShapeNotice(`Nice! Now tap dot ${currentShape.dots[updated].label}!`);
      }
    } else if (idx > nextDotIdx) {
      const expected = currentShape.dots[nextDotIdx].label;
      setShapeNotice(`Find dot ${expected} next!`);
      speakKid(`Find dot ${expected} next!`);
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
    setFreeDrawPoints([toSvgCoords(e)]);
  };
  const onCanvasPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawingRef.current) return;
    setFreeDrawPoints(prev => [...prev, toSvgCoords(e)]);
  };
  const onCanvasPointerUp = () => {
    drawingRef.current = false;
  };

  const cardSurface = isDark
    ? 'border-white/15 bg-[#1b2b25] text-[#eef2ee]'
    : 'border-[#dfd9c7] bg-[#fffdf7] text-[#223830]';

  return (
    <div className="space-y-4">
      {/* Top Game Switcher */}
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
            <Trophy size={14} /> Fast Break Hoops
          </button>
          <button
            type="button"
            data-testid="kid-game-shapes"
            onClick={() => setGame('shapes')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
              game === 'shapes' ? 'bg-[#366b58] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Shapes size={14} /> Magic Shape Reveal
          </button>
        </div>

        {showGradeSelector && (
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            {(
              [
                ['k1', 'K–1'],
                ['g2_5', '2–5'],
                ['g6_8', '6–8'],
                ['g9_12', '9–12'],
              ] as Array<[GradeBand, string]>
            ).map(([band, label]) => (
              <button
                key={band}
                type="button"
                onClick={() => resetHoopsRound(band)}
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
          {/* Scoreboard & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#d96b27]/15 px-3 py-1 text-xs font-bold text-[#c25614]">
                {streak >= 3 && <Flame size={14} className="text-[#ef4444]" />} Streak: {streak}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#45695a]/15 px-3 py-1 text-xs font-bold text-[#366b58]">
                <Award size={13} /> Best: {bestStreak}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Star size={13} /> Total: {totalGoals}
              </span>
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              {(['mix', 'math', 'letters'] as HoopsMode[]).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setHoopsMode(m);
                    setQIndex(0);
                  }}
                  className={`rounded-full px-2.5 py-1 font-bold uppercase ${
                    hoopsMode === m ? 'bg-[#d96b27] text-white' : 'border border-current/15 opacity-75'
                  }`}
                >
                  {m}
                </button>
              ))}
              <button
                type="button"
                onClick={() => speakKid(`${currentQuestion.spokenHint}`)}
                className="ml-1 inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 font-bold"
              >
                <Volume2 size={13} /> Hear
              </button>
            </div>
          </div>

          {/* 60fps Live Basketball Court */}
          <div className="my-3 overflow-hidden rounded-2xl border-2 border-[#d96b27]/30 shadow-inner">
            <canvas ref={canvasRef} width={360} height={190} className="block h-48 w-full object-cover sm:h-56" />
          </div>

          <p className="text-center text-xs font-bold text-[#c25614] dark:text-[#fb923c]">{lastFeedback}</p>

          {gameOverReason ? (
            <div className="mt-3 rounded-2xl border border-[#d96b27]/40 bg-[#d96b27]/10 p-5 text-center">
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
            <div className="mt-3">
              <div className="text-center">
                <span className="inline-block rounded-full bg-[#45695a]/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#366b58] dark:text-[#86c7ad]">
                  {playKind === 'crossover' ? '⚡ Step 1: Crossover Move (Left or Right)' : '🏀 Step 2: Jump Shot Over Defender!'}
                </span>
                <p className="font-display mt-1 text-3xl font-bold sm:text-4xl">{currentQuestion.prompt}</p>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                {currentQuestion.choices.map((choice, idx) => (
                  <button
                    key={`${choice}-${idx}`}
                    type="button"
                    data-testid={`hoops-choice-${choice}`}
                    onClick={() => handlePlayMove(choice)}
                    className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#d96b27]/40 bg-[#d96b27]/10 px-4 py-4 text-2xl font-extrabold transition hover:scale-[1.02] hover:bg-[#d96b27]/20 active:scale-95"
                  >
                    <span className="text-[11px] font-bold uppercase opacity-75">
                      {playKind === 'crossover' ? (idx === 0 ? '⬅️ Dribble Left' : 'Dribble Right ➡️') : '🏀 Shoot!'}
                    </span>
                    <span className="mt-0.5">{choice}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Trophy Locker — Unlockable Basketball Skins */}
          <div className="mt-4 rounded-2xl border border-current/10 bg-black/[0.03] p-3 dark:bg-white/[0.03]">
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">🏀 Ball Locker (Score Goals to Unlock!)</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {BALL_SKINS.map(skin => {
                const unlocked = totalGoals >= skin.unlockAt;
                const equipped = selectedSkinId === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      setSelectedSkinId(skin.id);
                      playSfx('dot');
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      equipped
                        ? 'bg-[#45695a] text-white shadow-sm'
                        : unlocked
                          ? 'border border-current/20 hover:bg-black/5'
                          : 'cursor-not-allowed border border-dashed border-current/20 opacity-45'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: skin.primary }} />
                    {skin.name} {!unlocked && `(${skin.unlockAt} goals)`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          {/* Shape Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SHAPES_BANK.map((sp, i) => {
                const hasSticker = unlockedStickers.includes(sp.id);
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => selectShape(i)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      i === shapeIdx ? 'bg-[#366b58] text-white' : 'border border-current/20 opacity-85'
                    }`}
                  >
                    {hasSticker ? `${sp.revealEmoji} ` : ''}{sp.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => selectShape(shapeIdx)}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>

          <p className="mt-2 text-center text-xs font-bold text-[#366b58] dark:text-[#7cc4a9]">{shapeNotice}</p>

          {/* Interactive Connect-the-Dots + Magic Reveal */}
          <div className="relative mt-2 overflow-hidden rounded-2xl border-2 border-[#366b58]/30 bg-[#f9f6ee] dark:bg-[#121d19]">
            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              onPointerDown={onCanvasPointerDown}
              onPointerMove={onCanvasPointerMove}
              onPointerUp={onCanvasPointerUp}
              onPointerCancel={onCanvasPointerUp}
              className="h-72 w-full touch-none select-none sm:h-80"
              aria-label={`Connect the dots to reveal ${currentShape.revealName}`}
            >
              {currentShape.dots.length > 1 && (
                <polygon
                  points={currentShape.dots.map(d => `${d.x},${d.y}`).join(' ')}
                  fill={isShapeComplete ? 'rgba(54, 107, 88, 0.28)' : 'none'}
                  stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(34,56,48,0.16)'}
                  strokeDasharray="2 2"
                  strokeWidth="0.9"
                />
              )}

              {nextDotIdx > 1 && (
                <polyline
                  points={currentShape.dots.slice(0, nextDotIdx).map(d => `${d.x},${d.y}`).join(' ')}
                  fill="none"
                  stroke="#366b58"
                  strokeWidth="2.4"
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
                  strokeWidth="2.4"
                />
              )}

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

              {/* Magic Emoji Reveal inside completed shape! */}
              {isShapeComplete && (
                <text x="50" y="57" textAnchor="middle" fontSize="26">
                  {currentShape.revealEmoji}
                </text>
              )}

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
                      r={isNext ? 6.2 : 4.6}
                      fill={done ? '#366b58' : isNext ? '#d96b27' : '#ffffff'}
                      stroke={done ? '#234a3c' : isNext ? '#7c2d12' : '#366b58'}
                      strokeWidth="1.5"
                    />
                    <text
                      x={dot.x}
                      y={dot.y + 1.5}
                      textAnchor="middle"
                      fontSize="4.4"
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
            <span className="inline-flex items-center gap-1.5 opacity-85">
              <Sparkles size={14} className="text-[#d96b27]" /> {currentShape.fact}
            </span>
            {isShapeComplete && (
              <button
                type="button"
                onClick={() => selectShape((shapeIdx + 1) % SHAPES_BANK.length)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#366b58] px-4 py-2 font-bold text-white shadow-sm"
              >
                <CheckCircle2 size={15} /> Next Magic Shape
              </button>
            )}
          </div>

          {/* Sticker Book */}
          <div className="mt-4 rounded-2xl border border-current/10 bg-black/[0.03] p-3 dark:bg-white/[0.03]">
            <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
              ⭐ Sticker Book ({unlockedStickers.length} / {SHAPES_BANK.length} Unlocked)
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SHAPES_BANK.map(sp => {
                const earned = unlockedStickers.includes(sp.id);
                return (
                  <span
                    key={sp.id}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                      earned ? 'bg-[#366b58]/15 text-[#366b58] dark:text-[#86c7ad]' : 'border border-dashed border-current/20 opacity-40'
                    }`}
                  >
                    {earned ? sp.revealEmoji : '❓'} {sp.name}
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
