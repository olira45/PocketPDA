// ============================================================================
// POCKET PDA — 32-BIT ARCADE (ALL 25 CLASSICS IN ONE MODULAR FILE)
// Target: src/components/KidGamesHub.tsx
// Canvas: 380x300 @ 60fps | Audio: Web Audio API | Controls: Touch + D-Pad + Keys
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
}

export type ArcadeGameId =
  | 'pong'
  | 'breakout'
  | 'combat'
  | 'asteroids'
  | 'adventure'
  | 'missile_command'
  | 'battlezone'
  | 'tempest'
  | 'centipede'
  | 'yars_revenge'
  | 'pitfall'
  | 'river_raid'
  | 'kaboom'
  | 'chopper_command'
  | 'enduro'
  | 'demon_attack'
  | 'space_invaders'
  | 'pacman'
  | 'frogger'
  | 'defender'
  | 'donkey_kong'
  | 'dig_dug'
  | 'joust'
  | 'qbert'
  | 'pole_position';

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  title: string;
  emoji: string;
  hint: string;
}

export const ARCADE_25_CATALOG: readonly ArcadeGameMeta[] = [
  { id: 'pong', title: 'Pong', emoji: '🏓', hint: 'Up/Down to move paddle' },
  { id: 'breakout', title: 'Breakout', emoji: '🧱', hint: 'Left/Right to bounce ball' },
  { id: 'combat', title: 'Combat', emoji: '🛡️', hint: 'Steer tank + Fire cannon' },
  { id: 'asteroids', title: 'Asteroids', emoji: '☄️', hint: 'Rotate, Up to thrust, Fire' },
  { id: 'adventure', title: 'Adventure', emoji: '🗝️', hint: 'Grab Key, unlock Gate, get Chalice' },
  { id: 'missile_command', title: 'Missile Cmd', emoji: '🚀', hint: 'Aim crosshair + Fire/Tap sky' },
  { id: 'battlezone', title: 'Battlezone', emoji: '🎯', hint: 'Turn/Drive 3D tank + Fire' },
  { id: 'tempest', title: 'Tempest', emoji: '🌀', hint: 'Left/Right around tube + Fire' },
  { id: 'centipede', title: 'Centipede', emoji: '🐛', hint: 'Move blaster + Fire mushrooms' },
  { id: 'yars_revenge', title: "Yars' Revenge", emoji: '🪰', hint: 'Fly Yar + Fire at Qotile shield' },
  { id: 'pitfall', title: 'Pitfall!', emoji: '🌴', hint: 'Run Left/Right + Jump hazards' },
  { id: 'river_raid', title: 'River Raid', emoji: '✈️', hint: 'Steer canyon, refuel + Fire' },
  { id: 'kaboom', title: 'Kaboom!', emoji: '💣', hint: 'Left/Right to catch bombs' },
  { id: 'chopper_command', title: 'Chopper Cmd', emoji: '🚁', hint: 'Fly patrol + protect convoy' },
  { id: 'enduro', title: 'Enduro', emoji: '🏎️', hint: 'Steer road + Up/Fire for gas' },
  { id: 'demon_attack', title: 'Demon Attack', emoji: '👾', hint: 'Left/Right + Fire demon waves' },
  { id: 'space_invaders', title: 'Space Invaders', emoji: '🛸', hint: 'Dodge behind bunkers + Fire' },
  { id: 'pacman', title: 'Pac-Man', emoji: '🟡', hint: 'D-Pad/Swipe maze + eat ghosts' },
  { id: 'frogger', title: 'Frogger', emoji: '🐸', hint: 'Hop traffic & river logs' },
  { id: 'defender', title: 'Defender', emoji: '🌌', hint: 'Fly + Fire + rescue humanoids' },
  { id: 'donkey_kong', title: 'Donkey Kong', emoji: '🦍', hint: 'Climb ladders + Jump barrels' },
  { id: 'dig_dug', title: 'Dig Dug', emoji: '⛏️', hint: 'Dig tunnels + Fire pump' },
  { id: 'joust', title: 'Joust', emoji: '🦅', hint: 'Left/Right + Flap higher than foes' },
  { id: 'qbert', title: 'Q*bert', emoji: '🔶', hint: 'Hop pyramid to color all cubes' },
  { id: 'pole_position', title: 'Pole Position', emoji: '🏁', hint: 'Steer curves + Up/Fire turbo' },
];

export const CLASSIC_ARCADE_GAMES = ARCADE_25_CATALOG;

const W = 380;
const H = 300;

export interface ArcadeInput {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  fire: boolean;
  fireJustPressed: boolean;
  tapX: number | null;
  tapY: number | null;
}

export interface ArcadeHudCallbacks {
  setScore: (s: number) => void;
  setLives: (l: number) => void;
  setWave: (w: number) => void;
  setGameOver: (over: boolean) => void;
}

let arcadeCtx: AudioContext | null = null;
function getAudio(): AudioContext | null {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!arcadeCtx) arcadeCtx = new Ctx();
    if (arcadeCtx.state === 'suspended') arcadeCtx.resume().catch(() => {});
    return arcadeCtx;
  } catch {
    return null;
  }
}

export function playArcadeSfx(
  kind: 'blip' | 'laser' | 'boom' | 'power' | 'jump' | 'hurt' | 'win'
): void {
  const ctx = getAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const cfg: Record<typeof kind, [OscillatorType, number, number, number]> = {
    blip: ['triangle', 440, 660, 0.06],
    laser: ['square', 820, 260, 0.09],
    boom: ['sawtooth', 160, 48, 0.22],
    power: ['sine', 330, 990, 0.2],
    jump: ['triangle', 260, 580, 0.11],
    hurt: ['sawtooth', 290, 85, 0.3],
    win: ['triangle', 523, 1046, 0.28],
  };
  const [type, f0, f1, dur] = cfg[kind];
  osc.type = type;
  osc.frequency.setValueAtTime(f0, now);
  osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  top: string,
  bottom: string,
  stars = false,
  tick = 0
) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (stars) {
    ctx.fillStyle = 'rgba(226,232,240,0.65)';
    for (let i = 0; i < 36; i++) {
      const sx = (((i * 73 + tick * (i % 3 === 0 ? 0.4 : 0.15)) % W) + W) % W;
      const sy = (i * 41) % H;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.2, i % 4 === 0 ? 2 : 1.2);
    }
  }
}

