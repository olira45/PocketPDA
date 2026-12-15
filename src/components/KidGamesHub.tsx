// ============================================================================
// POCKET PDA — 64-BIT ARCADE (ALL 25 CLASSICS IN ONE MODULAR FILE)
// Target: src/components/KidGamesHub.tsx
// Canvas: 380x300 @ 60fps | Audio: Web Audio API | Controls: Touch + D-Pad + Keys
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { CARTRIDGE_MANIFESTS, type ControlProfile } from '../lib/app-registry';
import { loadWingScore, saveWingScore, type ArcadeWing } from '../lib/arcade-scores';
import {
  createEngineSurface64,
  ParticlePool64,
  sampleControlProfile,
  sharedAudioBus64,
  type EightWayDir,
  type StickSample,
} from '../lib/engine-64bit';
import { DecagonAtariDeck, type ParlorShaderMode } from './DecagonAtariDeck';
import { createAuthenticPacManEngine } from '../lib/pacman-64-engine';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
  wing?: ArcadeWing;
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
  dx: number;
  dy: number;
  magnitude: number;
  eightWay: EightWayDir;
  isometricQuad: StickSample['isometricQuad'];
  difficultyA: boolean;
}

export interface ArcadeHudCallbacks {
  setScore: (s: number) => void;
  setLives: (l: number) => void;
  setWave: (w: number) => void;
  setGameOver: (over: boolean) => void;
}

let activeParticlePool: ParticlePool64 | null = null;

export function playArcadeSfx(
  kind: 'blip' | 'laser' | 'boom' | 'power' | 'jump' | 'hurt' | 'win'
): void {
  sharedAudioBus64.unlock();
  if (kind === 'boom') {
    sharedAudioBus64.playNoiseBurst(0.22, 650);
    sharedAudioBus64.playTone(130, 0.18, 'sawtooth', 'TIA_POKEY');
    activeParticlePool?.burst(W * 0.5, H * 0.45, 18, 28, 120);
    return;
  }
  if (kind === 'hurt') {
    sharedAudioBus64.playNoiseBurst(0.28, 420);
    sharedAudioBus64.playTone(190, 0.24, 'sawtooth', 'TIA_POKEY');
    activeParticlePool?.burst(W * 0.5, H * 0.65, 22, 0, 130);
    return;
  }
  if (kind === 'win') {
    sharedAudioBus64.playTone(523, 0.14, 'triangle', 'TIA_POKEY');
    sharedAudioBus64.playTone(784, 0.24, 'triangle', 'TIA_POKEY');
    activeParticlePool?.burst(W * 0.5, H * 0.4, 28, 48, 145);
    return;
  }
  const cfg: Record<'blip' | 'laser' | 'power' | 'jump', [OscillatorType, number, number]> = {
    blip: ['triangle', 520, 0.06],
    laser: ['square', 780, 0.08],
    power: ['sine', 660, 0.18],
    jump: ['triangle', 390, 0.1],
  };
  const [type, freq, dur] = cfg[kind];
  sharedAudioBus64.playTone(freq, dur, type, 'TIA_POKEY');
  if (kind === 'power') activeParticlePool?.burst(W * 0.5, H * 0.5, 14, 195, 95);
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

function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  rows: readonly string[],
  cx: number,
  cy: number,
  px: number,
  palette: Record<string, string>,
  flipX = false
) {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const startX = Math.round(cx - (w * px) / 2);
  const startY = Math.round(cy - (h * px) / 2);
  for (let r = 0; r < h; r++) {
    const row = rows[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[flipX ? row.length - 1 - c : c];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + c * px, startY + r * px, px, px);
    }
  }
}

