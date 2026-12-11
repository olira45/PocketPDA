import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Award, CheckCircle2, RotateCcw, Shapes, Sparkles, Star, Trophy, Volume2 } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

type GameId = 'hoops' | 'shapes';
type SportId = 'football' | 'basketball' | 'tennis';
type TargetMode = 'mix' | 'numbers' | 'letters';

interface FallingBall {
  id: number;
  x: number;
  y: number;
  vy: number;
  label: string;
  isTarget: boolean;
  radius: number;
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

const TROPHIES_KEY = 'pocket-pda-elijah-trophies-v1';
const CATCHES_KEY = 'pocket-pda-elijah-catches-v1';
const STICKERS_KEY = 'pocket-pda-shape-stickers-v2';

const NUMBERS_POOL = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const LETTERS_POOL = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'M', 'O', 'P', 'R', 'S', 'T'];

const SPORTS: Record<SportId, { label: string; emoji: string; scoreWord: string; bgTop: string; bgBottom: string; ballColor: string; ballStroke: string }> = {
  football: {
    label: 'Football',
    emoji: '🏈',
    scoreWord: 'TOUCHDOWN!!',
    bgTop: '#15803d',
    bgBottom: '#166534',
    ballColor: '#92400e',
    ballStroke: '#fef3c7',
  },
  basketball: {
    label: 'Basketball',
    emoji: '🏀',
    scoreWord: 'SLAM DUNK!!',
    bgTop: '#d97706',
    bgBottom: '#b45309',
    ballColor: '#f97316',
    ballStroke: '#7c2d12',
  },
  tennis: {
    label: 'Tennis',
    emoji: '🎾',
    scoreWord: 'SUPER ACE!!',
    bgTop: '#0284c7',
    bgBottom: '#0369a1',
    ballColor: '#a3e635',
    ballStroke: '#3f6212',
  },
};

const SHAPES_BANK: ShapeSpec[] = [
  {
    id: 'triangle',
    name: 'Triangle',
    sidesLabel: '3 sides',
    revealName: 'Blast-Off Rocket!',
    revealEmoji: '🚀',
    fact: 'A triangle has 3 sides—just like a rocket ship!',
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

function playSfx(kind: 'catch' | 'boing' | 'dot' | 'fanfare'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  try {
    if (kind === 'catch' || kind === 'dot') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'catch' ? 580 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'catch' ? 980 : 780, now + 0.11);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(130, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (kind === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.2, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 0.3);
      });
    }
  } catch {}
}

function speakKid(text: string): void {
  try {
    speakUtterance({ text, rate: 0.96, source: 'kid-games' });
  } catch {}
}

function pickRandomTarget(mode: TargetMode, prev?: string): { value: string; kind: 'number' | 'letter' } {
  const useNumbers = mode === 'numbers' || (mode === 'mix' && Math.random() < 0.5);
  const pool = useNumbers ? NUMBERS_POOL : LETTERS_POOL;
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (next === prev) next = pool[(pool.indexOf(next) + 1) % pool.length];
  return { value: next, kind: useNumbers ? 'number' : 'letter' };
}

