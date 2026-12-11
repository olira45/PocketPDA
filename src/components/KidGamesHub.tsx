import { useEffect, useRef, useState, type PointerEvent } from 'react';
import * as THREE from 'three';
import { Award, CheckCircle2, RotateCcw, Shapes, Sparkles, Star, Trophy, Volume2 } from 'lucide-react';
import type { EducationStage } from '../lib/pda-db';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';

type GameId = 'football3d' | 'crossover3d' | 'shapes';
type TargetMode = 'mix' | 'numbers' | 'letters';

interface ShapeSpec {
  id: string;
  name: string;
  sidesLabel: string;
  revealName: string;
  revealEmoji: string;
  fact: string;
  closed: boolean;
  dots: Array<{ x: number; y: number; label: string }>;
}

const TROPHIES_KEY = 'pocket-pda-elijah-trophies-v1';
const CATCHES_KEY = 'pocket-pda-elijah-catches-v1';
const STICKERS_KEY = 'pocket-pda-shape-stickers-v2';

const NUMBERS_POOL = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const LETTERS_POOL = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'M', 'O', 'P', 'R', 'S', 'T'];

const SHAPES_BANK: ShapeSpec[] = [
  {
    id: 'triangle',
    name: 'Triangle',
    sidesLabel: '3 sides',
    revealName: 'Blast-Off Rocket!',
    revealEmoji: '🚀',
    fact: 'A triangle has 3 sides—just like a rocket ship!',
    closed: true,
    dots: [
      { x: 50, y: 18, label: '1' },
      { x: 82, y: 78, label: '2' },
      { x: 18, y: 78, label: '3' },
    ],
  },
  {
    id: 'square',
    name: 'Square',
    sidesLabel: '4 equal sides',
    revealName: 'Gold Treasure Chest!',
    revealEmoji: '🎁',
    fact: 'A square has 4 equal sides—and you unlocked a treasure chest!',
    closed: true,
    dots: [
      { x: 24, y: 24, label: '1' },
      { x: 76, y: 24, label: '2' },
      { x: 76, y: 76, label: '3' },
      { x: 24, y: 76, label: '4' },
    ],
  },
  {
    id: 'circle',
    name: 'Circle',
    sidesLabel: 'Round with 0 corners',
    revealName: 'Super Basketball!',
    revealEmoji: '🏀',
    fact: 'A circle is smooth all the way around—just like a basketball!',
    closed: true,
    dots: [
      { x: 50, y: 16, label: '1' },
      { x: 74, y: 26, label: '2' },
      { x: 84, y: 50, label: '3' },
      { x: 74, y: 74, label: '4' },
      { x: 50, y: 84, label: '5' },
      { x: 26, y: 74, label: '6' },
      { x: 16, y: 50, label: '7' },
      { x: 26, y: 26, label: '8' },
    ],
  },
  {
    id: 'star',
    name: 'Star',
    sidesLabel: '10-point star',
    revealName: 'Superstar Fireworks!',
    revealEmoji: '🌟',
    fact: 'You built a shining 5-pointed star!',
    closed: true,
    dots: [
      { x: 50, y: 14, label: '1' },
      { x: 61, y: 38, label: '2' },
      { x: 87, y: 40, label: '3' },
      { x: 67, y: 57, label: '4' },
      { x: 74, y: 83, label: '5' },
      { x: 50, y: 69, label: '6' },
      { x: 26, y: 83, label: '7' },
      { x: 33, y: 57, label: '8' },
      { x: 13, y: 40, label: '9' },
      { x: 39, y: 38, label: '10' },
    ],
  },
];

// Offline Web Audio Arcade Synthesizer
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playSfx(kind: 'score' | 'crossover' | 'boing' | 'dot' | 'fanfare'): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  try {
    if (kind === 'score' || kind === 'dot' || kind === 'crossover') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const startF = kind === 'crossover' ? 320 : 520;
      const endF = kind === 'crossover' ? 760 : 980;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + 0.14);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'boing') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.18);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    } else if (kind === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);
        gain.gain.setValueAtTime(0.22, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.28);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 0.3);
      });
    }
  } catch {}
}