const ATARI_SPRITES = {
  knight: [
    '..2222..',
    '.221122.',
    '.222222.',
    '..1111..',
    '.333333.',
    '3.3333.3',
    '..3..3..',
    '.44..44.',
  ],
  dragon: [
    '..11....11.',
    '.1111..111.',
    '112111111..',
    '1111111111.',
    '.1111111111',
    '..111111..1',
    '..11..11...',
    '.11....11..',
  ],
  sword: [
    '......11',
    '.....11.',
    '....11..',
    '..211...',
    '.222....',
    '22.2....',
  ],
  chalice: [
    '11111111',
    '11222211',
    '.111111.',
    '..1111..',
    '...11...',
    '..1111..',
    '.111111.',
  ],
  harry: [
    '..1111..',
    '.111111.',
    '..2222..',
    '.333333.',
    '2.3333.2',
    '..3333..',
    '..4..4..',
    '.44..44.',
  ],
  croc: [
    '...11..11.....',
    '.11111111111..',
    '11211111111111',
    '.11111111111..',
  ],
  chopper: [
    '22222222222222',
    '......22......',
    '11...111111...',
    '.11111333111..',
    '...111111111..',
    '....44..44....',
  ],
  jet: [
    '....11....',
    '..1111....',
    '11221111..',
    '..1111....',
    '....11....',
  ],
  ape: [
    '..111111..',
    '.11222211.',
    '1121221211',
    '1111111111',
    '.11111111.',
    '11.1111.11',
    '1..1..1..1',
  ],
  pauline: [
    '..111..',
    '.12221.',
    '..222..',
    '.33333.',
    '.33333.',
    '..2.2..',
  ],
  ostrich: [
    '....22.',
    '...221.',
    '...22..',
    '.33333.',
    '333333.',
    '..1..1.',
    '.1....1',
  ],
  invader: [
    '..1...1..',
    '...1.1...',
    '..11111..',
    '.11.1.11.',
    '111111111',
    '1.11111.1',
    '1.1...1.1',
    '...1.1...',
  ],
  digdug: [
    '..1111..',
    '.122221.',
    '11333311',
    '.111111.',
    '4112211.',
    '..1..1..',
  ],
  pooka: [
    '..1111..',
    '.111111.',
    '12211221',
    '12311231',
    '11111111',
    '.11..11.',
  ],
  f1car: [
    '..1111..',
    '22.11.22',
    '22133122',
    '..1111..',
    '22111122',
    '22144122',
  ],
} as const;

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
      if (Math.abs(inp.dy) > 0.01) py = Math.max(10, Math.min(H - 66, ((inp.dy + 1) * 0.5) * (H - 76) + 10));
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
      if (Math.abs(inp.dx) > 0.01) px = Math.max(8, Math.min(W - 78, ((inp.dx + 1) * 0.5) * (W - 86) + 8));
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
  // Multi-room 1980 Adventure Tribute:
  // Room 0: Gold Castle Exterior (Gold Gate, Eastern Secret Barrier Wall)
  // Room 1: White/Silver Castle & Dragon Hall (Sword + Gold Key)
  // Room 2: Black Castle Catacomb (Hidden 1-Pixel Grey Dot Easter Egg!)
  // Room 3: Secret Warren Robinett Shrine Room
  type AdvRoom = 'GOLD_CASTLE' | 'WHITE_HALL' | 'BLACK_CATACOMB' | 'SECRET_SHRINE';
  let room: AdvRoom = 'GOLD_CASTLE';
  let px = 68, py = 225, hasKey = false, hasSword = false, hasGreyDot = false, gateOpen = false;
  let secretOpen = false, dragonAlive = true, dx = 270, dy = 155, dvx = 1.65, dvy = 1.3;
  let score = 0, lives = 3, wave = 1, tick = 0;

  return {
    init(hud) {
      room = 'GOLD_CASTLE';
      px = 68; py = 225; hasKey = false; hasSword = false; hasGreyDot = false;
      gateOpen = false; secretOpen = false; dragonAlive = true;
      dx = 270; dy = 155; dvx = 1.65; dvy = 1.3;
      score = 0; lives = 3; wave = 1; tick = 0;
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      const spd = 3.2;
      if (inp.left) px -= spd;
      if (inp.right) px += spd;
      if (inp.up) py -= spd;
      if (inp.down) py += spd;

      // Room transitions (Left <-> White Hall, Bottom <-> Black Catacomb, Right Barrier -> Secret Shrine)
      if (room === 'GOLD_CASTLE') {
        if (px < 10) { room = 'WHITE_HALL'; px = W - 22; }
        else if (py > H - 10) { room = 'BLACK_CATACOMB'; py = 22; }
        else if (px > W - 18 && py > 130 && py < 240 && (hasGreyDot || secretOpen)) {
          if (!secretOpen) {
            secretOpen = true; score += 1000; playArcadeSfx('win'); hud.setScore(score);
          }
          room = 'SECRET_SHRINE'; px = 34;
        } else {
          px = Math.max(8, Math.min(W - 14, px));
          py = Math.max(16, Math.min(H - 8, py));
        }

        // Gold Key (also reachable directly in White Hall or Gold courtyard edge on wave 1)
        if (!hasKey && Math.hypot(px - 62, py - 68) < 20) {
          hasKey = true; score += 100; playArcadeSfx('power'); hud.setScore(score);
        }
        // Unlock Gold Castle Gate
        if (hasKey && !gateOpen && Math.hypot(px - 225, py - 102) < 26) {
          gateOpen = true; score += 150; playArcadeSfx('blip'); hud.setScore(score);
        }
        // Grab Enchanted Chalice inside Gold Castle
        if (gateOpen && Math.hypot(px - 225, py - 48) < 22) {
          score += 500; wave++; hasKey = false; gateOpen = false; dragonAlive = true;
          px = 68; py = 225; dvx *= 1.08; dvy *= 1.08; playArcadeSfx('win');
          hud.setScore(score); hud.setWave(wave);
        }
      } else if (room === 'WHITE_HALL') {
        if (px > W - 10) { room = 'GOLD_CASTLE'; px = 22; }
        else {
          px = Math.max(16, Math.min(W - 8, px));
          py = Math.max(20, Math.min(H - 18, py));
        }
        if (!hasSword && Math.hypot(px - 105, py - 150) < 22) {
          hasSword = true; score += 125; playArcadeSfx('power'); hud.setScore(score);
        }
        if (!hasKey && Math.hypot(px - 265, py - 88) < 22) {
          hasKey = true; score += 100; playArcadeSfx('power'); hud.setScore(score);
        }
      } else if (room === 'BLACK_CATACOMB') {
        if (py < 12) { room = 'GOLD_CASTLE'; py = H - 22; }
        else {
          px = Math.max(16, Math.min(W - 16, px));
          py = Math.max(10, Math.min(H - 18, py));
        }
        // Warren Robinett's 1980 1-Pixel Grey Dot at (318, 242) inside Black Castle Catacomb!
        if (!hasGreyDot && Math.hypot(px - 318, py - 242) < 16) {
          hasGreyDot = true; score += 250; playArcadeSfx('power'); hud.setScore(score);
        }
      } else if (room === 'SECRET_SHRINE') {
        if (px < 14) { room = 'GOLD_CASTLE'; px = W - 30; }
        else {
          px = Math.max(12, Math.min(W - 16, px));
          py = Math.max(20, Math.min(H - 18, py));
        }
      }

      // Red Dragon patrol across castles (unless slain by Sword!)
      if (dragonAlive && (room === 'GOLD_CASTLE' || room === 'WHITE_HALL')) {
        dx += dvx; dy += dvy;
        if (dx < 34 || dx > W - 34) dvx *= -1;
        if (dy < 36 || dy > H - 34) dvy *= -1;
        if (Math.hypot(px - dx, py - dy) < 22) {
          if (hasSword) {
            dragonAlive = false; score += 300; playArcadeSfx('boom'); hud.setScore(score);
          } else {
            lives--; px = 68; py = 225; room = 'GOLD_CASTLE';
            playArcadeSfx('hurt'); hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
          }
        }
      }
    },
    draw(ctx) {
      if (room === 'GOLD_CASTLE') {
        drawBackdrop(ctx, '#1e293b', '#0f172a');
        // Gold Castle battlements
        ctx.fillStyle = '#ca8a04';
        ctx.fillRect(160, 18, 130, 82);
        for (let b = 0; b < 5; b++) ctx.fillRect(160 + b * 28, 10, 18, 10);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(184, 34, 82, 54);
        // Gate portcullis
        ctx.fillStyle = gateOpen ? '#0f172a' : '#fef08a';
        ctx.fillRect(208, 76, 34, 24);
        if (!gateOpen) {
          ctx.fillStyle = '#78350f';
          for (let gx = 212; gx <= 236; gx += 6) ctx.fillRect(gx, 76, 2, 24);
        }
        drawPixelSprite(ctx, ATARI_SPRITES.chalice, 225, 52, 2.5, { '1': '#facc15', '2': '#fef9c3' });
        if (!hasKey) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(62, 68, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(62, 66, 16, 4); ctx.fillRect(72, 70, 3, 4);
        }
        // Eastern Golden Barrier Wall (opens when holding the 1px Grey Dot!)
        ctx.fillStyle = hasGreyDot || secretOpen ? 'rgba(148,163,184,0.4)' : '#eab308';
        ctx.fillRect(W - 8, 125, 8, 118);
        ctx.fillStyle = 'rgba(226,232,240,0.65)';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('◀ WHITE HALL', 8, 152);
        ctx.fillText('▼ CATACOMB', 148, H - 6);
        if (hasGreyDot) ctx.fillText('SHRINE ▶', W - 58, 185);
      } else if (room === 'WHITE_HALL') {
        drawBackdrop(ctx, '#334155', '#1e293b');
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(42, 24, 150, 62);
        for (let b = 0; b < 5; b++) ctx.fillRect(42 + b * 32, 16, 18, 10);
        if (!hasSword) {
          drawPixelSprite(ctx, ATARI_SPRITES.sword, 105, 150, 3, { '1': '#e2e8f0', '2': '#f59e0b' });
        }
        if (!hasKey) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath(); ctx.arc(265, 88, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(265, 86, 16, 4);
        }
        ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 9px monospace';
        ctx.fillText('SILVER CASTLE · SWORD & KEY', 18, 22);
        ctx.fillText('GOLD CASTLE ▶', W - 86, 152);
      } else if (room === 'BLACK_CATACOMB') {
        drawBackdrop(ctx, '#020617', '#090d16');
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(24, 52, W - 48, 14);
        ctx.fillRect(24, 52, 14, H - 80);
        ctx.fillRect(W - 38, 52, 14, H - 80);
        ctx.fillRect(110, 120, 160, 14);
        ctx.fillRect(110, 195, 145, 14);
        // The iconic 1-pixel Grey Dot Easter Egg!
        if (!hasGreyDot) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(318, 242, 2, 2);
        }
        ctx.fillStyle = '#64748b'; ctx.font = 'bold 9px monospace';
        ctx.fillText('▲ GOLD CASTLE', 148, 20);
        ctx.fillText('BLACK CASTLE CATACOMB', 20, H - 10);
      } else {
        drawBackdrop(ctx, '#020617', '#1e1b4b');
        const colors = ['#f43f5e', '#f59e0b', '#facc15', '#22c55e', '#38bdf8', '#a855f7'];
        const c = colors[Math.floor(tick / 6) % colors.length];
        ctx.strokeStyle = c; ctx.lineWidth = 3;
        ctx.strokeRect(18, 22, W - 36, H - 44);
        ctx.fillStyle = c; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center';
        ctx.fillText('CREATED BY WARREN ROBINETT', W / 2, 118);
        ctx.fillStyle = colors[(Math.floor(tick / 6) + 2) % colors.length];
        ctx.font = 'bold 12px monospace';
        ctx.fillText('HOMAGE BY O. LIRA · 1980 DOT FOUND', W / 2, 148);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 9px monospace';
        ctx.fillText('◀ BACK TO GOLD CASTLE', 24, H - 30);
      }

      if (dragonAlive && (room === 'GOLD_CASTLE' || room === 'WHITE_HALL')) {
        drawPixelSprite(ctx, ATARI_SPRITES.dragon, dx, dy, 2.4, { '1': '#ef4444', '2': '#fef08a' }, dvx < 0);
      }
      // Hero Knight pixel sprite (carries golden aura when holding Key/Sword)
      drawPixelSprite(ctx, ATARI_SPRITES.knight, px, py, 2.2, {
        '1': hasKey ? '#fde047' : '#e2e8f0',
        '2': '#94a3b8',
        '3': hasSword ? '#38bdf8' : '#22c55e',
        '4': '#f59e0b',
      });
      if (hasSword) {
        drawPixelSprite(ctx, ATARI_SPRITES.sword, px + 14, py - 4, 2, { '1': '#f8fafc', '2': '#facc15' });
      }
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
      if (inp.magnitude > 0.01) {
        const gain = 5.4 * Math.pow(inp.magnitude, 1.35);
        cx = Math.max(12, Math.min(W - 12, cx + inp.dx * gain));
        cy = Math.max(12, Math.min(H - 36, cy + inp.dy * gain));
      }
      if (cd > 0) cd--;
      if ((inp.fireJustPressed || inp.fire) && cd <= 0) {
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
      // Wireframe Horizon & Distant Volcanoes
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 140);
      for (let mx = 0; mx <= W; mx += 38) {
        const peak = 140 - Math.abs(Math.sin((mx + yaw * 140) * 0.028)) * 32;
        ctx.lineTo(mx, peak);
      }
      ctx.lineTo(W, 140);
      ctx.stroke();
      // Ground Grid Perspective
      ctx.strokeStyle = 'rgba(34,197,94,0.32)';
      for (let gx = -4; gx <= 4; gx++) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + gx * 18 - (yaw * 40) % 24, 140);
        ctx.lineTo(W / 2 + gx * 85 - (yaw * 160) % 85, H);
        ctx.stroke();
      }
      // 3D Wireframe Enemy Tank
      const sx = W / 2 + (ex - yaw) * 260;
      const scale = Math.max(0.24, 72 / Math.max(20, ez));
      const tw = 42 * scale, th = 22 * scale;
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 1.8;
      ctx.strokeRect(sx - tw / 2, 140 - th * 0.45, tw, th * 0.45); // treads
      ctx.strokeRect(sx - tw * 0.4, 140 - th, tw * 0.8, th * 0.55); // hull
      ctx.strokeRect(sx - tw * 0.24, 140 - th * 1.45, tw * 0.48, th * 0.45); // turret
      ctx.beginPath();
      ctx.moveTo(sx, 140 - th * 1.25);
      ctx.lineTo(sx + tw * 0.05, 140 - th * 1.35);
      ctx.stroke();
      // Overhead Radar Scope
      ctx.strokeStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(W / 2, 34, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W / 2, 34); ctx.lineTo(W / 2 - 14, 15); ctx.moveTo(W / 2, 34); ctx.lineTo(W / 2 + 14, 15); ctx.stroke();
      const blipX = W / 2 + Math.max(-18, Math.min(18, (ex - yaw) * 24));
      const blipY = 34 - Math.max(2, Math.min(20, (1 - ez / 240) * 20));
      ctx.fillStyle = '#ef4444'; ctx.fillRect(blipX - 2, blipY - 2, 4, 4);
      // Gunsight Reticle
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(W / 2 - 16, 130); ctx.lineTo(W / 2 - 5, 130);
      ctx.moveTo(W / 2 + 5, 130); ctx.lineTo(W / 2 + 16, 130);
      ctx.moveTo(W / 2, 114); ctx.lineTo(W / 2, 125);
      ctx.moveTo(W / 2, 135); ctx.lineTo(W / 2, 146); ctx.stroke();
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
  let px = 96, py = 204, pvy = 0, grounded = true, facing = 1, worldX = 0, tick = 0, screenIdx = 1;
  let score = 0, lives = 3, vineGrab = false;
  let items: { x: number; kind: 'log' | 'croc' | 'gold' }[] = [
    { x: 240, kind: 'log' }, { x: 320, kind: 'gold' }, { x: 170, kind: 'croc' },
  ];
  return {
    init(hud) {
      px = 96; py = 204; pvy = 0; grounded = true; facing = 1; worldX = 0; tick = 0; screenIdx = 1;
      score = 0; lives = 3; vineGrab = false;
      items = [{ x: 240, kind: 'log' }, { x: 320, kind: 'gold' }, { x: 170, kind: 'croc' }];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      tick++;
      const moveX = Math.abs(inp.dx) > 0.05 ? inp.dx : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (Math.abs(moveX) > 0.05 && !vineGrab) {
        facing = moveX >= 0 ? 1 : -1;
        px += moveX * 3.4;
        worldX += moveX * 3.4;
      }
      if (px > W - 18) {
        px = 20;
        screenIdx = (screenIdx % 255) + 1;
        hud.setWave(screenIdx);
        items = [
          { x: 140 + Math.random() * 60, kind: Math.random() < 0.5 ? 'croc' : 'log' },
          { x: 250 + Math.random() * 80, kind: Math.random() < 0.45 ? 'gold' : 'log' },
        ];
      } else if (px < 14) {
        px = W - 22;
        screenIdx = screenIdx > 1 ? screenIdx - 1 : 255;
        hud.setWave(screenIdx);
      }
      const vineTipX = W * 0.52 + Math.sin(tick * 0.055) * 62;
      const vineTipY = 128 + Math.cos(tick * 0.055) * 20;
      if (vineGrab) {
        px = vineTipX;
        py = vineTipY + 18;
        if (inp.fireJustPressed || inp.down) {
          vineGrab = false; pvy = -4.2; playArcadeSfx('jump');
        }
      } else {
        if ((inp.up || inp.fireJustPressed) && grounded) {
          pvy = -8.8; grounded = false; playArcadeSfx('jump');
        }
        pvy += 0.44; py += pvy;
        if (!grounded && Math.hypot(px - vineTipX, py - 18 - vineTipY) < 22 && pvy > -2) {
          vineGrab = true; pvy = 0; playArcadeSfx('blip');
        }
        if (py >= 204) { py = 204; pvy = 0; grounded = true; }
      }
      const crocOpen = Math.floor(tick / 55) % 2 === 0;
      for (const it of items) {
        if (it.kind === 'log') {
          it.x -= inp.difficultyA ? 2.4 : 1.7;
          if (it.x < -20) it.x = W + 24;
        }
        if (Math.abs(it.x - px) < 16 && Math.abs(py - 204) < 18) {
          if (it.kind === 'gold') {
            score += 200; it.x = -999; playArcadeSfx('power'); hud.setScore(score);
          } else if (it.kind === 'croc' && !crocOpen) {
            score += 5; hud.setScore(score); // Safe to stand on closed croc jaws!
          } else {
            lives--; px = 42; py = 204; pvy = 0; grounded = true; vineGrab = false;
            playArcadeSfx('hurt'); hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
          }
        }
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#064e3b', '#022c22');
      // Parallax jungle trunks
      ctx.fillStyle = '#3f2314';
      for (let i = 0; i < 4; i++) {
        const tx = (((i * 105 - worldX * 0.25) % (W + 40)) + W + 40) % (W + 40) - 20;
        ctx.fillRect(tx, 18, 16, 198);
      }
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 214, W, 86);
      ctx.fillStyle = '#78350f'; ctx.fillRect(0, 232, W, 68);
      // Swinging vine
      const vineTipX = W * 0.52 + Math.sin(tick * 0.055) * 62;
      const vineTipY = 128 + Math.cos(tick * 0.055) * 20;
      ctx.strokeStyle = '#84cc16'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W * 0.52, 16); ctx.lineTo(vineTipX, vineTipY); ctx.stroke();
      const crocOpen = Math.floor(tick / 55) % 2 === 0;
      for (const it of items) {
        if (it.x < -40) continue;
        if (it.kind === 'gold') {
          ctx.fillStyle = '#ca8a04'; ctx.fillRect(it.x - 12, 195, 24, 13);
          ctx.fillStyle = '#facc15'; ctx.fillRect(it.x - 10, 196, 20, 9);
          ctx.fillStyle = '#fef9c3'; ctx.fillRect(it.x - 6, 198, 8, 2);
        } else if (it.kind === 'log') {
          ctx.fillStyle = '#78350f';
          ctx.beginPath(); ctx.arc(it.x, 204, 11, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(it.x, 204, 6, 0, Math.PI * 2); ctx.stroke();
        } else {
          drawPixelSprite(ctx, ATARI_SPRITES.croc, it.x, 208, 2.2, { '1': '#16a34a', '2': '#fef08a' });
          if (crocOpen) {
            ctx.fillStyle = '#ef4444'; ctx.fillRect(it.x - 6, 199, 12, 5);
            ctx.fillStyle = '#f8fafc'; ctx.fillRect(it.x - 4, 200, 2, 3); ctx.fillRect(it.x + 2, 200, 2, 3);
          }
        }
      }
      drawPixelSprite(ctx, ATARI_SPRITES.harry, px, py - 14, 3, {
        '1': '#fde68a',
        '2': '#fed7aa',
        '3': '#22c55e',
        '4': '#1e40af',
      }, facing < 0);
    },
  };
}

