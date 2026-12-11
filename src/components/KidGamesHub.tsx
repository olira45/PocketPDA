import { useEffect, useRef, useState } from 'react';
import { Award, Sparkles, Trophy, Volume2, Zap } from 'lucide-react';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';
import type { EducationStage } from '../lib/pda-db';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
}

type SnesGameMode = 'football' | 'basketball' | 'quest';

interface PlayCallTarget {
  prompt: string;
  lanes: [string, string, string];
  correctLane: 0 | 1 | 2;
  tip: string;
}

const PLAY_CALLS: PlayCallTarget[] = [
  { prompt: 'Hit the RHYME for "STAR"!', lanes: ['TREE', 'CAR', 'BOAT'], correctLane: 1, tip: 'STAR and CAR both end with -AR!' },
  { prompt: 'Sprint through 4 + 3!', lanes: ['7', '5', '9'], correctLane: 0, tip: 'Count up 3 from 4: 5, 6, 7!' },
  { prompt: 'Find the VOWEL team in "RAIN"!', lanes: ['RN', 'AI', 'ST'], correctLane: 1, tip: 'A and I team up inside R-AI-N!' },
  { prompt: 'Break through 3 × 4!', lanes: ['10', '14', '12'], correctLane: 2, tip: 'Three groups of 4 makes 12!' },
  { prompt: 'Pick the OPPOSITE of "BRAVE"!', lanes: ['BOLD', 'TIMID', 'FAST'], correctLane: 1, tip: 'Timid is the opposite of brave!' },
  { prompt: 'Power through 15 - 6!', lanes: ['9', '8', '11'], correctLane: 0, tip: '6 + 9 = 15, so 15 minus 6 is 9!' },
];

interface ConstellationStage {
  title: string;
  clue: string;
  stars: { x: number; y: number; label: string }[];
  reward: string;
}

const QUEST_STAGES: ConstellationStage[] = [
  {
    title: 'Crown of David',
    clue: 'Connect the stars in order from 1 to 5 to light the Royal Crown!',
    stars: [
      { x: 20, y: 72, label: '1' },
      { x: 16, y: 34, label: '2' },
      { x: 50, y: 20, label: '3' },
      { x: 84, y: 34, label: '4' },
      { x: 80, y: 72, label: '5' },
    ],
    reward: 'Royal Crown Badge',
  },
  {
    title: 'Shepherd’s Harp',
    clue: 'Trace the 6 musical stars from A to F to play a heavenly chord!',
    stars: [
      { x: 28, y: 78, label: 'A' },
      { x: 28, y: 25, label: 'B' },
      { x: 52, y: 32, label: 'C' },
      { x: 74, y: 24, label: 'D' },
      { x: 70, y: 78, label: 'E' },
      { x: 48, y: 78, label: 'F' },
    ],
    reward: 'Golden Harp Emblem',
  },
  {
    title: 'Voyager Rocket',
    clue: 'Count by 2s (2, 4, 6, 8, 10, 12) to launch the Star Cruiser!',
    stars: [
      { x: 50, y: 14, label: '2' },
      { x: 68, y: 40, label: '4' },
      { x: 68, y: 72, label: '6' },
      { x: 50, y: 84, label: '8' },
      { x: 32, y: 72, label: '10' },
      { x: 32, y: 40, label: '12' },
    ],
    reward: 'Star Explorer Wings',
  },
];

const ARCADE_SAVE_KEY = 'pocket-pda-snes-arcade-v1';

// Helper to draw crisp 16-bit SNES pixel sprites
function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: Record<string, string>,
  cx: number,
  cy: number,
  pxSize: number
) {
  const h = grid.length;
  const w = grid[0]?.length || 0;
  const startX = Math.round(cx - (w * pxSize) / 2);
  const startY = Math.round(cy - (h * pxSize) / 2);
  for (let r = 0; r < h; r++) {
    const row = grid[r];
    for (let c = 0; c < w; c++) {
      const ch = row[c];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + c * pxSize, startY + r * pxSize, pxSize, pxSize);
    }
  }
}

const RB_SPRITE = [
  '..HHHH..',
  '.HYYYYH.',
  '.HSSSS..',
  '..BBBB..',
  '.BBBBBB.',
  '.B.BB.OO',
  '..NNNN..',
  '.NN..NN.',
  'WW....WW',
];