export interface GameEngine {
  init(hud: ArcadeHudCallbacks): void;
  update(input: ArcadeInput, hud: ArcadeHudCallbacks): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

// ============================================================================
// PART 2A: PADDLE, TANK, VECTOR & MAZE CLASSICS (GAMES 1–8)
// ============================================================================

function createPongEngine(): GameEngine {
  let py = 120, ay = 120, bx = 190, by = 150, vx = 3.2, vy = 2.1;
  let score = 0, aiScore = 0, tick = 0;
  return {
    init(hud) {
      py = 120; ay = 120; bx = 190; by = 150; vx = 3.2; vy = 2.1;
      score = 0; aiScore = 0; tick = 0;
      hud.setScore(0); hud.setLives(7); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.up) py = Math.max(10, py - 4.5);
      if (inp.down) py = Math.min(H - 66, py + 4.5);
      if (inp.tapY !== null) py = Math.max(10, Math.min(H - 66, inp.tapY - 28));
      ay += Math.sign(by - (ay + 28)) * 2.8;
      ay = Math.max(10, Math.min(H - 66, ay));
      bx += vx; by += vy;
      if (by < 8 || by > H - 8) { vy *= -1; playArcadeSfx('blip'); }
      if (bx < 26 && bx > 14 && by > py && by < py + 56) {
        vx = Math.abs(vx) * 1.05;
        vy = ((by - (py + 28)) / 28) * 3.8;
        playArcadeSfx('blip');
      }
      if (bx > W - 26 && bx < W - 14 && by > ay && by < ay + 56) {
        vx = -Math.abs(vx) * 1.03;
        playArcadeSfx('blip');
      }
      if (bx < 0) {
        aiScore++; bx = 190; by = 150; vx = 3.2;
        playArcadeSfx('hurt');
        hud.setLives(Math.max(0, 7 - aiScore));
        if (aiScore >= 7) hud.setGameOver(true);
      }
      if (bx > W) {
        score += 100; bx = 190; by = 150; vx = -3.2;
        playArcadeSfx('power');
        hud.setScore(score);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#0f172a', false, tick);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(14, py, 10, 56);
      ctx.fillStyle = '#fb7185'; ctx.fillRect(W - 24, ay, 10, 56);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createBreakoutEngine(): GameEngine {
  let px = 155, bx = 190, by = 220, vx = 2.8, vy = -3.1;
  let score = 0, lives = 3, wave = 1;
  let bricks: { x: number; y: number; color: string; alive: boolean }[] = [];
  const colors = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#38bdf8'];
  const buildBricks = () => {
    bricks = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 9; c++) {
        bricks.push({ x: 14 + c * 40, y: 28 + r * 18, color: colors[r], alive: true });
      }
    }
  };
  return {
    init(hud) {
      px = 155; bx = 190; by = 220; vx = 2.8; vy = -3.1;
      score = 0; lives = 3; wave = 1; buildBricks();
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(8, px - 5.2);
      if (inp.right) px = Math.min(W - 78, px + 5.2);
      if (inp.tapX !== null) px = Math.max(8, Math.min(W - 78, inp.tapX - 35));
      bx += vx; by += vy;
      if (bx < 7 || bx > W - 7) { vx *= -1; playArcadeSfx('blip'); }
      if (by < 7) { vy = Math.abs(vy); playArcadeSfx('blip'); }
      if (by > H - 28 && by < H - 14 && bx > px && bx < px + 70 && vy > 0) {
        vy = -Math.abs(vy);
        vx = ((bx - (px + 35)) / 35) * 4.2;
        playArcadeSfx('blip');
      }
      for (const b of bricks) {
        if (!b.alive) continue;
        if (bx > b.x && bx < b.x + 36 && by > b.y && by < b.y + 13) {
          b.alive = false; vy *= -1; score += 25;
          playArcadeSfx('power'); hud.setScore(score); break;
        }
      }
      if (bricks.every(b => !b.alive)) {
        wave++; buildBricks(); bx = 190; by = 220; vy = -3.2 - wave * 0.25;
        playArcadeSfx('win'); hud.setWave(wave);
      }
      if (by > H + 10) {
        lives--; playArcadeSfx('hurt'); hud.setLives(lives);
        if (lives <= 0) hud.setGameOver(true);
        else { bx = px + 35; by = 240; vy = -3.1; }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#090d16', '#1e1b4b');
      for (const b of bricks) {
        if (!b.alive) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.roundRect(b.x, b.y, 36, 13, 3); ctx.fill();
      }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(px, H - 22, 70, 11, 5); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(bx, by, 6.5, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createCombatEngine(): GameEngine {
  let px = 70, py = 150, pa = 0;
  let ex = 300, ey = 150, ea = Math.PI;
  let shots: { x: number; y: number; vx: number; vy: number; enemy: boolean; life: number }[] = [];
  let score = 0, lives = 3, cd = 0, ecd = 40;
  const walls = [{ x: 170, y: 65, w: 40, h: 45 }, { x: 170, y: 190, w: 40, h: 45 }];
  const hitsWall = (x: number, y: number) =>
    walls.some(w => x > w.x - 10 && x < w.x + w.w + 10 && y > w.y - 10 && y < w.y + w.h + 10);
  return {
    init(hud) {
      px = 70; py = 150; pa = 0; ex = 300; ey = 150; ea = Math.PI;
      shots = []; score = 0; lives = 3; cd = 0; ecd = 40;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) pa -= 0.06;
      if (inp.right) pa += 0.06;
      const nx = px + (inp.up ? Math.cos(pa) * 2.4 : inp.down ? -Math.cos(pa) * 1.8 : 0);
      const ny = py + (inp.up ? Math.sin(pa) * 2.4 : inp.down ? -Math.sin(pa) * 1.8 : 0);
      if (!hitsWall(nx, ny) && nx > 16 && nx < W - 16 && ny > 16 && ny < H - 16) { px = nx; py = ny; }
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px + Math.cos(pa) * 16, y: py + Math.sin(pa) * 16, vx: Math.cos(pa) * 5, vy: Math.sin(pa) * 5, enemy: false, life: 70 });
        cd = 18; playArcadeSfx('laser');
      }
      ea = Math.atan2(py - ey, px - ex);
      const enx = ex + Math.cos(ea) * 1.15;
      const eny = ey + Math.sin(ea) * 1.15;
      if (!hitsWall(enx, eny)) { ex = enx; ey = eny; }
      if (--ecd <= 0) {
        shots.push({ x: ex + Math.cos(ea) * 16, y: ey + Math.sin(ea) * 16, vx: Math.cos(ea) * 4, vy: Math.sin(ea) * 4, enemy: true, life: 75 });
        ecd = 55;
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.x += s.vx; s.y += s.vy; s.life--;
        if (s.life <= 0 || s.x < 4 || s.x > W - 4 || s.y < 4 || s.y > H - 4 || hitsWall(s.x, s.y)) {
          shots.splice(i, 1); continue;
        }
        if (!s.enemy && Math.hypot(s.x - ex, s.y - ey) < 15) {
          shots.splice(i, 1); score += 100; ex = px < W / 2 ? 310 : 70; ey = 50 + Math.random() * 200;
          playArcadeSfx('boom'); hud.setScore(score);
        } else if (s.enemy && Math.hypot(s.x - px, s.y - py) < 15) {
          shots.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#422006', '#713f12');
      ctx.fillStyle = '#a16207';
      for (const w of walls) ctx.fillRect(w.x, w.y, w.w, w.h);
      const drawTank = (x: number, y: number, a: number, c: string) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = c; ctx.fillRect(-12, -10, 24, 20);
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(4, -2.5, 14, 5);
        ctx.restore();
      };
      drawTank(px, py, pa, '#38bdf8');
      drawTank(ex, ey, ea, '#ef4444');
      for (const s of shots) {
        ctx.fillStyle = s.enemy ? '#fca5a5' : '#fef08a';
        ctx.beginPath(); ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    },
  };
}

function createAsteroidsEngine(): GameEngine {
  let sx = 190, sy = 150, sa = -Math.PI / 2, svx = 0, svy = 0;
  let rocks: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
  let bullets: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  let score = 0, lives = 3, wave = 1, cd = 0, tick = 0;
  const spawnRocks = (n: number) => {
    rocks = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      rocks.push({
        x: i % 2 === 0 ? 30 : W - 30,
        y: Math.random() * H,
        vx: Math.cos(a) * 1.4,
        vy: Math.sin(a) * 1.4,
        r: 22,
      });
    }
  };
  return {
    init(hud) {
      sx = 190; sy = 150; sa = -Math.PI / 2; svx = 0; svy = 0;
      score = 0; lives = 3; wave = 1; bullets = []; spawnRocks(4);
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) sa -= 0.08;
      if (inp.right) sa += 0.08;
      if (inp.up) { svx += Math.cos(sa) * 0.16; svy += Math.sin(sa) * 0.16; }
      svx *= 0.985; svy *= 0.985;
      sx = (sx + svx + W) % W; sy = (sy + svy + H) % H;
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        bullets.push({ x: sx + Math.cos(sa) * 12, y: sy + Math.sin(sa) * 12, vx: Math.cos(sa) * 6, vy: Math.sin(sa) * 6, life: 45 });
        cd = 11; playArcadeSfx('laser');
      }
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i]; b.x = (b.x + b.vx + W) % W; b.y = (b.y + b.vy + H) % H; b.life--;
        if (b.life <= 0) { bullets.splice(i, 1); continue; }
        for (let j = rocks.length - 1; j >= 0; j--) {
          const r = rocks[j];
          if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) {
            bullets.splice(i, 1); rocks.splice(j, 1);
            score += 50; playArcadeSfx('boom'); hud.setScore(score);
            if (r.r > 12) {
              rocks.push({ x: r.x, y: r.y, vx: r.vy + 0.8, vy: -r.vx, r: r.r * 0.58 });
              rocks.push({ x: r.x, y: r.y, vx: -r.vy - 0.8, vy: r.vx, r: r.r * 0.58 });
            }
            break;
          }
        }
      }
      for (const r of rocks) {
        r.x = (r.x + r.vx + W) % W; r.y = (r.y + r.vy + H) % H;
        if (Math.hypot(sx - r.x, sy - r.y) < r.r + 8) {
          lives--; sx = 190; sy = 150; svx = 0; svy = 0;
          playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
          break;
        }
      }
      if (rocks.length === 0) {
        wave++; spawnRocks(3 + wave); playArcadeSfx('win'); hud.setWave(wave);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#0f172a', true, tick);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
      for (const r of rocks) {
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(sa);
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-9, -8); ctx.lineTo(-5, 0); ctx.lineTo(-9, 8); ctx.closePath(); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#facc15';
      for (const b of bullets) ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
    },
  };
}

