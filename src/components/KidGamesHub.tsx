import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Award, Flame, Shield, Sparkles, Trophy, Volume2, Zap } from 'lucide-react';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';
import type { EducationStage } from '../lib/pda-db';

export interface KidGamesHubProps {
  isDark?: boolean;
  educationStage?: EducationStage;
}

type GameMode = 'football' | 'basketball' | 'quest';

interface PlayCallTarget {
  prompt: string;
  lanes: [string, string, string];
  correctLane: 0 | 1 | 2;
  tip: string;
}

const PLAY_CALLS: PlayCallTarget[] = [
  { prompt: 'Hit the RHYME for "STAR"!', lanes: ['TREE', 'CAR', 'BOAT'], correctLane: 1, tip: 'Listen for the -AR sound at the end: STAR and CAR!' },
  { prompt: 'Break through 4 + 3!', lanes: ['7', '5', '9'], correctLane: 0, tip: 'Count up 3 from 4: 5, 6, 7!' },
  { prompt: 'Find the VOWEL team in "RAIN"!', lanes: ['RN', 'AI', 'ST'], correctLane: 1, tip: 'A and I team up inside R-AI-N!' },
  { prompt: 'Sprint through 3 × 4!', lanes: ['10', '14', '12'], correctLane: 2, tip: 'Three groups of 4 makes 12!' },
  { prompt: 'Pick the OPPOSITE of "BRAVE"!', lanes: ['BOLD', 'TIMID', 'FAST'], correctLane: 1, tip: 'Timid means shy or fearful—the opposite of brave!' },
  { prompt: 'Power through 15 - 6!', lanes: ['9', '8', '11'], correctLane: 0, tip: '6 + 9 = 15, so 15 minus 6 is 9!' },
];

const JERSEY_SKINS = [
  { id: 'classic', name: 'Classic Royal', color: 0x2563eb, accent: 0xfacc15, unlockScore: 0 },
  { id: 'emerald', name: 'Emerald Surge', color: 0x059669, accent: 0xfef08a, unlockScore: 150 },
  { id: 'gold', name: 'Gold Champion', color: 0xd97706, accent: 0xffffff, unlockScore: 350 },
  { id: 'galaxy', name: 'Galaxy Star', color: 0x7c3aed, accent: 0x38bdf8, unlockScore: 600 },
];