function speakKid(text: string): void {
  try {
    speakUtterance({ text, rate: 0.96, source: 'kid-games' });
  } catch {}
}

function makeBlockyAvatar(torsoHex: number, headHex: number): THREE.Group {
  const group = new THREE.Group();
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.3, 0.65),
    new THREE.MeshStandardMaterial({ color: torsoHex, roughness: 0.5 })
  );
  torso.position.y = 1.45;
  group.add(torso);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.95, 0.95),
    new THREE.MeshStandardMaterial({ color: headHex, roughness: 0.45 })
  );
  head.position.y = 2.6;
  group.add(head);

  const legGeo = new THREE.BoxGeometry(0.42, 0.8, 0.45);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.28, 0.4, 0);
  leftLeg.name = 'leftLeg';
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.28, 0.4, 0);
  rightLeg.name = 'rightLeg';
  group.add(rightLeg);

  const armGeo = new THREE.BoxGeometry(0.35, 1.0, 0.38);
  const leftArm = new THREE.Mesh(armGeo, new THREE.MeshStandardMaterial({ color: headHex }));
  leftArm.position.set(-0.75, 1.5, 0);
  leftArm.name = 'leftArm';
  group.add(leftArm);

  const rightArm = new THREE.Mesh(armGeo, new THREE.MeshStandardMaterial({ color: headHex }));
  rightArm.position.set(0.75, 1.5, 0);
  rightArm.name = 'rightArm';
  group.add(rightArm);

  return group;
}

function pickRandomTarget(mode: TargetMode, prev?: string): { value: string; kind: 'number' | 'letter' } {
  const useNumbers = mode === 'numbers' || (mode === 'mix' && Math.random() < 0.5);
  const pool = useNumbers ? NUMBERS_POOL : LETTERS_POOL;
  let next = pool[Math.floor(Math.random() * pool.length)];
  if (next === prev) next = pool[(pool.indexOf(next) + 1) % pool.length];
  return { value: next, kind: useNumbers ? 'number' : 'letter' };
}

