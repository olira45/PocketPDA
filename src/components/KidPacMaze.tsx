import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Trophy } from 'lucide-react';

export interface KidPacMazeProps {
  isDark?: boolean;
}

type Dir = 'left' | 'right' | 'up' | 'down';

interface Ghost {
  id: number;
  name: string;
  color: string;
  x: number; // in tile units
  y: number;
  dir: Dir;
  homeX: number;
  homeY: number;
  scatterX: number;
  scatterY: number;
  frightened: number; // frames remaining
  eaten: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

// 19x15 Classic Arcade Tile Map
// 1 = Wall, 0 = Pellet, 2 = Power Pellet, 3 = Empty/Tunnel, 4 = Ghost House
const BASE_MAZE: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 2, 1],
  [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1],
  [1, 1, 1, 1, 0, 1, 1, 1, 3, 1, 3, 1, 1, 1, 0, 1, 1, 1, 1],
  [3, 3, 3, 3, 0, 3, 3, 3, 3, 4, 3, 3, 3, 3, 0, 3, 3, 3, 3],
  [1, 1, 1, 1, 0, 1, 3, 1, 4, 4, 4, 1, 3, 1, 0, 1, 1, 1, 1],
  [1, 0, 0, 0, 0, 1, 3, 1, 1, 1, 1, 1, 3, 1, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 1, 1, 0, 1],
  [1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1],
  [1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1],
  [1, 2, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 2, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
];

const COLS = 19;
const ROWS = 15;
const TILE = 20;
const CANVAS_W = COLS * TILE; // 380
const CANVAS_H = ROWS * TILE; // 300

const DIR_VEC: Record<Dir, { dx: number; dy: number }> = {
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
};

const OPPOSITE: Record<Dir, Dir> = {
  left: 'right',
  right: 'left',
  up: 'down',
  down: 'up',
};

let pacAudioCtx: AudioContext | null = null;
function getPacAudio(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!pacAudioCtx) pacAudioCtx = new Ctx();
    if (pacAudioCtx.state === 'suspended') pacAudioCtx.resume().catch(() => {});
    return pacAudioCtx;
  } catch {
    return null;
  }
}

function playPacEarcon(type: 'chomp1' | 'chomp2' | 'power' | 'ghost' | 'hurt' | 'win') {
  const ctx = getPacAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  if (type === 'chomp1' || type === 'chomp2') {
    osc.type = 'triangle';
    const f0 = type === 'chomp1' ? 280 : 350;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.45, now + 0.055);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
    return;
  }

  if (type === 'power') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
    return;
  }

  if (type === 'ghost') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
    return;
  }

  if (type === 'hurt') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
    return;
  }

  // Stage Clear Fanfare
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, now + i * 0.08);
    g.gain.setValueAtTime(0.0001, now + i * 0.08);
    g.gain.linearRampToValueAtTime(0.08, now + i * 0.08 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.25);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(now + i * 0.08);
    o.stop(now + i * 0.08 + 0.28);
  });
}

function cloneMaze(): number[][] {
  return BASE_MAZE.map(row => [...row]);
}

function makeInitialGhosts(): Ghost[] {
  return [
    { id: 0, name: 'Blinky', color: '#ef4444', x: 9, y: 7, dir: 'left', homeX: 9, homeY: 8, scatterX: 17, scatterY: 1, frightened: 0, eaten: false },
    { id: 1, name: 'Pinky', color: '#f472b6', x: 8, y: 8, dir: 'up', homeX: 8, homeY: 8, scatterX: 1, scatterY: 1, frightened: 0, eaten: false },
    { id: 2, name: 'Inky', color: '#22d3ee', x: 9, y: 8, dir: 'up', homeX: 9, homeY: 8, scatterX: 17, scatterY: 13, frightened: 0, eaten: false },
    { id: 3, name: 'Clyde', color: '#fb923c', x: 10, y: 8, dir: 'up', homeX: 10, homeY: 8, scatterX: 1, scatterY: 13, frightened: 0, eaten: false },
  ];
}