function createRiverRaidEngine(): GameEngine {
  let px = 190, fuel = 100, score = 0, lives = 3, cd = 0, wave = 1, dist = 0;
  let shots: { x: number; y: number }[] = [];
  let objs: { x: number; y: number; kind: 'jet' | 'fuel' | 'bridge' }[] = [];
  let spawn = 0;
  return {
    init(hud) {
      px = 190; fuel = 100; score = 0; lives = 3; wave = 1; dist = 0; shots = []; objs = [];
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },
    update(inp, hud) {
      const steer = Math.abs(inp.dx) > 0.05 ? inp.dx : (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      px = Math.max(58, Math.min(W - 58, px + steer * 4.0));
      const throttle = inp.up ? 4.2 : inp.down ? 1.25 : 2.4;
      dist += throttle;
      fuel -= 0.055 + throttle * 0.012;
      if (fuel <= 0) { lives--; fuel = 100; playArcadeSfx('hurt'); hud.setLives(lives); if (lives <= 0) hud.setGameOver(true); }
      if (cd > 0) cd--;
      if ((inp.fire || inp.fireJustPressed) && cd <= 0) {
        shots.push({ x: px, y: 244 }); cd = 10; playArcadeSfx('laser');
      }
      if (++spawn > 28) {
        spawn = 0;
        if (dist > wave * 620 && !objs.some(o => o.kind === 'bridge')) {
          objs.push({ x: W / 2, y: -18, kind: 'bridge' });
        } else {
          objs.push({ x: 70 + Math.random() * (W - 140), y: -15, kind: Math.random() < 0.3 ? 'fuel' : 'jet' });
        }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        shots[i].y -= 7;
        if (shots[i].y < 0) shots.splice(i, 1);
      }
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; o.y += throttle;
        const hitRadius = o.kind === 'bridge' ? 38 : 16;
        const hit = shots.findIndex(s => Math.abs(s.x - o.x) < hitRadius && Math.abs(s.y - o.y) < 16);
        if (hit !== -1) {
          shots.splice(hit, 1); objs.splice(i, 1);
          score += o.kind === 'bridge' ? 500 : o.kind === 'fuel' ? 80 : 60;
          if (o.kind === 'bridge') { wave++; hud.setWave(wave); playArcadeSfx('win'); }
          else playArcadeSfx('boom');
          hud.setScore(score); continue;
        }
        if (o.kind === 'fuel' && Math.hypot(o.x - px, o.y - 255) < 22) {
          fuel = Math.min(100, fuel + 1.8);
          if (Math.random() < 0.15) playArcadeSfx('blip');
        } else if (o.kind !== 'fuel' && Math.abs(o.x - px) < (o.kind === 'bridge' ? 140 : 18) && Math.abs(o.y - 255) < 16) {
          objs.splice(i, 1); lives--; playArcadeSfx('hurt'); hud.setLives(lives);
          if (lives <= 0) hud.setGameOver(true); continue;
        }
        if (o.y > H + 20) objs.splice(i, 1);
      }
    },
    draw(ctx) {
      drawBackdrop(ctx, '#0284c7', '#0369a1');
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, 48, H); ctx.fillRect(W - 48, 0, 48, H);
      for (const o of objs) {
        if (o.kind === 'bridge') {
          ctx.fillStyle = '#b45309'; ctx.fillRect(48, o.y - 10, W - 96, 20);
          ctx.fillStyle = '#facc15'; ctx.fillRect(W / 2 - 22, o.y - 6, 44, 12);
        } else if (o.kind === 'fuel') {
          ctx.fillStyle = '#ef4444'; ctx.fillRect(o.x - 10, o.y - 14, 20, 28);
          ctx.fillStyle = '#f8fafc'; ctx.fillRect(o.x - 6, o.y - 4, 12, 8);
        } else {
          ctx.fillStyle = '#facc15'; ctx.fillRect(o.x - 10, o.y - 10, 20, 20);
        }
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
      if (Math.abs(inp.dx) > 0.01) {
        bx = Math.max(10, Math.min(W - 66, ((inp.dx + 1) * 0.5) * (W - 76) + 10));
      } else {
        if (inp.left) bx = Math.max(10, bx - 6.8);
        if (inp.right) bx = Math.min(W - 66, bx + 6.8);
      }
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
      // Distant mesas & desert floor + rolling convoy trucks
      ctx.fillStyle = '#9a3412';
      ctx.beginPath(); ctx.moveTo(0, H - 36); ctx.lineTo(50, H - 62); ctx.lineTo(130, H - 36);
      ctx.lineTo(220, H - 56); ctx.lineTo(310, H - 36); ctx.fill();
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(0, H - 36, W, 36);
      for (let c = 0; c < 3; c++) {
        const cx = ((c * 125 + Math.floor(px * 0.2)) % (W - 40)) + 20;
        ctx.fillStyle = '#334155'; ctx.fillRect(cx - 10, H - 46, 20, 9);
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(cx + 6, H - 43, 5, 6);
      }
      // Gunship Chopper pixel sprite with animated rotor blur
      const rotorW = Math.floor(Date.now() / 65) % 2 === 0 ? '#f8fafc' : '#cbd5e1';
      drawPixelSprite(ctx, ATARI_SPRITES.chopper, px, py, 2.5, {
        '1': '#38bdf8',
        '2': rotorW,
        '3': '#fef08a',
        '4': '#94a3b8',
      });
      for (const j of jets) {
        drawPixelSprite(ctx, ATARI_SPRITES.jet, j.x, j.y, 2.3, { '1': '#ef4444', '2': '#fef08a' });
      }
      ctx.fillStyle = '#fef08a';
      for (const s of shots) ctx.fillRect(s.x, s.y - 1.5, 10, 3);
      // Authentic Atari bottom radar scanner
      ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(95, H - 30, 190, 22);
      ctx.strokeStyle = '#f59e0b'; ctx.strokeRect(95, H - 30, 190, 22);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(95 + (px / W) * 184, H - 22, 5, 4);
      ctx.fillStyle = '#ef4444';
      for (const j of jets) ctx.fillRect(95 + Math.max(0, Math.min(184, (j.x / W) * 184)), H - 26, 4, 4);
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
      const phase = tick % 960;
      const isNight = phase >= 480 && phase < 760;
      const isFog = phase >= 760;
      const skyTop = phase < 320 ? '#0284c7' : phase < 480 ? '#ea580c' : isNight ? '#020617' : '#64748b';
      drawBackdrop(ctx, skyTop, isNight ? '#0f172a' : '#1e293b', isNight, tick);
      ctx.fillStyle = isNight ? '#052e16' : isFog ? '#475569' : '#15803d';
      ctx.fillRect(0, 120, W, H - 120);
      ctx.fillStyle = isNight ? '#1e293b' : '#334155';
      ctx.beginPath(); ctx.moveTo(W / 2 - 28, 120); ctx.lineTo(W / 2 + 28, 120);
      ctx.lineTo(W - 35, H); ctx.lineTo(35, H); ctx.closePath(); ctx.fill();
      // Dashed lane centerlines & shoulder rumble bars
      for (let seg = 0; seg < 6; seg++) {
        const z0 = ((seg / 6) + ((tick * 0.025) % (1 / 6))) % 1;
        const ry = 120 + z0 * (H - 120);
        ctx.fillStyle = isNight ? '#475569' : '#f8fafc';
        ctx.fillRect(W / 2 - 2, ry, 4, 6 + z0 * 10);
      }
      for (const c of cars) {
        const y = 120 + c.z * (H - 120);
        const cx = W / 2 + c.lane * 55 * c.z;
        const w = 10 + c.z * 26, h = 6 + c.z * 16;
        if (isNight) {
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(cx - w * 0.35, y - h * 0.5, 4, 4);
          ctx.fillRect(cx + w * 0.2, y - h * 0.5, 4, 4);
        } else {
          drawPixelSprite(ctx, ATARI_SPRITES.f1car, cx, y - h * 0.5, Math.max(1.6, 1.5 + c.z * 2.4), {
            '1': c.color,
            '2': '#0f172a',
            '3': '#e2e8f0',
            '4': '#f8fafc',
          });
        }
      }
      if (isNight) {
        ctx.fillStyle = 'rgba(254,240,138,0.16)';
        ctx.beginPath(); ctx.moveTo(px - 14, H - 34); ctx.lineTo(px - 52, 130); ctx.lineTo(px + 52, 130); ctx.lineTo(px + 14, H - 34); ctx.closePath(); ctx.fill();
      }
      drawPixelSprite(ctx, ATARI_SPRITES.f1car, px, H - 22, 3.6, {
        '1': '#facc15',
        '2': '#0f172a',
        '3': '#e2e8f0',
        '4': '#ef4444',
      });
      if (isFog) {
        ctx.fillStyle = 'rgba(148,163,184,0.34)'; ctx.fillRect(0, 118, W, 92);
      }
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
        drawPixelSprite(ctx, ATARI_SPRITES.invader, inv.x, inv.y, 2, { '1': '#4ade80' });
      }
      ctx.fillStyle = '#22c55e';
      for (let b = 0; b < 4; b++) {
        const bx = 46 + b * 86;
        ctx.fillRect(bx, H - 56, 34, 10);
        ctx.fillRect(bx, H - 46, 10, 6);
        ctx.fillRect(bx + 24, H - 46, 10, 6);
      }
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(px - 14, H - 24, 28, 10);
      ctx.fillRect(px - 4, H - 31, 8, 7);
      for (const s of shots) { ctx.fillStyle = s.vy < 0 ? '#facc15' : '#ef4444'; ctx.fillRect(s.x - 1.5, s.y - 4, 3, 8); }
    },
  };
}