function createAdventureEngine(): GameEngine {
  let px = 60, py = 240, hasKey = false, gateOpen = false;
  let dx = 280, dy = 130, dvx = 1.6, dvy = 1.3;
  let score = 0, lives = 3, wave = 1;
  return {
    init(hud) {
      px = 60; py = 240; hasKey = false; gateOpen = false;
      dx = 280; dy = 130; score = 0; lives = 3; wave = 1;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(14, px - 3.2);
      if (inp.right) px = Math.min(W - 14, px + 3.2);
      if (inp.up) py = Math.max(14, py - 3.2);
      if (inp.down) py = Math.min(H - 14, py + 3.2);
      dx += dvx; dy += dvy;
      if (dx < 30 || dx > W - 30) dvx *= -1;
      if (dy < 30 || dy > H - 30) dvy *= -1;
      if (!hasKey && Math.hypot(px - 60, py - 60) < 20) {
        hasKey = true; score += 100; playArcadeSfx('power'); hud.setScore(score);
      }
      if (hasKey && !gateOpen && Math.hypot(px - 310, py - 95) < 28) {
        gateOpen = true; score += 150; playArcadeSfx('blip'); hud.setScore(score);
      }
      if (gateOpen && Math.hypot(px - 310, py - 45) < 22) {
        score += 500; wave++; hasKey = false; gateOpen = false; px = 60; py = 240;
        dvx *= 1.1; dvy *= 1.1; playArcadeSfx('win');
        hud.setScore(score); hud.setWave(wave);
      }
      if (Math.hypot(px - dx, py - dy) < 18) {
        lives--; px = 60; py = 240; playArcadeSfx('hurt'); hud.setLives(lives);
        if (lives <= 0) hud.setGameOver(true);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#1e293b', '#0f172a');
      ctx.fillStyle = '#475569';
      ctx.fillRect(255, 16, 110, 74);
      ctx.fillStyle = gateOpen ? '#0f172a' : '#eab308';
      ctx.fillRect(295, 72, 30, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(304, 38, 12, 14);
      if (!hasKey) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(60, 60, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(60, 58, 16, 4);
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(dx, dy, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a'; ctx.fillRect(dx - 5, dy - 5, 4, 4); ctx.fillRect(dx + 2, dy - 5, 4, 4);
      ctx.fillStyle = hasKey ? '#38bdf8' : '#22c55e';
      ctx.fillRect(px - 9, py - 9, 18, 18);
    },
  };
}

function createMissileCommandEngine(): GameEngine {
  let cx = 190, cy = 140;
  let enemies: { x: number; y: number; vx: number; vy: number }[] = [];
  let blasts: { x: number; y: number; r: number; maxR: number; grow: boolean }[] = [];
  let cities = [70, 190, 310];
  let score = 0, cd = 0, spawnT = 0;
  return {
    init(hud) {
      cx = 190; cy = 140; enemies = []; blasts = []; cities = [70, 190, 310];
      score = 0; cd = 0; spawnT = 0;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) cx = Math.max(15, cx - 4.5);
      if (inp.right) cx = Math.min(W - 15, cx + 4.5);
      if (inp.up) cy = Math.max(20, cy - 4.5);
      if (inp.down) cy = Math.min(H - 40, cy + 4.5);
      if (inp.tapX !== null && inp.tapY !== null) { cx = inp.tapX; cy = inp.tapY; }
      if (cd > 0) cd--;
      if ((inp.fireJustPressed || (inp.tapX !== null && cd <= 0)) && cd <= 0) {
        blasts.push({ x: cx, y: cy, r: 4, maxR: 34, grow: true });
        cd = 16; playArcadeSfx('laser');
      }
      if (++spawnT > 42 && enemies.length < 7) {
        spawnT = 0;
        const tx = cities[Math.floor(Math.random() * cities.length)] ?? 190;
        const sx = Math.random() * W;
        const len = Math.hypot(tx - sx, H - 20);
        enemies.push({ x: sx, y: 0, vx: ((tx - sx) / len) * 1.4, vy: ((H - 20) / len) * 1.4 });
      }
      for (let i = blasts.length - 1; i >= 0; i--) {
        const b = blasts[i];
        b.r += b.grow ? 1.8 : -1.4;
        if (b.r >= b.maxR) b.grow = false;
        if (b.r <= 1) blasts.splice(i, 1);
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i]; e.x += e.vx; e.y += e.vy;
        if (blasts.some(b => Math.hypot(e.x - b.x, e.y - b.y) < b.r)) {
          enemies.splice(i, 1); score += 50; playArcadeSfx('boom'); hud.setScore(score);
          continue;
        }
        if (e.y > H - 22) {
          enemies.splice(i, 1);
          const hitIdx = cities.findIndex(c => Math.abs(c - e.x) < 28);
          if (hitIdx !== -1) {
            cities.splice(hitIdx, 1); playArcadeSfx('hurt'); hud.setLives(cities.length);
            if (cities.length === 0) hud.setGameOver(true);
          }
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#1e1b4b', true);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, H - 22, W, 22);
      ctx.fillStyle = '#38bdf8';
      for (const c of cities) ctx.fillRect(c - 18, H - 34, 36, 12);
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
      for (const e of enemies) {
        ctx.beginPath(); ctx.moveTo(e.x - e.vx * 12, e.y - e.vy * 12); ctx.lineTo(e.x, e.y); ctx.stroke();
      }
      for (const b of blasts) {
        ctx.fillStyle = 'rgba(250,204,21,0.55)';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
    },
  };
}

function createBattlezoneEngine(): GameEngine {
  let yaw = 0, ex = 0, ez = 180, score = 0, lives = 3, cd = 0;
  return {
    init(hud) {
      yaw = 0; ex = 0.2; ez = 180; score = 0; lives = 3; cd = 0;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) yaw -= 0.035;
      if (inp.right) yaw += 0.035;
      if (inp.up) ez = Math.max(45, ez - 1.8);
      if (inp.down) ez = Math.min(240, ez + 1.5);
      ez -= 0.35;
      if (cd > 0) cd--;
      const screenX = W / 2 + (ex - yaw) * 260;
      if ((inp.fireJustPressed || inp.fire) && cd <= 0) {
        cd = 18; playArcadeSfx('laser');
        if (Math.abs(screenX - W / 2) < 28) {
          score += 100; ez = 210; ex = yaw + (Math.random() - 0.5) * 0.9;
          playArcadeSfx('boom'); hud.setScore(score);
        }
      }
      if (ez < 32) {
        lives--; ez = 200; ex = yaw + (Math.random() - 0.5) * 0.8;
        playArcadeSfx('hurt'); hud.setLives(lives);
        if (lives <= 0) hud.setGameOver(true);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#052e16');
      ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, 140); ctx.lineTo(W, 140); ctx.stroke();
      const sx = W / 2 + (ex - yaw) * 260;
      const scale = Math.max(0.2, 70 / Math.max(20, ez));
      const tw = 34 * scale, th = 22 * scale;
      ctx.strokeStyle = '#4ade80';
      ctx.strokeRect(sx - tw / 2, 140 - th, tw, th);
      ctx.strokeRect(sx - tw * 0.25, 140 - th * 1.4, tw * 0.5, th * 0.4);
      ctx.strokeStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(W / 2 - 14, 130); ctx.lineTo(W / 2 + 14, 130);
      ctx.moveTo(W / 2, 116); ctx.lineTo(W / 2, 144); ctx.stroke();
    },
  };
}

function createTempestEngine(): GameEngine {
  let lane = 0;
  const lanes = 12;
  let shots: { lane: number; depth: number }[] = [];
  let foes: { lane: number; depth: number }[] = [];
  let score = 0, lives = 3, cd = 0, spawn = 0;
  return {
    init(hud) {
      lane = 0; shots = []; foes = []; score = 0; lives = 3; cd = 0; spawn = 0;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (cd > 0) cd--;
      if (inp.left && cd <= 0) { lane = (lane - 1 + lanes) % lanes; cd = 7; }
      if (inp.right && cd <= 0) { lane = (lane + 1) % lanes; cd = 7; }
      if (inp.fireJustPressed) {
        shots.push({ lane, depth: 1 }); playArcadeSfx('laser');
      }
      if (++spawn > 38) {
        spawn = 0; foes.push({ lane: Math.floor(Math.random() * lanes), depth: 0.1 });
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].depth -= 0.04;
        if (shots[i].depth < 0.08) shots.splice(i, 1);
      }
      for (let i = foes.length - 1; i >= 0; i--) {
        const f = foes[i]; f.depth += 0.008;
        const hitIdx = shots.findIndex(s => s.lane === f.lane && Math.abs(s.depth - f.depth) < 0.12);
        if (hitIdx !== -1) {
          shots.splice(hitIdx, 1); foes.splice(i, 1);
          score += 100; playArcadeSfx('boom'); hud.setScore(score);
          continue;
        }
        if (f.depth >= 1) {
          foes.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#1e1b4b');
      const cx = W / 2, cy = H / 2;
      for (let i = 0; i < lanes; i++) {
        const a = (i / lanes) * Math.PI * 2;
        ctx.strokeStyle = i === lane ? '#facc15' : '#3b82f6';
        ctx.lineWidth = i === lane ? 3 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 16);
        ctx.lineTo(cx + Math.cos(a) * 135, cy + Math.sin(a) * 115);
        ctx.stroke();
      }
      for (const f of foes) {
        const a = (f.lane / lanes) * Math.PI * 2;
        const r = 20 + f.depth * 115;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, 6, 0, Math.PI * 2); ctx.fill();
      }
      for (const s of shots) {
        const a = (s.lane / lanes) * Math.PI * 2;
        const r = 20 + s.depth * 115;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.85, 4, 0, Math.PI * 2); ctx.fill();
      }
    },
  };
}

// ============================================================================
// PART 2B: ARCADE SHOOTERS, RUNNERS & CLASSICS (GAMES 9–17)
// ============================================================================

function createCentipedeEngine(): GameEngine {
  let px = 190, py = 270, cd = 0, score = 0, lives = 3;
  let shots: { x: number; y: number }[] = [];
  let shrooms: { x: number; y: number; hp: number }[] = [];
  let segs: { x: number; y: number; vx: number }[] = [];
  const resetWave = () => {
    segs = Array.from({ length: 9 }, (_, i) => ({ x: 40 + i * 18, y: 26, vx: 2.2 }));
  };
  return {
    init(hud) {
      px = 190; py = 270; shots = []; score = 0; lives = 3;
      shrooms = Array.from({ length: 18 }, () => ({
        x: 24 + Math.random() * (W - 48),
        y: 44 + Math.random() * 190,
        hp: 3,
      }));
      resetWave(); hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(12, px - 3.8);
      if (inp.right) px = Math.min(W - 12, px + 3.8);
      if (inp.up) py = Math.max(210, py - 3.2);
      if (inp.down) py = Math.min(H - 12, py + 3.2);
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px, y: py - 10 }); cd = 10; playArcadeSfx('laser');
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].y -= 6.5;
        if (shots[i].y < 0) { shots.splice(i, 1); continue; }
        const mIdx = shrooms.findIndex(m => Math.hypot(m.x - shots[i].x, m.y - shots[i].y) < 11);
        if (mIdx !== -1) {
          shots.splice(i, 1); shrooms[mIdx].hp--;
          if (shrooms[mIdx].hp <= 0) { shrooms.splice(mIdx, 1); score += 10; hud.setScore(score); }
          continue;
        }
        const sIdx = segs.findIndex(s => Math.hypot(s.x - shots[i].x, s.y - shots[i].y) < 11);
        if (sIdx !== -1) {
          shrooms.push({ x: segs[sIdx].x, y: segs[sIdx].y, hp: 3 });
          shots.splice(i, 1); segs.splice(sIdx, 1); score += 50;
          playArcadeSfx('boom'); hud.setScore(score);
        }
      }
      for (const s of segs) {
        s.x += s.vx;
        if (s.x < 14 || s.x > W - 14 || shrooms.some(m => Math.hypot(m.x - s.x, m.y - s.y) < 14)) {
          s.vx *= -1; s.y += 18;
        }
        if (s.y > H - 14) s.y = 26;
        if (Math.hypot(s.x - px, s.y - py) < 14) {
          lives--; py = 270; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
          break;
        }
      }
      if (segs.length === 0) { resetWave(); playArcadeSfx('win'); }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#14532d');
      for (const m of shrooms) {
        ctx.fillStyle = m.hp === 3 ? '#22c55e' : m.hp === 2 ? '#eab308' : '#ef4444';
        ctx.beginPath(); ctx.arc(m.x, m.y, 7, Math.PI, 0); ctx.fill();
        ctx.fillRect(m.x - 3, m.y, 6, 5);
      }
      for (const s of segs) {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath(); ctx.arc(s.x, s.y, 8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      for (const sh of shots) ctx.fillRect(sh.x - 1.5, sh.y - 5, 3, 8);
    },
  };
}

