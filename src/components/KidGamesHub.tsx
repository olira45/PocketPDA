import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { playAppSound } from '../lib/sound-fx';
import type { EducationStage } from '../lib/pda-db';
import KidPacMaze from './KidPacMaze';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
}

type Arcade32Game = 'galaga' | 'pitfall' | 'pacman';

export default function KidGamesHub({ isDark = false }: KidGamesHubProps) {
  const [game, setGame] = useState<Arcade32Game>('galaga');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [resetTick, setResetTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef({ left: false, right: false, up: false, down: false, fire: false });

  // 32-Bit Smooth Shaded Arcade Engine (Pure Fun — Zero Quizzes)
  useEffect(() => {
    if (game === 'pacman') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 240;
    canvas.width = W;
    canvas.height = H;

    let rafId = 0;
    let localScore = 0;
    let localLives = 3;
    setScore(0);
    setLives(3);

    // --- GALAGA STATE ---
    let shipX = W / 2;
    let bullets: { x: number; y: number }[] = [];
    let aliens: { x: number; y: number; vx: number; hp: number; hue: number }[] = [];
    let particles: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];
    let fireCooldown = 0;
    const spawnWave = () => {
      aliens = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 6; c++) {
          aliens.push({ x: 55 + c * 48, y: 36 + r * 30, vx: 1.15, hp: 1, hue: 190 + r * 55 });
        }
      }
    };
    spawnWave();

    // --- PITFALL STATE ---
    let runnerY = 178;
    let runnerVy = 0;
    let grounded = true;
    let obstacles: { x: number; type: 'log' | 'croc' | 'gold' }[] = [
      { x: 340, type: 'log' },
      { x: 520, type: 'gold' },
      { x: 680, type: 'croc' },
    ];
    let pitTimer = 0;

    // --- PAC-MAZE STATE ---
    let pacX = 180;
    let pacY = 120;
    let pacDir = { x: 1.8, y: 0 };
    const dots: { x: number; y: number; eaten: boolean }[] = [];
    for (let x = 36; x <= W - 36; x += 36) {
      for (let y = 36; y <= H - 36; y += 36) {
        dots.push({ x, y, eaten: false });
      }
    }
    const ghosts = [
      { x: 48, y: 48, vx: 1.3, vy: 0.9, color: '#ef4444' },
      { x: 312, y: 48, vx: -1.1, vy: 1.2, color: '#ec4899' },
      { x: 312, y: 192, vx: -1.2, vy: -1.0, color: '#38bdf8' },
    ];

    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const inp = inputRef.current;

      if (game === 'galaga') {
        // 32-Bit Deep Space Parallax Gradient
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#040714');
        bg.addColorStop(1, '#111827');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // Smooth Parallax Stars
        for (let i = 0; i < 40; i++) {
          const sx = (i * 73) % W;
          const sy = ((i * 41 + t * (28 + (i % 3) * 20)) % H);
          ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#fef08a';
          ctx.fillRect(sx, sy, 2, 2);
        }

        if (inp.left) shipX = Math.max(22, shipX - 3.6);
        if (inp.right) shipX = Math.min(W - 22, shipX + 3.6);
        if (fireCooldown > 0) fireCooldown--;
        if (inp.fire && fireCooldown <= 0) {
          bullets.push({ x: shipX, y: H - 38 });
          fireCooldown = 10;
          playAppSound('tap', { kidMode: true });
        }

        // Update bullets
        bullets = bullets.filter(b => b.y > -10);
        bullets.forEach(b => {
          b.y -= 6.5;
          ctx.fillStyle = '#38bdf8';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 8;
          ctx.fillRect(b.x - 2, b.y, 4, 12);
          ctx.shadowBlur = 0;
        });

        // Update aliens
        let hitEdge = false;
        aliens.forEach(a => {
          a.x += a.vx;
          if (a.x < 24 || a.x > W - 24) hitEdge = true;
        });
        if (hitEdge) {
          aliens.forEach(a => {
            a.vx *= -1;
            a.y += 10;
          });
        }

        // Bullet collisions
        for (let bi = bullets.length - 1; bi >= 0; bi--) {
          const b = bullets[bi];
          for (let ai = aliens.length - 1; ai >= 0; ai--) {
            const a = aliens[ai];
            if (Math.hypot(b.x - a.x, b.y - a.y) < 16) {
              bullets.splice(bi, 1);
              aliens.splice(ai, 1);
              localScore += 50;
              setScore(localScore);
              playAppSound('score', { kidMode: true });
              for (let p = 0; p < 10; p++) {
                particles.push({
                  x: a.x,
                  y: a.y,
                  vx: (Math.random() - 0.5) * 4,
                  vy: (Math.random() - 0.5) * 4,
                  life: 24,
                  color: `hsl(${a.hue}, 90%, 62%)`,
                });
              }
              break;
            }
          }
        }
        if (aliens.length === 0) {
          playAppSound('cheer', { kidMode: true });
          spawnWave();
        }

        // Draw 32-bit shaded aliens
        aliens.forEach(a => {
          const g = ctx.createRadialGradient(a.x - 4, a.y - 4, 2, a.x, a.y, 14);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.4, `hsl(${a.hue}, 90%, 60%)`);
          g.addColorStop(1, `hsl(${a.hue}, 80%, 30%)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(a.x, a.y, 13, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        });

        // Draw 32-bit Starfighter
        const sg = ctx.createLinearGradient(shipX - 16, H - 36, shipX + 16, H - 14);
        sg.addColorStop(0, '#f8fafc');
        sg.addColorStop(0.5, '#38bdf8');
        sg.addColorStop(1, '#1d4ed8');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(shipX, H - 40);
        ctx.lineTo(shipX + 18, H - 16);
        ctx.lineTo(shipX, H - 22);
        ctx.lineTo(shipX - 18, H - 16);
        ctx.closePath();
        ctx.fill();

        // Particles
        particles = particles.filter(p => p.life > 0);
        particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1;
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, 3, 3);
        });
      } else if (game === 'pitfall') {
        // 32-Bit Jungle Pitfall Runner
        const sky = ctx.createLinearGradient(0, 0, 0, 175);
        sky.addColorStop(0, '#065f46');
        sky.addColorStop(1, '#34d399');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, 175);

        // Parallax Jungle Trees
        for (let i = 0; i < 6; i++) {
          const tx = ((i * 90 - t * 65) % (W + 90) + W + 90) % (W + 90) - 45;
          ctx.fillStyle = '#064e3b';
          ctx.fillRect(tx, 50, 22, 130);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(tx + 11, 52, 34, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ground
        ctx.fillStyle = '#78350f';
        ctx.fillRect(0, 180, W, 60);
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(0, 176, W, 8);

        if ((inp.up || inp.fire) && grounded) {
          runnerVy = -8.6;
          grounded = false;
          playAppSound('tap', { kidMode: true });
        }
        runnerVy += 0.44;
        runnerY += runnerVy;
        if (runnerY >= 176) {
          runnerY = 176;
          runnerVy = 0;
          grounded = true;
        }

        pitTimer++;
        if (pitTimer % 95 === 0) {
          const kinds: ('log' | 'croc' | 'gold')[] = ['log', 'gold', 'croc'];
          obstacles.push({ x: W + 30, type: kinds[Math.floor(Math.random() * kinds.length)] });
        }

        obstacles = obstacles.filter(o => o.x > -40);
        obstacles.forEach(o => {
          o.x -= 3.2;
          if (o.type === 'gold') {
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(o.x, 148, 9, 0, Math.PI * 2);
            ctx.fill();
            if (Math.hypot(o.x - 68, 148 - (runnerY - 16)) < 22) {
              o.x = -100;
              localScore += 100;
              setScore(localScore);
              playAppSound('cheer', { kidMode: true });
            }
          } else if (o.type === 'log') {
            ctx.fillStyle = '#92400e';
            ctx.beginPath();
            ctx.arc(o.x, 168, 12, 0, Math.PI * 2);
            ctx.fill();
            if (Math.hypot(o.x - 68, 168 - (runnerY - 10)) < 18) {
              o.x = -100;
              localLives = Math.max(0, localLives - 1);
              setLives(localLives);
              playAppSound('boing', { kidMode: true });
            }
          } else {
            ctx.fillStyle = '#15803d';
            ctx.fillRect(o.x - 18, 166, 36, 12);
            ctx.fillStyle = '#facc15';
            ctx.fillRect(o.x - 14, 162, 5, 5);
            if (Math.abs(o.x - 68) < 20 && runnerY > 162) {
              o.x = -100;
              localLives = Math.max(0, localLives - 1);
              setLives(localLives);
              playAppSound('boing', { kidMode: true });
            }
          }
        });

        // 32-Bit Explorer Runner
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(58, runnerY - 24, 18, 22);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(67, runnerY - 30, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 32-Bit Neon Pac-Maze
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 4;
        ctx.strokeRect(12, 12, W - 24, H - 24);

        if (inp.left) pacDir = { x: -2.2, y: 0 };
        if (inp.right) pacDir = { x: 2.2, y: 0 };
        if (inp.up) pacDir = { x: 0, y: -2.2 };
        if (inp.down) pacDir = { x: 0, y: 2.2 };

        pacX = Math.max(24, Math.min(W - 24, pacX + pacDir.x));
        pacY = Math.max(24, Math.min(H - 24, pacY + pacDir.y));

        dots.forEach(d => {
          if (!d.eaten && Math.hypot(pacX - d.x, pacY - d.y) < 14) {
            d.eaten = true;
            localScore += 20;
            setScore(localScore);
            playAppSound('tap', { kidMode: true });
          }
          if (!d.eaten) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(d.x, d.y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        });

        ghosts.forEach(g => {
          g.x += g.vx;
          g.y += g.vy;
          if (g.x < 24 || g.x > W - 24) g.vx *= -1;
          if (g.y < 24 || g.y > H - 24) g.vy *= -1;
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x, g.y, 11, Math.PI, 0);
          ctx.lineTo(g.x + 11, g.y + 11);
          ctx.lineTo(g.x - 11, g.y + 11);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(g.x - 4, g.y - 2, 3, 0, Math.PI * 2);
          ctx.arc(g.x + 4, g.y - 2, 3, 0, Math.PI * 2);
          ctx.fill();
        });

        // Chomp Pac
        const mouth = Math.abs(Math.sin(t * 10)) * 0.45;
        const angle = Math.atan2(pacDir.y, pacDir.x);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(pacX, pacY);
        ctx.arc(pacX, pacY, 13, angle + mouth, angle + Math.PI * 2 - mouth);
        ctx.closePath();
        ctx.fill();
      }

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [game, resetTick]);

  const setBtn = (k: keyof typeof inputRef.current, val: boolean) => {
    inputRef.current[k] = val;
  };

  return (
    <div className="space-y-3">
      {/* 32-Bit Arcade Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/85 p-3.5 shadow-sm dark:bg-white/5">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'galaga', label: '🚀 32-Bit Galaga' },
              { id: 'pitfall', label: '🌴 32-Bit Pitfall' },
              { id: 'pacman', label: '🟡 32-Bit Pac-Maze' },
            ] as const
          ).map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playAppSound('tap', { kidMode: true });
                setGame(item.id);
              }}
              className={`rounded-full px-3.5 py-2 text-xs font-extrabold ${
                game === item.id ? 'bg-indigo-700 text-white shadow-sm' : 'border border-current/25'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-white">
            <Trophy size={13} /> {score}
          </span>
          <span className="rounded-full bg-rose-600 px-3 py-1.5 text-white">❤️ {lives}</span>
          <button
            type="button"
            onClick={() => setResetTick(t => t + 1)}
            className="rounded-full border border-current/25 p-1.5"
            aria-label="Restart game"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {game === 'pacman' ? (
        <KidPacMaze isDark={isDark} />
      ) : (
        <>
      {/* 32-Bit Arcade Screen */}
      <div className="overflow-hidden rounded-3xl border-4 border-slate-900 bg-slate-950 shadow-xl">
        <canvas ref={canvasRef} className="block aspect-[3/2] w-full" />
      </div>

      {/* Responsive Touch Gamepad */}
      <div className="flex items-center justify-between gap-3 rounded-3xl border border-current/15 bg-slate-900 p-4 text-white select-none">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            onPointerDown={() => setBtn('up', true)}
            onPointerUp={() => setBtn('up', false)}
            onPointerLeave={() => setBtn('up', false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-lg font-black active:bg-amber-400 active:text-slate-950"
          >
            ▲
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => setBtn('left', true)}
            onPointerUp={() => setBtn('left', false)}
            onPointerLeave={() => setBtn('left', false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-lg font-black active:bg-amber-400 active:text-slate-950"
          >
            ◀
          </button>
          <button
            type="button"
            onPointerDown={() => setBtn('down', true)}
            onPointerUp={() => setBtn('down', false)}
            onPointerLeave={() => setBtn('down', false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-lg font-black active:bg-amber-400 active:text-slate-950"
          >
            ▼
          </button>
          <button
            type="button"
            onPointerDown={() => setBtn('right', true)}
            onPointerUp={() => setBtn('right', false)}
            onPointerLeave={() => setBtn('right', false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-lg font-black active:bg-amber-400 active:text-slate-950"
          >
            ▶
          </button>
        </div>

        <button
          type="button"
          onPointerDown={() => setBtn('fire', true)}
          onPointerUp={() => setBtn('fire', false)}
          onPointerLeave={() => setBtn('fire', false)}
          className="flex h-20 w-24 items-center justify-center rounded-full bg-rose-600 font-display text-sm font-black text-white shadow-lg active:scale-95"
        >
          {game === 'pitfall' ? 'JUMP' : game === 'galaga' ? 'FIRE' : 'BOOST'}
        </button>
      </div>
        </>
      )}
    </div>
  );
}
