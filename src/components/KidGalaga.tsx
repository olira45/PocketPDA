import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, RotateCcw, Trophy } from 'lucide-react';

export interface KidGalagaProps {
  isDark?: boolean;
}

const W = 380;
const H = 300;

interface Bullet {
  x: number;
  y: number;
  vy: number;
  fromEnemy?: boolean;
}

interface Alien {
  id: number;
  tier: 'boss' | 'butterfly' | 'bee';
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  state: 'formation' | 'diving' | 'returning';
  diveT: number;
  diveStartX: number;
  diveStartY: number;
  diveTargetX: number;
  diveDir: number;
}

interface PowerUp {
  x: number;
  y: number;
  vy: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  r: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  r: number;
  alpha: number;
}

let galagaAudioCtx: AudioContext | null = null;
function getGalagaAudio(): AudioContext | null {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!galagaAudioCtx) galagaAudioCtx = new Ctx();
    if (galagaAudioCtx.state === 'suspended') galagaAudioCtx.resume().catch(() => {});
    return galagaAudioCtx;
  } catch {
    return null;
  }
}

function playGalagaEarcon(type: 'laser' | 'hit' | 'explode' | 'powerup' | 'hurt' | 'wave') {
  const ctx = getGalagaAudio();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (type === 'laser') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.08);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    return;
  }

  if (type === 'hit') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.06);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
    return;
  }

  if (type === 'explode') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.19);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
    return;
  }

  if (type === 'powerup') {
    [440, 587.33, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.0001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.08, now + i * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.18);
    });
    return;
  }

  if (type === 'hurt') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.34);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
    return;
  }

  // Wave Clear Fanfare
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, now + i * 0.075);
    gain.gain.setValueAtTime(0.0001, now + i * 0.075);
    gain.gain.linearRampToValueAtTime(0.075, now + i * 0.075 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.075);
    osc.stop(now + i * 0.075 + 0.25);
  });
}

function makeStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 65; i++) {
    const layer = i % 3;
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      speed: layer === 0 ? 0.35 : layer === 1 ? 0.85 : 1.5,
      r: layer === 0 ? 0.8 : layer === 1 ? 1.2 : 1.6,
      alpha: layer === 0 ? 0.35 : layer === 1 ? 0.65 : 0.95,
    });
  }
  return stars;
}

function buildWave(waveNum: number): Alien[] {
  const aliens: Alien[] = [];
  let id = 1;
  // Top row: 4 Boss Flagships (2 HP)
  for (let c = 0; c < 4; c++) {
    const x = 92 + c * 64;
    const y = 38;
    aliens.push({
      id: id++,
      tier: 'boss',
      homeX: x,
      homeY: y,
      x,
      y: y - 50,
      hp: 2,
      maxHp: 2,
      state: 'formation',
      diveT: 0,
      diveStartX: x,
      diveStartY: y,
      diveTargetX: W / 2,
      diveDir: 1,
    });
  }
  // Row 2: 6 Butterflies
  for (let c = 0; c < 6; c++) {
    const x = 65 + c * 50;
    const y = 72;
    aliens.push({
      id: id++,
      tier: 'butterfly',
      homeX: x,
      homeY: y,
      x,
      y: y - 40,
      hp: 1,
      maxHp: 1,
      state: 'formation',
      diveT: 0,
      diveStartX: x,
      diveStartY: y,
      diveTargetX: W / 2,
      diveDir: 1,
    });
  }
  // Row 3 & 4: Bees (more on higher waves)
  const beeRows = waveNum >= 2 ? 2 : 1;
  for (let r = 0; r < beeRows; r++) {
    for (let c = 0; c < 7; c++) {
      const x = 52 + c * 46;
      const y = 104 + r * 28;
      aliens.push({
        id: id++,
        tier: 'bee',
        homeX: x,
        homeY: y,
        x,
        y: y - 30,
        hp: 1,
        maxHp: 1,
        state: 'formation',
        diveT: 0,
        diveStartX: x,
        diveStartY: y,
        diveTargetX: W / 2,
        diveDir: 1,
      });
    }
  }
  return aliens;
}