function createYarsRevengeEngine(): GameEngine {
  let yx = 70, yy = 150, qy = 150, qvy = 2, charge = 0, score = 0, lives = 3, cd = 0;
  let shield = Array.from({ length: 10 }, (_, i) => ({ y: 20 + i * 26, alive: true }));
  let shots: { x: number; y: number; mega: boolean }[] = [];
  return {
    init(hud) {
      yx = 70; yy = 150; qy = 150; charge = 0; score = 0; lives = 3; shots = [];
      shield = Array.from({ length: 10 }, (_, i) => ({ y: 20 + i * 26, alive: true }));
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) yx = Math.max(16, yx - 3.5);
      if (inp.right) yx = Math.min(W - 60, yx + 3.5);
      if (inp.up) yy = Math.max(16, yy - 3.5);
      if (inp.down) yy = Math.min(H - 16, yy + 3.5);
      qy += qvy; if (qy < 30 || qy > H - 30) qvy *= -1;
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        const mega = charge >= 3;
        if (mega) charge = 0;
        shots.push({ x: yx + 12, y: yy, mega }); cd = 14; playArcadeSfx('laser');
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.x += s.mega ? 8 : 5.5;
        if (s.x > W) { shots.splice(i, 1); continue; }
        if (s.x > 295 && s.x < 318) {
          const hit = shield.find(b => b.alive && Math.abs(b.y + 10 - s.y) < 14);
          if (hit) {
            hit.alive = false; charge++; shots.splice(i, 1); score += 40;
            playArcadeSfx('blip'); hud.setScore(score); continue;
          }
        }
        if (s.x > 334 && Math.abs(s.y - qy) < 18) {
          shots.splice(i, 1); score += s.mega ? 300 : 100;
          playArcadeSfx('boom'); hud.setScore(score);
          if (s.mega) shield.forEach(b => (b.alive = true));
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#090d16', '#3b0764');
      for (const b of shield) {
        if (!b.alive) continue;
        ctx.fillStyle = '#f97316'; ctx.fillRect(300, b.y, 16, 22);
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(348, qy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = charge >= 3 ? '#facc15' : '#38bdf8';
      ctx.beginPath(); ctx.arc(yx, yy, 11, 0, Math.PI * 2); ctx.fill();
      for (const s of shots) {
        ctx.fillStyle = s.mega ? '#facc15' : '#e2e8f0';
        ctx.fillRect(s.x, s.y - (s.mega ? 5 : 2), s.mega ? 18 : 8, s.mega ? 10 : 4);
      }
    },
  };
}

function createPitfallEngine(): GameEngine {
  let py = 200, pvy = 0, grounded = true, score = 0, lives = 3;
  let items: { x: number; kind: 'log' | 'croc' | 'gold' }[] = [
    { x: 320, kind: 'log' }, { x: 470, kind: 'gold' }, { x: 630, kind: 'croc' },
  ];
  return {
    init(hud) {
      py = 200; pvy = 0; grounded = true; score = 0; lives = 3;
      items = [{ x: 320, kind: 'log' }, { x: 470, kind: 'gold' }, { x: 630, kind: 'croc' }];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if ((inp.up || inp.fireJustPressed) && grounded) {
        pvy = -8.6; grounded = false; playArcadeSfx('jump');
      }
      pvy += 0.45; py += pvy;
      if (py >= 200) { py = 200; pvy = 0; grounded = true; }
      for (const it of items) {
        it.x -= 2.8;
        if (it.x < -30) {
          it.x = W + 90 + Math.random() * 140;
          it.kind = Math.random() < 0.35 ? 'gold' : Math.random() < 0.5 ? 'log' : 'croc';
        }
        if (Math.abs(it.x - 84) < 16 && Math.abs(py - 200) < 18) {
          if (it.kind === 'gold') {
            score += 200; it.x = W + 160; playArcadeSfx('power'); hud.setScore(score);
          } else {
            lives--; it.x = W + 160; playArcadeSfx('hurt'); hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
          }
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#064e3b', '#022c22');
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 214, W, 86);
      ctx.fillStyle = '#78350f'; ctx.fillRect(0, 232, W, 68);
      for (const it of items) {
        if (it.kind === 'gold') {
          ctx.fillStyle = '#facc15'; ctx.fillRect(it.x - 10, 194, 20, 14);
        } else if (it.kind === 'log') {
          ctx.fillStyle = '#92400e';
          ctx.beginPath(); ctx.arc(it.x, 204, 11, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#22c55e'; ctx.fillRect(it.x - 16, 206, 32, 10);
        }
      }
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(74, py - 24, 18, 24);
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(83, py - 30, 8, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createRiverRaidEngine(): GameEngine {
  let px = 190, fuel = 100, score = 0, lives = 3, cd = 0;
  let shots: { x: number; y: number }[] = [];
  let objs: { x: number; y: number; kind: 'jet' | 'fuel' }[] = [];
  let spawn = 0;
  return {
    init(hud) {
      px = 190; fuel = 100; score = 0; lives = 3; shots = []; objs = [];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(58, px - 3.6);
      if (inp.right) px = Math.min(W - 58, px + 3.6);
      fuel -= 0.08;
      if (fuel <= 0) { lives--; fuel = 100; playArcadeSfx('hurt'); hud.setLives(lives); if (lives <= 0) hud.setGameOver(true); }
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px, y: 244 }); cd = 11; playArcadeSfx('laser');
      }
      if (++spawn > 32) {
        spawn = 0;
        objs.push({ x: 70 + Math.random() * (W - 140), y: -15, kind: Math.random() < 0.28 ? 'fuel' : 'jet' });
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].y -= 6.5;
        if (shots[i].y < 0) shots.splice(i, 1);
      }
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; o.y += inp.up ? 3.8 : 2.3;
        const hit = shots.findIndex(s => Math.hypot(s.x - o.x, s.y - o.y) < 16);
        if (hit !== -1) {
          shots.splice(hit, 1); objs.splice(i, 1); score += 60;
          playArcadeSfx('boom'); hud.setScore(score); continue;
        }
        if (Math.hypot(o.x - px, o.y - 255) < 18) {
          objs.splice(i, 1);
          if (o.kind === 'fuel') { fuel = Math.min(100, fuel + 45); playArcadeSfx('power'); }
          else { lives--; playArcadeSfx('hurt'); hud.setLives(lives); if (lives <= 0) hud.setGameOver(true); }
          continue;
        }
        if (o.y > H + 20) objs.splice(i, 1);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#0284c7', '#0369a1');
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, 48, H); ctx.fillRect(W - 48, 0, 48, H);
      for (const o of objs) {
        ctx.fillStyle = o.kind === 'fuel' ? '#ef4444' : '#facc15';
        ctx.fillRect(o.x - 10, o.y - 10, 20, 20);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(px, 240); ctx.lineTo(px - 14, 268); ctx.lineTo(px + 14, 268); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fef08a';
      for (const s of shots) ctx.fillRect(s.x - 1.5, s.y, 3, 9);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(120, H - 18, 140, 10);
      ctx.fillStyle = fuel < 25 ? '#ef4444' : '#22c55e';
      ctx.fillRect(122, H - 16, (136 * Math.max(0, fuel)) / 100, 6);
    },
  };
}

function createKaboomEngine(): GameEngine {
  let bx = 160, mx = 190, mvx = 2.6, bombs: { x: number; y: number }[] = [];
  let score = 0, lives = 3, spawn = 0;
  return {
    init(hud) {
      bx = 160; mx = 190; mvx = 2.6; bombs = []; score = 0; lives = 3;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) bx = Math.max(10, bx - 5.5);
      if (inp.right) bx = Math.min(W - 66, bx + 5.5);
      if (inp.tapX !== null) bx = Math.max(10, Math.min(W - 66, inp.tapX - 28));
      mx += mvx; if (mx < 30 || mx > W - 30) mvx *= -1;
      if (++spawn > 26) { spawn = 0; bombs.push({ x: mx, y: 44 }); }
      for (let i = bombs.length - 1; i >= 0; i--) {
        bombs[i].y += 2.8;
        if (bombs[i].y > H - 48 && bombs[i].y < H - 18 && bombs[i].x > bx - 4 && bombs[i].x < bx + 60) {
          bombs.splice(i, 1); score += 25; playArcadeSfx('blip'); hud.setScore(score); continue;
        }
        if (bombs[i].y > H) {
          bombs.splice(i, 1); lives--; playArcadeSfx('boom'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#166534', '#14532d');
      ctx.fillStyle = '#334155'; ctx.fillRect(0, 0, W, 42);
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(mx - 12, 12, 24, 24);
      for (const b of bombs) {
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15'; ctx.fillRect(b.x - 1, b.y - 10, 3, 4);
      }
      for (let i = 0; i < lives; i++) {
        ctx.fillStyle = '#f97316'; ctx.fillRect(bx, H - 20 - i * 14, 56, 10);
      }
    },
  };
}

function createChopperCommandEngine(): GameEngine {
  let px = 80, py = 140, cd = 0, score = 0, lives = 3, spawn = 0;
  let shots: { x: number; y: number }[] = [];
  let jets: { x: number; y: number; vx: number }[] = [];
  return {
    init(hud) {
      px = 80; py = 140; shots = []; jets = []; score = 0; lives = 3;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(20, px - 3.5);
      if (inp.right) px = Math.min(W - 20, px + 3.5);
      if (inp.up) py = Math.max(24, py - 3.5);
      if (inp.down) py = Math.min(H - 54, py + 3.5);
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px + 18, y: py }); cd = 10; playArcadeSfx('laser');
      }
      if (++spawn > 40 && jets.length < 6) {
        spawn = 0; jets.push({ x: W + 14, y: 40 + Math.random() * 170, vx: -2.4 - Math.random() });
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].x += 7; if (shots[i].x > W) shots.splice(i, 1);
      }
      for (let i = jets.length - 1; i >= 0; i--) {
        const j = jets[i]; j.x += j.vx;
        const hit = shots.findIndex(s => Math.hypot(s.x - j.x, s.y - j.y) < 16);
        if (hit !== -1) {
          shots.splice(hit, 1); jets.splice(i, 1); score += 100;
          playArcadeSfx('boom'); hud.setScore(score); continue;
        }
        if (Math.hypot(j.x - px, j.y - py) < 18) {
          jets.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true); continue;
        }
        if (j.x < -20) jets.splice(i, 1);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#7c2d12', '#c2410c');
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(0, H - 36, W, 36);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(px - 14, py - 7, 28, 14);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(px - 18, py - 12, 36, 3);
      for (const j of jets) { ctx.fillStyle = '#ef4444'; ctx.fillRect(j.x - 10, j.y - 6, 20, 12); }
      ctx.fillStyle = '#fef08a';
      for (const s of shots) ctx.fillRect(s.x, s.y - 1.5, 10, 3);
    },
  };
}

function createEnduroEngine(): GameEngine {
  let px = 190, speed = 2.5, score = 0, lives = 3, tick = 0;
  let cars: { lane: number; z: number; color: string }[] = [];
  return {
    init(hud) {
      px = 190; speed = 2.5; score = 0; lives = 3; tick = 0;
      cars = [{ lane: -1, z: 0.1 }, { lane: 1, z: 0.5 }].map(c => ({ ...c, color: '#ef4444' }));
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) px = Math.max(95, px - 4.2);
      if (inp.right) px = Math.min(W - 95, px + 4.2);
      speed = inp.up || inp.fire ? 4.8 : 2.6;
      for (const c of cars) {
        c.z += 0.012 * speed;
        if (c.z > 1.05) {
          c.z = 0.05; c.lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
          score += 50; playArcadeSfx('blip'); hud.setScore(score);
        }
        const cx = W / 2 + c.lane * 55 * c.z;
        if (c.z > 0.84 && c.z < 0.98 && Math.abs(cx - px) < 26) {
          lives--; c.z = 0.05; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, tick % 600 < 350 ? '#0284c7' : '#0f172a', '#1e293b');
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 120, W, H - 120);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(W / 2 - 28, 120); ctx.lineTo(W / 2 + 28, 120);
      ctx.lineTo(W - 35, H); ctx.lineTo(35, H); ctx.closePath(); ctx.fill();
      for (const c of cars) {
        const y = 120 + c.z * (H - 120);
        const cx = W / 2 + c.lane * 55 * c.z;
        const w = 10 + c.z * 26, h = 6 + c.z * 16;
        ctx.fillStyle = c.color; ctx.fillRect(cx - w / 2, y - h, w, h);
      }
      ctx.fillStyle = '#facc15'; ctx.fillRect(px - 18, H - 34, 36, 20);
    },
  };
}

function createDemonAttackEngine(): GameEngine {
  let px = 190, cd = 0, score = 0, lives = 3, tick = 0;
  let shots: { x: number; y: number; vy: number }[] = [];
  let demons: { x: number; y: number; vx: number; color: string }[] = [];
  const spawnDemons = () => {
    demons = Array.from({ length: 6 }, (_, i) => ({
      x: 55 + i * 52, y: 50 + (i % 2) * 28, vx: 1.5, color: i % 2 === 0 ? '#f43f5e' : '#a855f7',
    }));
  };
  return {
    init(hud) {
      px = 190; shots = []; score = 0; lives = 3; spawnDemons();
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) px = Math.max(18, px - 4.2);
      if (inp.right) px = Math.min(W - 18, px + 4.2);
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px, y: H - 36, vy: -6.5 }); cd = 12; playArcadeSfx('laser');
      }
      for (const d of demons) {
        d.x += d.vx; if (d.x < 24 || d.x > W - 24) d.vx *= -1;
        if (Math.random() < 0.012) shots.push({ x: d.x, y: d.y + 10, vy: 3.4 });
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.y += s.vy;
        if (s.y < 0 || s.y > H) { shots.splice(i, 1); continue; }
        if (s.vy < 0) {
          const hit = demons.findIndex(d => Math.hypot(d.x - s.x, d.y - s.y) < 15);
          if (hit !== -1) {
            shots.splice(i, 1); demons.splice(hit, 1); score += 80;
            playArcadeSfx('boom'); hud.setScore(score);
          }
        } else if (Math.hypot(s.x - px, s.y - (H - 22)) < 14) {
          shots.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
      if (demons.length === 0) { spawnDemons(); playArcadeSfx('win'); }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#3b0764', true, tick);
      for (const d of demons) {
        ctx.fillStyle = d.color;
        ctx.beginPath(); ctx.moveTo(d.x, d.y + 10); ctx.lineTo(d.x - 14, d.y - 8); ctx.lineTo(d.x + 14, d.y - 8); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(px - 14, H - 26, 28, 12);
      for (const s of shots) {
        ctx.fillStyle = s.vy < 0 ? '#fef08a' : '#fb7185';
        ctx.fillRect(s.x - 1.5, s.y - 4, 3, 8);
      }
    },
  };
}

