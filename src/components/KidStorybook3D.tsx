import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { BookOpen, Moon, Pause, Play, SkipBack, SkipForward, Sparkles, Volume2 } from 'lucide-react';
import { speakStoryWithWordSync, stopSpeaking } from '../lib/voice-service';
import {
  playAppSound,
  startAmbientSoundscape,
  stopAmbientSoundscape,
  type AmbientScene,
} from '../lib/sound-fx';

export interface KidStorybook3DProps {
  isDark?: boolean;
  onAskWednesday?: (prompt: string) => void;
}

interface StoryChapter {
  id: string;
  title: string;
  scripture: string;
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  accentHex: number;
  ambient: AmbientScene;
  pages: string[];
  discussionPrompt: string;
}

const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'creation',
    title: '1. In the Beginning: Creation, Adam, Eve & Seth',
    scripture: 'Genesis 1–4',
    skyTop: '#0ea5e9',
    skyBottom: '#fef08a',
    groundColor: '#22c55e',
    accentHex: 0xfacc15,
    ambient: 'meadow',
    pages: [
      'In the beginning, God spoke light into the darkness, painted the sky blue, and filled the oceans and green meadows with living creatures.',
      'God formed Adam and Eve in His own image to walk with Him in the Garden of Eden, and later blessed their family with a son named Seth.',
    ],
    discussionPrompt: 'What is your favorite animal or star that God made in Creation?',
  },
  {
    id: 'noah',
    title: '2. Noah’s Ark & the Rainbow Promise',
    scripture: 'Genesis 6–9',
    skyTop: '#1e3a8a',
    skyBottom: '#93c5fd',
    groundColor: '#0284c7',
    accentHex: 0x38bdf8,
    ambient: 'ocean',
    pages: [
      'Noah trusted God and built a great wooden ark. Two by two, animals of every kind marched safely inside before the rain began to fall.',
      'When the waters went down, God placed a bright rainbow across the clouds as His faithful promise to care for the earth.',
    ],
    discussionPrompt: 'How do you think it sounded inside the ark while the rain fell outside?',
  },
  {
    id: 'patriarchs',
    title: '3. Abraham, Isaac, Jacob & the 12 Tribes of Israel',
    scripture: 'Genesis 12–49',
    skyTop: '#090d16',
    skyBottom: '#312e81',
    groundColor: '#d97706',
    accentHex: 0xfde047,
    ambient: 'night',
    pages: [
      'God led Abraham outside under the desert stars and promised that his family would become a great blessing to every nation on earth.',
      'Through Isaac and Jacob, God raised up the twelve tribes of Israel—Reuben, Simeon, Levi, Judah, Dan, Naphtali, Gad, Asher, Issachar, Zebulun, Joseph, and Benjamin.',
    ],
    discussionPrompt: 'Look up at the night sky tonight—why did God use stars to show His promise to Abraham?',
  },
  {
    id: 'moses',
    title: '4. Moses, the Red Sea & Joshua’s Courage',
    scripture: 'Exodus 14 • Joshua 1',
    skyTop: '#0369a1',
    skyBottom: '#bae6fd',
    groundColor: '#eab308',
    accentHex: 0x06b6d4,
    ambient: 'ocean',
    pages: [
      'At the edge of the Red Sea, Moses lifted his staff by God’s command, and the waters parted into towering walls so Israel walked across on dry ground.',
      'After Moses, God encouraged Joshua: Be strong and very courageous, for the Lord your God is with you wherever you go.',
    ],
    discussionPrompt: 'When is a time you needed courage just like Joshua?',
  },
  {
    id: 'judges',
    title: '5. Samson & the Judges of Israel',
    scripture: 'Judges 13–16',
    skyTop: '#7c2d12',
    skyBottom: '#fdba74',
    groundColor: '#65a30d',
    accentHex: 0xf97316,
    ambient: 'campfire',
    pages: [
      'During the days of the Judges, God gave Samson extraordinary strength to protect His people whenever he remembered that his strength came from the Lord.',
      'Even after mistakes, when Samson prayed sincerely to God, the Lord heard his prayer and restored his strength.',
    ],
    discussionPrompt: 'Where did Samson’s real strength come from?',
  },
  {
    id: 'ruth-esther',
    title: '6. Ruth’s Loyalty & Queen Esther’s Bravery',
    scripture: 'Ruth 1 • Esther 4',
    skyTop: '#831843',
    skyBottom: '#fbcfe8',
    groundColor: '#15803d',
    accentHex: 0xf472b6,
    ambient: 'harp',
    pages: [
      'Ruth stayed faithfully beside Naomi, saying, Wherever you go I will go, and your God will be my God—and God blessed Ruth in the harvest fields.',
      'Years later, Queen Esther stepped bravely before the king to save her people, fulfilling her calling for such a time as this.',
    ],
    discussionPrompt: 'How did Ruth and Queen Esther show kindness and bravery to their families?',
  },
  {
    id: 'kings',
    title: '7. Samuel, Eli, Young David & King Solomon',
    scripture: '1 Samuel 3 & 17 • 1 Kings 3',
    skyTop: '#1e1b4b',
    skyBottom: '#a5b4fc',
    groundColor: '#16a34a',
    accentHex: 0xfacc15,
    ambient: 'harp',
    pages: [
      'In the quiet night, young Samuel heard God calling his name and answered with Eli’s guidance, Speak, Lord, for Your servant is listening.',
      'Young shepherd David trusted God against Goliath, and later his son King Solomon asked God not for riches, but for a wise and understanding heart.',
    ],
    discussionPrompt: 'If you could ask God for wisdom like Solomon, what would you ask for help with?',
  },
  {
    id: 'prophets',
    title: '8. Daniel, Jeremiah & Isaiah: Called by Name',
    scripture: 'Daniel 6 • Isaiah 43:1',
    skyTop: '#172554',
    skyBottom: '#60a5fa',
    groundColor: '#4d7c0f',
    accentHex: 0xfbbf24,
    ambient: 'night',
    pages: [
      'Daniel prayed faithfully three times every day, and when he was placed in the lions’ den, God sent His angel to shut the lions’ mouths.',
      'Through Jeremiah and Isaiah, God spoke words of comfort to His people: Fear not, for I have redeemed you; I have called you by name, you are Mine.',
    ],
    discussionPrompt: 'What does it mean to you that God knows you and calls you by name?',
  },
  {
    id: 'jesus',
    title: '9. Jesus Welcomes the Little Children',
    scripture: 'Mark 10:13–16',
    skyTop: '#0284c7',
    skyBottom: '#fef9c3',
    groundColor: '#22c55e',
    accentHex: 0xfef08a,
    ambient: 'meadow',
    pages: [
      'Parents brought their little children to see Jesus, and Jesus smiled warmly and said, Let the little children come to Me, and do not hinder them.',
      'Jesus took the children in His arms, placed His hands on them, and blessed them with His love.',
    ],
    discussionPrompt: 'What would you say to Jesus if you sat right beside Him today?',
  },
];

