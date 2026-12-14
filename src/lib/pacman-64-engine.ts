// src/lib/pacman-64-engine.ts — Mark VI Colossal v6.1.2
// Authentic 19x15 Arcade Pac-Man Engine (380x300 @ 20px tiles)

export interface PacHud {
  setScore: (n: number) => void;
  setLives: (n: number) => void;
  setWave: (n: number) => void;
  setGameOver: (v: boolean) => void;
}
export interface PacInput {
  left: boolean; right: boolean; up: boolean; down: boolean;
}
export interface PacSfx {
  (kind: 'blip' | 'power' | 'hurt' | 'win'): void;
}

export const GHOST_KAIBA_MODE_KEY = 'pocket_pda_ghost_kaiba_mode_v1';

export function isGhostKaibaModeActive(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    return localStorage.getItem(GHOST_KAIBA_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGhostKaibaModeActive(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(GHOST_KAIBA_MODE_KEY, enabled ? '1' : '0');
  } catch {}
}

const COLS = 19;
const ROWS = 15;
const T = 20;

const MAZE_TEMPLATE: ReadonlyArray<string> = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...B...#....#',
  '####.# ##-## #.####',
  'W   .  #PIC#  .   W',
  '####.# ##### #.####',
  '#....#...F...#....#',
  '#.##.###.#.###.##.#',
  '#o.......P.......o#',
  '#.##.#.#####.#.##.#',
  '#....#.......#....#',
  '###################',
];

type Dir = 0 | 1 | 2 | 3; // 0:R, 1:D, 2:L, 3:U
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];
const OPP: Dir[] = [2, 3, 0, 1];

const FRUITS = [
  { sym: '🍒', pts: 100 },
  { sym: '🍓', pts: 300 },
  { sym: '🍊', pts: 500 },
  { sym: '🍎', pts: 700 },
  { sym: '🍈', pts: 1000 },
];

type GhostId = 'BLINKY' | 'PINKY' | 'INKY' | 'CLYDE';
type GhostMode = 'HOUSE' | 'ACTIVE' | 'FRIGHT' | 'EYES';

interface Ghost {
  id: GhostId;
  color: string;
  x: number;
  y: number;
  dir: Dir;
  mode: GhostMode;
  releaseTick: number;
  scatter: { c: number; r: number };
}

interface Popup {
  x: number; y: number; text: string; color: string; ttl: number;
}

function cellAt(c: number, r: number): string {
  if (r < 0 || r >= ROWS) return '#';
  const wc = ((c % COLS) + COLS) % COLS;
  return MAZE_TEMPLATE[r][wc];
}

function canEnter(c: number, r: number, allowGate: boolean): boolean {
  const ch = cellAt(c, r);
  if (ch === '#') return false;
  if (ch === '-') return allowGate;
  return true;
}