function createSpaceInvadersEngine(): GameEngine {
  let px = 190, cd = 0, score = 0, lives = 3, tick = 0, dir = 1;
  let shots: { x: number; y: number; vy: number }[] = [];
  let invaders: { x: number; y: number; alive: boolean }[] = [];
  const spawn = () => {
    invaders = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) invaders.push({ x: 46 + c * 38, y: 34 + r * 24, alive: true });
  };
  return {
    init(hud) {
      px = 190; shots = []; score = 0; lives = 3; dir = 1; spawn();
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) px = Math.max(18, px - 3.8);
      if (inp.right) px = Math.min(W - 18, px + 3.8);
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px, y: H - 34, vy: -6 }); cd = 14; playArcadeSfx('laser');
      }
      let edge = false;
      for (const inv of invaders) {
        if (!inv.alive) continue;
        inv.x += dir * 0.7;
        if (inv.x < 20 || inv.x > W - 20) edge = true;
      }
      if (edge) { dir *= -1; invaders.forEach(i => (i.y += 10)); }
      if (tick % 35 === 0) {
        const alive = invaders.filter(i => i.alive);
        if (alive.length > 0) {
          const shooter = alive[Math.floor(Math.random() * alive.length)];
          shots.push({ x: shooter.x, y: shooter.y + 8, vy: 3.2 });
        }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.y += s.vy;
        if (s.y < 0 || s.y > H) { shots.splice(i, 1); continue; }
        if (s.vy < 0) {
          const hit = invaders.find(inv => inv.alive && Math.hypot(inv.x - s.x, inv.y - s.y) < 12);
          if (hit) {
            hit.alive = false; shots.splice(i, 1); score += 30;
            playArcadeSfx('boom'); hud.setScore(score);
          }
        } else if (Math.hypot(s.x - px, s.y - (H - 22)) < 14) {
          shots.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
      if (invaders.every(i => !i.alive)) { spawn(); playArcadeSfx('win'); }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#0f172a', true, tick);
      for (const inv of invaders) {
        if (!inv.alive) continue;
        ctx.fillStyle = '#4ade80'; ctx.fillRect(inv.x - 9, inv.y - 7, 18, 13);
        ctx.fillStyle = '#020617'; ctx.fillRect(inv.x - 5, inv.y - 3, 3, 3); ctx.fillRect(inv.x + 2, inv.y - 3, 3, 3);
      }
      ctx.fillStyle = '#22c55e';
      for (let b = 0; b < 4; b++) ctx.fillRect(46 + b * 86, H - 56, 34, 12);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(px - 14, H - 26, 28, 12);
      for (const s of shots) { ctx.fillStyle = s.vy < 0 ? '#facc15' : '#ef4444'; ctx.fillRect(s.x - 1.5, s.y - 4, 3, 8); }
    },
  };
}

