/**
 * ============================================================================
 * 64-BIT ATARI CAR ARCADE CANVAS — MARK VI ("COLOSSAL" v6.1.0)
 * Target: src/components/CarArcadeCanvas.tsx
 * - FixedTimestepLoop (1000/60ms, 100ms clamp) -> identical 60/90/120Hz speed
 * - DisplayEngine DPR scaling (1080p/720p/480p) + FPS hysteresis cap
 * - 6 Playable Rotary Classics: River Raid, Breakout, Pong, Space Invaders, Enduro, Pitfall!
 * - Strict rAF & canvas memory teardown (canvas.width = 0) on unmount/Park-Lock
 * - High scores strictly isolated to CAR_DESK
 * ============================================================================
 */
import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { FixedTimestepLoop } from '../lib/perf-monitor';

export type CarArcadeGameId = 'river_raid' | 'breakout' | 'pong' | 'space_invaders' | 'enduro' | 'pitfall';

export interface CarArcadeGameMeta {
  readonly id: CarArcadeGameId;
  readonly title: string;
  readonly subtitle: string;
}

export const CAR_ARCADE_GAMES: readonly CarArcadeGameMeta[] = [
  { id: 'river_raid', title: 'River Raid', subtitle: 'Rotary Steer · Push Fire · Refuel on Fuel Depots' },
  { id: 'breakout', title: 'Breakout', subtitle: 'Rotary Paddle · Push Launch · Clear the Brick Wall' },
  { id: 'pong', title: 'Pong', subtitle: 'Rotary Paddle · First to 7 vs. CPU' },
  { id: 'space_invaders', title: 'Space Invaders', subtitle: 'Rotary Cannon · Push Fire · Defend the Line' },
  { id: 'enduro', title: 'Enduro Q5', subtitle: 'Rotary Weave · Push Turbo · Pass Traffic' },
  { id: 'pitfall', title: 'Pitfall!', subtitle: 'Rotary Run · Push Jump · Dodge Logs & Crocs · Grab Vines' },
];

export interface CarArcadeHandle {
  steerDelta(delta: -1 | 1): void;
  fireAction(): void;
  resetGame(): void;
}

export interface CarArcadeCanvasProps {
  readonly gameId: CarArcadeGameId;
  readonly difficultyB: boolean;
  readonly dprCap: number;
  readonly onScoreChange: (score: number, highScore: number) => void;
}

const SCORE_STORAGE_KEY = 'pocket_pda_car_desk_arcade_highscores_v1';