export default function KidPacMaze({ isDark = false }: KidPacMazeProps) {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [stage, setStage] = useState(1);
  const [status, setStatus] = useState<'playing' | 'gameover'>('playing');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const stateRef = useRef({
    maze: cloneMaze(),
    pacX: 9,
    pacY: 10,
    pacDir: 'left' as Dir,
    nextDir: 'left' as Dir,
    ghosts: makeInitialGhosts(),
    score: 0,
    lives: 3,
    stage: 1,
    combo: 0,
    chompToggle: false,
    tick: 0,
    hurtFreeze: 0,
    shake: 0,
    status: 'playing' as 'playing' | 'gameover',
    popups: [] as FloatingText[],
  });

  const setDesiredDir = useCallback((dir: Dir) => {
    stateRef.current.nextDir = dir;
  }, []);

  const resetGame = useCallback(() => {
    stateRef.current = {
      maze: cloneMaze(),
      pacX: 9,
      pacY: 10,
      pacDir: 'left',
      nextDir: 'left',
      ghosts: makeInitialGhosts(),
      score: 0,
      lives: 3,
      stage: 1,
      combo: 0,
      chompToggle: false,
      tick: 0,
      hurtFreeze: 0,
      shake: 0,
      status: 'playing',
      popups: [],
    };
    setScore(0);
    setLives(3);
    setStage(1);
    setStatus('playing');
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setDesiredDir('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setDesiredDir('right');
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setDesiredDir('up');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setDesiredDir('down');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setDesiredDir]);

  // 60fps Arcade Loop
  useEffect(() => {
    let rafId = 0;

    const isWalkable = (maze: number[][], col: number, row: number, isGhost = false) => {
      if (row < 0 || row >= ROWS) return false;
      const wrappedCol = (col + COLS) % COLS;
      const cell = maze[row][wrappedCol];
      if (cell === 1) return false;
      if (!isGhost && cell === 4) return false;
      return true;
    };

    const resetPositions = () => {
      const s = stateRef.current;
      s.pacX = 9;
      s.pacY = 10;
      s.pacDir = 'left';
      s.nextDir = 'left';
      s.ghosts = makeInitialGhosts();
      s.hurtFreeze = 36;
    };

    const step = () => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          s.tick++;

          if (s.status === 'playing' && s.hurtFreeze > 0) {
            s.hurtFreeze--;
          } else if (s.status === 'playing') {
            // --- 1. MOVE PAC ---
            const pacSpeed = Math.min(0.145, 0.105 + (s.stage - 1) * 0.008);
            const nearCenterX = Math.abs(s.pacX - Math.round(s.pacX)) < pacSpeed * 0.85;
            const nearCenterY = Math.abs(s.pacY - Math.round(s.pacY)) < pacSpeed * 0.85;

            if (nearCenterX && nearCenterY) {
              const cx = Math.round(s.pacX);
              const cy = Math.round(s.pacY);

              // Try buffered turn first
              const nv = DIR_VEC[s.nextDir];
              if (isWalkable(s.maze, cx + nv.dx, cy + nv.dy, false)) {
                s.pacX = cx;
                s.pacY = cy;
                s.pacDir = s.nextDir;
              }

              // Stop cleanly at walls
              const cv = DIR_VEC[s.pacDir];
              if (!isWalkable(s.maze, cx + cv.dx, cy + cv.dy, false)) {
                s.pacX = cx;
                s.pacY = cy;
              } else {
                s.pacX += cv.dx * pacSpeed;
                s.pacY += cv.dy * pacSpeed;
              }
            } else {
              // Allow instant 180-degree reversal mid-tile
              if (s.nextDir === OPPOSITE[s.pacDir]) {
                s.pacDir = s.nextDir;
              }
              const cv = DIR_VEC[s.pacDir];
              s.pacX += cv.dx * pacSpeed;
              s.pacY += cv.dy * pacSpeed;
            }

            // Warp Tunnel Wrap
            if (s.pacX < -0.4) s.pacX = COLS - 0.6;
            if (s.pacX > COLS - 0.6) s.pacX = -0.4;

            // --- 2. EAT PELLETS ---
            const pCol = (Math.round(s.pacX) + COLS) % COLS;
            const pRow = Math.max(0, Math.min(ROWS - 1, Math.round(s.pacY)));
            const cell = s.maze[pRow][pCol];

            if (cell === 0 || cell === 2) {
              s.maze[pRow][pCol] = 3;
              if (cell === 0) {
                s.score += 10;
                s.chompToggle = !s.chompToggle;
                playPacEarcon(s.chompToggle ? 'chomp1' : 'chomp2');
              } else {
                s.score += 50;
                s.combo = 0;
                playPacEarcon('power');
                const frightFrames = Math.max(200, 420 - (s.stage - 1) * 40);
                s.ghosts.forEach(g => {
                  if (!g.eaten) {
                    g.frightened = frightFrames;
                    g.dir = OPPOSITE[g.dir];
                  }
                });
              }
              setScore(s.score);

              // Check Stage Clear
              let remaining = 0;
              for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                  if (s.maze[r][c] === 0 || s.maze[r][c] === 2) remaining++;
                }
              }
              if (remaining === 0) {
                playPacEarcon('win');
                s.stage += 1;
                s.maze = cloneMaze();
                setStage(s.stage);
                resetPositions();
              }
            }

            // --- 3. MOVE GHOSTS (Chase / Scatter / Frightened AI) ---
            const isScatter = (s.tick % 900) < 240;
            for (const g of s.ghosts) {
              if (g.frightened > 0) g.frightened--;
              const gSpeed = g.eaten
                ? 0.16
                : g.frightened > 0
                ? 0.068
                : Math.min(0.125, 0.085 + (s.stage - 1) * 0.007);

              const atX = Math.abs(g.x - Math.round(g.x)) < gSpeed * 0.85;
              const atY = Math.abs(g.y - Math.round(g.y)) < gSpeed * 0.85;

              if (atX && atY) {
                const gx = Math.round(g.x);
                const gy = Math.round(g.y);
                g.x = gx;
                g.y = gy;

                if (g.eaten && gx === g.homeX && gy === g.homeY) {
                  g.eaten = false;
                  g.frightened = 0;
                }

                const dirs: Dir[] = ['up', 'left', 'down', 'right'];
                const valid = dirs.filter(d => {
                  if (d === OPPOSITE[g.dir]) return false;
                  const v = DIR_VEC[d];
                  return isWalkable(s.maze, gx + v.dx, gy + v.dy, true);
                });
                const choices = valid.length > 0 ? valid : dirs.filter(d => {
                  const v = DIR_VEC[d];
                  return isWalkable(s.maze, gx + v.dx, gy + v.dy, true);
                });

                if (choices.length > 0) {
                  if (g.frightened > 0 && !g.eaten) {
                    g.dir = choices[Math.floor(Math.random() * choices.length)];
                  } else {
                    let tx = g.eaten ? g.homeX : isScatter ? g.scatterX : s.pacX;
                    let ty = g.eaten ? g.homeY : isScatter ? g.scatterY : s.pacY;

                    // Pinky aims 3 tiles ahead of Pac
                    if (!g.eaten && !isScatter && g.id === 1) {
                      const pv = DIR_VEC[s.pacDir];
                      tx += pv.dx * 3;
                      ty += pv.dy * 3;
                    }

                    let bestDir = choices[0];
                    let bestDist = Infinity;
                    for (const d of choices) {
                      const v = DIR_VEC[d];
                      const dist = Math.hypot(gx + v.dx - tx, gy + v.dy - ty);
                      if (dist < bestDist) {
                        bestDist = dist;
                        bestDir = d;
                      }
                    }
                    g.dir = bestDir;
                  }
                }
              }

              const gv = DIR_VEC[g.dir];
              g.x += gv.dx * gSpeed;
              g.y += gv.dy * gSpeed;
              if (g.x < -0.4) g.x = COLS - 0.6;
              if (g.x > COLS - 0.6) g.x = -0.4;

              // --- 4. COLLISION CHECK ---
              const dist = Math.hypot(g.x - s.pacX, g.y - s.pacY);
              if (dist < 0.62 && !g.eaten) {
                if (g.frightened > 0) {
                  g.eaten = true;
                  g.frightened = 0;
                  s.combo += 1;
                  const pts = 200 * Math.pow(2, Math.min(3, s.combo - 1));
                  s.score += pts;
                  s.shake = 6;
                  setScore(s.score);
                  playPacEarcon('ghost');
                  s.popups.push({
                    x: (g.x + 0.5) * TILE,
                    y: (g.y + 0.5) * TILE,
                    text: `+${pts}`,
                    life: 40,
                    color: '#38bdf8',
                  });
                } else {
                  playPacEarcon('hurt');
                  s.lives -= 1;
                  s.shake = 10;
                  setLives(s.lives);
                  if (s.lives <= 0) {
                    s.status = 'gameover';
                    setStatus('gameover');
                  } else {
                    resetPositions();
                  }
                  break;
                }
              }
            }
          }

          // --- 5. RENDER FRAME ---
          ctx.save();
          if (s.shake > 0) {
            ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
            s.shake *= 0.82;
            if (s.shake < 0.4) s.shake = 0;
          }

          ctx.fillStyle = '#060914';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Draw Maze Walls & Pellets
          for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
              const cell = s.maze[r][c];
              const x = c * TILE;
              const y = r * TILE;
              if (cell === 1) {
                ctx.fillStyle = '#1e3a8a';
                ctx.strokeStyle = '#3b82f6';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(x + 2, y + 2, TILE - 4, TILE - 4, 4);
                ctx.fill();
                ctx.stroke();
              } else if (cell === 0) {
                ctx.fillStyle = '#fde68a';
                ctx.beginPath();
                ctx.arc(x + TILE / 2, y + TILE / 2, 2.4, 0, Math.PI * 2);
                ctx.fill();
              } else if (cell === 2) {
                const pulse = 4.6 + Math.sin(s.tick * 0.16) * 1.4;
                ctx.fillStyle = '#fef08a';
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 8;
                ctx.beginPath();
                ctx.arc(x + TILE / 2, y + TILE / 2, pulse, 0, Math.PI * 2);
                ctx.fill();
                ctx.shadowBlur = 0;
              }
            }
          }

          // Draw Pac-Man
          const px = (s.pacX + 0.5) * TILE;
          const py = (s.pacY + 0.5) * TILE;
          const mouth = 0.24 + Math.abs(Math.sin(s.tick * 0.28)) * 0.34;
          const angleOffset =
            s.pacDir === 'right' ? 0 : s.pacDir === 'down' ? Math.PI / 2 : s.pacDir === 'left' ? Math.PI : -Math.PI / 2;

          ctx.fillStyle = '#facc15';
          ctx.shadowColor = 'rgba(250, 204, 21, 0.5)';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.arc(px, py, TILE * 0.44, angleOffset + mouth, angleOffset + Math.PI * 2 - mouth);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;

          // Draw Ghosts
          for (const g of s.ghosts) {
            const gx = (g.x + 0.5) * TILE;
            const gy = (g.y + 0.5) * TILE;
            const r = TILE * 0.43;

            if (!g.eaten) {
              const flashing = g.frightened > 0 && g.frightened < 90 && Math.floor(s.tick / 8) % 2 === 0;
              ctx.fillStyle = g.frightened > 0 ? (flashing ? '#f8fafc' : '#2563eb') : g.color;
              ctx.beginPath();
              ctx.arc(gx, gy - 1, r, Math.PI, 0, false);
              ctx.lineTo(gx + r, gy + r);
              const wave = Math.sin(s.tick * 0.25 + g.id) * 1.5;
              ctx.lineTo(gx + r * 0.35, gy + r - 2.5 + wave);
              ctx.lineTo(gx, gy + r);
              ctx.lineTo(gx - r * 0.35, gy + r - 2.5 - wave);
              ctx.lineTo(gx - r, gy + r);
              ctx.closePath();
              ctx.fill();
            }

            // Ghost Eyes
            const dv = DIR_VEC[g.dir];
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(gx - 3.2, gy - 2, 2.7, 0, Math.PI * 2);
            ctx.arc(gx + 3.2, gy - 2, 2.7, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(gx - 3.2 + dv.dx * 1.1, gy - 2 + dv.dy * 1.1, 1.35, 0, Math.PI * 2);
            ctx.arc(gx + 3.2 + dv.dx * 1.1, gy - 2 + dv.dy * 1.1, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }

          // Floating Score Popups
          s.popups = s.popups.filter(p => p.life > 0);
          ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          for (const p of s.popups) {
            p.y -= 0.45;
            p.life--;
            ctx.globalAlpha = Math.min(1, p.life / 18);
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

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const start = swipeStartRef.current;
    const t = e.touches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.hypot(dx, dy) > 18) {
      if (Math.abs(dx) > Math.abs(dy)) setDesiredDir(dx > 0 ? 'right' : 'left');
      else setDesiredDir(dy > 0 ? 'down' : 'up');
      swipeStartRef.current = { x: t.clientX, y: t.clientY };
    }
  };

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
          <span className="text-sky-300">Stage {stage}</span>
        </div>
        <div className="flex items-center gap-2">
          <span aria-label="Lives">{'🟡'.repeat(Math.max(0, lives))}</span>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* 32-Bit Maze Canvas */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-blue-500/40 bg-[#060914] shadow-xl">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          className="mx-auto block w-full max-w-[460px] touch-none"
        />

        {status === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
            <div className="font-display text-xl font-black text-amber-400">GAME OVER</div>
            <div className="mt-1 text-xs font-bold text-slate-200">Final Score: {score} · Stage {stage}</div>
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

      {/* Tactile Arcade D-Pad */}
      <div className="mx-auto grid w-44 grid-cols-3 gap-1.5 select-none">
        <div />
        <button
          type="button"
          onPointerDown={() => setDesiredDir('up')}
          className="flex h-12 items-center justify-center rounded-xl bg-slate-900 text-amber-300 active:scale-95 active:bg-amber-400 active:text-slate-950"
          aria-label="Move Up"
        >
          <ArrowUp size={22} />
        </button>
        <div />
        <button
          type="button"
          onPointerDown={() => setDesiredDir('left')}
          className="flex h-12 items-center justify-center rounded-xl bg-slate-900 text-amber-300 active:scale-95 active:bg-amber-400 active:text-slate-950"
          aria-label="Move Left"
        >
          <ArrowLeft size={22} />
        </button>
        <button
          type="button"
          onPointerDown={() => setDesiredDir('down')}
          className="flex h-12 items-center justify-center rounded-xl bg-slate-900 text-amber-300 active:scale-95 active:bg-amber-400 active:text-slate-950"
          aria-label="Move Down"
        >
          <ArrowDown size={22} />
        </button>
        <button
          type="button"
          onPointerDown={() => setDesiredDir('right')}
          className="flex h-12 items-center justify-center rounded-xl bg-slate-900 text-amber-300 active:scale-95 active:bg-amber-400 active:text-slate-950"
          aria-label="Move Right"
        >
          <ArrowRight size={22} />
        </button>
      </div>
    </div>
  );
}