export default function KidGamesHub({
  defaultGame = 'hoops',
  isDark = false,
}: {
  educationStage?: EducationStage;
  defaultGame?: GameId;
  showGradeSelector?: boolean;
  isDark?: boolean;
}) {
  const [game, setGame] = useState<GameId>(defaultGame);
  const [sport, setSport] = useState<SportId>('football');
  const [targetMode, setTargetMode] = useState<TargetMode>('mix');
  const [target, setTarget] = useState<{ value: string; kind: 'number' | 'letter' }>(() => pickRandomTarget('mix'));
  const [driveCount, setDriveCount] = useState(0); // 0..3 -> 3 catches = TOUCHDOWN!
  const [trophies, setTrophies] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(TROPHIES_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [totalCatches, setTotalCatches] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(CATCHES_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [bannerMsg, setBannerMsg] = useState('Slide your finger to run and catch the ball!');

  // 60fps Finger-Drag Field State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const gameRef = useRef({
    playerX: 180,
    targetX: 180,
    balls: [] as FallingBall[],
    nextBallId: 1,
    spawnTimer: 0,
    celebrationTimer: 0,
    celebrationText: '',
    confetti: [] as Array<{ x: number; y: number; vx: number; vy: number; color: string; life: number }>,
    sport: 'football' as SportId,
    target: { value: '4', kind: 'number' as 'number' | 'letter' },
    targetMode: 'mix' as TargetMode,
    driveCount: 0,
  });

  // Shapes 2.0 State
  const [shapeIdx, setShapeIdx] = useState(0);
  const [nextDotIdx, setNextDotIdx] = useState(0);
  const [freeDrawPoints, setFreeDrawPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [shapeNotice, setShapeNotice] = useState('Tap Dot 1 to reveal your magic picture!');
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

  const currentShape = SHAPES_BANK[shapeIdx % SHAPES_BANK.length];
  const isShapeComplete = nextDotIdx >= currentShape.dots.length;

  useEffect(() => {
    gameRef.current.sport = sport;
    gameRef.current.target = target;
    gameRef.current.targetMode = targetMode;
    gameRef.current.driveCount = driveCount;
  }, [sport, target, targetMode, driveCount]);

  useEffect(() => () => stopSpeaking(), []);

  const spawnConfetti = (originX: number, originY: number, count = 24) => {
    const colors = ['#f97316', '#eab308', '#22c55e', '#38bdf8', '#a855f7', '#ec4899'];
    for (let i = 0; i < count; i++) {
      gameRef.current.confetti.push({
        x: originX,
        y: originY,
        vx: (Math.random() - 0.5) * 7,
        vy: -Math.random() * 6 - 1.5,
        color: colors[i % colors.length],
        life: 1.0 + Math.random() * 0.5,
      });
    }
  };

  // Main 60fps Finger-Drag Sports Loop
  useEffect(() => {
    if (game !== 'hoops') return;
    let rafId = 0;
    let t = 0;

    const loop = () => {
      t += 0.016;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(loop);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(loop);
        return;
      }

      const W = canvas.width;
      const H = canvas.height;
      const g = gameRef.current;
      const sp = SPORTS[g.sport];

      // Smoothly move player toward finger position
      g.playerX += (g.targetX - g.playerX) * 0.24;
      g.playerX = Math.max(26, Math.min(W - 26, g.playerX));

      // Spawn falling balls gently for a 4-year-old
      g.spawnTimer += 0.016;
      if (g.spawnTimer >= 1.25 && g.balls.length < 4) {
        g.spawnTimer = 0;
        const pool = g.target.kind === 'number' ? NUMBERS_POOL : LETTERS_POOL;
        const needTarget = !g.balls.some(b => b.isTarget) || Math.random() < 0.55;
        let label = g.target.value;
        if (!needTarget) {
          const decoys = pool.filter(v => v !== g.target.value);
          label = decoys[Math.floor(Math.random() * decoys.length)];
        }
        g.balls.push({
          id: g.nextBallId++,
          x: 34 + Math.random() * (W - 68),
          y: -24,
          vy: 1.35 + Math.random() * 0.55,
          label,
          isTarget: label === g.target.value,
          radius: 22,
        });
      }

      // Draw Field / Court Background
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, sp.bgTop);
      grad.addColorStop(1, sp.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Field / Court markings
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      if (g.sport === 'football') {
        for (let y = 45; y < H; y += 52) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
        }
        // Endzone tint at bottom
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.fillRect(0, H - 56, W, 56);
      } else if (g.sport === 'basketball') {
        ctx.beginPath();
        ctx.arc(W / 2, H - 10, 72, Math.PI, 0);
        ctx.stroke();
      } else {
        ctx.strokeRect(18, 16, W - 36, H - 32);
        ctx.beginPath();
        ctx.moveTo(W / 2, 16);
        ctx.lineTo(W / 2, H - 16);
        ctx.stroke();
      }

      // Update & Draw Falling Balls
      const playerY = H - 36;
      for (let i = g.balls.length - 1; i >= 0; i--) {
        const b = g.balls[i];
        b.y += b.vy;

        // Check catch collision
        const dx = b.x - g.playerX;
        const dy = b.y - (playerY - 14);
        const dist = Math.hypot(dx, dy);

        if (dist < b.radius + 26) {
          g.balls.splice(i, 1);
          if (b.isTarget) {
            const nextDrive = g.driveCount + 1;
            g.driveCount = nextDrive >= 3 ? 0 : nextDrive;
            setDriveCount(g.driveCount);
            setTotalCatches(prev => {
              const u = prev + 1;
              try {
                localStorage.setItem(CATCHES_KEY, String(u));
              } catch {}
              return u;
            });

            if (nextDrive >= 3) {
              playSfx('fanfare');
              spawnConfetti(g.playerX, playerY - 24, 42);
              g.celebrationTimer = 1.6;
              g.celebrationText = sp.scoreWord;
              setBannerMsg(`${sp.emoji} ${sp.scoreWord} You earned a Trophy!`);
              speakKid(`${sp.scoreWord} Awesome job!`);
              setTrophies(prev => {
                const u = prev + 1;
                try {
                  localStorage.setItem(TROPHIES_KEY, String(u));
                } catch {}
                return u;
              });
            } else {
              playSfx('catch');
              spawnConfetti(b.x, b.y, 18);
              setBannerMsg(`YES! You caught ${b.label}! (${nextDrive}/3 to ${sp.scoreWord})`);
              speakKid(`Yes! ${b.label}!`);
            }

            // Pick a fresh target & clear old balls
            const nextT = pickRandomTarget(g.targetMode, g.target.value);
            g.target = nextT;
            g.balls = [];
            setTarget(nextT);
          } else {
            playSfx('boing');
            setBannerMsg(`Oops, that was ${b.label}! Slide to catch ${g.target.value}!`);
          }
          continue;
        }

        if (b.y > H + 30) {
          g.balls.splice(i, 1);
          continue;
        }

        // Draw Ball
        ctx.save();
        ctx.translate(b.x, b.y);
        if (b.isTarget) {
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 14;
        }
        ctx.fillStyle = sp.ballColor;
        ctx.strokeStyle = sp.ballStroke;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (g.sport === 'football') {
          ctx.ellipse(0, 0, b.radius + 4, b.radius - 4, -0.25, 0, Math.PI * 2);
        } else {
          ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        // Bold White Letter/Number on Ball
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, 0, 1);
        ctx.restore();
      }

      // Draw Elijah's Runner Player
      ctx.save();
      ctx.translate(g.playerX, playerY);
      const bob = Math.abs(Math.sin(t * 10)) * 3;
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 18, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Jersey
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-16, -20 - bob, 32, 30, 8);
      ctx.fill();
      ctx.stroke();
      // Arms raised to catch!
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-16, -12 - bob);
      ctx.lineTo(-28, -28 - bob);
      ctx.moveTo(16, -12 - bob);
      ctx.lineTo(28, -28 - bob);
      ctx.stroke();
      // Head / Helmet
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, -32 - bob, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-4, -33 - bob, 1.8, 0, Math.PI * 2);
      ctx.arc(4, -33 - bob, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Confetti
      for (let i = g.confetti.length - 1; i >= 0; i--) {
        const c = g.confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.16;
        c.life -= 0.016;
        if (c.life <= 0) {
          g.confetti.splice(i, 1);
          continue;
        }
        ctx.fillStyle = c.color;
        ctx.fillRect(c.x, c.y, 7, 7);
      }

      // Big TOUCHDOWN / SLAM DUNK overlay
      if (g.celebrationTimer > 0) {
        g.celebrationTimer -= 0.016;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(24, H / 2 - 36, W - 48, 72);
        ctx.fillStyle = '#facc15';
        ctx.font = '900 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(g.celebrationText, W / 2, H / 2);
        ctx.restore();
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [game]);

  const updateFingerX = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    gameRef.current.targetX = x;
  };

  // Shapes helpers
  const selectShape = (idx: number) => {
    setShapeIdx(idx);
    setNextDotIdx(0);
    setFreeDrawPoints([]);
    const targetSp = SHAPES_BANK[idx % SHAPES_BANK.length];
    const msg = `Tap dot 1 to reveal the magic ${targetSp.name}!`;
    setShapeNotice(msg);
    speakKid(msg);
  };

  const handleDotTap = (idx: number) => {
    if (idx === nextDotIdx) {
      const updated = nextDotIdx + 1;
      setNextDotIdx(updated);
      if (updated >= currentShape.dots.length) {
        playSfx('fanfare');
        setShapeNotice(`BOOM! ${currentShape.revealName} Sticker Unlocked!`);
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
        setShapeNotice(`Great! Now tap dot ${currentShape.dots[updated].label}!`);
      }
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
              game === 'hoops' ? 'bg-[#15803d] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Trophy size={14} /> Touchdown &amp; Dunk (Swipe!)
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

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-amber-700 dark:text-amber-300">
            <Award size={14} /> Trophies: {trophies}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#15803d]/15 px-3 py-1 text-[#15803d] dark:text-[#86efac]">
            <Star size={14} /> Catches: {totalCatches}
          </span>
        </div>
      </div>

      {game === 'hoops' ? (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          {/* Sport & Mode Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(SPORTS) as SportId[]).map(sId => (
                <button
                  key={sId}
                  type="button"
                  onClick={() => setSport(sId)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    sport === sId ? 'bg-[#15803d] text-white shadow-sm' : 'border border-current/20 opacity-80'
                  }`}
                >
                  {SPORTS[sId].emoji} {SPORTS[sId].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 text-[11px]">
              {(['mix', 'numbers', 'letters'] as TargetMode[]).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setTargetMode(m);
                    const nextT = pickRandomTarget(m);
                    setTarget(nextT);
                    gameRef.current.balls = [];
                    speakKid(`Catch the ${nextT.kind} ${nextT.value}!`);
                  }}
                  className={`rounded-full px-2.5 py-1 font-bold uppercase ${
                    targetMode === m ? 'bg-[#d96b27] text-white' : 'border border-current/15 opacity-75'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Big Glowing Target Callout */}
          <div className="mt-3 flex items-center justify-between rounded-2xl border-2 border-amber-400/60 bg-amber-400/15 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                Slide Your Finger to Catch ({driveCount}/3 to {SPORTS[sport].scoreWord})
              </p>
              <p className="font-display text-2xl font-extrabold sm:text-3xl">
                Catch: <span className="text-[#c25614] dark:text-amber-300">{target.value}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => speakKid(`Catch the ${target.kind} ${target.value}!`)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#d96b27] px-4 py-2 text-xs font-bold text-white shadow-sm"
            >
              <Volume2 size={15} /> Say It!
            </button>
          </div>

          {/* 60fps Interactive Finger-Drag Field */}
          <div className="mt-3 overflow-hidden rounded-2xl border-2 border-[#15803d]/40 shadow-inner">
            <canvas
              ref={canvasRef}
              width={360}
              height={320}
              onPointerDown={e => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateFingerX(e);
              }}
              onPointerMove={e => {
                if (draggingRef.current || e.buttons > 0) updateFingerX(e);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              className="block h-80 w-full touch-none select-none sm:h-96"
            />
          </div>

          <p className="mt-2 text-center text-xs font-bold text-[#15803d] dark:text-[#86efac]">{bannerMsg}</p>
        </div>
      ) : (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SHAPES_BANK.map((sp, i) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => selectShape(i)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    i === shapeIdx ? 'bg-[#366b58] text-white' : 'border border-current/20 opacity-85'
                  }`}
                >
                  {unlockedStickers.includes(sp.id) ? `${sp.revealEmoji} ` : ''}{sp.name}
                </button>
              ))}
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

          <div className="relative mt-2 overflow-hidden rounded-2xl border-2 border-[#366b58]/30 bg-[#f9f6ee] dark:bg-[#121d19]">
            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              onPointerDown={e => {
                drawingRef.current = true;
                setFreeDrawPoints([toSvgCoords(e)]);
              }}
              onPointerMove={e => {
                if (!drawingRef.current) return;
                setFreeDrawPoints(prev => [...prev, toSvgCoords(e)]);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
              }}
              className="h-72 w-full touch-none select-none sm:h-80"
            >
              <polygon
                points={currentShape.dots.map(d => `${d.x},${d.y}`).join(' ')}
                fill={isShapeComplete ? 'rgba(54, 107, 88, 0.28)' : 'none'}
                stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(34,56,48,0.16)'}
                strokeDasharray="2 2"
                strokeWidth="0.9"
              />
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
              {isShapeComplete && currentShape.closed && (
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
                  opacity="0.7"
                />
              )}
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
                className="inline-flex items-center gap-1.5 rounded-full bg-[#366b58] px-4 py-2 font-bold text-white"
              >
                <CheckCircle2 size={15} /> Next Magic Shape
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