// ============================================================================
// PART 2C: MAZE, HOPPER, PLATFORM & RACING CLASSICS (GAMES 18–25)
// ============================================================================

function createPacManEngine(): GameEngine {
  return createAuthenticPacManEngine(playArcadeSfx);
}

// 16-Bit SNES/GBA Frogger DX: 110ms (7-frame @ 60Hz) discrete hop latch + 320ms hold guard
export const FROGGER_HOP_COOLDOWN_MS = 110;
const FROGGER_TAP_COOLDOWN_FRAMES = 7;   // ~116ms @ 60Hz fixed accumulator
const FROGGER_HOLD_REPEAT_FRAMES = 19;   // ~316ms intentional hold guard (stops runaway lane jumps)

function createFroggerEngine(): GameEngine {
  const ROW_Y = [28, 60, 92, 124, 156, 188, 220, 252, 278];
  // Row 0 = 5 Lilypad Home Berths
  // Rows 1,2,3 = Cedar River Logs
  // Row 4 = Safe Grassy Median
  // Rows 5,6,7 = Highway Traffic (Coupes & 18-Wheeler Rigs)
  // Row 8 = Safe Starting Roadside Grass
  let frogRow = 8;
  let fx = 190;
  let facing: 'N' | 'S' | 'E' | 'W' = 'N';
  let hopCooldown = 0;
  let dirWasHeld = false;
  let hopAnim = 0;
  let waterPhase = 0;
  let score = 0;
  let lives = 3;
  let wave = 1;
  let berthsFilled = [false, false, false, false, false];
  const BERTH_X = [46, 118, 190, 262, 334];

  const lanes = [
    // River Logs (rows 1..3) — calm, smooth 60Hz speeds
    { row: 1, river: true, vx: 0.92, w: 82, kind: 'LOG', c1: '#78350f', c2: '#b45309', items: [50, 230] },
    { row: 2, river: true, vx: -1.05, w: 92, kind: 'LOG', c1: '#7c2d12', c2: '#c2410c', items: [85, 275] },
    { row: 3, river: true, vx: 0.82, w: 76, kind: 'LOG', c1: '#78350f', c2: '#b45309', items: [35, 195, 340] },
    // Highway Vehicles (rows 5..7)
    { row: 5, river: false, vx: -1.18, w: 40, kind: 'COUPE', c1: '#dc2626', c2: '#fca5a5', items: [70, 250] },
    { row: 6, river: false, vx: 0.86, w: 62, kind: 'RIG', c1: '#d97706', c2: '#fde68a', items: [60, 245] },
    { row: 7, river: false, vx: -0.96, w: 40, kind: 'COUPE', c1: '#2563eb', c2: '#93c5fd', items: [40, 185, 325] },
  ];

  const resetFrogPos = () => {
    frogRow = 8;
    fx = 190;
    facing = 'N';
    hopAnim = 0;
    hopCooldown = FROGGER_TAP_COOLDOWN_FRAMES;
  };

  return {
    init(hud) {
      resetFrogPos();
      score = 0;
      lives = 3;
      wave = 1;
      dirWasHeld = false;
      berthsFilled = [false, false, false, false, false];
      hud.setScore(0);
      hud.setLives(3);
      hud.setWave(1);
      hud.setGameOver(false);
    },
    update(inp, hud) {
      waterPhase += 0.05;
      if (hopAnim > 0) hopAnim = Math.max(0, hopAnim - 0.14);
      if (hopCooldown > 0) hopCooldown--;

      const wantUp = inp.up || inp.fireJustPressed;
      const anyDir = wantUp || inp.down || inp.left || inp.right;
      if (!anyDir) {
        dirWasHeld = false;
      }

      if (anyDir && hopCooldown <= 0) {
        let moved = false;
        if (wantUp && frogRow > 0) {
          frogRow -= 1;
          facing = 'N';
          moved = true;
          score += 10;
          hud.setScore(score);
        } else if (inp.down && frogRow < 8) {
          frogRow += 1;
          facing = 'S';
          moved = true;
        } else if (inp.left) {
          fx = Math.max(22, fx - 26);
          facing = 'W';
          moved = true;
        } else if (inp.right) {
          fx = Math.min(W - 22, fx + 26);
          facing = 'E';
          moved = true;
        }

        if (moved) {
          hopAnim = 1;
          hopCooldown = dirWasHeld ? FROGGER_HOLD_REPEAT_FRAMES : FROGGER_TAP_COOLDOWN_FRAMES;
          dirWasHeld = true;
          playArcadeSfx('jump');
        }
      }

      const speedScale = (inp.difficultyA ? 1.18 : 0.92) * (1 + (wave - 1) * 0.08);
      for (const l of lanes) {
        const stepVx = l.vx * speedScale;
        l.items = l.items.map((x) => {
          let nx = x + stepVx;
          if (stepVx > 0 && nx > W + 54) nx = -54;
          if (stepVx < 0 && nx < -54) nx = W + 54;
          return nx;
        });

        if (frogRow === l.row) {
          if (l.river) {
            const onLog = l.items.some((x) => Math.abs(x - fx) <= l.w * 0.5 + 3);
            if (onLog) {
              fx = Math.max(18, Math.min(W - 18, fx + stepVx));
            } else {
              lives--;
              playArcadeSfx('hurt');
              hud.setLives(lives);
              resetFrogPos();
              if (lives <= 0) hud.setGameOver(true);
            }
          } else {
            const hitCar = l.items.some((x) => Math.abs(x - fx) <= l.w * 0.5 + 6);
            if (hitCar) {
              lives--;
              playArcadeSfx('hurt');
              hud.setLives(lives);
              resetFrogPos();
              if (lives <= 0) hud.setGameOver(true);
            }
          }
        }
      }

      // Top Lilypad Berth Check (Row 0)
      if (frogRow === 0) {
        let nearestIdx = 0;
        let bestDist = 999;
        BERTH_X.forEach((bx, idx) => {
          const d = Math.abs(bx - fx);
          if (d < bestDist) {
            bestDist = d;
            nearestIdx = idx;
          }
        });
        if (bestDist <= 30 && !berthsFilled[nearestIdx]) {
          berthsFilled[nearestIdx] = true;
          score += 200;
          playArcadeSfx('win');
          if (berthsFilled.every(Boolean)) {
            score += 500;
            wave += 1;
            berthsFilled = [false, false, false, false, false];
            hud.setWave(wave);
          }
          hud.setScore(score);
          resetFrogPos();
        } else {
          // Missed lilypad cove into river bank
          lives--;
          playArcadeSfx('hurt');
          hud.setLives(lives);
          resetFrogPos();
          if (lives <= 0) hud.setGameOver(true);
        }
      }
    },
    draw(ctx) {
      // 1. 16-Bit Layered River, Grass & Asphalt Tiles
      const riverGrad = ctx.createLinearGradient(0, 0, 0, 142);
      riverGrad.addColorStop(0, '#082f49');
      riverGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = riverGrad;
      ctx.fillRect(0, 0, W, 142);

      // Animated 16-Bit Water Shimmer Ripples
      ctx.fillStyle = 'rgba(125, 211, 252, 0.22)';
      for (let r = 0; r < 10; r++) {
        const rx = ((r * 47 + waterPhase * 18) % (W + 30)) - 15;
        const ry = 48 + (r % 3) * 32;
        ctx.fillRect(rx, ry, 18, 2);
      }

      // Top Crown Bank & 5 Recessed Lilypad Coves
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, W, 42);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, 39, W, 3);
      BERTH_X.forEach((bx, idx) => {
        ctx.fillStyle = '#082f49';
        ctx.fillRect(bx - 18, 6, 36, 36);
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(bx, 24, 12, 0.2, Math.PI * 1.85);
        ctx.fill();
        if (berthsFilled[idx]) {
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(bx - 7, 17, 14, 13);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(bx - 5, 15, 3, 3);
          ctx.fillRect(bx + 2, 15, 3, 3);
        }
      });

      // Safe Center Grassy Median (Row 4) & Starting Roadside Grass (Row 8)
      for (const gy of [142, 265]) {
        const gh = gy === 142 ? 28 : 35;
        ctx.fillStyle = '#14532d';
        ctx.fillRect(0, gy, W, gh);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(0, gy, W, 3);
        ctx.fillStyle = '#166534';
        for (let tx = 12; tx < W; tx += 28) {
          ctx.fillRect(tx, gy + 8, 6, 4);
          ctx.fillRect(tx + 14, gy + 16, 6, 4);
        }
      }

      // Asphalt Highway (Rows 5..7) + Dashed Gold Lane Dividers
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 170, W, 95);
      ctx.fillStyle = '#3f3f46';
      ctx.fillRect(0, 170, W, 2);
      ctx.fillRect(0, 263, W, 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
      for (const ly of [203, 235]) {
        for (let lx = 8; lx < W; lx += 26) ctx.fillRect(lx, ly, 14, 2);
      }

      // 2. 16-Bit Shaded River Logs & Highway Vehicles
      for (const l of lanes) {
        const cy = ROW_Y[l.row];
        for (const x of l.items) {
          const left = x - l.w / 2;
          if (l.kind === 'LOG') {
            ctx.fillStyle = '#451a03';
            ctx.fillRect(left - 1, cy - 11, l.w + 2, 22);
            ctx.fillStyle = l.c1;
            ctx.fillRect(left, cy - 10, l.w, 20);
            ctx.fillStyle = l.c2;
            ctx.fillRect(left + 3, cy - 8, l.w - 6, 4);
            ctx.fillRect(left + 8, cy + 2, l.w - 18, 3);
            // Cedar end-grain ring
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(left + l.w - 6, cy - 7, 4, 14);
          } else if (l.kind === 'RIG') {
            // 18-Wheeler Diesel Rig + Cab
            ctx.fillStyle = '#09090b';
            ctx.fillRect(left + 4, cy - 12, 10, 3);
            ctx.fillRect(left + l.w - 14, cy - 12, 10, 3);
            ctx.fillRect(left + 4, cy + 9, 10, 3);
            ctx.fillRect(left + l.w - 14, cy + 9, 10, 3);
            ctx.fillStyle = l.c1;
            ctx.fillRect(left, cy - 10, l.w - 14, 20);
            ctx.fillStyle = '#b45309';
            ctx.fillRect(left + l.w - 12, cy - 9, 12, 18);
            ctx.fillStyle = l.c2;
            ctx.fillRect(left + 2, cy - 8, l.w - 18, 4);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(left + l.w - 6, cy - 7, 4, 14);
          } else {
            // 16-Bit Shaded Turbo Coupe
            ctx.fillStyle = '#09090b';
            ctx.fillRect(left + 4, cy - 12, 8, 3);
            ctx.fillRect(left + l.w - 12, cy - 12, 8, 3);
            ctx.fillRect(left + 4, cy + 9, 8, 3);
            ctx.fillRect(left + l.w - 12, cy + 9, 8, 3);
            ctx.fillStyle = l.c1;
            ctx.fillRect(left, cy - 9, l.w, 18);
            ctx.fillStyle = l.c2;
            ctx.fillRect(left + 6, cy - 7, l.w - 12, 5);
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(left + 8, cy - 6, 7, 12);
            ctx.fillStyle = '#fef08a';
            const hlX = l.vx < 0 ? left : left + l.w - 3;
            ctx.fillRect(hlX, cy - 7, 3, 4);
            ctx.fillRect(hlX, cy + 3, 3, 4);
          }
        }
      }

      // 3. Articulated 16-Bit Emerald Frog Sprite
      const fy = ROW_Y[frogRow] - hopAnim * 6;
      const legStretch = hopAnim > 0.2 ? 4 : 0;
      ctx.fillStyle = '#15803d';
      // Hind & front limbs
      ctx.fillRect(fx - 11, fy - 8 - legStretch, 4, 6);
      ctx.fillRect(fx + 7, fy - 8 - legStretch, 4, 6);
      ctx.fillRect(fx - 11, fy + 3, 4, 6 + legStretch);
      ctx.fillRect(fx + 7, fy + 3, 4, 6 + legStretch);
      // Shaded emerald torso + dorsal highlight
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(fx - 8, fy - 8, 16, 16);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(fx - 5, fy - 5, 10, 9);
      // Directional golden 16-bit eyes
      ctx.fillStyle = '#facc15';
      const eyeY = facing === 'S' ? fy + 4 : fy - 8;
      ctx.fillRect(fx - 6, eyeY, 4, 4);
      ctx.fillRect(fx + 2, eyeY, 4, 4);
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
      // Girders + Rivets
      floorY.forEach(y => {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(14, y + 10, W - 28, 8);
        ctx.fillStyle = '#fca5a5';
        for (let rx = 20; rx < W - 24; rx += 16) ctx.fillRect(rx, y + 12, 4, 3);
      });
      // Ladders with crisp cyan rungs
      ctx.fillStyle = '#38bdf8';
      ladders.forEach((lx, i) => {
        const topY = floorY[i + 1] + 10;
        ctx.fillRect(lx - 7, topY, 2, 64);
        ctx.fillRect(lx + 5, topY, 2, 64);
        for (let ry = topY + 6; ry < topY + 62; ry += 9) {
          ctx.fillRect(lx - 7, ry, 14, 2);
        }
      });
      // Stacked oil barrel + Donkey Kong + Pauline
      ctx.fillStyle = '#b45309'; ctx.fillRect(20, 42, 16, 26);
      drawPixelSprite(ctx, ATARI_SPRITES.ape, 64, 52, 3.2, { '1': '#92400e', '2': '#fed7aa' });
      drawPixelSprite(ctx, ATARI_SPRITES.pauline, 190, 56, 3, { '1': '#78350f', '2': '#fed7aa', '3': '#f472b6' });
      for (const b of barrels) {
        ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#78350f'; ctx.fillRect(b.x - 5, b.y - 2, 10, 4);
      }
      drawPixelSprite(ctx, ATARI_SPRITES.harry, px, py - 2, 2.6, {
        '1': '#ef4444',
        '2': '#fed7aa',
        '3': '#2563eb',
        '4': '#ef4444',
      });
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
      // Layered Dig Dug Earth Strata
      ctx.fillStyle = '#ca8a04'; ctx.fillRect(0, 42, W, 78);
      ctx.fillStyle = '#a16207'; ctx.fillRect(0, 120, W, 88);
      ctx.fillStyle = '#78350f'; ctx.fillRect(0, 208, W, H - 208);
      ctx.fillStyle = '#090d16';
      for (const t of tunnels) { ctx.beginPath(); ctx.arc(t.x, t.y, 13, 0, Math.PI * 2); ctx.fill(); }
      for (const f of foes) {
        drawPixelSprite(ctx, ATARI_SPRITES.pooka, f.x, f.y, 2.3, { '1': '#ef4444', '2': '#fef08a', '3': '#0f172a' });
      }
      drawPixelSprite(ctx, ATARI_SPRITES.digdug, px, py, 2.4, {
        '1': '#f8fafc',
        '2': '#38bdf8',
        '3': '#fed7aa',
        '4': '#ef4444',
      });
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
      // Lava Pit glow & Stone Bridges
      ctx.fillStyle = '#dc2626'; ctx.fillRect(0, H - 10, W, 10);
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, H - 12, W, 3);
      for (const pl of plats) {
        ctx.fillStyle = '#78350f'; ctx.fillRect(pl.x, pl.y, pl.w, 10);
        ctx.fillStyle = '#d97706'; ctx.fillRect(pl.x + 2, pl.y, pl.w - 4, 3);
      }
      for (const f of foes) {
        drawPixelSprite(ctx, ATARI_SPRITES.ostrich, f.x, f.y, 2.5, { '1': '#22c55e', '2': '#64748b', '3': '#ef4444' }, f.vx < 0);
      }
      drawPixelSprite(ctx, ATARI_SPRITES.ostrich, px, py, 2.7, { '1': '#facc15', '2': '#f8fafc', '3': '#38bdf8' }, pvx < 0);
      // Knight's extended lance
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(pvx < 0 ? px - 18 : px + 8, py - 2, 11, 2);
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
      if (cd <= 0 && (inp.isometricQuad !== 'NONE' || inp.left || inp.right || inp.up || inp.down)) {
        if (inp.isometricQuad === 'SE' && row < 4) { row++; col = Math.min(row, col + 1); }
        else if (inp.isometricQuad === 'SW' && row < 4) { row++; }
        else if (inp.isometricQuad === 'NE' && row > 0) { row--; col = Math.min(col, row); }
        else if (inp.isometricQuad === 'NW' && row > 0) { row--; col = Math.max(0, Math.min(row, col - 1)); }
        else if (inp.down && row < 4) { row++; if (inp.right) col++; }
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
// PART 3: UNIFIED 64-BIT ARCADE ENGINE REGISTRY & REACT SHELL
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

export default function KidGamesHub({ isDark = false, wing = 'KID' }: KidGamesHubProps) {
  const [gameId, setGameId] = useState<ArcadeGameId>('pong');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => loadWingScore(wing, 'pong').bestScore);
  const [difficultyA, setDifficultyA] = useState(() => loadWingScore(wing, 'pong').difficultyA);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [shaderMode, setShaderMode] = useState<ParlorShaderMode>('CRT');
  const shaderRef = useRef<ParlorShaderMode>('CRT');
  shaderRef.current = shaderMode;
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const [coachEnabled, setCoachEnabled] = useState(false);
  const [resetTick, setResetTick] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const crtRef = useRef(crtEnabled);
  const diffRef = useRef(difficultyA);
  crtRef.current = crtEnabled;
  diffRef.current = difficultyA;

  const activeMeta = ARCADE_25_CATALOG.find(g => g.id === gameId) ?? ARCADE_25_CATALOG[0];
  const activeProfile: ControlProfile =
    CARTRIDGE_MANIFESTS.find(c => c.id === gameId)?.controlProfile ?? 'ANALOG_8WAY_THRUST';

  const inputRef = useRef<ArcadeInput>({
    left: false,
    right: false,
    up: false,
    down: false,
    fire: false,
    fireJustPressed: false,
    dx: 0,
    dy: 0,
    magnitude: 0,
    eightWay: 'NONE',
    isometricQuad: 'NONE',
    difficultyA,
  });

  useEffect(() => {
    const rec = loadWingScore(wing, gameId);
    setBestScore(rec.bestScore);
    setDifficultyA(rec.difficultyA);
  }, [wing, gameId]);

  useEffect(() => {
    if (score > 0) {
      const saved = saveWingScore(wing, gameId, score, difficultyA);
      setBestScore(saved.bestScore);
    }
  }, [score, wing, gameId, difficultyA]);

  const applyStickSample = useCallback((sample: StickSample, actionPressed: boolean) => {
    const inp = inputRef.current;
    if (actionPressed && !inp.fire) inp.fireJustPressed = true;
    inp.fire = actionPressed;
    inp.dx = sample.dx;
    inp.dy = sample.dy;
    inp.magnitude = sample.magnitude;
    inp.eightWay = sample.eightWay;
    inp.isometricQuad = sample.isometricQuad;
    inp.left = sample.eightWay === 'W' || sample.eightWay === 'NW' || sample.eightWay === 'SW';
    inp.right = sample.eightWay === 'E' || sample.eightWay === 'NE' || sample.eightWay === 'SE';
    inp.up = sample.eightWay === 'N' || sample.eightWay === 'NW' || sample.eightWay === 'NE';
    inp.down = sample.eightWay === 'S' || sample.eightWay === 'SW' || sample.eightWay === 'SE';
    inp.difficultyA = diffRef.current;
  }, []);

  const setBtn = useCallback((key: 'left' | 'right' | 'up' | 'down' | 'fire', down: boolean) => {
    sharedAudioBus64.unlock();
    const inp = inputRef.current;
    if (key === 'fire' && down && !inp.fire) inp.fireJustPressed = true;
    inp[key] = down;
    const kx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const ky = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const s = sampleControlProfile(kx, ky, activeProfile, inp.eightWay);
    inp.dx = s.dx;
    inp.dy = s.dy;
    inp.magnitude = s.magnitude;
    inp.eightWay = s.eightWay;
    inp.isometricQuad = s.isometricQuad;
    inp.difficultyA = diffRef.current;
  }, [activeProfile]);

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
    // Audi Q5 MMI Physical Rotary Dial support (scroll CW/CCW -> steer without touchscreen)
    let rotaryTimer: ReturnType<typeof setTimeout> | null = null;
    const onWheel = (e: WheelEvent) => {
      if (document.documentElement.getAttribute('data-tinpet-modality') !== 'CAR_DESK') return;
      const dir = Math.sign(e.deltaY || e.deltaX);
      if (!dir) return;
      applyStickSample(sampleControlProfile(dir * 0.85, 0, activeProfile), inputRef.current.fire);
      if (rotaryTimer) clearTimeout(rotaryTimer);
      rotaryTimer = setTimeout(() => {
        applyStickSample(sampleControlProfile(0, 0, activeProfile), inputRef.current.fire);
      }, 110);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      if (rotaryTimer) clearTimeout(rotaryTimer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [setBtn, applyStickSample, activeProfile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const surface = createEngineSurface64(canvas, W, H, 'ARCADE');
    const ctx = canvas.getContext('2d');
    const bloomCtx = surface.bloomCanvas.getContext('2d');
    if (!ctx) {
      surface.dispose();
      return;
    }

    activeParticlePool = surface.particles;
    const hud: ArcadeHudCallbacks = { setScore, setLives, setWave, setGameOver };
    const engine = ENGINES[gameId]();
    engine.init(hud);

    const scaleX = canvas.width / W;
    const scaleY = canvas.height / H;
    const bloomScaleX = surface.bloomCanvas.width / W;
    const bloomScaleY = surface.bloomCanvas.height / H;
    let accum = 0;
    const STEP = 1 / 60;

    surface.startLoop((dt) => {
      // Poll HTML5 Gamepad / NVIDIA Shield TV controller every frame
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const gp = navigator.getGamepads()?.[0];
        if (gp) {
          const ax = gp.axes[0] ?? 0;
          const ay = gp.axes[1] ?? 0;
          const fireBtn = Boolean(gp.buttons[0]?.pressed || gp.buttons[1]?.pressed);
          if (Math.hypot(ax, ay) > 0.16 || fireBtn) {
            applyStickSample(sampleControlProfile(ax, ay, activeProfile, inputRef.current.eightWay), fireBtn);
          }
        }
      }

      inputRef.current.difficultyA = diffRef.current;
      if (!pausedRef.current) {
        accum += dt;
        while (accum >= STEP) {
          engine.update(inputRef.current, hud);
          inputRef.current.fireJustPressed = false;
          surface.particles.step(STEP);
          accum -= STEP;
        }
      } else {
        accum = 0;
      }

      ctx.save();
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      // 16-Bit SNES/GBA Automatic Specular Bevel Pass for Classic Geometric Sprites
      const rawFillRect = ctx.fillRect.bind(ctx);
      let inBevel = false;
      if (gameId !== 'frogger') {
        ctx.fillRect = (rx: number, ry: number, rw: number, rh: number) => {
          rawFillRect(rx, ry, rw, rh);
          if (!inBevel && rw >= 8 && rw <= 150 && rh >= 6 && rh <= 85 && ctx.globalAlpha >= 0.85) {
            inBevel = true;
            const savedFill = ctx.fillStyle;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
            rawFillRect(rx, ry, rw, Math.min(2, rh * 0.25));
            rawFillRect(rx, ry, Math.min(2, rw * 0.2), rh);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
            rawFillRect(rx, ry + rh - Math.min(2, rh * 0.25), rw, Math.min(2, rh * 0.25));
            ctx.fillStyle = savedFill;
            inBevel = false;
          }
        };
      }
      engine.draw(ctx);
      ctx.fillRect = rawFillRect;

      if (bloomCtx) {
        bloomCtx.clearRect(0, 0, surface.bloomCanvas.width, surface.bloomCanvas.height);
        surface.particles.render(ctx, bloomCtx, bloomScaleX, bloomScaleY);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(surface.bloomCanvas, 0, 0, W, H);
        ctx.restore();
      } else {
        surface.particles.render(ctx);
      }

      if (shaderRef.current === 'CRT' && crtRef.current) {
        ctx.drawImage(surface.crtOverlay, 0, 0, W, H);
      } else if (shaderRef.current === 'GBA_LCD') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        for (let gx = 0; gx < W; gx += 3) ctx.fillRect(gx, 0, 1, H);
        for (let gy = 0; gy < H; gy += 3) ctx.fillRect(0, gy, W, 1);
      }
      ctx.restore();
      return true;
    });

    return () => {
      if (activeParticlePool === surface.particles) activeParticlePool = null;
      surface.dispose();
    };
  }, [gameId, resetTick, activeProfile, applyStickSample]);

  useEffect(() => {
    setPaused(false);
  }, [gameId, resetTick]);

  const cycleNextGame = useCallback(() => {
    const idx = ARCADE_25_CATALOG.findIndex(g => g.id === gameId);
    const next = ARCADE_25_CATALOG[(idx + 1) % ARCADE_25_CATALOG.length];
    setGameId(next.id);
    setResetTick(t => t + 1);
  }, [gameId]);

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

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-amber-200">
        <div className="flex items-center gap-3">
          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
            16-BIT / 64-BIT · {wing}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-400">
            <Trophy size={14} /> {score}
          </span>
          <span className="text-[11px] text-emerald-300">Best {bestScore}</span>
          {gameId !== 'pong' && <span className="text-sky-300">Wave {wave}</span>}
          <span className="hidden text-slate-300 sm:inline">{activeMeta.hint}</span>
        </div>
        <div className="flex items-center gap-2">
          {gameId !== 'pong' && <span>{'❤️'.repeat(Math.max(0, Math.min(7, lives)))}</span>}
        </div>
      </div>

      {/* Zero-Canvas-Touch Display Glass */}
      <div className="relative overflow-hidden rounded-3xl border-4 border-slate-900 bg-slate-950 shadow-xl">
        <canvas
          ref={canvasRef}
          className="mx-auto block aspect-[380/300] w-full max-w-[480px] pointer-events-none select-none"
        />
        {paused && !gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-4 text-center">
            <div className="font-display text-xl font-black tracking-wider text-amber-300">PAUSED</div>
            <p className="mt-1 text-xs font-semibold text-slate-300">Press ⏯ RESUME to continue</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="mt-3 rounded-full bg-amber-400 px-5 py-2 text-xs font-black text-slate-950 shadow-lg"
            >
              Resume
            </button>
          </div>
        )}
        {gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
            <div className="font-display text-xl font-black text-amber-400">GAME OVER</div>
            <div className="mt-1 text-xs font-bold text-slate-200">
              {activeMeta.title} · Score: {score} · Best: {bestScore}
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

      {/* Optional Arcade Coach Hint (Off by Default) */}
      {coachEnabled && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/75 px-3 py-2 text-[11px] text-emerald-100">
          <span className="font-bold text-emerald-300">🎓 Arcade Coach · {activeMeta.title}:</span>{' '}
          <span>
            {gameId === 'adventure'
              ? 'Grab the Gold Key to unlock the Gold Gate for the Chalice—or visit the Black Castle Catacomb (bottom) to hunt the 1-pixel Grey Dot Easter Egg for the eastern Gold Castle wall!'
              : activeMeta.hint + '. Anticipate enemy timing patterns and hold your line rather than mashing fire.'}
          </span>
        </div>
      )}

      {/* 10-Sided Decagon Atari Analog Stick + Console Switches */}
      <DecagonAtariDeck
        profile={activeProfile}
        difficultyA={difficultyA}
        crtEnabled={crtEnabled}
        shaderMode={shaderMode}
        paused={paused}
        coachEnabled={coachEnabled}
        onInputChange={applyStickSample}
        onSelectGame={cycleNextGame}
        onResetGame={() => setResetTick(t => t + 1)}
        onToggleDifficulty={() => setDifficultyA(d => !d)}
        onToggleCrt={() => setCrtEnabled(c => !c)}
        onTogglePause={() => setPaused(p => !p)}
        onToggleCoach={() => setCoachEnabled(c => !c)}
        onCycleShader={() =>
          setShaderMode((s) => {
            const next = s === 'CRT' ? 'GBA_LCD' : s === 'GBA_LCD' ? 'RAW_16BIT' : 'CRT';
            setCrtEnabled(next !== 'RAW_16BIT');
            return next;
          })
        }
      />
    </div>
  );
}