// ============================================================================
// PART 2C: MAZE, HOPPER, PLATFORM & RACING CLASSICS (GAMES 18–25)
// ============================================================================

function createPacManEngine(): GameEngine {
  let px = 190, py = 150, vx = 2.2, vy = 0, score = 0, lives = 3, power = 0, tick = 0;
  let dots: { x: number; y: number; big: boolean; alive: boolean }[] = [];
  const ghosts = [
    { x: 60, y: 50, vx: 1.5, vy: 1.2, c: '#ef4444' },
    { x: 320, y: 250, vx: -1.5, vy: -1.2, c: '#f472b6' },
    { x: 320, y: 50, vx: -1.3, vy: 1.4, c: '#22d3ee' },
  ];
  const resetDots = () => {
    dots = [];
    for (let x = 32; x <= W - 32; x += 32) {
      for (let y = 32; y <= H - 32; y += 32) {
        const big = (x === 32 || x >= W - 64) && (y === 32 || y >= H - 64);
        dots.push({ x, y, big, alive: true });
      }
    }
  };
  return {
    init(hud) {
      px = 190; py = 150; vx = 2.2; vy = 0; score = 0; lives = 3; power = 0; resetDots();
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) { vx = -2.4; vy = 0; }
      if (inp.right) { vx = 2.4; vy = 0; }
      if (inp.up) { vx = 0; vy = -2.4; }
      if (inp.down) { vx = 0; vy = 2.4; }
      px = (px + vx + W) % W; py = Math.max(16, Math.min(H - 16, py + vy));
      if (power > 0) power--;
      for (const d of dots) {
        if (d.alive && Math.hypot(d.x - px, d.y - py) < 14) {
          d.alive = false; score += d.big ? 50 : 10;
          if (d.big) { power = 260; playArcadeSfx('power'); } else playArcadeSfx('blip');
          hud.setScore(score);
        }
      }
      for (const g of ghosts) {
        g.x += g.vx; g.y += g.vy;
        if (g.x < 16 || g.x > W - 16) g.vx *= -1;
        if (g.y < 16 || g.y > H - 16) g.vy *= -1;
        if (Math.hypot(g.x - px, g.y - py) < 16) {
          if (power > 0) {
            score += 200; g.x = 40; g.y = 40; playArcadeSfx('power'); hud.setScore(score);
          } else {
            lives--; px = 190; py = 150; playArcadeSfx('hurt'); hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
          }
        }
      }
      if (dots.every(d => !d.alive)) { resetDots(); playArcadeSfx('win'); }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#060914', '#0f172a');
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 3; ctx.strokeRect(8, 8, W - 16, H - 16);
      for (const d of dots) {
        if (!d.alive) continue;
        ctx.fillStyle = d.big ? '#fef08a' : '#fde68a';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.big ? 5.5 : 2.5, 0, Math.PI * 2); ctx.fill();
      }
      const m = 0.25 + Math.abs(Math.sin(tick * 0.25)) * 0.35;
      const ang = Math.atan2(vy, vx);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 11, ang + m, ang + Math.PI * 2 - m); ctx.closePath(); ctx.fill();
      for (const g of ghosts) {
        ctx.fillStyle = power > 0 ? '#2563eb' : g.c;
        ctx.beginPath(); ctx.arc(g.x, g.y, 10, 0, Math.PI * 2); ctx.fill();
      }
    },
  };
}