export function createAuthenticPacManEngine(playSfx: PacSfx) {
  let pellets: number[][] = [];
  let totalPellets = 0;
  let eatenPellets = 0;
  let px = 9.5 * T, py = 11.5 * T;
  let pDir: Dir = 2, wantDir: Dir = 2;
  let score = 0, lives = 3, wave = 1, tick = 0;
  let frightTimer = 0, ghostCombo = 0, readyTimer = 45;
  let fruitTimer = 0, fruitSpawned = 0;
  let popups: Popup[] = [];
  let ghosts: Ghost[] = [];

  const resetActors = () => {
    px = 9.5 * T; py = 11.5 * T;
    pDir = 2; wantDir = 2;
    frightTimer = 0; ghostCombo = 0; readyTimer = 38;
    ghosts = [
      { id: 'BLINKY', color: '#ef4444', x: 9.5 * T, y: 5.5 * T, dir: 2, mode: 'ACTIVE', releaseTick: 0, scatter: { c: 17, r: 1 } },
      { id: 'PINKY',  color: '#f472b6', x: 9.5 * T, y: 7.5 * T, dir: 3, mode: 'HOUSE',  releaseTick: 50, scatter: { c: 1, r: 1 } },
      { id: 'INKY',   color: '#22d3ee', x: 8.5 * T, y: 7.5 * T, dir: 0, mode: 'HOUSE',  releaseTick: 160, scatter: { c: 17, r: 13 } },
      { id: 'CLYDE',  color: '#fb923c', x: 10.5 * T, y: 7.5 * T, dir: 2, mode: 'HOUSE',  releaseTick: 270, scatter: { c: 1, r: 13 } },
    ];
  };

  const resetMaze = () => {
    pellets = [];
    totalPellets = 0; eatenPellets = 0; fruitTimer = 0; fruitSpawned = 0;
    for (let r = 0; r < ROWS; r++) {
      const row: number[] = [];
      for (let c = 0; c < COLS; c++) {
        const ch = MAZE_TEMPLATE[r][c];
        if (ch === '.') { row.push(1); totalPellets++; }
        else if (ch === 'o') { row.push(2); totalPellets++; }
        else row.push(0);
      }
      pellets.push(row);
    }
    resetActors();
  };

  const addPopup = (x: number, y: number, text: string, color: string) => {
    popups.push({ x, y, text, color, ttl: 48 });
  };

  const chooseGhostDir = (g: Ghost, col: number, row: number): Dir => {
    const allowGate = g.mode === 'EYES';
    const valid: Dir[] = [];
    for (const d of [3, 2, 1, 0] as Dir[]) {
      if (d === OPP[g.dir]) continue;
      if (canEnter(col + DX[d], row + DY[d], allowGate)) valid.push(d);
    }
    if (valid.length === 0) return OPP[g.dir];
    if (g.mode === 'FRIGHT' && !isGhostKaibaModeActive()) return valid[Math.floor(Math.random() * valid.length)];

    let tc = g.scatter.c, tr = g.scatter.r;
    const pc = Math.floor(px / T), pr = Math.floor(py / T);
    const scatterPhase = !isGhostKaibaModeActive() && (tick % 620) < 120;

    if (g.mode === 'EYES') { tc = 9; tr = 7; }
    else if (isGhostKaibaModeActive()) {
      tc = pc; tr = pr;
    } else if (!scatterPhase) {
      if (g.id === 'BLINKY') { tc = pc; tr = pr; }
      else if (g.id === 'PINKY') { tc = pc + DX[pDir] * 4; tr = pr + DY[pDir] * 4; }
      else if (g.id === 'INKY') {
        const bl = ghosts[0];
        const bc = Math.floor(bl.x / T), br = Math.floor(bl.y / T);
        const pivotC = pc + DX[pDir] * 2, pivotR = pr + DY[pDir] * 2;
        tc = pivotC * 2 - bc; tr = pivotR * 2 - br;
      } else {
        const d2 = (col - pc) ** 2 + (row - pr) ** 2;
        if (d2 > 30) { tc = pc; tr = pr; }
      }
    }

    let best = valid[0], bestDist = Infinity;
    for (const d of valid) {
      const nc = col + DX[d], nr = row + DY[d];
      const dist = (nc - tc) ** 2 + (nr - tr) ** 2;
      if (dist < bestDist) { bestDist = dist; best = d; }
    }
    return best;
  };

  return {
    init(hud: PacHud) {
      score = 0; lives = 3; wave = 1; tick = 0; popups = [];
      resetMaze();
      hud.setScore(0); hud.setLives(3); hud.setWave(1); hud.setGameOver(false);
    },

    update(inp: PacInput, hud: PacHud) {
      tick++;
      for (const p of popups) { p.y -= 0.35; p.ttl--; }
      popups = popups.filter((p) => p.ttl > 0);

      if (inp.right) wantDir = 0;
      else if (inp.down) wantDir = 1;
      else if (inp.left) wantDir = 2;
      else if (inp.up) wantDir = 3;

      if (readyTimer > 0) { readyTimer--; return; }
      if (frightTimer > 0) {
        frightTimer--;
        if (frightTimer === 0) {
          for (const g of ghosts) if (g.mode === 'FRIGHT') g.mode = 'ACTIVE';
        }
      }

      // Pac-Man movement with 0.35-tile pre-turn corner buffering
      const pSpeed = 1.95 + Math.min(0.45, (wave - 1) * 0.12);
      const col = Math.floor(px / T), row = Math.floor(py / T);
      const cx = (col + 0.5) * T, cy = (row + 0.5) * T;
      const snapTol = 0.35 * T;

      if (wantDir === OPP[pDir]) {
        pDir = wantDir;
      } else if (wantDir !== pDir && Math.abs(px - cx) <= snapTol && Math.abs(py - cy) <= snapTol) {
        if (canEnter(col + DX[wantDir], row + DY[wantDir], false)) {
          pDir = wantDir;
          px = cx; py = cy;
        }
      }

      const nx = px + DX[pDir] * pSpeed;
      const ny = py + DY[pDir] * pSpeed;
      const nextCol = Math.floor((nx + DX[pDir] * (T * 0.42)) / T);
      const nextRow = Math.floor((ny + DY[pDir] * (T * 0.42)) / T);

      if (canEnter(nextCol, nextRow, false)) {
        px = nx; py = ny;
        if (pDir === 0 || pDir === 2) py += (cy - py) * 0.35;
        else px += (cx - px) * 0.35;
      } else {
        px = cx; py = cy;
      }

      if (px < 0) px += COLS * T;
      if (px >= COLS * T) px -= COLS * T;

      // Pellet & Power Pellet pickup
      const pc = ((Math.floor(px / T) % COLS) + COLS) % COLS;
      const pr = Math.max(0, Math.min(ROWS - 1, Math.floor(py / T)));
      if (pellets[pr][pc] > 0) {
        const isBig = pellets[pr][pc] === 2;
        pellets[pr][pc] = 0;
        eatenPellets++;
        score += isBig ? 50 : 10;
        hud.setScore(score);
        if (isBig) {
          frightTimer = Math.max(180, 340 - wave * 25);
          ghostCombo = 0;
          for (const g of ghosts) {
            if (g.mode === 'ACTIVE') { g.mode = 'FRIGHT'; g.dir = OPP[g.dir]; }
          }
          playSfx('power');
        } else if (eatenPellets % 2 === 0) {
          playSfx('blip');
        }
        if ((eatenPellets === 24 && fruitSpawned === 0) || (eatenPellets === 66 && fruitSpawned === 1)) {
          fruitSpawned++;
          fruitTimer = 420;
        }
      }

      // Bonus fruit timer & pickup at (9.5, 9.5)
      if (fruitTimer > 0) {
        fruitTimer--;
        if (Math.hypot(px - 9.5 * T, py - 9.5 * T) < 13) {
          const fruit = FRUITS[(wave - 1) % FRUITS.length];
          score += fruit.pts;
          fruitTimer = 0;
          playSfx('power');
          hud.setScore(score);
          addPopup(9.5 * T, 9.2 * T, `+${fruit.pts}`, '#fde047');
        }
      }

      // Level Clear
      if (eatenPellets >= totalPellets) {
        wave++;
        hud.setWave(wave);
        playSfx('win');
        resetMaze();
        return;
      }

      // Update all 4 Ghosts
      for (const g of ghosts) {
        if (g.mode === 'HOUSE') {
          if (tick >= g.releaseTick) {
            const tx = 9.5 * T, ty = 5.5 * T;
            if (Math.abs(g.x - tx) > 1.2) g.x += Math.sign(tx - g.x) * 1.1;
            else {
              g.x = tx;
              g.y -= 1.25;
              if (g.y <= ty) { g.y = ty; g.mode = frightTimer > 0 ? 'FRIGHT' : 'ACTIVE'; g.dir = 2; }
            }
          } else {
            g.y = 7.5 * T + Math.sin(tick * 0.14 + g.releaseTick) * 2.5;
          }
          continue;
        }

        const gCol = ((Math.floor(g.x / T) % COLS) + COLS) % COLS;
        const gRow = Math.max(0, Math.min(ROWS - 1, Math.floor(g.y / T)));
        const inTunnel = gRow === 7 && (gCol <= 2 || gCol >= COLS - 3);
        const baseGhostSpeed =
          g.mode === 'EYES' ? 3.2 :
          g.mode === 'FRIGHT' ? 1.15 :
          inTunnel ? 1.1 :
          Math.min(1.9, 1.48 + (wave - 1) * 0.1);
        const kaibaMul = isGhostKaibaModeActive() && g.mode !== 'EYES' ? 2.0 : 1.0;
        const gSpeed = baseGhostSpeed * kaibaMul;

        const gcx = (gCol + 0.5) * T, gcy = (gRow + 0.5) * T;
        if (Math.hypot(g.x - gcx, g.y - gcy) <= gSpeed * 0.75) {
          g.x = gcx; g.y = gcy;
          if (g.mode === 'EYES' && gCol === 9 && gRow === 7) {
            g.mode = 'HOUSE';
            g.releaseTick = tick + 35;
            continue;
          }
          g.dir = chooseGhostDir(g, gCol, gRow);
        }

        g.x += DX[g.dir] * gSpeed;
        g.y += DY[g.dir] * gSpeed;
        if (g.x < 0) g.x += COLS * T;
        if (g.x >= COLS * T) g.x -= COLS * T;

        // Pac-Man vs Ghost collision
        if (Math.hypot(g.x - px, g.y - py) < 12) {
          if (g.mode === 'FRIGHT') {
            ghostCombo = Math.min(4, ghostCombo + 1);
            const bonus = 200 * Math.pow(2, ghostCombo - 1);
            score += bonus;
            g.mode = 'EYES';
            playSfx('power');
            hud.setScore(score);
            addPopup(g.x, g.y - 4, `${bonus}`, '#38bdf8');
          } else if (g.mode === 'ACTIVE') {
            lives--;
            playSfx('hurt');
            hud.setLives(lives);
            if (lives <= 0) hud.setGameOver(true);
            else resetActors();
            return;
          }
        }
      }
    },

    draw(ctx: CanvasRenderingContext2D) {
      // Deep arcade obsidian backdrop
      ctx.fillStyle = '#040712';
      ctx.fillRect(0, 0, COLS * T, ROWS * T);

      // Neon-blue rounded corridor walls + pink Ghost House gate
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = MAZE_TEMPLATE[r][c];
          const x = c * T, y = r * T;
          if (ch === '#') {
            ctx.fillStyle = '#0b1838';
            ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 2.5, y + 2.5, T - 5, T - 5);
          } else if (ch === '-') {
            ctx.fillStyle = '#f472b6';
            ctx.fillRect(x + 1, y + T * 0.42, T - 2, 3.5);
          }
        }
      }

      // Pellets & pulsing Power Pellets
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = pellets[r]?.[c] ?? 0;
          if (!p) continue;
          const cx = (c + 0.5) * T, cy = (r + 0.5) * T;
          if (p === 1) {
            ctx.fillStyle = '#fde68a';
            ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
          } else {
            const pulse = 4.6 + Math.sin(tick * 0.22) * 1.3;
            ctx.fillStyle = tick % 14 < 7 ? '#fef08a' : '#f59e0b';
            ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // Bouncing Bonus Fruit
      if (fruitTimer > 0) {
        const fruit = FRUITS[(wave - 1) % FRUITS.length];
        const bob = Math.sin(tick * 0.22) * 2.5;
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fruit.sym, 9.5 * T, 9.5 * T + bob);
      }

      // Pac-Man with smooth directional chomp
      const mouth = readyTimer > 0 ? 0.12 : 0.14 + Math.abs(Math.sin(tick * 0.3)) * 0.42;
      const baseAngle = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5][pDir];
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, 8.2, baseAngle + mouth, baseAngle + Math.PI * 2 - mouth);
      ctx.closePath();
      ctx.fill();

      // All 4 Ghosts (body + wavy skirt + directional eyes / frightened / returning eyes)
      for (const g of ghosts) {
        const gx = g.x, gy = g.y, r = 8;
        if (g.mode !== 'EYES') {
          const kaibaActive = isGhostKaibaModeActive();
          const flashWhite = !kaibaActive && g.mode === 'FRIGHT' && frightTimer < 75 && Math.floor(tick / 6) % 2 === 0;
          ctx.fillStyle = kaibaActive ? '#ef4444' : g.mode === 'FRIGHT' ? (flashWhite ? '#f8fafc' : '#1d4ed8') : g.color;
          ctx.beginPath();
          ctx.arc(gx, gy - 1, r, Math.PI, 0);
          ctx.lineTo(gx + r, gy + r - 1);
          const waveShift = (Math.floor(tick / 6) % 2) * 1.5;
          for (let i = 0; i < 4; i++) {
            const sx = gx + r - (i + 0.5) * (r / 2);
            const sy = gy + r - 1 - (i % 2 === 0 ? 2.5 - waveShift : waveShift);
            ctx.lineTo(sx, sy);
          }
          ctx.lineTo(gx - r, gy + r - 1);
          ctx.closePath();
          ctx.fill();
        }

        if (g.mode === 'FRIGHT') {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(gx - 3.5, gy - 3, 2, 2);
          ctx.fillRect(gx + 1.5, gy - 3, 2, 2);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(gx - 4.5, gy + 2.5);
          ctx.lineTo(gx - 2, gy + 1);
          ctx.lineTo(gx, gy + 2.5);
          ctx.lineTo(gx + 2, gy + 1);
          ctx.lineTo(gx + 4.5, gy + 2.5);
          ctx.stroke();
        } else {
          // Expressive eyeballs looking toward travel direction
          const pdx = DX[g.dir] * 1.5, pdy = DY[g.dir] * 1.5;
          for (const ex of [-3, 3]) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.ellipse(gx + ex, gy - 2, 2.5, 3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1e3a8a';
            ctx.beginPath(); ctx.arc(gx + ex + pdx, gy - 2 + pdy, 1.3, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // Floating Score Popups & READY Banner
      for (const p of popups) {
        ctx.fillStyle = p.color;
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(p.text, p.x, p.y);
      }
      if (readyTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('READY!', 9.5 * T, 9.6 * T);
      }
      if (isGhostKaibaModeActive()) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.88)';
        ctx.fillRect(0, 0, COLS * T, 14);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('GHOST KAIBA MODE: 2X PERMANENT RED-CHASE', (COLS * T) / 2, 10);
      }
    },
  };
}