// Offscreen HTML5 Canvas painterly texture generator (zero external texture network requests)
function createPainterlyTexture(baseHex: string, strokeHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = strokeHex;
    ctx.globalAlpha = 0.22;
    for (let i = 0; i < 90; i++) {
      ctx.lineWidth = 4 + (i % 6);
      ctx.beginPath();
      const x = (i * 37) % 256;
      const y = (i * 53) % 256;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 18, y - 8, x + 36, y + 4);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export default function KidStorybook3D({ isDark = false }: KidStorybook3DProps) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [bedtimeAudioMode, setBedtimeAudioMode] = useState(false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const stopNarrationRef = useRef<(() => void) | null>(null);

  const chapter = STORY_CHAPTERS[chapterIdx % STORY_CHAPTERS.length];
  const currentText = chapter.pages[pageIdx % chapter.pages.length];
  const words = useMemo(() => currentText.split(/\s+/).filter(Boolean), [currentText]);

  // Sleep timer countdown for Bedtime Wind-Down mode
  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    if (sleepMinutesLeft <= 0) {
      setIsPlaying(false);
      stopSpeaking();
      stopAmbientSoundscape();
      setSleepMinutesLeft(null);
      return;
    }
    const id = window.setTimeout(() => {
      setSleepMinutesLeft(m => (m !== null ? m - 1 : null));
    }, 60_000);
    return () => window.clearTimeout(id);
  }, [sleepMinutesLeft]);

  // Low-stimulation 3D Vooks diorama with painted procedural textures & multi-shot camera pan
  useEffect(() => {
    if (bedtimeAudioMode) return;
    const host = stageRef.current;
    if (!host) return;

    const w = Math.max(300, host.clientWidth || 640);
    const h = Math.max(240, host.clientHeight || 320);
    const scene = new THREE.Scene();

    // Painted sky backdrop
    const skyTex = createPainterlyTexture(chapter.skyTop, chapter.skyBottom);
    scene.background = skyTex;

    const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 60);
    camera.position.set(0, 2.6, 7.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    // Warm three-point lighting
    scene.add(new THREE.AmbientLight(0xfffbeb, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfef3c7, 1.1);
    keyLight.position.set(5, 9, 6);
    scene.add(keyLight);

    // Painterly rolling meadow/sea ground
    const groundTex = createPainterlyTexture(chapter.groundColor, '#ffffff');
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(7.5, 7.5, 0.6, 32),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.85 })
    );
    ground.position.y = -0.3;
    scene.add(ground);

    // Central Storybook Landmark + Gentle Floating Golden Motes
    const centerGroup = new THREE.Group();
    const landmarkMat = new THREE.MeshStandardMaterial({
      color: chapter.accentHex,
      emissive: chapter.accentHex,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 14, 36), landmarkMat);
    haloRing.position.y = 1.9;
    centerGroup.add(haloRing);

    // Two gentle storybook figures
    [-0.65, 0.65].forEach((fx, idx) => {
      const fig = new THREE.Group();
      const robe = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 1.35, 18),
        new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xf8fafc : 0xfde68a, roughness: 0.6 })
      );
      robe.position.y = 0.7;
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.5 })
      );
      head.position.y = 1.55;
      fig.add(robe, head);
      fig.position.x = fx;
      centerGroup.add(fig);
    });
    scene.add(centerGroup);

    // Low-stimulation drifting golden dust motes
    const moteGeo = new THREE.BufferGeometry();
    const motePts = new Float32Array(45 * 3);
    for (let i = 0; i < 45; i++) {
      motePts[i * 3] = (Math.random() - 0.5) * 8;
      motePts[i * 3 + 1] = 0.5 + Math.random() * 3.5;
      motePts[i * 3 + 2] = (Math.random() - 0.5) * 5;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePts, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0xfef08a, size: 0.12, transparent: true, opacity: 0.8 })
    );
    scene.add(motes);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.elapsedTime;
      // Calm, deliberate Ken Burns camera sweep (zero hyper-kinetic cuts)
      const shotPan = pageIdx === 0 ? Math.sin(t * 0.25) * 1.1 : Math.cos(t * 0.22) * 1.4;
      camera.position.x = shotPan;
      camera.position.z = pageIdx === 0 ? 7.2 - Math.sin(t * 0.18) * 0.5 : 6.1;
      camera.lookAt(0, 1.4, 0);

      haloRing.rotation.z = t * 0.22;
      centerGroup.position.y = Math.sin(t * 1.1) * 0.05;
      motes.rotation.y = t * 0.06;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      skyTex.dispose();
      groundTex.dispose();
      renderer.dispose();
    };
  }, [chapter, pageIdx, bedtimeAudioMode]);

  // Synchronized Vooks-style read-along playback
  useEffect(() => {
    if (!isPlaying) {
      stopNarrationRef.current?.();
      stopAmbientSoundscape();
      return;
    }

    startAmbientSoundscape(chapter.ambient);
    stopNarrationRef.current = speakStoryWithWordSync(currentText, {
      rate: 0.9,
      source: 'kid-storybook-vooks',
      onWordIndex: idx => setActiveWordIdx(idx),
      onDone: () => {
        if (pageIdx + 1 < chapter.pages.length) {
          window.setTimeout(() => setPageIdx(p => p + 1), 650);
        } else {
          setIsPlaying(false);
          setActiveWordIdx(-1);
          stopAmbientSoundscape();
        }
      },
    });

    return () => {
      stopNarrationRef.current?.();
    };
  }, [isPlaying, chapter, pageIdx, currentText]);

  useEffect(
    () => () => {
      stopSpeaking();
      stopAmbientSoundscape();
    },
    []
  );

  return (
    <div className="space-y-4">
      {/* Chapter Selector & Bedtime Audio Mode Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/85 p-4 shadow-sm dark:bg-white/5">
        <div className="flex items-center gap-2">
          <BookOpen size={18} className="text-emerald-600" />
          <div>
            <h3 className="font-display text-base font-extrabold">{chapter.title}</h3>
            <p className="text-xs opacity-75">{chapter.scripture} • Bimodal Read-Along</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setBedtimeAudioMode(b => !b);
            }}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
              bedtimeAudioMode ? 'bg-indigo-700 text-white' : 'border border-current/20'
            }`}
          >
            <Moon size={13} /> {bedtimeAudioMode ? 'Audio Wind-Down ON' : 'Bedtime Audio Mode'}
          </button>
          {bedtimeAudioMode && (
            <button
              type="button"
              onClick={() => setSleepMinutesLeft(m => (m === 15 ? null : 15))}
              className="rounded-full bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-200"
            >
              {sleepMinutesLeft !== null ? `Sleep: ${sleepMinutesLeft}m` : '15m Sleep Timer'}
            </button>
          )}
        </div>
      </div>

      {/* 3D Video Storybook Stage OR Dimmed Bedtime Audio View */}
      {bedtimeAudioMode ? (
        <div className="flex h-56 flex-col items-center justify-center rounded-3xl bg-slate-950 p-6 text-center text-amber-100 shadow-inner">
          <Moon size={36} className="text-amber-300" />
          <p className="mt-3 font-display text-lg font-bold">Bedtime Audio Wind-Down</p>
          <p className="mt-1 max-w-md text-xs opacity-75">
            Screen dimmed for peaceful rest while Wednesday reads with gentle background soundscapes.
          </p>
        </div>
      ) : (
        <div ref={stageRef} className="h-64 w-full overflow-hidden rounded-3xl border border-current/15 shadow-md sm:h-72" />
      )}

      {/* Vooks Bimodal Word-by-Word Highlighted Caption Bar */}
      <div className="rounded-3xl bg-slate-900 p-5 text-white shadow-lg">
        <p className="text-center font-display text-lg leading-relaxed sm:text-xl">
          {words.map((word, idx) => {
            const isHighlighted = idx === activeWordIdx;
            const isSpoken = idx < activeWordIdx;
            return (
              <span
                key={`${idx}-${word}`}
                className={`mx-1 inline-block rounded-lg px-1.5 py-0.5 transition-colors duration-150 ${
                  isHighlighted
                    ? 'bg-amber-400 font-black text-slate-950 scale-105'
                    : isSpoken
                      ? 'text-amber-200'
                      : 'text-white/90'
                }`}
              >
                {word}
              </span>
            );
          })}
        </p>

        {/* Playback & Chapter Navigation */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(0);
              setChapterIdx(c => (c - 1 + STORY_CHAPTERS.length) % STORY_CHAPTERS.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold hover:bg-white/20"
          >
            <SkipBack size={14} /> Prev Story
          </button>

          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setIsPlaying(p => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-md"
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            {isPlaying ? 'Pause Story' : 'Play Read-Along'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(0);
              setChapterIdx(c => (c + 1) % STORY_CHAPTERS.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold hover:bg-white/20"
          >
            Next Story <SkipForward size={14} />
          </button>
        </div>
      </div>

      {/* Gentle Family Discussion Prompt (Zero Quizzes — Wu Wei Wonder) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="shrink-0 text-amber-600" />
          <span className="font-bold">Family Wonder Question: {chapter.discussionPrompt}</span>
        </div>
        <button
          type="button"
          onClick={() =>
            speakStoryWithWordSync(chapter.discussionPrompt, { rate: 0.92, source: 'kid-prompt' })
          }
          className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-bold text-slate-950"
        >
          <Volume2 size={13} /> Read Question
        </button>
      </div>

      {/* 9-Chapter Quick Shelf */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {STORY_CHAPTERS.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(0);
              setChapterIdx(idx);
            }}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
              chapterIdx === idx ? 'bg-[#366b58] text-white' : 'border border-current/20'
            }`}
          >
            {ch.title.split(':')[0]}
          </button>
        ))}
      </div>
    </div>
  );
}