function createFroggerEngine(): GameEngine {
  let fx = 190, fy = 276, cd = 0, score = 0, lives = 3;
  const lanes = [
    { y: 232, vx: 2.0, w: 34, c: '#ef4444', items: [40, 180, 310] },
    { y: 196, vx: -2.4, w: 36, c: '#facc15', items: [80, 240] },
    { y: 120, vx: 1.7, w: 72, c: '#92400e', items: [30, 190] },
    { y: 84, vx: -1.9, w: 68, c: '#78350f', items: [60, 230] },
  ];
  return {
    init(hud) {
      fx = 190; fy = 276; score = 0; lives = 3; cd = 0;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (cd > 0) cd--;
      if (cd <= 0) {
        if (inp.up) { fy -= 36; cd = 9; playArcadeSfx('jump'); }
        else if (inp.down) { fy = Math.min(276, fy + 36); cd = 9; }
        else if (inp.left) { fx = Math.max(20, fx - 28); cd = 9; }
        else if (inp.right) { fx = Math.min(W - 20, fx + 28); cd = 9; }
      }
      for (const l of lanes) {
        l.items = l.items.map(x => ((x + l.vx + W + 80) % (W + 80)) - 40);
      }
      if (fy > 175 && fy < 255) {
        const hit = lanes.slice(0, 2).some(l => Math.abs(l.y - fy) < 18 && l.items.some(x => Math.abs(x - fx) < l.w / 2 + 8));
        if (hit) { lives--; fx = 190; fy = 276; playArcadeSfx('hurt'); hud.setLives(lives); if (lives <= 0) hud.setGameOver(true); }
      }
      if (fy < 140 && fy > 60) {
        const logLane = lanes.slice(2).find(l => Math.abs(l.y - fy) < 18 && l.items.some(x => Math.abs(x - fx) < l.w / 2 + 6));
        if (logLane) fx += logLane.vx;
        else { lives--; fx = 190; fy = 276; playArcadeSfx('hurt'); hud.setLives(lives); if (lives <= 0) hud.setGameOver(true); }
      }
      if (fy <= 48) {
        score += 200; fx = 190; fy = 276; playArcadeSfx('win'); hud.setScore(score);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#0284c7', '#1e293b');
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, W, 56); ctx.fillRect(0, 146, W, 28); ctx.fillRect(0, 258, W, 42);
      for (const l of lanes) {
        ctx.fillStyle = l.c;
        for (const x of l.items) ctx.fillRect(x - l.w / 2, l.y - 11, l.w, 22);
      }
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(fx, fy, 10, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createDefenderEngine(): GameEngine {
  let px = 70, py = 140, cd = 0, score = 0, lives = 3, tick = 0;
  let shots: { x: number; y: number }[] = [];
  let landers: { x: number; y: number; vy: number }[] = [];
  return {
    init(hud) {
      px = 70; py = 140; shots = []; score = 0; lives = 3;
      landers = Array.from({ length: 5 }, (_, i) => ({ x: 180 + i * 48, y: 40 + i * 35, vy: 1.2 }));
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      if (inp.left) px = Math.max(16, px - 4);
      if (inp.right) px = Math.min(W - 16, px + 4);
      if (inp.up) py = Math.max(20, py - 3.6);
      if (inp.down) py = Math.min(H - 34, py + 3.6);
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px + 14, y: py }); cd = 9; playArcadeSfx('laser');
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].x += 8; if (shots[i].x > W) shots.splice(i, 1);
      }
      for (const l of landers) {
        l.x -= 1.3; l.y += l.vy;
        if (l.y < 24 || l.y > H - 40) l.vy *= -1;
        if (l.x < -14) l.x = W + 20;
        const hit = shots.findIndex(s => Math.hypot(s.x - l.x, s.y - l.y) < 15);
        if (hit !== -1) {
          shots.splice(hit, 1); l.x = W + 30; score += 150;
          playArcadeSfx('boom'); hud.setScore(score);
        }
        if (Math.hypot(l.x - px, l.y - py) < 16) {
          lives--; l.x = W + 40; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#0f172a', true, tick);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H - 22); ctx.lineTo(W, H - 22); ctx.stroke();
      for (const l of landers) { ctx.fillStyle = '#22c55e'; ctx.fillRect(l.x - 8, l.y - 8, 16, 16); }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(px + 14, py); ctx.lineTo(px - 10, py - 7); ctx.lineTo(px - 10, py + 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#facc15';
      for (const s of shots) ctx.fillRect(s.x, s.y - 1.5, 14, 3);
    },
  };
}

function createDonkeyKongEngine(): GameEngine {
  let px = 40, py = 262, pvy = 0, floor = 0, score = 0, lives = 3, spawn = 0;
  const floorY = [262, 198, 134, 70];
  const ladders = [310, 80, 290];
  let barrels: { x: number; y: number; vx: number }[] = [];
  return {
    init(hud) {
      px = 40; py = 262; pvy = 0; floor = 0; barrels = []; score = 0; lives = 3;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) px = Math.max(18, px - 3.2);
      if (inp.right) px = Math.min(W - 18, px + 3.2);
      if (inp.up && floor < 3 && Math.abs(px - ladders[floor]) < 20) {
        floor++; py = floorY[floor]; playArcadeSfx('blip');
      } else if (inp.fireJustPressed && py >= floorY[floor] - 1) {
        pvy = -7.5; playArcadeSfx('jump');
      }
      pvy += 0.45; py = Math.min(floorY[floor], py + pvy);
      if (py >= floorY[floor]) pvy = 0;
      if (++spawn > 75) { spawn = 0; barrels.push({ x: 70, y: floorY[3], vx: 2.2 }); }
      for (let i = barrels.length - 1; i >= 0; i--) {
        const b = barrels[i]; b.x += b.vx;
        if (b.x < 18 || b.x > W - 18) { b.vx *= -1; b.y += 64; }
        if (b.y > H) { barrels.splice(i, 1); continue; }
        if (Math.hypot(b.x - px, b.y - py) < 14) {
          lives--; barrels.splice(i, 1); playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
      if (floor === 3 && Math.abs(px - 190) < 28) {
        score += 500; floor = 0; py = floorY[0]; px = 40; playArcadeSfx('win'); hud.setScore(score);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#090d16', '#1e1b4b');
      ctx.fillStyle = '#dc2626';
      floorY.forEach(y => ctx.fillRect(14, y + 10, W - 28, 7));
      ctx.fillStyle = '#38bdf8';
      ladders.forEach((lx, i) => ctx.fillRect(lx - 6, floorY[i + 1] + 10, 12, 64));
      ctx.fillStyle = '#92400e'; ctx.fillRect(46, 34, 28, 36);
      ctx.fillStyle = '#f472b6'; ctx.fillRect(182, 46, 16, 24);
      for (const b of barrels) { ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(b.x, b.y, 7, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(px - 7, py - 14, 14, 24);
    },
  };
}

function createDigDugEngine(): GameEngine {
  let px = 190, py = 150, score = 0, lives = 3, cd = 0;
  let tunnels: { x: number; y: number }[] = [{ x: 190, y: 150 }];
  let foes = [{ x: 70, y: 90, vx: 1.4 }, { x: 300, y: 210, vx: -1.4 }, { x: 280, y: 70, vx: 1.2 }];
  return {
    init(hud) {
      px = 190; py = 150; score = 0; lives = 3; tunnels = [{ x: 190, y: 150 }];
      foes = [{ x: 70, y: 90, vx: 1.4 }, { x: 300, y: 210, vx: -1.4 }, { x: 280, y: 70, vx: 1.2 }];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      const moved = inp.left || inp.right || inp.up || inp.down;
      if (inp.left) px = Math.max(16, px - 2.6);
      if (inp.right) px = Math.min(W - 16, px + 2.6);
      if (inp.up) py = Math.max(46, py - 2.6);
      if (inp.down) py = Math.min(H - 16, py + 2.6);
      if (moved && tunnels.length < 400) tunnels.push({ x: px, y: py });
      if (cd > 0) cd--;
      if (inp.fireJustPressed && cd <= 0) {
        cd = 12; playArcadeSfx('laser');
        for (const f of foes) {
          if (Math.hypot(f.x - px, f.y - py) < 42) {
            score += 200; f.x = Math.random() * 320 + 30; f.y = 60 + Math.random() * 200;
            playArcadeSfx('boom'); hud.setScore(score);
          }
        }
      }
      for (const f of foes) {
        f.x += f.vx; if (f.x < 20 || f.x > W - 20) f.vx *= -1;
        if (Math.hypot(f.x - px, f.y - py) < 15) {
          lives--; px = 190; py = 150; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#38bdf8', '#0284c7');
      ctx.fillStyle = '#92400e'; ctx.fillRect(0, 42, W, H - 42);
      ctx.fillStyle = '#090d16';
      for (const t of tunnels) { ctx.beginPath(); ctx.arc(t.x, t.y, 13, 0, Math.PI * 2); ctx.fill(); }
      for (const f of foes) { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(f.x, f.y, 10, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createJoustEngine(): GameEngine {
  let px = 100, py = 180, pvx = 0, pvy = 0, score = 0, lives = 3;
  let foes = [{ x: 260, y: 120, vx: -1.6, vy: 0 }, { x: 300, y: 200, vx: -1.8, vy: 0 }];
  const plats = [{ x: 40, y: 240, w: 110 }, { x: 230, y: 240, w: 110 }, { x: 120, y: 145, w: 140 }];
  return {
    init(hud) {
      px = 100; py = 180; pvx = 0; pvy = 0; score = 0; lives = 3;
      foes = [{ x: 260, y: 120, vx: -1.6, vy: 0 }, { x: 300, y: 200, vx: -1.8, vy: 0 }];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (inp.left) pvx = Math.max(-3.5, pvx - 0.35);
      if (inp.right) pvx = Math.min(3.5, pvx + 0.35);
      if (inp.up || inp.fireJustPressed) { pvy = -4.2; playArcadeSfx('jump'); }
      pvy += 0.22; px = (px + pvx + W) % W; py = Math.max(16, Math.min(H - 16, py + pvy));
      for (const pl of plats) {
        if (pvy > 0 && px > pl.x && px < pl.x + pl.w && py > pl.y - 12 && py < pl.y + 4) {
          py = pl.y - 12; pvy = 0;
        }
      }
      for (const f of foes) {
        f.x = (f.x + f.vx + W) % W; f.y += Math.sin(f.x * 0.04) * 1.4;
        if (Math.hypot(f.x - px, f.y - py) < 18) {
          if (py <= f.y) {
            score += 250; f.x = Math.random() * W; f.y = 70 + Math.random() * 140;
            playArcadeSfx('power'); hud.setScore(score);
          } else {
            lives--; py = 120; pvy = 0; playArcadeSfx('hurt'); hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
          }
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#020617', '#312e81', true);
      ctx.fillStyle = '#b45309';
      for (const pl of plats) ctx.fillRect(pl.x, pl.y, pl.w, 10);
      for (const f of foes) { ctx.fillStyle = '#ef4444'; ctx.fillRect(f.x - 10, f.y - 8, 20, 16); }
      ctx.fillStyle = '#facc15'; ctx.fillRect(px - 10, py - 8, 20, 16);
    },
  };
}

function createQbertEngine(): GameEngine {
  let row = 0, col = 0, cd = 0, score = 0, lives = 3;
  let coilyRow = 4, coilyCol = 2, coilyT = 0;
  let lit: boolean[][] = Array.from({ length: 5 }, (_, r) => Array(r + 1).fill(false));
  const pos = (r: number, c: number) => ({ x: W / 2 + (c - r / 2) * 44, y: 54 + r * 42 });
  return {
    init(hud) {
      row = 0; col = 0; score = 0; lives = 3; coilyRow = 4; coilyCol = 2;
      lit = Array.from({ length: 5 }, (_, r) => Array(r + 1).fill(false));
      lit[0][0] = true; hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      if (cd > 0) cd--;
      if (cd <= 0 && (inp.left || inp.right || inp.up || inp.down)) {
        if (inp.down && row < 4) { row++; if (inp.right) col++; }
        else if (inp.up && row > 0) { row--; col = Math.min(col, row); }
        else if (inp.left && col > 0) col--;
        else if (inp.right && col < row) col++;
        cd = 11; playArcadeSfx('jump');
        if (!lit[row][col]) { lit[row][col] = true; score += 25; hud.setScore(score); }
        if (lit.every(r => r.every(Boolean))) {
          score += 300; lit = Array.from({ length: 5 }, (_, r) => Array(r + 1).fill(false));
          playArcadeSfx('win'); hud.setScore(score);
        }
      }
      if (++coilyT > 38) {
        coilyT = 0;
        if (coilyRow < row) coilyRow++; else if (coilyRow > row) coilyRow--;
        coilyCol = Math.max(0, Math.min(coilyRow, coilyCol + Math.sign(col - coilyCol)));
      }
      if (coilyRow === row && coilyCol === col) {
        lives--; row = 0; col = 0; coilyRow = 4; playArcadeSfx('hurt'); hud.setLives(lives);
        if (lives <= 0) hud.setGameOver(true);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#090d16', '#1e1b4b');
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c <= r; c++) {
          const p = pos(r, c);
          ctx.fillStyle = lit[r][c] ? '#facc15' : '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 16); ctx.lineTo(p.x + 20, p.y);
          ctx.lineTo(p.x, p.y + 16); ctx.lineTo(p.x - 20, p.y); ctx.closePath(); ctx.fill();
        }
      }
      const qp = pos(row, col);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(qp.x, qp.y - 8, 9, 0, Math.PI * 2); ctx.fill();
      const cp = pos(coilyRow, coilyCol);
      ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(cp.x, cp.y - 8, 9, 0, Math.PI * 2); ctx.fill();
    },
  };
}

function createPolePositionEngine(): GameEngine {
  let px = 190, curve = 0, score = 0, lives = 3, tick = 0;
  let rivals = [{ x: 160, z: 0.2 }, { x: 220, z: 0.65 }];
  return {
    init(hud) {
      px = 190; curve = 0; score = 0; lives = 3; tick = 0;
      rivals = [{ x: 160, z: 0.2 }, { x: 220, z: 0.65 }];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      curve = Math.sin(tick * 0.02) * 38;
      if (inp.left) px = Math.max(70, px - 4.5);
      if (inp.right) px = Math.min(W - 70, px + 4.5);
      const spd = inp.up || inp.fire ? 0.024 : 0.014;
      for (const r of rivals) {
        r.z += spd;
        if (r.z > 1.05) { r.z = 0.05; r.x = 120 + Math.random() * 140; score += 75; hud.setScore(score); }
        const rx = r.x + curve * (1 - r.z);
        if (r.z > 0.85 && Math.abs(rx - px) < 26) {
          lives--; r.z = 0.05; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#0284c7', '#38bdf8');
      ctx.fillStyle = '#16a34a'; ctx.fillRect(0, 125, W, H - 125);
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.moveTo(W / 2 - 26 + curve, 125); ctx.lineTo(W / 2 + 26 + curve, 125);
      ctx.lineTo(W - 30, H); ctx.lineTo(30, H); ctx.closePath(); ctx.fill();
      for (const r of rivals) {
        const y = 125 + r.z * (H - 125);
        const w = 12 + r.z * 26;
        ctx.fillStyle = '#3b82f6'; ctx.fillRect(r.x + curve * (1 - r.z) - w / 2, y - 14, w, 14);
      }
      ctx.fillStyle = '#ef4444'; ctx.fillRect(px - 18, H - 32, 36, 18);
    },
  };
}

// ============================================================================
// PART 3: UNIFIED 32-BIT ARCADE ENGINE REGISTRY & REACT SHELL
// ============================================================================

const ENGINES: Record<ArcadeGameId, () => GameEngine> = {
  pong: createPongEngine,
  breakout: createBreakoutEngine,
  combat: createCombatEngine,
  asteroids: createAsteroidsEngine,
  adventure: createAdventureEngine,
  missile_command: createMissileCommandEngine,
  battlezone: createBattlezoneEngine,
  tempest: createTempestEngine,
  centipede: createCentipedeEngine,
  yars_revenge: createYarsRevengeEngine,
  pitfall: createPitfallEngine,
  river_raid: createRiverRaidEngine,
  kaboom: createKaboomEngine,
  chopper_command: createChopperCommandEngine,
  enduro: createEnduroEngine,
  demon_attack: createDemonAttackEngine,
  space_invaders: createSpaceInvadersEngine,
  pacman: createPacManEngine,
  frogger: createFroggerEngine,
  defender: createDefenderEngine,
  donkey_kong: createDonkeyKongEngine,
  dig_dug: createDigDugEngine,
  joust: createJoustEngine,
  qbert: createQbertEngine,
  pole_position: createPolePositionEngine,
};

export default function KidGamesHub({ isDark = false }: KidGamesHubProps) {
  const [gameId, setGameId] = useState<ArcadeGameId>('pong');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [resetTick, setResetTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<ArcadeInput>({
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    fireJustPressed: false,
    tapX: null,
    tapY: null,
  });

  const activeMeta = ARCADE_25_CATALOG.find(g => g.id === gameId) ?? ARCADE_25_CATALOG[0];

  const setBtn = useCallback((key: 'left' | 'right' | 'up' | 'down' | 'fire', down: boolean) => {
    if (key === 'fire' && down && !inputRef.current.fire) {
      inputRef.current.fireJustPressed = true;
    }
    inputRef.current[key] = down;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') setBtn('left', true);
      if (e.key === 'ArrowRight' || e.key === 'd') setBtn('right', true);
      if (e.key === 'ArrowUp' || e.key === 'w') setBtn('up', true);
      if (e.key === 'ArrowDown' || e.key === 's') setBtn('down', true);
      if (e.key === ' ' || e.key === 'Enter') setBtn('fire', true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') setBtn('left', false);
      if (e.key === 'ArrowRight' || e.key === 'd') setBtn('right', false);
      if (e.key === 'ArrowUp' || e.key === 'w') setBtn('up', false);
      if (e.key === 'ArrowDown' || e.key === 's') setBtn('down', false);
      if (e.key === ' ' || e.key === 'Enter') setBtn('fire', false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [setBtn]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const hud: ArcadeHudCallbacks = { setScore, setLives, setWave, setGameOver };
    const engine = ENGINES[gameId]();
    engine.init(hud);

    let rafId = 0;
    const loop = () => {
      engine.update(inputRef.current, hud);
      inputRef.current.fireJustPressed = false;
      inputRef.current.tapX = null;
      inputRef.current.tapY = null;
      engine.draw(ctx);
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [gameId, resetTick]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    inputRef.current.tapX = ((e.clientX - rect.left) / rect.width) * W;
    inputRef.current.tapY = ((e.clientY - rect.top) / rect.height) * H;
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {ARCADE_25_CATALOG.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setGameId(item.id);
              setResetTick(t => t + 1);
            }}
            className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-extrabold transition ${
              gameId === item.id
                ? 'border-amber-400 bg-slate-900 text-amber-300 shadow-md'
                : isDark
                  ? 'border-slate-700 bg-slate-800/70 text-slate-200'
                  : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            <span>{item.emoji}</span>
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-amber-200">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Trophy size={14} /> {score}
          </span>
          <span className="text-sky-300">Wave {wave}</span>
          <span className="hidden text-slate-300 sm:inline">{activeMeta.hint}</span>
        </div>
        <div className="flex items-center gap-2">
          <span>{'❤️'.repeat(Math.max(0, Math.min(7, lives)))}</span>
          <button
            type="button"
            onClick={() => setResetTick(t => t + 1)}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl border-4 border-slate-900 bg-slate-950 shadow-xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handleCanvasPointer}
          onPointerMove={e => {
            if (e.buttons > 0) handleCanvasPointer(e);
          }}
          className="mx-auto block w-full max-w-[480px] touch-none"
        />
        {gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
            <div className="font-display text-xl font-black text-amber-400">GAME OVER</div>
            <div className="mt-1 text-xs font-bold text-slate-200">
              {activeMeta.title} · Score: {score}
            </div>
            <button
              type="button"
              onClick={() => setResetTick(t => t + 1)}
              className="mt-3 rounded-full bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow-lg"
            >
              Play Again
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-3xl border border-slate-800 bg-slate-900 p-3.5 text-white select-none">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            onPointerDown={() => setBtn('up', true)}
            onPointerUp={() => setBtn('up', false)}
            onPointerLeave={() => setBtn('up', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-amber-400 active:text-slate-950"
            aria-label="Up"
          >
            <ArrowUp size={20} />
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => setBtn('left', true)}
            onPointerUp={() => setBtn('left', false)}
            onPointerLeave={() => setBtn('left', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-amber-400 active:text-slate-950"
            aria-label="Left"
          >
            <ArrowLeft size={20} />
          </button>
          <button
            type="button"
            onPointerDown={() => setBtn('down', true)}
            onPointerUp={() => setBtn('down', false)}
            onPointerLeave={() => setBtn('down', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-amber-400 active:text-slate-950"
            aria-label="Down"
          >
            <ArrowDown size={20} />
          </button>
          <button
            type="button"
            onPointerDown={() => setBtn('right', true)}
            onPointerUp={() => setBtn('right', false)}
            onPointerLeave={() => setBtn('right', false)}
            className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 active:bg-amber-400 active:text-slate-950"
            aria-label="Right"
          >
            <ArrowRight size={20} />
          </button>
        </div>
        <button
          type="button"
          onPointerDown={() => setBtn('fire', true)}
          onPointerUp={() => setBtn('fire', false)}
          onPointerLeave={() => setBtn('fire', false)}
          className="flex h-20 w-24 flex-col items-center justify-center rounded-full bg-rose-600 font-display text-xs font-black text-white shadow-lg active:scale-95"
        >
          <Flame size={20} />
          ACTION
        </button>
      </div>
    </div>
  );
}