export function loadCarArcadeHighScores(): Record<string, number> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SCORE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function persistCarArcadeHighScore(gameId: CarArcadeGameId, score: number): number {
  const map = loadCarArcadeHighScores();
  const prev = typeof map[gameId] === 'number' ? map[gameId] : 0;
  const best = Math.max(prev, score);
  if (best > prev && typeof localStorage !== 'undefined') {
    map[gameId] = best;
    try {
      localStorage.setItem(SCORE_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage errors
    }
  }
  return best;
}

const W = 640;
const H = 360;

export const CarArcadeCanvas = React.forwardRef<CarArcadeHandle, CarArcadeCanvasProps>(
  ({ gameId, difficultyB, dprCap, onScoreChange }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const scoreCbRef = useRef(onScoreChange);
    scoreCbRef.current = onScoreChange;

    // Mutable simulation state kept in ref so 60Hz FixedTimestepLoop never triggers React renders
    const simRef = useRef({
      gameId,
      difficultyB,
      playerX: W / 2,
      playerY: H - 58,
      playerVx: 0,
      playerVy: 0,
      onGround: true,
      onVine: false,
      vineHoldTicks: 0,
      score: 0,
      highScore: loadCarArcadeHighScores()[gameId] ?? 0,
      lives: 3,
      fuel: 100,
      tick: 0,
      gameOver: false,
      turbo: false,
      bullets: [] as { x: number; y: number; vy: number }[],
      enemies: [] as { x: number; y: number; w: number; h: number; vx: number; kind: 'heli' | 'ship' | 'fuel' | 'car' | 'alien'; alive: boolean }[],
      particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
      ball: { x: W / 2, y: H - 64, vx: 3.4, vy: -3.6, stuck: false },
      aiX: W / 2,
      aiScore: 0,
      bricks: [] as { x: number; y: number; w: number; h: number; color: string; alive: boolean }[],
      alienDir: 1,
    });

    const spawnParticles = (x: number, y: number, color: string, count = 10) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 1.2 + Math.random() * 2.8;
        s.particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 22, color });
      }
    };

    const emitScore = (nextScore: number) => {
      const s = simRef.current;
      s.score = nextScore;
      const best = persistCarArcadeHighScore(s.gameId, nextScore);
      s.highScore = best;
      scoreCbRef.current(s.score, best);
    };

    const resetSim = (targetGame: CarArcadeGameId, hard: boolean) => {
      const s = simRef.current;
      s.gameId = targetGame;
      s.difficultyB = hard;
      s.playerX = targetGame === 'pitfall' ? 140 : W / 2;
      s.playerY = H - 58;
      s.playerVx = 0;
      s.playerVy = 0;
      s.onGround = true;
      s.onVine = false;
      s.vineHoldTicks = 0;
      s.score = 0;
      s.highScore = loadCarArcadeHighScores()[targetGame] ?? 0;
      s.lives = 3;
      s.fuel = 100;
      s.tick = 0;
      s.gameOver = false;
      s.turbo = false;
      s.bullets = [];
      s.enemies = [];
      s.particles = [];
      s.aiX = W / 2;
      s.aiScore = 0;
      s.alienDir = 1;

      const spd = hard ? 4.4 : 3.4;
      s.ball = { x: W / 2, y: H - 70, vx: spd, vy: -spd, stuck: targetGame === 'breakout' };

      s.bricks = [];
      if (targetGame === 'breakout') {
        const colors = ['#e0a23b', '#8fd0b0', '#5fa8d3', '#d97757', '#a3c9a8'];
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 10; col++) {
            s.bricks.push({
              x: 34 + col * 58,
              y: 44 + row * 22,
              w: 50,
              h: 14,
              color: colors[row % colors.length] ?? '#e0a23b',
              alive: true,
            });
          }
        }
      } else if (targetGame === 'space_invaders') {
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 9; col++) {
            s.enemies.push({
              x: 90 + col * 52,
              y: 48 + row * 32,
              w: 28,
              h: 18,
              vx: hard ? 1.4 : 0.9,
              kind: 'alien',
              alive: true,
            });
          }
        }
      }

      scoreCbRef.current(0, s.highScore);
    };

    useImperativeHandle(
      ref,
      () => ({
        steerDelta(delta: -1 | 1) {
          const s = simRef.current;
          if (s.gameOver) return;
          s.playerVx = delta * (s.difficultyB ? 11 : 9.5);
          s.playerX = Math.max(46, Math.min(W - 46, s.playerX + delta * 24));
        },
        fireAction() {
          const s = simRef.current;
          if (s.gameOver) {
            resetSim(s.gameId, s.difficultyB);
            return;
          }
          if (s.gameId === 'breakout' && s.ball.stuck) {
            s.ball.stuck = false;
            return;
          }
          if (s.gameId === 'enduro') {
            s.turbo = !s.turbo;
            return;
          }
          if (s.gameId === 'pitfall') {
            if (s.onVine) {
              s.onVine = false;
              s.playerVy = -8.6;
            } else if (s.onGround) {
              s.playerVy = -9.8;
              s.onGround = false;
            }
            return;
          }
          if (s.gameId === 'river_raid' || s.gameId === 'space_invaders') {
            if (s.bullets.length < 4) {
              s.bullets.push({ x: s.playerX, y: H - 46, vy: -8.5 });
            }
          }
        },
        resetGame() {
          resetSim(simRef.current.gameId, simRef.current.difficultyB);
        },
      }),
      [],
    );

    useEffect(() => {
      resetSim(gameId, difficultyB);
    }, [gameId, difficultyB]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.max(1, Math.min(dprCap, 2));
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const updateStep = () => {
        const s = simRef.current;
        if (s.gameOver) return;
        s.tick += 1;

        // Smooth rotary inertia damping
        s.playerX = Math.max(46, Math.min(W - 46, s.playerX + s.playerVx * 0.35));
        s.playerVx *= 0.72;

        // Update particles
        for (let i = s.particles.length - 1; i >= 0; i--) {
          const p = s.particles[i];
          if (!p) continue;
          p.x += p.vx;
          p.y += p.vy;
          p.life -= 1;
          if (p.life <= 0) s.particles.splice(i, 1);
        }

        const hardMul = s.difficultyB ? 1.35 : 1.0;

        if (s.gameId === 'river_raid') {
          s.fuel = Math.max(0, s.fuel - 0.045 * hardMul);
          if (s.fuel <= 0) {
            s.gameOver = true;
            return;
          }
          if (s.tick % Math.round(42 / hardMul) === 0) {
            const roll = Math.random();
            const kind = roll < 0.24 ? 'fuel' : roll < 0.62 ? 'heli' : 'ship';
            s.enemies.push({
              x: 130 + Math.random() * (W - 260),
              y: -24,
              w: kind === 'fuel' ? 28 : 34,
              h: kind === 'fuel' ? 38 : 20,
              vx: kind === 'heli' ? (Math.random() < 0.5 ? -1.4 : 1.4) * hardMul : 0,
              kind,
              alive: true,
            });
          }

          // Bullets
          for (let i = s.bullets.length - 1; i >= 0; i--) {
            const b = s.bullets[i];
            if (!b) continue;
            b.y += b.vy;
            if (b.y < -10) s.bullets.splice(i, 1);
          }

          // Enemies & Fuel Depots
          for (let i = s.enemies.length - 1; i >= 0; i--) {
            const e = s.enemies[i];
            if (!e) continue;
            e.y += 2.6 * hardMul;
            e.x += e.vx;
            if (e.x < 120 || e.x > W - 120) e.vx *= -1;

            // Player hit or refuel
            if (Math.abs(e.x - s.playerX) < 24 && Math.abs(e.y - (H - 38)) < 24) {
              if (e.kind === 'fuel') {
                s.fuel = Math.min(100, s.fuel + 35);
                emitScore(s.score + 50);
                spawnParticles(e.x, e.y, '#8fd0b0', 8);
                s.enemies.splice(i, 1);
                continue;
              } else {
                spawnParticles(s.playerX, H - 38, '#e0a23b', 16);
                s.enemies.splice(i, 1);
                s.lives -= 1;
                if (s.lives <= 0) s.gameOver = true;
                continue;
              }
            }

            // Bullet hit
            for (let j = s.bullets.length - 1; j >= 0; j--) {
              const b = s.bullets[j];
              if (!b) continue;
              if (Math.abs(b.x - e.x) < e.w * 0.6 && Math.abs(b.y - e.y) < e.h * 0.7) {
                s.bullets.splice(j, 1);
                s.enemies.splice(i, 1);
                spawnParticles(e.x, e.y, '#e0a23b', 12);
                emitScore(s.score + (e.kind === 'heli' ? 120 : 80));
                break;
              }
            }
            if (e.y > H + 40) s.enemies.splice(i, 1);
          }
          if (s.tick % 30 === 0) emitScore(s.score + 5);
        } else if (s.gameId === 'breakout') {
          if (s.ball.stuck) {
            s.ball.x = s.playerX;
            s.ball.y = H - 46;
            return;
          }
          s.ball.x += s.ball.vx;
          s.ball.y += s.ball.vy;
          if (s.ball.x < 12 || s.ball.x > W - 12) s.ball.vx *= -1;
          if (s.ball.y < 12) s.ball.vy *= -1;

          // Paddle bounce
          if (s.ball.vy > 0 && s.ball.y >= H - 40 && s.ball.y <= H - 24 && Math.abs(s.ball.x - s.playerX) < 52) {
            const offset = (s.ball.x - s.playerX) / 52;
            s.ball.vx = offset * 5.6 * hardMul;
            s.ball.vy = -Math.abs(s.ball.vy);
            spawnParticles(s.ball.x, H - 38, '#8fd0b0', 5);
          }

          // Brick hits
          let remaining = 0;
          for (const br of s.bricks) {
            if (!br.alive) continue;
            remaining += 1;
            if (
              s.ball.x >= br.x &&
              s.ball.x <= br.x + br.w &&
              s.ball.y >= br.y &&
              s.ball.y <= br.y + br.h
            ) {
              br.alive = false;
              s.ball.vy *= -1;
              spawnParticles(br.x + br.w / 2, br.y + br.h / 2, br.color, 8);
              emitScore(s.score + 100);
              break;
            }
          }
          if (remaining === 0) {
            resetSim('breakout', s.difficultyB);
          }
          if (s.ball.y > H + 10) {
            s.lives -= 1;
            if (s.lives <= 0) s.gameOver = true;
            else s.ball = { x: s.playerX, y: H - 48, vx: 3.4 * hardMul, vy: -3.6 * hardMul, stuck: true };
          }
        } else if (s.gameId === 'pong') {
          s.ball.x += s.ball.vx;
          s.ball.y += s.ball.vy;
          if (s.ball.x < 14 || s.ball.x > W - 14) s.ball.vx *= -1;

          // CPU opponent top paddle
          const aiSpeed = s.difficultyB ? 4.4 : 3.2;
          if (s.aiX < s.ball.x - 8) s.aiX += aiSpeed;
          else if (s.aiX > s.ball.x + 8) s.aiX -= aiSpeed;
          s.aiX = Math.max(54, Math.min(W - 54, s.aiX));

          if (s.ball.vy < 0 && s.ball.y <= 38 && s.ball.y >= 22 && Math.abs(s.ball.x - s.aiX) < 52) {
            s.ball.vy = Math.abs(s.ball.vy) * 1.03;
            s.ball.vx = ((s.ball.x - s.aiX) / 52) * 5.2;
          }
          if (s.ball.vy > 0 && s.ball.y >= H - 40 && s.ball.y <= H - 24 && Math.abs(s.ball.x - s.playerX) < 54) {
            s.ball.vy = -Math.abs(s.ball.vy) * 1.03;
            s.ball.vx = ((s.ball.x - s.playerX) / 54) * 5.4;
            emitScore(s.score + 25);
          }
          if (s.ball.y < -8) {
            emitScore(s.score + 150);
            s.ball = { x: W / 2, y: H / 2, vx: 3.5 * (Math.random() < 0.5 ? -1 : 1), vy: 3.6, stuck: false };
          } else if (s.ball.y > H + 8) {
            s.aiScore += 1;
            if (s.aiScore >= 7) s.gameOver = true;
            else s.ball = { x: W / 2, y: H / 2, vx: 3.5 * (Math.random() < 0.5 ? -1 : 1), vy: -3.6, stuck: false };
          }
        } else if (s.gameId === 'space_invaders') {
          let hitEdge = false;
          let aliveCount = 0;
          for (const e of s.enemies) {
            if (!e.alive) continue;
            aliveCount += 1;
            e.x += s.alienDir * (s.difficultyB ? 1.5 : 0.95);
            if (e.x < 36 || e.x > W - 36) hitEdge = true;
            if (e.y > H - 62) s.gameOver = true;
          }
          if (hitEdge) {
            s.alienDir *= -1;
            for (const e of s.enemies) {
              if (e.alive) e.y += 16;
            }
          }
          if (aliveCount === 0) {
            resetSim('space_invaders', s.difficultyB);
            return;
          }
          for (let i = s.bullets.length - 1; i >= 0; i--) {
            const b = s.bullets[i];
            if (!b) continue;
            b.y += b.vy;
            if (b.y < -10) {
              s.bullets.splice(i, 1);
              continue;
            }
            for (const e of s.enemies) {
              if (!e.alive) continue;
              if (Math.abs(b.x - e.x) < 18 && Math.abs(b.y - e.y) < 14) {
                e.alive = false;
                s.bullets.splice(i, 1);
                spawnParticles(e.x, e.y, '#8fd0b0', 10);
                emitScore(s.score + 100);
                break;
              }
            }
          }
        } else if (s.gameId === 'enduro') {
          const roadSpeed = (s.turbo ? 5.6 : 3.4) * hardMul;
          if (s.tick % Math.round(34 / hardMul) === 0) {
            s.enemies.push({
              x: 150 + Math.random() * (W - 300),
              y: -30,
              w: 32,
              h: 46,
              vx: 0,
              kind: 'car',
              alive: true,
            });
          }
          for (let i = s.enemies.length - 1; i >= 0; i--) {
            const e = s.enemies[i];
            if (!e) continue;
            e.y += roadSpeed;
            if (Math.abs(e.x - s.playerX) < 28 && Math.abs(e.y - (H - 50)) < 38) {
              spawnParticles(s.playerX, H - 50, '#e0a23b', 16);
              s.enemies.splice(i, 1);
              s.lives -= 1;
              if (s.lives <= 0) s.gameOver = true;
              continue;
            }
            if (e.y > H + 40) {
              s.enemies.splice(i, 1);
              emitScore(s.score + (s.turbo ? 60 : 35));
            }
          }
        } else if (s.gameId === 'pitfall') {
          const groundY = H - 58;
          const scrollSpd = 3.2 * hardMul;
          const vineX = W / 2 + Math.sin(s.tick * 0.045) * 95;
          const vineTipY = 152;

          if (s.onVine) {
            s.playerX = vineX;
            s.playerY = vineTipY + 8;
            s.vineHoldTicks += 1;
            if (s.vineHoldTicks > 75) {
              s.onVine = false;
              s.playerVy = 0;
            }
          } else {
            s.playerVy += 0.48;
            s.playerY += s.playerVy;
            if (s.playerY >= groundY) {
              s.playerY = groundY;
              s.playerVy = 0;
              s.onGround = true;
            } else if (s.playerVy > -2 && Math.abs(s.playerX - vineX) < 22 && Math.abs(s.playerY - vineTipY) < 26) {
              s.onVine = true;
              s.vineHoldTicks = 0;
              s.onGround = false;
              emitScore(s.score + 100);
              spawnParticles(vineX, vineTipY, '#8fd0b0', 8);
            }
          }

          if (s.tick % Math.round(68 / hardMul) === 0) {
            const roll = Math.random();
            const kind = roll < 0.22 ? 'fuel' : roll < 0.6 ? 'ship' : 'heli';
            s.enemies.push({
              x: W + 24,
              y: kind === 'fuel' ? groundY - 42 : groundY + (kind === 'heli' ? 14 : 6),
              w: kind === 'heli' ? 48 : 24,
              h: kind === 'heli' ? 16 : 22,
              vx: -scrollSpd,
              kind,
              alive: true,
            });
          }

          for (let i = s.enemies.length - 1; i >= 0; i--) {
            const e = s.enemies[i];
            if (!e) continue;
            e.x += e.vx;
            const hitX = Math.abs(e.x - s.playerX) < e.w * 0.55 + 10;
            const hitY = Math.abs(e.y - s.playerY) < 22;
            if (hitX && hitY) {
              if (e.kind === 'fuel') {
                s.enemies.splice(i, 1);
                emitScore(s.score + 150);
                spawnParticles(e.x, e.y, '#e0a23b', 12);
                continue;
              } else if (!s.onVine) {
                s.enemies.splice(i, 1);
                s.lives -= 1;
                spawnParticles(s.playerX, s.playerY, '#d97757', 14);
                if (s.lives <= 0) s.gameOver = true;
                continue;
              }
            }
            if (e.x < -40) {
              s.enemies.splice(i, 1);
              if (e.kind !== 'fuel') emitScore(s.score + 25);
            }
          }
        }
      };

      const renderFrame = () => {
        const s = simRef.current;
        ctx.fillStyle = '#070b09';
        ctx.fillRect(0, 0, W, H);

        // Background arena details
        if (s.gameId === 'river_raid') {
          ctx.fillStyle = '#142a1e';
          ctx.fillRect(0, 0, 96, H);
          ctx.fillRect(W - 96, 0, 96, H);
          ctx.fillStyle = '#0c1f33';
          ctx.fillRect(96, 0, W - 192, H);
        } else if (s.gameId === 'enduro') {
          ctx.fillStyle = '#111615';
          ctx.fillRect(110, 0, W - 220, H);
          ctx.strokeStyle = '#e0a23b';
          ctx.lineWidth = 3;
          ctx.setLineDash([18, 18]);
          ctx.lineDashOffset = -(s.tick * (s.turbo ? 7 : 4));
          ctx.beginPath();
          ctx.moveTo(W / 2, 0);
          ctx.lineTo(W / 2, H);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (s.gameId === 'pong') {
          ctx.strokeStyle = '#27362f';
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(0, H / 2);
          ctx.lineTo(W, H / 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#8fd0b0';
          ctx.fillRect(s.aiX - 48, 22, 96, 12);
        } else if (s.gameId === 'pitfall') {
          ctx.fillStyle = '#142a1e';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#2a3d28';
          ctx.fillRect(0, 34, W, 34);
          ctx.fillStyle = '#5c4324';
          ctx.fillRect(0, H - 44, W, 44);
          ctx.fillStyle = '#2d5a3b';
          ctx.fillRect(0, H - 50, W, 8);
          const vineX = W / 2 + Math.sin(s.tick * 0.045) * 95;
          ctx.strokeStyle = '#8fd0b0';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(W / 2, 42);
          ctx.lineTo(vineX, 152);
          ctx.stroke();
        }

        // Bricks (Breakout)
        for (const br of s.bricks) {
          if (!br.alive) continue;
          ctx.fillStyle = br.color;
          ctx.fillRect(br.x, br.y, br.w, br.h);
        }

        // Enemies
        for (const e of s.enemies) {
          if (!e.alive) continue;
          if (s.gameId === 'pitfall') {
            if (e.kind === 'fuel') {
              ctx.fillStyle = '#fbbf24';
              ctx.fillRect(e.x - 10, e.y - 10, 20, 14);
            } else if (e.kind === 'heli') {
              ctx.fillStyle = '#065f46';
              ctx.fillRect(e.x - 24, e.y - 6, 48, 12);
              ctx.fillStyle = '#fef3c7';
              ctx.fillRect(e.x - 16, e.y - 8, 5, 4);
              ctx.fillRect(e.x + 8, e.y - 8, 5, 4);
            } else {
              ctx.fillStyle = '#92400e';
              ctx.beginPath();
              ctx.arc(e.x, e.y, 11, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (e.kind === 'fuel') {
            ctx.fillStyle = '#8fd0b0';
            ctx.fillRect(e.x - 14, e.y - 18, 28, 36);
            ctx.fillStyle = '#070b09';
            ctx.font = 'bold 10px sans-serif';
            ctx.fillText('FUEL', e.x - 12, e.y + 4);
          } else if (e.kind === 'car') {
            ctx.fillStyle = '#d97757';
            ctx.fillRect(e.x - 15, e.y - 22, 30, 44);
            ctx.fillStyle = '#f3f1e7';
            ctx.fillRect(e.x - 11, e.y - 14, 22, 10);
          } else if (e.kind === 'alien') {
            ctx.fillStyle = '#8fd0b0';
            ctx.fillRect(e.x - 13, e.y - 8, 26, 16);
            ctx.fillStyle = '#070b09';
            ctx.fillRect(e.x - 7, e.y - 3, 4, 4);
            ctx.fillRect(e.x + 3, e.y - 3, 4, 4);
          } else {
            ctx.fillStyle = '#e0a23b';
            ctx.fillRect(e.x - 16, e.y - 9, 32, 18);
          }
        }

        // Bullets
        ctx.fillStyle = '#f3f1e7';
        for (const b of s.bullets) {
          ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
        }

        // Ball (Breakout / Pong)
        if (s.gameId === 'breakout' || s.gameId === 'pong') {
          ctx.fillStyle = '#e0a23b';
          ctx.beginPath();
          ctx.arc(s.ball.x, s.ball.y, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Player Craft / Paddle / Audi Q5
        if (s.gameId === 'breakout' || s.gameId === 'pong') {
          ctx.fillStyle = '#e0a23b';
          ctx.fillRect(s.playerX - 50, H - 36, 100, 12);
        } else if (s.gameId === 'enduro') {
          ctx.fillStyle = '#e0a23b';
          ctx.fillRect(s.playerX - 16, H - 64, 32, 46);
          ctx.fillStyle = '#111a16';
          ctx.fillRect(s.playerX - 11, H - 52, 22, 14);
        } else if (s.gameId === 'pitfall') {
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(s.playerX - 8, s.playerY - 26, 16, 20);
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(s.playerX - 6, s.playerY - 36, 12, 10);
        } else {
          ctx.fillStyle = '#e0a23b';
          ctx.beginPath();
          ctx.moveTo(s.playerX, H - 54);
          ctx.lineTo(s.playerX - 18, H - 24);
          ctx.lineTo(s.playerX + 18, H - 24);
          ctx.closePath();
          ctx.fill();
        }

        // Particles
        for (const p of s.particles) {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }

        // Minimal HUD bar inside canvas
        ctx.fillStyle = '#8fd0b0';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(`SCORE ${s.score}`, 14, 22);
        ctx.fillText(`BEST ${s.highScore}`, 150, 22);
        if (s.gameId === 'river_raid') {
          ctx.fillStyle = s.fuel < 25 ? '#d97757' : '#8fd0b0';
          ctx.fillText(`FUEL ${Math.round(s.fuel)}%`, W - 180, 22);
          ctx.fillText(`LIVES ${s.lives}`, W - 82, 22);
        } else if (s.gameId === 'pong') {
          ctx.fillText(`CPU ${s.aiScore} / 7`, W - 96, 22);
        } else {
          ctx.fillText(`LIVES ${s.lives}`, W - 86, 22);
        }

        if (s.gameOver) {
          ctx.fillStyle = 'rgba(7,11,9,0.82)';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#e0a23b';
          ctx.font = 'bold 28px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('GAME OVER', W / 2, H / 2 - 12);
          ctx.fillStyle = '#f3f1e7';
          ctx.font = 'bold 14px sans-serif';
          ctx.fillText('Press CENTER PUSH or [TR: RESET] to Play Again', W / 2, H / 2 + 22);
          ctx.textAlign = 'start';
        }
      };

      const loop = new FixedTimestepLoop({
        stepMs: 1000 / 60,
        maxDeltaMs: 100,
        onUpdate: updateStep,
        onRender: renderFrame,
      });
      loop.start();

      return () => {
        loop.stop();
        // Strict canvas memory teardown on route exit or Park-Lock
        canvas.width = 0;
        canvas.height = 0;
      };
    }, [dprCap]);

    return (
      <canvas
        ref={canvasRef}
        className="h-full w-full rounded-xl border border-[#27362f] bg-[#070b09] object-contain"
      />
    );
  },
);
