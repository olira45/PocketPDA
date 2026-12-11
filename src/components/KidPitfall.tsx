import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Trophy } from 'lucide-react';

export interface KidPitfallProps {
  isDark?: boolean;
}

const W = 380;
const H = 300;
const GROUND_Y = 206;
const CAVE_Y = 278;

interface Hazard {
  id: number;
  kind: 'log' | 'croc' | 'scorpion' | 'gold' | 'diamond';
  x: number;
  y: number;
  vx: number;
  collected?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

let pitfallAudioCtx: AudioContext | null = null;
function getPitfallAudio(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!pitfallAudioCtx) pitfallAudioCtx = new Ctx();
    if (pitfallAudioCtx.state === 'suspended') pitfallAudioCtx.resume().catch(() => {});
    return pitfallAudioCtx;
  } catch {
    return null;
  }
}

function playPitfallEarcon(type: 'jump' | 'vine' | 'treasure' | 'hurt') {
  const ctx = getPitfallAudio();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (type === 'jump') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
    return;
  }

  if (type === 'vine') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
    return;
  }

  if (type === 'treasure') {
    [587.33, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.0001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.2);
    });
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(80, now + 0.32);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.085, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}

interface ScreenLayout {
  hasPit: boolean;
  hasVine: boolean;
  hasLadder: boolean;
  hazards: Hazard[];
}

function buildScreen(screenIdx: number): ScreenLayout {
  const hasPit = screenIdx % 2 === 1;
  const hasVine = hasPit;
  const hasLadder = screenIdx % 2 === 0;
  const hazards: Hazard[] = [];

  if (!hasPit) {
    hazards.push({ id: 1, kind: 'log', x: 340, y: GROUND_Y - 8, vx: -1.75 - Math.min(1.2, screenIdx * 0.08) });
  }
  if (screenIdx % 3 === 0) {
    hazards.push({ id: 2, kind: 'diamond', x: 270, y: GROUND_Y - 14, vx: 0 });
  } else {
    hazards.push({ id: 2, kind: 'gold', x: hasPit ? 310 : 250, y: GROUND_Y - 12, vx: 0 });
  }
  if (hasLadder) {
    hazards.push({ id: 3, kind: 'scorpion', x: 260, y: CAVE_Y - 8, vx: -1.2 });
    hazards.push({ id: 4, kind: 'gold', x: 325, y: CAVE_Y - 12, vx: 0 });
  }
  return { hasPit, hasVine, hasLadder, hazards };
}