const COURT_THEMES = [
  { id: 'hardwood', name: 'Arena Hardwood', floor: 0xd97706, line: 0xffffff, sky: 0x0f172a, unlockBuckets: 0 },
  { id: 'sunset', name: 'Sunset Rooftop', floor: 0xb45309, line: 0xfef08a, sky: 0x4c1d95, unlockBuckets: 5 },
  { id: 'cyber', name: 'Neon Cyber Court', floor: 0x0f172a, line: 0x22d3ee, sky: 0x020617, unlockBuckets: 12 },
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

const ARCADE_SAVE_KEY = 'pocket-pda-arcade2-stats-v1';

export default function KidGamesHub({ isDark = false }: KidGamesHubProps) {
  const [mode, setMode] = useState<GameMode>('football');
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

  // Silent ECD Stealth Flow state (adapts difficulty smoothly without test pressure)
  const [flowLevel, setFlowLevel] = useState(1);
  const consecutiveMissesRef = useRef(0);
  const [coachBanner, setCoachBanner] = useState('Swipe or tap lanes to run the play!');

  // Football 2.0 state
  const [jerseyIdx, setJerseyIdx] = useState(0);
  const [playIdx, setPlayIdx] = useState(0);
  const [runnerLane, setRunnerLane] = useState<0 | 1 | 2>(1);
  const [combo, setCombo] = useState(1);
  const [shieldActive, setShieldActive] = useState(true);
  const [jukeSpin, setJukeSpin] = useState(0);
  const footballMountRef = useRef<HTMLDivElement | null>(null);
  const runnerLaneRef = useRef<0 | 1 | 2>(1);
  const jukeSpinRef = useRef(0);

  // Basketball 2.0 state
  const [courtIdx, setCourtIdx] = useState(0);
  const [meterPos, setMeterPos] = useState(50);
  const [onFireStreak, setOnFireStreak] = useState(0);
  const [shotResult, setShotResult] = useState('Tap CROSSOVER when the marker hits the gold sweet spot!');
  const meterDirRef = useRef(1);

  // Constellation & Mystery Quest 2.0 state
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
  const currentJersey = JERSEY_SKINS[jerseyIdx % JERSEY_SKINS.length];
  const currentCourt = COURT_THEMES[courtIdx % COURT_THEMES.length];
  const currentQuest = QUEST_STAGES[questIdx % QUEST_STAGES.length];

  // Keep refs synced for Three.js animation loop
  useEffect(() => {
    runnerLaneRef.current = runnerLane;
  }, [runnerLane]);

  // 3D Football Touchdown Run 2.0 Three.js Stadium Renderer
  useEffect(() => {
    if (mode !== 'football') return;
    const host = footballMountRef.current;
    if (!host) return;

    const w = Math.max(300, host.clientWidth || 640);
    const h = Math.max(250, host.clientHeight || 330);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b192c);
    scene.fog = new THREE.Fog(0x0b192c, 16, 46);

    const camera = new THREE.PerspectiveCamera(56, w / h, 0.1, 80);
    camera.position.set(0, 4.6, 8.2);
    camera.lookAt(0, 1.1, -6);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    // Classic Forward Lighting (mobile tile-GPU friendly)
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const stadiumLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    stadiumLight.position.set(6, 14, 8);
    scene.add(stadiumLight);

    // Turf & Yard Lines
    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 60),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.position.z = -18;
    scene.add(turf);

    const stripeGroup = new THREE.Group();
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let z = 4; z > -42; z -= 4) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 0.14), stripeMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, 0.02, z);
      stripeGroup.add(line);
    }
    scene.add(stripeGroup);

    // Stadium Side Stands
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const leftStand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.5, 56), standMat);
    leftStand.position.set(-7.2, 2.2, -18);
    const rightStand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.5, 56), standMat);
    rightStand.position.set(7.2, 2.2, -18);
    scene.add(leftStand, rightStand);

    // Articulated Runner Avatar
    const player = new THREE.Group();
    const jerseyMat = new THREE.MeshStandardMaterial({ color: currentJersey.color, roughness: 0.4 });
    const accentMat = new THREE.MeshStandardMaterial({ color: currentJersey.accent, roughness: 0.3 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.6), jerseyMat);
    torso.position.y = 1.35;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 18), accentMat);
    helmet.position.y = 2.25;
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0x78350f })
    );
    ball.scale.set(1.35, 0.85, 0.85);
    ball.position.set(0.55, 1.35, 0.25);
    player.add(torso, helmet, ball);
    scene.add(player);

    // Three Target Gates & Defenders ahead
    const gateXs = [-3.0, 0, 3.0];
    const gateMeshes = gateXs.map((gx, idx) => {
      const isCorrect = idx === currentPlay.correctLane;
      const g = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.11, 12, 28),
        new THREE.MeshStandardMaterial({
          color: isCorrect ? 0xfacc15 : 0x38bdf8,
          emissive: isCorrect ? 0x713f12 : 0x0c4a6e,
        })
      );
      g.position.set(gx, 1.3, -15);
      scene.add(g);
      return g;
    });

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      const targetX = gateXs[runnerLaneRef.current];
      player.position.x += (targetX - player.position.x) * Math.min(1, dt * 11);
      player.position.y = Math.abs(Math.sin(t * (9 + flowLevel))) * 0.18;

      if (jukeSpinRef.current > 0) {
        jukeSpinRef.current = Math.max(0, jukeSpinRef.current - dt * 10);
        player.rotation.y = jukeSpinRef.current * Math.PI * 2;
      } else {
        player.rotation.y *= 0.85;
      }

      stripeGroup.position.z = (t * (8 + flowLevel * 1.4)) % 4;
      gateMeshes.forEach((gm, idx) => {
        gm.rotation.z = t * (idx === currentPlay.correctLane ? 1.8 : -1.1);
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [mode, currentJersey, currentPlay, flowLevel]);

  // Basketball 2.0 Timing Meter Oscillator
  useEffect(() => {
    if (mode !== 'basketball') return;
    const speed = 1.6 + Math.min(1.8, flowLevel * 0.25);
    const id = window.setInterval(() => {
      setMeterPos(prev => {
        let next = prev + meterDirRef.current * speed;
        if (next >= 96) {
          next = 96;
          meterDirRef.current = -1;
        } else if (next <= 4) {
          next = 4;
          meterDirRef.current = 1;
        }
        return next;
      });
    }, 20);
    return () => window.clearInterval(id);
  }, [mode, flowLevel]);

  const executeFootballPlay = (chosenLane: 0 | 1 | 2) => {
    setRunnerLane(chosenLane);
    runnerLaneRef.current = chosenLane;

    if (chosenLane === currentPlay.correctLane) {
      consecutiveMissesRef.current = 0;
      const nextCombo = Math.min(5, combo + 1);
      const gained = 25 * nextCombo;
      setCombo(nextCombo);
      setTotalPoints(p => p + gained);
      setFlowLevel(l => Math.min(6, l + 1));
      setCoachBanner(`TOUCHDOWN! +${gained} pts (${nextCombo}x Combo!)`);
      playAppSound('cheer', { kidMode: true, combo: nextCombo });
      setPlayIdx(i => i + 1);
    } else if (shieldActive) {
      setShieldActive(false);
      setCoachBanner('Shield blocked the tackle! Look closely at the play call and try again.');
      playAppSound('boing', { kidMode: true });
    } else {
      consecutiveMissesRef.current += 1;
      setCombo(1);
      setFlowLevel(l => Math.max(1, l - 1));
      playAppSound('boing', { kidMode: true });
      if (consecutiveMissesRef.current >= 2) {
        setCoachBanner(`Coach Wednesday: ${currentPlay.tip}`);
        speakUtterance({ text: currentPlay.tip, rate: 0.94, source: 'kid-coach' });
      } else {
        setCoachBanner('Defender closed that gap—pick another lane!');
      }
    }
  };

  const triggerJukeSpin = () => {
    jukeSpinRef.current = 1;
    setJukeSpin(s => s + 1);
    setShieldActive(true);
    playAppSound('powerup', { kidMode: true });
    setCoachBanner('SPIN JUKE! Shield recharged!');
  };

  const handleBasketballShot = (shotType: 'crossover' | 'three' | 'dunk') => {
    const distFromCenter = Math.abs(50 - meterPos);
    const windowSize = shotType === 'dunk' ? 20 : shotType === 'crossover' ? 16 : 12;

    if (distFromCenter <= windowSize) {
      consecutiveMissesRef.current = 0;
      const nextStreak = onFireStreak + 1;
      const pts = (shotType === 'three' ? 30 : shotType === 'dunk' ? 25 : 20) * (nextStreak >= 3 ? 2 : 1);
      setOnFireStreak(nextStreak);
      setBucketsMade(b => b + 1);
      setTotalPoints(p => p + pts);
      setFlowLevel(l => Math.min(6, l + 1));
      const fireTag = nextStreak >= 3 ? ' 🔥 ON FIRE 2X!' : '';
      setShotResult(`SWISH! +${pts} pts!${fireTag}`);
      playAppSound(nextStreak >= 3 ? 'cheer' : 'score', { kidMode: true, combo: nextStreak });
    } else {
      consecutiveMissesRef.current += 1;
      setOnFireStreak(0);
      setFlowLevel(l => Math.max(1, l - 1));
      playAppSound('boing', { kidMode: true });
      if (consecutiveMissesRef.current >= 2) {
        const hint = 'Wait until the glowing bar glides right into the gold middle zone, then tap!';
        setShotResult(`Coach Wednesday: ${hint}`);
        speakUtterance({ text: hint, rate: 0.94, source: 'kid-coach' });
      } else {
        setShotResult('Off the rim! Time your release inside the gold center zone.');
      }
    }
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
        text: `Amazing! You lit up the ${currentQuest.title} and earned the ${currentQuest.reward}!`,
        rate: 0.94,
        source: 'kid-quest',
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Arcade Header & Live Scoreboard */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/80 p-4 shadow-sm dark:bg-white/5">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('football');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'football' ? 'bg-blue-600 text-white shadow-sm' : 'border border-current/20'
            }`}
          >
            🏈 Football Run 2.0
          </button>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('basketball');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'basketball' ? 'bg-orange-600 text-white shadow-sm' : 'border border-current/20'
            }`}
          >
            🏀 Crossover &amp; Dunk 2.0
          </button>
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setMode('quest');
            }}
            className={`rounded-full px-4 py-2 text-xs font-extrabold ${
              mode === 'quest' ? 'bg-purple-600 text-white shadow-sm' : 'border border-current/20'
            }`}
          >
            ✨ Star Quest 2.0
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1.5 text-amber-800 dark:text-amber-200">
            <Trophy size={14} /> {totalPoints} pts
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1.5 text-emerald-800 dark:text-emerald-200">
            <Zap size={14} /> Flow Lv.{flowLevel}
          </span>
        </div>
      </div>

      {/* 1. 3D FOOTBALL TOUCHDOWN RUN 2.0 */}
      {mode === 'football' && (
        <div className="space-y-3 rounded-3xl border border-current/15 bg-white/85 p-4 shadow-md dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">Intrinsic Play Call</p>
              <h3 className="font-display text-lg font-extrabold">{currentPlay.prompt}</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-black text-slate-950">
                {combo}x COMBO
              </span>
              <button
                type="button"
                onClick={triggerJukeSpin}
                className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-3 py-1 text-xs font-bold text-white"
              >
                <Shield size={13} /> Spin Juke ({jukeSpin})
              </button>
            </div>
          </div>

          {/* 3D Stadium Viewport */}
          <div ref={footballMountRef} className="h-64 w-full overflow-hidden rounded-2xl border border-white/15 sm:h-72" />

          {/* Three Lane Play-Call Buttons */}
          <div className="grid grid-cols-3 gap-2.5">
            {currentPlay.lanes.map((label, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => executeFootballPlay(idx as 0 | 1 | 2)}
                className={`rounded-2xl border-2 py-3.5 text-center font-display text-base font-black transition active:scale-95 ${
                  runnerLane === idx
                    ? 'border-amber-400 bg-blue-600 text-white shadow-md'
                    : 'border-current/20 bg-white/60 dark:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-amber-200">
            <span>{coachBanner}</span>
            <div className="flex flex-wrap gap-1">
              {JERSEY_SKINS.map((j, idx) => {
                const unlocked = totalPoints >= j.unlockScore;
                return (
                  <button
                    key={j.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => setJerseyIdx(idx)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] ${
                      jerseyIdx === idx
                        ? 'bg-amber-400 text-slate-950'
                        : unlocked
                          ? 'bg-white/15 text-white'
                          : 'bg-white/5 text-white/40'
                    }`}
                  >
                    {unlocked ? j.name : `🔒 ${j.unlockScore}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. 3D BASKETBALL CROSSOVER & DUNK 2.0 */}
      {mode === 'basketball' && (
        <div className="space-y-4 rounded-3xl border border-current/15 bg-white/85 p-5 shadow-md dark:bg-white/5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-extrabold">{currentCourt.name}</h3>
              <p className="text-xs opacity-75">Buckets Made: {bucketsMade} • Streak: {onFireStreak}</p>
            </div>
            {onFireStreak >= 3 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-3 py-1 text-xs font-black text-white">
                <Flame size={14} /> ON FIRE (2X PTS)
              </span>
            )}
          </div>

          {/* Timing Ankle-Breaker & Shot Meter */}
          <div className="rounded-2xl bg-slate-900 p-4 text-white">
            <div className="relative h-8 w-full overflow-hidden rounded-full bg-slate-800">
              {/* Gold Sweet Spot */}
              <div className="absolute bottom-0 top-0 left-[38%] right-[38%] bg-amber-400/85" />
              {/* Moving Shot Bar */}
              <div
                style={{ left: `${meterPos}%` }}
                className="absolute bottom-0 top-0 w-2.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_12px_#fff]"
              />
            </div>
            <p className="mt-2.5 text-center text-xs font-bold text-amber-200">{shotResult}</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => handleBasketballShot('crossover')}
              className="rounded-2xl bg-blue-600 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              ⚡ Ankle-Breaker (+20)
            </button>
            <button
              type="button"
              onClick={() => handleBasketballShot('dunk')}
              className="rounded-2xl bg-orange-600 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              🏀 Alley-Oop Dunk (+25)
            </button>
            <button
              type="button"
              onClick={() => handleBasketballShot('three')}
              className="rounded-2xl bg-emerald-600 py-3.5 text-xs font-black text-white shadow-sm active:scale-95"
            >
              🎯 Step-Back 3PT (+30)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold opacity-75">Courts:</span>
            {COURT_THEMES.map((c, idx) => {
              const unlocked = bucketsMade >= c.unlockBuckets;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setCourtIdx(idx)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    courtIdx === idx
                      ? 'bg-orange-600 text-white'
                      : unlocked
                        ? 'border border-current/20'
                        : 'opacity-45'
                  }`}
                >
                  {unlocked ? c.name : `🔒 ${c.unlockBuckets} buckets`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. CONSTELLATION & MYSTERY QUEST 2.0 */}
      {mode === 'quest' && (
        <div className="space-y-4 rounded-3xl border border-current/15 bg-white/85 p-5 shadow-md dark:bg-white/5">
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
              className="inline-flex items-center gap-1 rounded-full bg-purple-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Volume2 size={14} /> Hear Clue
            </button>
          </div>

          {/* Interactive Night Sky Star Canvas */}
          <div className="relative h-72 w-full overflow-hidden rounded-3xl bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 shadow-inner">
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
                        : 'border border-white/30 bg-slate-800/90 text-white/80'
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
                  className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-800 dark:text-amber-200"
                >
                  <Award size={13} /> {b}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setConnectedCount(0);
                setQuestIdx(q => q + 1);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-purple-600 px-4 py-2 text-xs font-bold text-white"
            >
              <Sparkles size={14} /> Next Constellation
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