export default function KidGalaga({ isDark = false }: KidGalagaProps) {
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
  const [twinActive, setTwinActive] = useState(false);
  const [status, setStatus] = useState<'playing' | 'gameover'>('playing');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef({ left: false, right: false, fire: false, dragging: false });

  const stateRef = useRef({
    shipX: W / 2,
    shipY: H - 28,
    invuln: 0,
    twinFrames: 0,
    fireCd: 0,
    diveCd: 90,
    tick: 0,
    shake: 0,
    score: 0,
    lives: 3,
    wave: 1,
    status: 'playing' as 'playing' | 'gameover',
    stars: makeStars(),
    aliens: buildWave(1),
    bullets: [] as Bullet[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    popups: [] as FloatingText[],
  });

  const resetGame = useCallback(() => {
    stateRef.current = {
      shipX: W / 2,
      shipY: H - 28,
      invuln: 45,
      twinFrames: 0,
      fireCd: 0,
      diveCd: 90,
      tick: 0,
      shake: 0,
      score: 0,
      lives: 3,
      wave: 1,
      status: 'playing',
      stars: makeStars(),
      aliens: buildWave(1),
      bullets: [],
      powerUps: [],
      particles: [],
      popups: [],
    };
    setScore(0);
    setLives(3);
    setWave(1);
    setTwinActive(false);
    setStatus('playing');
  }, []);

  // Keyboard Controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        inputRef.current.fire = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') inputRef.current.fire = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  // 60fps Arcade Loop
  useEffect(() => {
    let rafId = 0;

    const spawnBurst = (x: number, y: number, color: string, count = 14) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const spd = 1.1 + Math.random() * 2.8;
        s.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 20 + Math.floor(Math.random() * 14),
          color,
          r: 1.5 + Math.random() * 2,
        });
      }
    };

    const step = () => {
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          s.tick++;

          // Parallax Starfield
          for (const st of s.stars) {
            st.y += st.speed;
            if (st.y > H) {
              st.y = -2;
              st.x = Math.random() * W;
            }
          }

          if (s.status === 'playing') {
            if (s.invuln > 0) s.invuln--;
            if (s.fireCd > 0) s.fireCd--;
            if (s.twinFrames > 0) {
              s.twinFrames--;
              if (s.twinFrames === 0) setTwinActive(false);
            }

            // Ship Movement
            const moveSpd = 4.2;
            if (inputRef.current.left) s.shipX = Math.max(20, s.shipX - moveSpd);
            if (inputRef.current.right) s.shipX = Math.min(W - 20, s.shipX + moveSpd);

            // Firing (manual button/space OR auto-fire while dragging)
            if ((inputRef.current.fire || inputRef.current.dragging) && s.fireCd <= 0) {
              if (s.twinFrames > 0) {
                s.bullets.push({ x: s.shipX - 7, y: s.shipY - 12, vy: -7.2 });
                s.bullets.push({ x: s.shipX + 7, y: s.shipY - 12, vy: -7.2 });
                s.fireCd = 11;
              } else {
                s.bullets.push({ x: s.shipX, y: s.shipY - 14, vy: -7.0 });
                s.fireCd = 13;
              }
              playGalagaEarcon('laser');
            }

            // Formation Sway & Dive Scheduler
            const swayX = Math.sin(s.tick * 0.025) * 26;
            s.diveCd--;
            const activeDivers = s.aliens.filter(a => a.state === 'diving').length;
            const maxDivers = Math.min(3, 1 + Math.floor(s.wave / 2));

            if (s.diveCd <= 0 && activeDivers < maxDivers && s.aliens.length > 0) {
              const candidates = s.aliens.filter(a => a.state === 'formation');
              if (candidates.length > 0) {
                const pick = candidates[Math.floor(Math.random() * candidates.length)];
                pick.state = 'diving';
                pick.diveT = 0;
                pick.diveStartX = pick.x;
                pick.diveStartY = pick.y;
                pick.diveTargetX = s.shipX;
                pick.diveDir = pick.x < W / 2 ? 1 : -1;
              }
              s.diveCd = Math.max(45, 115 - s.wave * 10);
            }

            // Update Aliens
            for (const a of s.aliens) {
              const targetHomeX = a.homeX + swayX;
              if (a.state === 'formation') {
                a.x += (targetHomeX - a.x) * 0.14;
                a.y += (a.homeY - a.y) * 0.14;
              } else if (a.state === 'diving') {
                a.diveT += 0.015 + s.wave * 0.0012;
                const t = a.diveT;
                // Curved swoop toward player
                a.x = a.diveStartX + (a.diveTargetX - a.diveStartX) * Math.min(1, t * 1.15) + Math.sin(t * Math.PI * 2.5) * 42 * a.diveDir;
                a.y = a.diveStartY + t * (H - a.diveStartY + 35);

                // Fire enemy plasma mid-dive
                if (Math.abs(t - 0.35) < 0.012 || (s.wave >= 2 && Math.abs(t - 0.62) < 0.012)) {
                  s.bullets.push({ x: a.x, y: a.y + 10, vy: 3.4 + Math.min(1.6, s.wave * 0.2), fromEnemy: true });
                }

                if (a.y > H + 20) {
                  a.y = -20;
                  a.x = targetHomeX;
                  a.state = 'returning';
                }
              } else if (a.state === 'returning') {
                a.x += (targetHomeX - a.x) * 0.12;
                a.y += (a.homeY - a.y) * 0.12;
                if (Math.hypot(a.x - targetHomeX, a.y - a.homeY) < 4) {
                  a.state = 'formation';
                }
              }

              // Direct Ship Collision
              if (s.invuln <= 0 && Math.hypot(a.x - s.shipX, a.y - s.shipY) < 18) {
                playGalagaEarcon('hurt');
                spawnBurst(s.shipX, s.shipY, '#f97316', 20);
                s.shake = 10;
                s.lives -= 1;
                s.invuln = 90;
                setLives(s.lives);
                a.state = 'returning';
                a.y = -20;
                if (s.lives <= 0) {
                  s.status = 'gameover';
                  setStatus('gameover');
                }
              }
            }

            // Update Bullets & Hit Detection
            const nextBullets: Bullet[] = [];
            for (const b of s.bullets) {
              b.y += b.vy;
              if (b.y < -15 || b.y > H + 15) continue;

              if (b.fromEnemy) {
                if (s.invuln <= 0 && Math.hypot(b.x - s.shipX, b.y - s.shipY) < 13) {
                  playGalagaEarcon('hurt');
                  spawnBurst(s.shipX, s.shipY, '#fb7185', 18);
                  s.shake = 9;
                  s.lives -= 1;
                  s.invuln = 90;
                  setLives(s.lives);
                  if (s.lives <= 0) {
                    s.status = 'gameover';
                    setStatus('gameover');
                  }
                  continue;
                }
                nextBullets.push(b);
                continue;
              }

              // Player bullet vs Aliens
              let hitAlien = false;
              for (let i = s.aliens.length - 1; i >= 0; i--) {
                const a = s.aliens[i];
                if (Math.hypot(b.x - a.x, b.y - a.y) < 14) {
                  hitAlien = true;
                  a.hp -= 1;
                  if (a.hp <= 0) {
                    const pts = a.tier === 'boss' ? 250 : a.tier === 'butterfly' ? 150 : 100;
                    const bonus = a.state === 'diving' ? 50 : 0;
                    s.score += pts + bonus;
                    setScore(s.score);
                    playGalagaEarcon('explode');
                    spawnBurst(a.x, a.y, a.tier === 'boss' ? '#22d3ee' : a.tier === 'butterfly' ? '#f472b6' : '#facc15', 16);
                    if (a.tier === 'boss') {
                      s.shake = 5;
                      if (Math.random() < 0.65) {
                        s.powerUps.push({ x: a.x, y: a.y, vy: 1.6 });
                      }
                    }
                    s.popups.push({
                      x: a.x,
                      y: a.y,
                      text: `+${pts + bonus}`,
                      life: 32,
                      color: a.tier === 'boss' ? '#38bdf8' : '#fde047',
                    });
                    s.aliens.splice(i, 1);
                  } else {
                    playGalagaEarcon('hit');
                    spawnBurst(a.x, a.y, '#e2e8f0', 6);
                  }
                  break;
                }
              }
              if (!hitAlien) nextBullets.push(b);
            }
            s.bullets = nextBullets;

            // Power-Ups
            s.powerUps = s.powerUps.filter(p => {
              p.y += p.vy;
              if (Math.hypot(p.x - s.shipX, p.y - s.shipY) < 20) {
                s.twinFrames = 600; // 10 seconds
                setTwinActive(true);
                playGalagaEarcon('powerup');
                s.popups.push({ x: s.shipX, y: s.shipY - 18, text: 'TWIN SHOT!', life: 45, color: '#34d399' });
                return false;
              }
              return p.y < H + 20;
            });

            // Wave Cleared
            if (s.aliens.length === 0) {
              playGalagaEarcon('wave');
              s.wave += 1;
              setWave(s.wave);
              s.aliens = buildWave(s.wave);
              s.bullets = [];
              s.popups.push({ x: W / 2, y: H / 2, text: `WAVE ${s.wave}`, life: 60, color: '#facc15' });
            }
          }

          // --- RENDER FRAME ---
          ctx.save();
          if (s.shake > 0) {
            ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
            s.shake *= 0.84;
            if (s.shake < 0.4) s.shake = 0;
          }

          // Deep Space Background
          ctx.fillStyle = '#050814';
          ctx.fillRect(0, 0, W, H);

          // Parallax Stars
          for (const st of s.stars) {
            ctx.fillStyle = `rgba(226, 232, 240, ${st.alpha})`;
            ctx.beginPath();
            ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
            ctx.fill();
          }

          // Power-Up Capsules
          for (const p of s.powerUps) {
            ctx.save();
            ctx.fillStyle = '#10b981';
            ctx.shadowColor = '#34d399';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.roundRect(p.x - 9, p.y - 6, 18, 12, 6);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 8px ui-sans-serif, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('2X', p.x, p.y + 0.5);
            ctx.restore();
          }

          // Bullets
          for (const b of s.bullets) {
            ctx.fillStyle = b.fromEnemy ? '#fb7185' : '#38bdf8';
            ctx.shadowColor = b.fromEnemy ? '#f43f5e' : '#0ea5e9';
            ctx.shadowBlur = 6;
            ctx.fillRect(b.x - 1.8, b.y - 6, 3.6, 11);
            ctx.shadowBlur = 0;
          }

          // Aliens (32-Bit Stylized Sprites)
          const wingFlap = Math.sin(s.tick * 0.22) * 3;
          for (const a of s.aliens) {
            ctx.save();
            ctx.translate(a.x, a.y);

            if (a.tier === 'boss') {
              ctx.fillStyle = a.hp === 2 ? '#06b6d4' : '#34d399';
              ctx.beginPath();
              ctx.moveTo(0, -11);
              ctx.lineTo(13, -2 + wingFlap);
              ctx.lineTo(9, 10);
              ctx.lineTo(-9, 10);
              ctx.lineTo(-13, -2 + wingFlap);
              ctx.closePath();
              ctx.fill();
              // Core gem
              ctx.fillStyle = '#fef08a';
              ctx.beginPath();
              ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
              ctx.fill();
            } else if (a.tier === 'butterfly') {
              ctx.fillStyle = '#ec4899';
              ctx.beginPath();
              ctx.moveTo(0, -8);
              ctx.lineTo(11, -5 - wingFlap);
              ctx.lineTo(7, 8);
              ctx.lineTo(0, 4);
              ctx.lineTo(-7, 8);
              ctx.lineTo(-11, -5 - wingFlap);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#fde047';
              ctx.fillRect(-2, -4, 4, 7);
            } else {
              ctx.fillStyle = '#eab308';
              ctx.beginPath();
              ctx.moveTo(0, -7);
              ctx.lineTo(9, 2 + wingFlap * 0.6);
              ctx.lineTo(4, 8);
              ctx.lineTo(-4, 8);
              ctx.lineTo(-9, 2 + wingFlap * 0.6);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#1e3a8a';
              ctx.fillRect(-4, -1, 8, 3);
            }
            ctx.restore();
          }

          // Player Starfighter
          if (s.status === 'playing' && (s.invuln <= 0 || Math.floor(s.tick / 4) % 2 === 0)) {
            ctx.save();
            ctx.translate(s.shipX, s.shipY);

            // Thruster Flame
            const flameH = 6 + Math.random() * 6;
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.moveTo(-4, 10);
            ctx.lineTo(4, 10);
            ctx.lineTo(0, 10 + flameH);
            ctx.closePath();
            ctx.fill();

            // Ship Hull
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(13, 10);
            ctx.lineTo(4, 7);
            ctx.lineTo(0, 11);
            ctx.lineTo(-4, 7);
            ctx.lineTo(-13, 10);
            ctx.closePath();
            ctx.fill();

            // Cockpit & Wing Accents
            ctx.fillStyle = s.twinFrames > 0 ? '#10b981' : '#ef4444';
            ctx.fillRect(-2.5, -5, 5, 7);
            ctx.fillRect(-11, 4, 3, 5);
            ctx.fillRect(8, 4, 3, 5);
            ctx.restore();
          }

          // Explosions & Sparks
          s.particles = s.particles.filter(p => p.life > 0);
          for (const p of s.particles) {
            p.x += p.vx;
            p.y += p.vy;
            p.vx *= 0.96;
            p.vy *= 0.96;
            p.life--;
            ctx.globalAlpha = Math.min(1, p.life / 16);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          // Floating Score Popups
          s.popups = s.popups.filter(p => p.life > 0);
          ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          for (const p of s.popups) {
            p.y -= 0.55;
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

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    stateRef.current.shipX = Math.max(20, Math.min(W - 20, normX * W));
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
          <span className="text-sky-300">Wave {wave}</span>
          {twinActive && (
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300">
              2X TWIN
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span aria-label="Lives">{'🚀'.repeat(Math.max(0, lives))}</span>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-white"
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>
      </div>

      {/* 32-Bit Starfighter Canvas (Supports Direct Finger Drag + Auto-Fire) */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-cyan-500/40 bg-[#050814] shadow-xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={e => {
            e.currentTarget.setPointerCapture(e.pointerId);
            inputRef.current.dragging = true;
            handleCanvasPointer(e);
          }}
          onPointerMove={e => {
            if (inputRef.current.dragging) handleCanvasPointer(e);
          }}
          onPointerUp={() => {
            inputRef.current.dragging = false;
          }}
          onPointerCancel={() => {
            inputRef.current.dragging = false;
          }}
          className="mx-auto block w-full max-w-[460px] touch-none cursor-crosshair"
        />

        {status === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 p-4 text-center">
            <div className="font-display text-xl font-black text-amber-400">GAME OVER</div>
            <div className="mt-1 text-xs font-bold text-slate-200">
              Final Score: {score} · Wave {wave}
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

      {/* Tactile Arcade Controls */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white select-none">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => (inputRef.current.left = true)}
            onPointerUp={() => (inputRef.current.left = false)}
            onPointerLeave={() => (inputRef.current.left = false)}
            className="flex h-12 w-14 items-center justify-center rounded-xl bg-white/15 active:scale-95 active:bg-cyan-400 active:text-slate-950"
            aria-label="Move Left"
          >
            <ArrowLeft size={22} />
          </button>
          <button
            type="button"
            onPointerDown={() => (inputRef.current.right = true)}
            onPointerUp={() => (inputRef.current.right = false)}
            onPointerLeave={() => (inputRef.current.right = false)}
            className="flex h-12 w-14 items-center justify-center rounded-xl bg-white/15 active:scale-95 active:bg-cyan-400 active:text-slate-950"
            aria-label="Move Right"
          >
            <ArrowRight size={22} />
          </button>
        </div>

        <button
          type="button"
          onPointerDown={() => (inputRef.current.fire = true)}
          onPointerUp={() => (inputRef.current.fire = false)}
          onPointerLeave={() => (inputRef.current.fire = false)}
          className="inline-flex h-12 items-center gap-1.5 rounded-full bg-rose-600 px-6 font-display text-sm font-black text-white shadow-lg active:scale-95"
        >
          <Flame size={16} /> FIRE
        </button>
      </div>
    </div>
  );
}