const DEFENDER_SPRITE = [
  '..RRRR..',
  '.RWWWWR.',
  '..SSSS..',
  '.RRRRRR.',
  'RRRRRRRR',
  '.R.RR.R.',
  '..KKKK..',
  '.KK..KK.',
];

const HOOPER_SPRITE = [
  '..HHHH..',
  '.HSSSS..',
  '..GGGG..',
  '.GGGGGG.',
  '.G.GG.O.',
  '..BBBB..',
  '.BB..BB.',
  'WW....WW',
];

export default function KidGamesHub({ isDark = false }: KidGamesHubProps) {
  const [mode, setMode] = useState<SnesGameMode>('football');
  const [totalPoints, setTotalPoints] = useState<number>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(ARCADE_SAVE_KEY) || '{}');
      return Number(raw.totalPoints) || 0;
    } catch {
      return 0;
    }
  });
  const [bucketsMade, setBucketsMade] = useState<number>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(ARCADE_SAVE_KEY) || '{}');
      return Number(raw.bucketsMade) || 0;
    } catch {
      return 0;
    }
  });
  const [flowLevel, setFlowLevel] = useState(1);

  // 16-Bit Touchdown Blitz state
  const [playIdx, setPlayIdx] = useState(0);
  const [runnerLane, setRunnerLane] = useState<0 | 1 | 2>(1);
  const [combo, setCombo] = useState(1);
  const [footballBanner, setFootballBanner] = useState('SNES TOUCHDOWN BLITZ — Pick the open lane!');
  const fbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const runnerLaneRef = useRef<0 | 1 | 2>(1);
  const tdFlashRef = useRef(0);

  // 16-Bit Hoops Showdown state
  const [shotArcProgress, setShotArcProgress] = useState<number | null>(null);
  const [shotOutcome, setShotOutcome] = useState<'none' | 'swish' | 'rim'>('none');
  const [hoopsBanner, setHoopsBanner] = useState('Tap SHOOT when the power bar enters the gold rim zone!');
  const [powerMeter, setPowerMeter] = useState(50);
  const powerDirRef = useRef(1);
  const hoopsCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 16-Bit Star Quest state
  const [questIdx, setQuestIdx] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(ARCADE_SAVE_KEY, JSON.stringify({ totalPoints, bucketsMade }));
    } catch {}
  }, [totalPoints, bucketsMade]);

  useEffect(() => () => stopSpeaking(), []);

  const currentPlay = PLAY_CALLS[playIdx % PLAY_CALLS.length];
  const currentQuest = QUEST_STAGES[questIdx % QUEST_STAGES.length];

  // 16-Bit SNES Football Canvas Loop
  useEffect(() => {
    if (mode !== 'football') return;
    const canvas = fbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const w = 320;
      const h = 180;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;

      // SNES Crowd & Stadium Bleachers at top
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, 34);
      for (let x = 6; x < w; x += 12) {
        ctx.fillStyle = (x + Math.floor(t * 4)) % 24 === 0 ? '#facc15' : '#38bdf8';
        ctx.fillRect(x, 12 + ((x * 7) % 12), 6, 6);
      }

      // 16-Bit Alternating Turf Stripes
      const scrollY = Math.floor((t * (58 + flowLevel * 8)) % 36);
      for (let y = 34 - 36; y < h + 36; y += 36) {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, y + scrollY, w, 18);
        ctx.fillStyle = '#166534';
        ctx.fillRect(0, y + scrollY + 18, w, 18);
        // White yard line
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(18, y + scrollY, w - 36, 2);
      }

      // Sidewalls
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 34, 4, h - 34);
      ctx.fillRect(w - 18, 34, 4, h - 34);

      // Lane X Coordinates
      const laneXs = [72, 160, 248];

      // Draw Target Gate & Defenders on the two blocked lanes
      const gateY = 62;
      laneXs.forEach((lx, idx) => {
        const isOpen = idx === currentPlay.correctLane;
        if (isOpen) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
          ctx.fillRect(lx - 26, gateY - 12, 52, 24);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.strokeRect(lx - 26, gateY - 12, 52, 24);
        } else {
          const bob = Math.sin(t * 8 + idx) * 3;
          drawPixelSprite(
            ctx,
            DEFENDER_SPRITE,
            { R: '#dc2626', W: '#ffffff', S: '#fde68a', K: '#111827' },
            lx + bob,
            gateY,
            3
          );
        }
      });

      // Draw Pixel-Art Running Back
      const rbX = laneXs[runnerLaneRef.current];
      const rbBob = Math.abs(Math.sin(t * 14)) * 3;
      drawPixelSprite(
        ctx,
        RB_SPRITE,
        { H: '#2563eb', Y: '#facc15', S: '#fde68a', B: '#1d4ed8', O: '#92400e', N: '#ffffff', W: '#111827' },
        rbX,
        142 - rbBob,
        3
      );

      if (tdFlashRef.current > 0) {
        tdFlashRef.current -= 1;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(48, 72, 224, 32);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TOUCHDOWN! +6 PTS!', w / 2, 93);
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [mode, currentPlay, flowLevel]);

  // 16-Bit SNES Basketball Power Meter + Court Loop
  useEffect(() => {
    if (mode !== 'basketball') return;
    const speed = 1.7 + Math.min(1.6, flowLevel * 0.22);
    const id = window.setInterval(() => {
      setPowerMeter(prev => {
        let next = prev + powerDirRef.current * speed;
        if (next >= 95) {
          next = 95;
          powerDirRef.current = -1;
        } else if (next <= 5) {
          next = 5;
          powerDirRef.current = 1;
        }
        return next;
      });
    }, 20);
    return () => window.clearInterval(id);
  }, [mode, flowLevel]);

  useEffect(() => {
    if (mode !== 'basketball') return;
    const canvas = hoopsCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const w = 320;
      const h = 180;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.imageSmoothingEnabled = false;

      // Arena Backdrop
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, 118);

      // Hardwood Court Floor
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, 118, w, 62);
      ctx.fillStyle = '#b45309';
      for (let y = 124; y < h; y += 10) {
        ctx.fillRect(0, y, w, 2);
      }
      // Three-point & key court lines
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(185, 122, 115, 48);

      // Backboard, Pole, Orange Rim & White Net on Right
      ctx.fillStyle = '#475569';
      ctx.fillRect(284, 52, 6, 86);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(272, 34, 8, 42);
      ctx.strokeStyle = '#ef4444';
      ctx.strokeRect(273, 46, 6, 14);
      // Orange Rim
      ctx.fillStyle = '#f97316';
      ctx.fillRect(248, 62, 24, 4);
      // White Net
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(250, 66);
      ctx.lineTo(254, 82);
      ctx.lineTo(266, 82);
      ctx.lineTo(270, 66);
      ctx.stroke();

      // Pixel-Art Basketball Player on Left
      const jumpOffset = shotArcProgress !== null ? Math.sin(shotArcProgress * Math.PI) * 18 : 0;
      drawPixelSprite(
        ctx,
        HOOPER_SPRITE,
        { H: '#111827', S: '#fde68a', G: '#16a34a', O: '#f97316', B: '#1e293b', W: '#ffffff' },
        68,
        122 - jumpOffset,
        3
      );

      // Basketball (either dribbling in hand or flying along 16-bit arc to rim)
      let ballX = 82;
      let ballY = 126 + Math.abs(Math.sin(t * 7)) * 12;
      if (shotArcProgress !== null) {
        const p = shotArcProgress;
        const targetX = shotOutcome === 'swish' ? 260 : 244;
        const targetY = shotOutcome === 'swish' ? 66 + Math.max(0, (p - 0.75) * 60) : 56;
        ballX = 82 + (targetX - 82) * p;
        ballY = 112 * (1 - p) + targetY * p - Math.sin(p * Math.PI) * 66;
      }
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(ballX, ballY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1;
      ctx.stroke();

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [mode, shotArcProgress, shotOutcome]);

  const executeFootballPlay = (chosenLane: 0 | 1 | 2) => {
    setRunnerLane(chosenLane);
    runnerLaneRef.current = chosenLane;

    if (chosenLane === currentPlay.correctLane) {
      const nextCombo = Math.min(5, combo + 1);
      const gained = 25 * nextCombo;
      setCombo(nextCombo);
      setTotalPoints(p => p + gained);
      setFlowLevel(l => Math.min(6, l + 1));
      tdFlashRef.current = 45;
      setFootballBanner(`TOUCHDOWN! +${gained} pts (${nextCombo}x Combo!)`);
      playAppSound('cheer', { kidMode: true, combo: nextCombo });
      setPlayIdx(i => i + 1);
    } else {
      setCombo(1);
      setFlowLevel(l => Math.max(1, l - 1));
      setFootballBanner(`Tackled! Hint: ${currentPlay.tip}`);
      playAppSound('boing', { kidMode: true });
    }
  };

  const shootBasketball = (kind: 'jumper' | 'dunk' | 'three') => {
    if (shotArcProgress !== null) return;
    const inSweetSpot = Math.abs(50 - powerMeter) <= (kind === 'dunk' ? 20 : kind === 'jumper' ? 16 : 12);
    setShotOutcome(inSweetSpot ? 'swish' : 'rim');
    setShotArcProgress(0);

    let step = 0;
    const timer = window.setInterval(() => {
      step += 0.06;
      if (step >= 1) {
        window.clearInterval(timer);
        setShotArcProgress(null);
        if (inSweetSpot) {
          const pts = kind === 'three' ? 30 : kind === 'dunk' ? 25 : 20;
          setBucketsMade(b => b + 1);
          setTotalPoints(p => p + pts);
          setFlowLevel(l => Math.min(6, l + 1));
          setHoopsBanner(`SWISH! Nothing but net! +${pts} pts!`);
          playAppSound('cheer', { kidMode: true });
        } else {
          setHoopsBanner('Off the front rim! Release inside the gold center zone.');
          playAppSound('boing', { kidMode: true });
        }
      } else {
        setShotArcProgress(step);
      }
    }, 24);
  };

  const handleStarTap = (idx: number) => {
    if (idx !== connectedCount) {
      playAppSound('boing', { kidMode: true });
      return;
    }
    const nextCount = connectedCount + 1;
    setConnectedCount(nextCount);
    playAppSound('score', { kidMode: true, combo: nextCount });

    if (nextCount >= currentQuest.stars.length) {
      setTotalPoints(p => p + 60);
      setUnlockedBadges(prev =>
        prev.includes(currentQuest.reward) ? prev : [...prev, currentQuest.reward]
      );
      playAppSound('cheer', { kidMode: true });
      speakUtterance({
        text: `Awesome! You lit up the ${currentQuest.title} and earned the ${currentQuest.reward}!`,
        rate: 0.94,
        source: 'kid-quest',
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* High-Contrast 16-Bit Arcade Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/85 p-4 shadow-sm dark:bg-white/5">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('football');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'football' ? 'bg-blue-700 text-white shadow-sm' : 'border border-current/25'
            }`}
          >
            🏈 16-Bit Touchdown Blitz
          </button>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('basketball');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'basketball' ? 'bg-orange-600 text-white shadow-sm' : 'border border-current/25'
            }`}
          >
            🏀 16-Bit Hoops Showdown
          </button>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('quest');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'quest' ? 'bg-purple-700 text-white shadow-sm' : 'border border-current/25'
            }`}
          >
            ✨ 16-Bit Star Quest
          </button>
        </div>

        {/* High-contrast solid dark badges so text is always crisp and readable */}
        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-white shadow-sm">
            <Trophy size={14}/> {totalPoints} pts
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-white shadow-sm">
            <Zap size={14}/> Lv.{flowLevel}
          </span>
        </div>
      </div>

      {/* 1. 16-BIT TOUCHDOWN BLITZ */}
      {mode === 'football' && (
        <div className="space-y-3 rounded-3xl border border-current/15 bg-white/90 p-4 shadow-md dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">Play Call</p>
              <h3 className="font-display text-lg font-extrabold">{currentPlay.prompt}</h3>
            </div>
            <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-black text-slate-950">
              {combo}x COMBO
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border-4 border-slate-900 bg-slate-950 shadow-inner">
            <canvas ref={fbCanvasRef} className="block aspect-[16/9] w-full [image-rendering:pixelated]" />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {currentPlay.lanes.map((label, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => executeFootballPlay(idx as 0 | 1 | 2)}
                className={`rounded-2xl border-2 py-3.5 text-center font-display text-base font-black transition active:scale-95 ${
                  runnerLane === idx
                    ? 'border-amber-400 bg-blue-700 text-white shadow-md'
                    : 'border-current/25 bg-white/75 dark:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-slate-900 px-3.5 py-2.5 text-center text-xs font-bold text-amber-200">
            {footballBanner}
          </div>
        </div>
      )}

      {/* 2. 16-BIT HOOPS SHOWDOWN (Real Pixel-Art Court, Shooter, Arc & Hoop) */}
      {mode === 'basketball' && (
        <div className="space-y-3 rounded-3xl border border-current/15 bg-white/90 p-4 shadow-md dark:bg-white/5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-extrabold">16-Bit Hoops Showdown</h3>
            <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-extrabold text-white">
              Buckets: {bucketsMade}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border-4 border-slate-900 bg-slate-950 shadow-inner">
            <canvas ref={hoopsCanvasRef} className="block aspect-[16/9] w-full [image-rendering:pixelated]" />
          </div>

          {/* Shot Timing Bar */}
          <div className="rounded-2xl bg-slate-900 p-3.5 text-white">
            <div className="relative h-7 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="absolute bottom-0 top-0 left-[38%] right-[38%] bg-amber-400" />
              <div
                style={{ left: `${powerMeter}%` }}
                className="absolute bottom-0 top-0 w-2.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_10px_#fff]"
              />
            </div>
            <p className="mt-2 text-center text-xs font-bold text-amber-200">{hoopsBanner}</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => shootBasketball('jumper')}
              className="rounded-2xl bg-blue-700 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              🏀 Mid-Range (+20)
            </button>
            <button
              type="button"
              onClick={() => shootBasketball('dunk')}
              className="rounded-2xl bg-orange-600 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              🔥 High-Fly Dunk (+25)
            </button>
            <button
              type="button"
              onClick={() => shootBasketball('three')}
              className="rounded-2xl bg-emerald-700 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              🎯 3-Pointer (+30)
            </button>
          </div>
        </div>
      )}

      {/* 3. 16-BIT STAR QUEST */}
      {mode === 'quest' && (
        <div className="space-y-4 rounded-3xl border border-current/15 bg-white/90 p-5 shadow-md dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold">{currentQuest.title}</h3>
              <p className="text-xs opacity-80">{currentQuest.clue}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                speakUtterance({ text: currentQuest.clue, rate: 0.93, source: 'kid-quest' })
              }
              className="inline-flex items-center gap-1 rounded-full bg-purple-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Volume2 size={14}/> Hear Clue
            </button>
          </div>

          <div className="relative h-72 w-full overflow-hidden rounded-3xl border-4 border-slate-900 bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 shadow-inner">
            <svg className="absolute inset-0 h-full w-full">
              {currentQuest.stars.slice(0, Math.max(0, connectedCount - 1)).map((st, idx) => {
                const next = currentQuest.stars[idx + 1];
                if (!next) return null;
                return (
                  <line
                    key={idx}
                    x1={`${st.x}%`}
                    y1={`${st.y}%`}
                    x2={`${next.x}%`}
                    y2={`${next.y}%`}
                    stroke="#facc15"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>

            {currentQuest.stars.map((st, idx) => {
              const lit = idx < connectedCount;
              const isNext = idx === connectedCount;
              return (
                <button
                  key={st.label}
                  type="button"
                  onClick={() => handleStarTap(idx)}
                  style={{ left: `${st.x}%`, top: `${st.y}%` }}
                  className={`absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-black transition ${
                    lit
                      ? 'bg-amber-400 text-slate-950 shadow-[0_0_18px_#facc15]'
                      : isNext
                        ? 'animate-pulse border-2 border-amber-300 bg-indigo-700 text-white'
                        : 'border border-white/30 bg-slate-800/90 text-white'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {unlockedBadges.map(b => (
                <span
                  key={b}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1 text-xs font-extrabold text-white"
                >
                  <Award size={13}/> {b}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setConnectedCount(0);
                setQuestIdx(q => q + 1);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-purple-700 px-4 py-2 text-xs font-bold text-white"
            >
              <Sparkles size={14}/> Next Constellation
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