export default function KidGamesHub({
  defaultGame = 'football3d',
  isDark = false,
}: {
  educationStage?: EducationStage;
  defaultGame?: GameId;
  showGradeSelector?: boolean;
  isDark?: boolean;
}) {
  const [game, setGame] = useState<GameId>(defaultGame);
  const [targetMode, setTargetMode] = useState<TargetMode>('mix');
  const [target, setTarget] = useState<{ value: string; kind: 'number' | 'letter' }>(() => pickRandomTarget('mix'));
  const [scoreCount, setScoreCount] = useState(0);
  const [trophies, setTrophies] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(TROPHIES_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [totalCatches, setTotalCatches] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(CATCHES_KEY) || '0') || 0;
    } catch {
      return 0;
    }
  });
  const [statusMsg, setStatusMsg] = useState('Swipe left or right to run down the 3D stadium!');

  const [crossStep, setCrossStep] = useState<'dribble' | 'dunk'>('dribble');
  const [crossChoices, setCrossChoices] = useState<[string, string]>(() => ['2', '5']);
  const [crossAnswer, setCrossAnswer] = useState<string>('2');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const simRef = useRef({
    playerX: 0,
    targetX: 0,
    game: defaultGame as GameId,
    target: { value: '4', kind: 'number' as 'number' | 'letter' },
    targetMode: 'mix' as TargetMode,
    scoreCount: 0,
    crossStep: 'dribble' as 'dribble' | 'dunk',
    crossTrigger: 0,
  });

  const [shapeIdx, setShapeIdx] = useState(0);
  const [nextDotIdx, setNextDotIdx] = useState(0);
  const [freeDrawPoints, setFreeDrawPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [shapeNotice, setShapeNotice] = useState('Tap Dot 1 to reveal your magic picture!');
  const [unlockedStickers, setUnlockedStickers] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STICKERS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const drawingRef = useRef(false);

  const currentShape = SHAPES_BANK[shapeIdx % SHAPES_BANK.length];
  const isShapeComplete = nextDotIdx >= currentShape.dots.length;

  useEffect(() => {
    simRef.current.game = game;
    simRef.current.target = target;
    simRef.current.targetMode = targetMode;
    simRef.current.scoreCount = scoreCount;
    simRef.current.crossStep = crossStep;
  }, [game, target, targetMode, scoreCount, crossStep]);

  useEffect(() => {
    const pool = target.kind === 'number' ? NUMBERS_POOL : LETTERS_POOL;
    const decoy = pool.filter(x => x !== target.value)[Math.floor(Math.random() * (pool.length - 1))];
    const pair: [string, string] = Math.random() < 0.5 ? [target.value, decoy] : [decoy, target.value];
    setCrossChoices(pair);
    setCrossAnswer(target.value);
  }, [target]);

  useEffect(() => () => stopSpeaking(), []);

  const recordGoal = (label: string, kindWord: string) => {
    const nextScore = scoreCount + 1;
    if (nextScore >= 3) {
      setScoreCount(0);
      playAppSound('cheer', { kidMode: true });
      setStatusMsg(`🏆 ${kindWord} You scored ${label} and earned a Trophy!`);
      speakKid(`${kindWord} Awesome job!`);
      setTrophies(prev => {
        const u = prev + 1;
        try {
          localStorage.setItem(TROPHIES_KEY, String(u));
        } catch {}
        return u;
      });
    } else {
      setScoreCount(nextScore);
      playAppSound('score', { kidMode: true });
      setStatusMsg(`⭐ Nice! ${label} (${nextScore}/3 to ${kindWord})`);
      speakKid(`${label}!`);
    }
    setTotalCatches(prev => {
      const u = prev + 1;
      try {
        localStorage.setItem(CATCHES_KEY, String(u));
      } catch {}
      return u;
    });
    const nextT = pickRandomTarget(targetMode, target.value);
    setTarget(nextT);
  };

  useEffect(() => {
    if (game === 'shapes') return;
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(280, container.clientWidth || 360);
    const height = Math.max(240, container.clientHeight || 300);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(game === 'football3d' ? 0x38bdf8 : 0x1e293b);
    scene.fog = new THREE.FogExp2(game === 'football3d' ? 0x7dd3fc : 0x1e293b, 0.018);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 140);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dirLight.position.set(8, 16, 10);
    scene.add(dirLight);

    const groundMat = new THREE.MeshStandardMaterial({
      color: game === 'football3d' ? 0x16a34a : 0xd97706,
      roughness: 0.7,
    });
    const ground = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 90), groundMat);
    ground.position.set(0, -0.25, -25);
    scene.add(ground);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
    for (let z = -60; z <= 10; z += 7) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(14, 0.04, 0.25), lineMat);
      strip.position.set(0, 0.02, z);
      scene.add(strip);
    }

    const player = makeBlockyAvatar(0xfacc15, 0xfde68a);
    player.position.set(0, 0, 2);
    scene.add(player);

    const defender = makeBlockyAvatar(0xdc2626, 0xfca5a5);
    defender.position.set(2.5, 0, -18);
    scene.add(defender);

    const gateGroup = new THREE.Group();
    const pillarL = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 3.6, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4 })
    );
    pillarL.position.set(-2.4, 1.8, 0);
    const pillarR = pillarL.clone();
    pillarR.position.set(2.4, 1.8, 0);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.8, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.35 })
    );
    banner.position.set(0, 3.6, 0);
    gateGroup.add(pillarL, pillarR, banner);
    gateGroup.position.set(-2.5, 0, -24);
    scene.add(gateGroup);

    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 16, 16),
      new THREE.MeshStandardMaterial({
        color: game === 'football3d' ? 0x92400e : 0xf97316,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.25,
      })
    );
    ballMesh.position.set(0, 1.3, 1.1);
    scene.add(ballMesh);

    if (game === 'football3d') {
      camera.position.set(0, 5.4, 8.6);
      camera.lookAt(0, 1.6, -12);
    } else {
      camera.position.set(0, 4.8, 8.2);
      camera.lookAt(0, 1.8, -8);
    }

    let rafId = 0;
    let clock = 0;
    let gateLane = -2.8;

    const animate = () => {
      clock += 0.025;
      const s = simRef.current;

      s.playerX += (s.targetX - s.playerX) * 0.16;
      s.playerX = Math.max(-5.2, Math.min(5.2, s.playerX));
      player.position.x = s.playerX;

      const swing = Math.sin(clock * 7) * 0.65;
      const lLeg = player.getObjectByName('leftLeg');
      const rLeg = player.getObjectByName('rightLeg');
      if (lLeg && rLeg) {
        lLeg.rotation.x = swing;
        rLeg.rotation.x = -swing;
      }

      if (s.game === 'football3d') {
        defender.position.z += 0.14;
        defender.position.x = Math.sin(clock * 1.4) * 3.6;
        if (defender.position.z > 4.5) defender.position.z = -28;

        gateGroup.position.z += 0.22;
        gateGroup.position.x = gateLane;

        if (Math.abs(gateGroup.position.z - player.position.z) < 1.3) {
          if (Math.abs(player.position.x - gateGroup.position.x) < 2.6) {
            recordGoal(s.target.value, 'TOUCHDOWN!!');
          }
          gateGroup.position.z = -34;
          gateLane = [-3.2, 0, 3.2][Math.floor(Math.random() * 3)];
        }

        if (Math.hypot(player.position.x - defender.position.x, player.position.z - defender.position.z) < 1.5) {
          defender.position.z = -26;
          playAppSound('boing', { kidMode: true });
        }

        ballMesh.position.set(player.position.x + 0.75, 1.2 + Math.abs(Math.sin(clock * 8)) * 0.4, player.position.z - 0.5);
      } else {
        defender.position.z = -3.5;
        defender.position.x += (player.position.x * 0.65 - defender.position.x) * 0.08;

        if (s.crossTrigger === 1) {
          defender.position.x += 2.6;
          defender.rotation.z = 0.65;
          player.position.y = Math.abs(Math.sin(clock * 8)) * 0.7;
        } else if (s.crossTrigger === 2) {
          player.position.y = Math.sin(Math.min(1, clock * 3) * Math.PI) * 2.2;
          ballMesh.position.set(player.position.x, 3.2 + player.position.y * 0.5, -5.5);
        } else {
          defender.rotation.z = 0;
          player.position.y = 0;
          ballMesh.position.set(
            player.position.x + Math.sin(clock * 5) * 0.7,
            1.1 + Math.abs(Math.sin(clock * 9)) * 0.85,
            player.position.z - 0.9
          );
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [game]);

  const handleFieldPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const norm = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    simRef.current.targetX = norm * 5;
  };

  const handleCrossoverPick = (choice: string) => {
    if (choice === crossAnswer) {
      if (crossStep === 'dribble') {
        playSfx('crossover');
        simRef.current.crossTrigger = 1;
        setCrossStep('dunk');
        setStatusMsg('🔥 ANKLE BREAKER! Defender dropped! Pick again for the SLAM DUNK!');
        speakKid('Nice crossover! Now dunk it!');
        const nextT = pickRandomTarget(targetMode, target.value);
        setTarget(nextT);
        window.setTimeout(() => {
          simRef.current.crossTrigger = 0;
        }, 650);
      } else {
        simRef.current.crossTrigger = 2;
        recordGoal(choice, 'SLAM DUNK!!');
        setCrossStep('dribble');
        window.setTimeout(() => {
          simRef.current.crossTrigger = 0;
        }, 700);
      }
    } else {
      playAppSound('boing', { kidMode: true });
      setStatusMsg(`Defender stayed in front! Look for ${crossAnswer}!`);
      speakKid(`Look for ${crossAnswer}!`);
    }
  };

  const selectShape = (idx: number) => {
    setShapeIdx(idx);
    setNextDotIdx(0);
    setFreeDrawPoints([]);
    const targetSp = SHAPES_BANK[idx % SHAPES_BANK.length];
    const msg = `Tap dot 1 to reveal the magic ${targetSp.name}!`;
    setShapeNotice(msg);
    speakKid(msg);
  };

  const handleDotTap = (idx: number) => {
    if (idx === nextDotIdx) {
      const updated = nextDotIdx + 1;
      setNextDotIdx(updated);
      if (updated >= currentShape.dots.length) {
        playAppSound('cheer', { kidMode: true });
        setShapeNotice(`BOOM! ${currentShape.revealName} Sticker Unlocked!`);
        speakKid(`Awesome! You unlocked the ${currentShape.revealName}`);
        setUnlockedStickers(prev => {
          if (prev.includes(currentShape.id)) return prev;
          const next = [...prev, currentShape.id];
          try {
            localStorage.setItem(STICKERS_KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      } else {
        playSfx('dot');
        setShapeNotice(`Great! Now tap dot ${currentShape.dots[updated].label}!`);
      }
    }
  };

  const toSvgCoords = (e: PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 50, y: 50 };
    return {
      x: Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100)),
      y: Math.max(4, Math.min(96, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  };

  const cardSurface = isDark
    ? 'border-white/15 bg-[#1b2b25] text-[#eef2ee]'
    : 'border-[#dfd9c7] bg-[#fffdf7] text-[#223830]';

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 ${cardSurface}`}>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="kid-game-hoops"
            onClick={() => {
              setGame('football3d');
              setCrossStep('dribble');
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              game === 'football3d' ? 'bg-[#15803d] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Trophy size={14} /> 3D Football Run
          </button>
          <button
            type="button"
            onClick={() => {
              setGame('crossover3d');
              setCrossStep('dribble');
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              game === 'crossover3d' ? 'bg-[#d96b27] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            🏀 3D Crossover
          </button>
          <button
            type="button"
            data-testid="kid-game-shapes"
            onClick={() => setGame('shapes')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
              game === 'shapes' ? 'bg-[#366b58] text-white shadow-sm' : 'border border-current/20 opacity-80'
            }`}
          >
            <Shapes size={14} /> Magic Shapes
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-amber-700 dark:text-amber-300">
            <Award size={14} /> Trophies: {trophies}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#15803d]/15 px-3 py-1 text-[#15803d] dark:text-[#86efac]">
            <Star size={14} /> Scores: {totalCatches}
          </span>
        </div>
      </div>

      {game !== 'shapes' ? (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-amber-400/60 bg-amber-400/15 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                {game === 'football3d'
                  ? `Swipe Left/Right into Goal (${scoreCount}/3 to TOUCHDOWN!!)`
                  : `${crossStep === 'dribble' ? 'Crossover Move' : 'Jump Dunk'} (${scoreCount}/3 to SLAM DUNK!!)`}
              </p>
              <p className="font-display text-2xl font-extrabold sm:text-3xl">
                Find: <span className="text-[#c25614] dark:text-amber-300">{target.value}</span>
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {(['mix', 'numbers', 'letters'] as TargetMode[]).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setTargetMode(m);
                    const nextT = pickRandomTarget(m);
                    setTarget(nextT);
                    speakKid(`Find ${nextT.value}!`);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                    targetMode === m ? 'bg-[#15803d] text-white' : 'border border-current/20 opacity-80'
                  }`}
                >
                  {m}
                </button>
              ))}
              <button
                type="button"
                onClick={() => speakKid(`Find the ${target.kind} ${target.value}!`)}
                className="inline-flex items-center gap-1 rounded-full bg-[#d96b27] px-3.5 py-2 text-xs font-bold text-white shadow-sm"
              >
                <Volume2 size={14} /> Say It!
              </button>
            </div>
          </div>

          <div
            ref={mountRef}
            onPointerDown={e => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleFieldPointer(e);
            }}
            onPointerMove={e => {
              if (draggingRef.current || e.buttons > 0) handleFieldPointer(e);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className="mt-3 h-72 w-full touch-none select-none overflow-hidden rounded-2xl border-2 border-[#15803d]/40 shadow-inner sm:h-80"
          />

          {game === 'crossover3d' && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              {crossChoices.map((choice, idx) => (
                <button
                  key={`${choice}-${idx}`}
                  type="button"
                  onClick={() => handleCrossoverPick(choice)}
                  className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#d96b27]/45 bg-[#d96b27]/15 py-3.5 text-2xl font-extrabold transition active:scale-95"
                >
                  <span className="text-[11px] font-bold uppercase opacity-75">
                    {idx === 0 ? '⬅️ Cross Left' : 'Cross Right ➡️'}
                  </span>
                  <span>{choice}</span>
                </button>
              ))}
            </div>
          )}

          <p className="mt-2.5 text-center text-xs font-bold text-[#15803d] dark:text-[#86efac]">{statusMsg}</p>
        </div>
      ) : (
        <div className={`rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {SHAPES_BANK.map((sp, i) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => selectShape(i)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    i === shapeIdx ? 'bg-[#366b58] text-white' : 'border border-current/20 opacity-85'
                  }`}
                >
                  {unlockedStickers.includes(sp.id) ? `${sp.revealEmoji} ` : ''}{sp.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => selectShape(shapeIdx)}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>

          <p className="mt-2 text-center text-xs font-bold text-[#366b58] dark:text-[#7cc4a9]">{shapeNotice}</p>

          <div className="relative mt-2 overflow-hidden rounded-2xl border-2 border-[#366b58]/30 bg-[#f9f6ee] dark:bg-[#121d19]">
            <svg
              ref={svgRef}
              viewBox="0 0 100 100"
              onPointerDown={e => {
                drawingRef.current = true;
                setFreeDrawPoints([toSvgCoords(e)]);
              }}
              onPointerMove={e => {
                if (!drawingRef.current) return;
                setFreeDrawPoints(prev => [...prev, toSvgCoords(e)]);
              }}
              onPointerUp={() => {
                drawingRef.current = false;
              }}
              className="h-72 w-full touch-none select-none sm:h-80"
            >
              <polygon
                points={currentShape.dots.map(d => `${d.x},${d.y}`).join(' ')}
                fill={isShapeComplete ? 'rgba(54, 107, 88, 0.28)' : 'none'}
                stroke={isDark ? 'rgba(255,255,255,0.16)' : 'rgba(34,56,48,0.16)'}
                strokeDasharray="2 2"
                strokeWidth="0.9"
              />
              {nextDotIdx > 1 && (
                <polyline
                  points={currentShape.dots.slice(0, nextDotIdx).map(d => `${d.x},${d.y}`).join(' ')}
                  fill="none"
                  stroke="#366b58"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {isShapeComplete && currentShape.closed && (
                <line
                  x1={currentShape.dots[currentShape.dots.length - 1].x}
                  y1={currentShape.dots[currentShape.dots.length - 1].y}
                  x2={currentShape.dots[0].x}
                  y2={currentShape.dots[0].y}
                  stroke="#366b58"
                  strokeWidth="2.4"
                />
              )}
              {freeDrawPoints.length > 1 && (
                <polyline
                  points={freeDrawPoints.map(p => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#d96b27"
                  strokeWidth="1.3"
                  opacity="0.7"
                />
              )}
              {isShapeComplete && (
                <text x="50" y="57" textAnchor="middle" fontSize="26">
                  {currentShape.revealEmoji}
                </text>
              )}
              {currentShape.dots.map((dot, i) => {
                const done = i < nextDotIdx;
                const isNext = i === nextDotIdx && !isShapeComplete;
                return (
                  <g
                    key={dot.label}
                    onClick={e => {
                      e.stopPropagation();
                      handleDotTap(i);
                    }}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={dot.x}
                      cy={dot.y}
                      r={isNext ? 6.2 : 4.6}
                      fill={done ? '#366b58' : isNext ? '#d96b27' : '#ffffff'}
                      stroke={done ? '#234a3c' : isNext ? '#7c2d12' : '#366b58'}
                      strokeWidth="1.5"
                    />
                    <text
                      x={dot.x}
                      y={dot.y + 1.5}
                      textAnchor="middle"
                      fontSize="4.4"
                      fontWeight="700"
                      fill={done || isNext ? '#ffffff' : '#223830'}
                    >
                      {dot.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 opacity-85">
              <Sparkles size={14} className="text-[#d96b27]" /> {currentShape.fact}
            </span>
            {isShapeComplete && (
              <button
                type="button"
                onClick={() => selectShape((shapeIdx + 1) % SHAPES_BANK.length)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#366b58] px-4 py-2 font-bold text-white"
              >
                <CheckCircle2 size={15} /> Next Magic Shape
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