export default function KidPitfall({ isDark = false }: KidPitfallProps) {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [screenNum, setScreenNum] = useState(1);
  const [status, setStatus] = useState<'playing' | 'gameover'>('playing');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef({ left: false, right: false, up: false, down: false, jump: false });

  const stateRef = useRef({
    px: 48,
    py: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    onVine: false,
    onLadder: false,
    invuln: 0,
    tick: 0,
    shake: 0,
    score: 0,
    lives: 3,
    screenIdx: 1,
    layout: buildScreen(1),
    status: 'playing' as 'playing' | 'gameover',
    particles: [] as Particle[],
    popups: [] as FloatingText[],
  });

  const triggerJump = useCallback(() => {
    const s = stateRef.current;
    if (s.status !== 'playing') return;
    if (s.onVine) {
      s.onVine = false;
      const vineAngle = Math.sin(s.tick * 0.045) * 0.72;
      s.vx = Math.cos(vineAngle) * 3.8 * (Math.cos(s.tick * 0.045) >= 0 ? 1 : -1);
      s.vy = -5.6;
      s.grounded = false;
      playPitfallEarcon('jump');
    } else if (s.grounded || s.onLadder) {
      s.onLadder = false;
      s.grounded = false;
      s.vy = -6.8;
      playPitfallEarcon('jump');
      for (let i = 0; i < 6; i++) {
        s.particles.push({
          x: s.px,
          y: s.py,
          vx: (Math.random() - 0.5) * 2.4,
          vy: -Math.random() * 1.5,
          life: 16,
          color: '#d97706',
        });
      }
    }
  }, []);

  const resetGame = useCallback(() => {
    stateRef.current = {
      px: 48,
      py: GROUND_Y,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      onVine: false,
      onLadder: false,
      invuln: 30,
      tick: 0,
      shake: 0,
      score: 0,
      lives: 3,
      screenIdx: 1,
      layout: buildScreen(1),
      status: 'playing',
      particles: [],
      popups: [],
    };
    setScore(0);
    setLives(3);
    setScreenNum(1);
    setStatus('playing');
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') inputRef.current.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') inputRef.current.down = true;
      if (e.key === ' ') {
        e.preventDefault();
        triggerJump();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') inputRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') inputRef.current.down = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [triggerJump]);

  useEffect(() => {
    let rafId = 0;

    const hurtPlayer = () => {
      const s = stateRef.current;
      if (s.invuln > 0) return;
      playPitfallEarcon('hurt');
      s.shake = 10;
      s.lives -= 1;
      s.invuln = 80;
      s.onVine = false;
      s.onLadder = false;
      s.px = 42;
      s.py = GROUND_Y;
      s.vx = 0;
      s.vy = 0;
      s.grounded = true;
      setLives(s.lives);
      if (s.lives <= 0) {
        s.status = 'gameover';
        setStatus('gameover');
      }
    };

    const step = () => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          s.tick++;

          const vinePivotX = W / 2;
          const vinePivotY = 44;
          const vineLen = 112;
          const vineAngle = Math.sin(s.tick * 0.045) * 0.72;
          const vineTipX = vinePivotX + Math.sin(vineAngle) * vineLen;
          const vineTipY = vinePivotY + Math.cos(vineAngle) * vineLen;

          if (s.status === 'playing') {
            if (s.invuln > 0) s.invuln--;

            const ladderX = 115;
            const nearLadder = s.layout.hasLadder && Math.abs(s.px - ladderX) < 16;

            if (s.onVine) {
              s.px = vineTipX;
              s.py = vineTipY + 14;
              s.vx = 0;
              s.vy = 0;
            } else if (s.onLadder) {
              s.vx = 0;
              s.vy = 0;
              if (inputRef.current.up) s.py = Math.max(GROUND_Y, s.py - 2.2);
              if (inputRef.current.down) s.py = Math.min(CAVE_Y, s.py + 2.2);
              if (inputRef.current.left) {
                s.px -= 2.2;
                s.facing = -1;
              }
              if (inputRef.current.right) {
                s.px += 2.2;
                s.facing = 1;
              }
              if (!nearLadder || (s.py <= GROUND_Y && !inputRef.current.down)) {
                s.onLadder = false;
                if (s.py <= GROUND_Y + 2) {
                  s.py = GROUND_Y;
                  s.grounded = true;
                }
              }
            } else {
              // Horizontal movement
              if (inputRef.current.left) {
                s.vx = -2.6;
                s.facing = -1;
              } else if (inputRef.current.right) {
                s.vx = 2.6;
                s.facing = 1;
              } else {
                s.vx *= 0.78;
              }

              // Grab Ladder
              if (nearLadder && (inputRef.current.down || inputRef.current.up) && s.py >= GROUND_Y - 4) {
                s.onLadder = true;
                s.px = ladderX;
                s.grounded = false;
              }

              // Gravity
              s.vy += 0.34;
              s.px += s.vx;
              s.py += s.vy;

              // Grab Swinging Vine mid-air
              if (s.layout.hasVine && !s.grounded && s.vy > -2 && Math.hypot(s.px - vineTipX, s.py - 12 - vineTipY) < 22) {
                s.onVine = true;
                playPitfallEarcon('vine');
              }

              // Ground & Pit Collision
              const inPitGap = s.layout.hasPit && s.px > 132 && s.px < 248 && s.py < GROUND_Y + 18;
              if (!inPitGap && s.py >= GROUND_Y && s.py <= GROUND_Y + 14 && s.vy >= 0) {
                s.py = GROUND_Y;
                s.vy = 0;
                s.grounded = true;
              } else if (s.py >= CAVE_Y) {
                if (s.layout.hasPit && s.px > 132 && s.px < 248) {
                  // Fell into crocodile tar pit!
                  hurtPlayer();
                } else {
                  s.py = CAVE_Y;
                  s.vy = 0;
                  s.grounded = true;
                }
              }
            }

            // Advance to Next Jungle Screen on Right Edge
            if (s.px > W - 12) {
              s.screenIdx += 1;
              s.px = 22;
              s.onVine = false;
              s.onLadder = false;
              s.layout = buildScreen(s.screenIdx);
              setScreenNum(s.screenIdx);
              s.score += 100;
              setScore(s.score);
              s.popups.push({ x: 60, y: GROUND_Y - 30, text: `SCREEN ${s.screenIdx} +100`, life: 45, color: '#fde047' });
            } else if (s.px < 12) {
              s.px = 12;
            }

            // Update Hazards & Treasures
            for (const h of s.layout.hazards) {
              if (h.collected) continue;
              if (h.kind === 'log') {
                h.x += h.vx;
                if (h.x < 18) h.x = W - 18;
              } else if (h.kind === 'scorpion') {
                h.x += h.vx;
                if (h.x < 145 || h.x > W - 24) h.vx *= -1;
              }

              const dist = Math.hypot(s.px - h.x, s.py - 10 - h.y);
              if (dist < 17) {
                if (h.kind === 'gold' || h.kind === 'diamond') {
                  h.collected = true;
                  const pts = h.kind === 'diamond' ? 500 : 250;
                  s.score += pts;
                  setScore(s.score);
                  playPitfallEarcon('treasure');
                  s.popups.push({
                    x: h.x,
                    y: h.y - 10,
                    text: `+${pts}`,
                    life: 40,
                    color: h.kind === 'diamond' ? '#38bdf8' : '#facc15',
                  });
                } else {
                  hurtPlayer();
                }
              }
            }
          }

          // --- RENDER FRAME ---
          ctx.save();
          if (s.shake > 0) {
            ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
            s.shake *= 0.84;
            if (s.shake < 0.4) s.shake = 0;
          }

          // Sunset Jungle Sky
          const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
          sky.addColorStop(0, '#0f291e');
          sky.addColorStop(1, '#1e4632');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, W, GROUND_Y);

          // Jungle Trees & Canopy
          ctx.fillStyle = '#0a1c14';
          for (let tx = 28; tx < W; tx += 84) {
            ctx.fillRect(tx - 7, 36, 14, GROUND_Y - 36);
          }
          ctx.fillStyle = '#14532d';
          ctx.fillRect(0, 0, W, 38);
          ctx.fillStyle = '#166534';
          for (let lx = 0; lx < W; lx += 32) {
            ctx.beginPath();
            ctx.arc(lx + 16, 36, 18, 0, Math.PI);
            ctx.fill();
          }

          // Underground Cavern
          ctx.fillStyle = '#1c120c';
          ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

          // Grass & Soil Floor (with Pit Gap if active)
          ctx.fillStyle = '#15803d';
          if (s.layout.hasPit) {
            ctx.fillRect(0, GROUND_Y, 132, 8);
            ctx.fillRect(248, GROUND_Y, W - 248, 8);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(0, GROUND_Y + 8, 132, 12);
            ctx.fillRect(248, GROUND_Y + 8, W - 248, 12);

            // Crocodile Tar Pit
            ctx.fillStyle = '#090d16';
            ctx.fillRect(132, GROUND_Y + 6, 116, H - GROUND_Y - 6);
            // Animated Crocodiles
            const jawOpen = Math.sin(s.tick * 0.1) > 0;
            for (const cx of [165, 215]) {
              ctx.fillStyle = '#16a34a';
              ctx.beginPath();
              ctx.ellipse(cx, GROUND_Y + 18, 14, 5, 0, 0, Math.PI * 2);
              ctx.fill();
              if (jawOpen) {
                ctx.fillStyle = '#f8fafc';
                ctx.fillRect(cx + 6, GROUND_Y + 11, 6, 4);
              }
            }
          } else {
            ctx.fillRect(0, GROUND_Y, W, 8);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(0, GROUND_Y + 8, W, 12);
          }

          // Cave Bottom Floor
          ctx.fillStyle = '#451a03';
          ctx.fillRect(0, CAVE_Y, W, H - CAVE_Y);

          // Ladder
          if (s.layout.hasLadder) {
            const lx = 115;
            ctx.strokeStyle = '#d97706';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(lx - 7, GROUND_Y);
            ctx.lineTo(lx - 7, CAVE_Y);
            ctx.moveTo(lx + 7, GROUND_Y);
            ctx.lineTo(lx + 7, CAVE_Y);
            for (let ry = GROUND_Y + 8; ry < CAVE_Y; ry += 10) {
              ctx.moveTo(lx - 7, ry);
              ctx.lineTo(lx + 7, ry);
            }
            ctx.stroke();
          }

          // Swinging Vine
          if (s.layout.hasVine) {
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(vinePivotX, vinePivotY);
            ctx.lineTo(vineTipX, vineTipY);
            ctx.stroke();
            ctx.fillStyle = '#bbf7d0';
            ctx.beginPath();
            ctx.arc(vineTipX, vineTipY, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Hazards & Treasures
          for (const h of s.layout.hazards) {
            if (h.collected) continue;
            if (h.kind === 'log') {
              ctx.fillStyle = '#92400e';
              ctx.beginPath();
              ctx.arc(h.x, h.y, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fde68a';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(h.x, h.y, 4, s.tick * 0.15, s.tick * 0.15 + Math.PI);
              ctx.stroke();
            } else if (h.kind === 'gold') {
              ctx.fillStyle = '#facc15';
              ctx.shadowColor = '#fde047';
              ctx.shadowBlur = 7;
              ctx.fillRect(h.x - 8, h.y - 4, 16, 9);
              ctx.shadowBlur = 0;
            } else if (h.kind === 'diamond') {
              ctx.fillStyle = '#38bdf8';
              ctx.shadowColor = '#7dd3fc';
              ctx.shadowBlur = 8;
              ctx.beginPath();
              ctx.moveTo(h.x, h.y - 8);
              ctx.lineTo(h.x + 8, h.y);
              ctx.lineTo(h.x, h.y + 8);
              ctx.lineTo(h.x - 8, h.y);
              ctx.closePath();
              ctx.fill();
              ctx.shadowBlur = 0;
            } else if (h.kind === 'scorpion') {
              ctx.fillStyle = '#f87171';
              ctx.beginPath();
              ctx.ellipse(h.x, h.y + 2, 8, 4, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fca5a5';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(h.x + 6, h.y);
              ctx.lineTo(h.x + 10, h.y - 7);
              ctx.stroke();
            }
          }

          // Explorer Sprite
          if (s.status === 'playing' && (s.invuln <= 0 || Math.floor(s.tick / 4) % 2 === 0)) {
            const stride = s.grounded && Math.abs(s.vx) > 0.3 ? Math.sin(s.tick * 0.35) * 4 : 0;
            // Legs
            ctx.strokeStyle = '#1e3a8a';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(s.px, s.py - 10);
            ctx.lineTo(s.px - 4 + stride, s.py);
            ctx.moveTo(s.px, s.py - 10);
            ctx.lineTo(s.px + 4 - stride, s.py);
            ctx.stroke();

            // Torso
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(s.px - 4.5, s.py - 20, 9, 11);

            // Head & Explorer Hat
            ctx.fillStyle = '#fed7aa';
            ctx.beginPath();
            ctx.arc(s.px, s.py - 24, 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#d97706';
            ctx.fillRect(s.px - 7, s.py - 28, 14, 2.5);
            ctx.fillRect(s.px - 4, s.py - 31, 8, 3);
          }

          // Dust Particles
          s.particles = s.particles.filter(p => p.life > 0);
          for (const p of s.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.life--;
            ctx.globalAlpha = Math.min(1, p.life / 12);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, 2.5, 2.5);
            ctx.globalAlpha = 1;
          }

          // Floating Score Popups
          s.popups = s.popups.filter(p => p.life > 0);
          ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          for (const p of s.popups) {
            p.y -= 0.5;
            p.life--;
            ctx.globalAlpha = Math.min(1, p.life / 16);
            ctx.fillStyle = p.color;
            ctx.fillText(p.text, p.x, p.y);
            ctx.globalAlpha = 1;
          }

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-3">
      {/* Arcade HUD */}
      <div className={`flex items-center justify-between rounded-2xl border px-3 py-2 text-xs font-bold ${
        isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-slate-950 text-amber-200'
      }`}>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Trophy size={14} /> {score}
          </span>
          <span className="text-emerald-300">Jungle {screenNum}</span>
        </div>
        <div className="flex items-center gap-2">
          <span aria-label="Lives">{'🧭'.repeat(Math.max(0, lives))}</span>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* 32-Bit Jungle Canvas */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-500/40 bg-[#0f291e] shadow-xl">
        <canvas ref={canvasRef} width={W} height={H} className="mx-auto block w-full max-w-[460px] touch-none" />

        {status === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
            <div className="font-display text-xl font-black text-amber-400">EXPEDITION OVER</div>
            <div className="mt-1 text-xs font-bold text-slate-200">
              Final Score: {score} · Jungle Screen {screenNum}
            </div>
            <button
              type="button"
              onClick={resetGame}
              className="mt-3 rounded-full bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow-lg"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* Tactile Jungle Controls */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white select-none">
        <div className="grid grid-cols-3 gap-1">
          <div />
          <button
            type="button"
            onPointerDown={() => (inputRef.current.up = true)}
            onPointerUp={() => (inputRef.current.up = false)}
            onPointerLeave={() => (inputRef.current.up = false)}
            className="flex h-10 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-emerald-400 active:text-slate-950"
            aria-label="Climb Up"
          >
            <ArrowUp size={18} />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (inputRef.current.left = true)}
            onPointerUp={() => (inputRef.current.left = false)}
            onPointerLeave={() => (inputRef.current.left = false)}
            className="flex h-10 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-emerald-400 active:text-slate-950"
            aria-label="Run Left"
          >
            <ArrowLeft size={18} />
          </button>
          <button
            type="button"
            onPointerDown={() => (inputRef.current.down = true)}
            onPointerUp={() => (inputRef.current.down = false)}
            onPointerLeave={() => (inputRef.current.down = false)}
            className="flex h-10 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-emerald-400 active:text-slate-950"
            aria-label="Climb Down"
          >
            <ArrowDown size={18} />
          </button>
          <button
            type="button"
            onPointerDown={() => (inputRef.current.right = true)}
            onPointerUp={() => (inputRef.current.right = false)}
            onPointerLeave={() => (inputRef.current.right = false)}
            className="flex h-10 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-emerald-400 active:text-slate-950"
            aria-label="Run Right"
          >
            <ArrowRight size={18} />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={triggerJump}
          className="flex h-16 w-24 items-center justify-center rounded-full bg-amber-500 font-display text-sm font-black text-slate-950 shadow-lg active:scale-95"
        >
          JUMP
        </button>
      </div>
    </div>
  );
}
