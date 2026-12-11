import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play, Sparkles, Volume2 } from 'lucide-react';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';

export interface BibleStoryChapter {
  id: string;
  era: 'Genesis' | 'Lineage & Judges' | 'Women of Faith' | 'Kings & Prophets' | 'Jesus';
  title: string;
  scriptureRef: string;
  narration: string;
  tapSecret: string;
  skyColor: number;
  groundColor: number;
  accentColor: number;
  propKind: 'garden' | 'ark' | 'tribes12' | 'sea' | 'pillars' | 'crown' | 'harp' | 'scroll' | 'jesus';
}

export const BIBLE_STORY_CHAPTERS: BibleStoryChapter[] = [
  {
    id: 'creation-adam-eve-seth',
    era: 'Genesis',
    title: 'In the Beginning: Creation, Adam, Eve & Seth',
    scriptureRef: 'Genesis 1–4',
    narration:
      'In the beginning, God spoke light, stars, oceans, and trees into a brand-new world. He made Adam and Eve in His own image to walk with Him in the garden, and later blessed their family with Seth, continuing the promise of life.',
    tapSecret: 'Tap Discovery: God saw everything He made—including you—and called it very good!',
    skyColor: 0x38bdf8,
    groundColor: 0x16a34a,
    accentColor: 0xfacc15,
    propKind: 'garden',
  },
  {
    id: 'noah-ark',
    era: 'Genesis',
    title: 'Noah & the Floating Ark of Promise',
    scriptureRef: 'Genesis 6–9',
    narration:
      'Noah trusted God even before a single drop of rain fell. God kept Noah, his family, and two of every animal safe inside the giant wooden ark, then painted a bright rainbow across the sky as His forever promise.',
    tapSecret: 'Tap Discovery: Every rainbow is God’s reminder that He keeps every promise He makes.',
    skyColor: 0x0284c7,
    groundColor: 0x1d4ed8,
    accentColor: 0xf97316,
    propKind: 'ark',
  },
  {
    id: 'abraham-isaac-jacob-12tribes',
    era: 'Lineage & Judges',
    title: 'Abraham, Isaac, Jacob & the 12 Tribes of Israel',
    scriptureRef: 'Genesis 12–49',
    narration:
      'God told Abraham to look up at the night sky: his family would outnumber the stars! Through Isaac and Jacob, God formed the Twelve Tribes of Israel—Reuben, Simeon, Levi, Judah, Dan, Naphtali, Gad, Asher, Issachar, Zebulun, Joseph, and Benjamin—and gave Joseph wisdom to save his family.',
    tapSecret: 'Tap Discovery: Look at the 12 glowing stars—one for each of the 12 Tribes of Israel, including Judah!',
    skyColor: 0x0f172a,
    groundColor: 0xd97706,
    accentColor: 0xfde047,
    propKind: 'tribes12',
  },
  {
    id: 'moses-joshua',
    era: 'Lineage & Judges',
    title: 'Moses, Joshua & the Parted Red Sea',
    scriptureRef: 'Exodus 14 · Joshua 1',
    narration:
      'When God’s people were trapped at the sea, Moses lifted his staff and God parted the waters into towering blue walls so they could walk across on dry ground! Afterward, God told Joshua: Be strong and courageous, for the Lord your God is with you wherever you go.',
    tapSecret: 'Tap Discovery: Towering walls of water stood on the left and right while God’s people walked safely through!',
    skyColor: 0x38bdf8,
    groundColor: 0xeab308,
    accentColor: 0x0ea5e9,
    propKind: 'sea',
  },
  {
    id: 'samson-judges',
    era: 'Lineage & Judges',
    title: 'Samson & the Judges',
    scriptureRef: 'Judges 13–16',
    narration:
      'During the days of the Judges, God raised up leaders like Deborah, Gideon, and Samson to protect Israel. When Samson called upon the Lord with all his heart, God filled him with mighty strength to stand between the great stone pillars.',
    tapSecret: 'Tap Discovery: True strength doesn’t come from muscles alone—it comes from trusting God.',
    skyColor: 0xf59e0b,
    groundColor: 0xb45309,
    accentColor: 0xfef3c7,
    propKind: 'pillars',
  },
  {
    id: 'ruth-esther',
    era: 'Women of Faith',
    title: 'Ruth & Queen Esther: Courageous Women of Faith',
    scriptureRef: 'Ruth 1–4 · Esther 4:14',
    narration:
      'Sweet and loyal Ruth stayed faithfully beside Naomi, gathering grain in the fields and becoming the great-grandmother of King David. Years later, brave Queen Esther stepped before the king to save her people—born for such a time as this!',
    tapSecret: 'Tap Discovery: God uses brave, kind girls and women to change the world and protect their families!',
    skyColor: 0xf472b6,
    groundColor: 0xfbbf24,
    accentColor: 0xfef08a,
    propKind: 'crown',
  },
  {
    id: 'samuel-eli-david-solomon',
    era: 'Kings & Prophets',
    title: 'Samuel, Eli, David & King Solomon',
    scriptureRef: '1 Samuel 3 · 1 Samuel 17 · 1 Kings 3',
    narration:
      'In the quiet night, old Eli helped young Samuel recognize God’s voice: Speak, Lord, for Your servant is listening. Later, shepherd boy David defeated Goliath with faith and played songs on his golden harp, and his son Solomon built God’s glorious temple.',
    tapSecret: 'Tap Discovery: Even when you are young like Samuel or David, God listens when you talk to Him!',
    skyColor: 0x6366f1,
    groundColor: 0x15803d,
    accentColor: 0xfacc15,
    propKind: 'harp',
  },
  {
    id: 'daniel-jeremiah-isaiah',
    era: 'Kings & Prophets',
    title: 'Daniel, Jeremiah & Isaiah: Called by Name',
    scriptureRef: 'Isaiah 43:1 · Jeremiah 29:11 · Daniel 6',
    narration:
      'Daniel prayed three times every day, and God sent an angel to shut the mouths of the lions. Jeremiah reminded the people of God’s plans to give them hope and a future, and Isaiah wrote God’s personal promise to you: Fear not, for I have redeemed you; I have called you by name, you are Mine!',
    tapSecret: 'Tap Discovery: Isaiah 43:1 — God knows your exact name and calls you His own!',
    skyColor: 0x312e81,
    groundColor: 0x92400e,
    accentColor: 0x38bdf8,
    propKind: 'scroll',
  },
  {
    id: 'jesus-let-the-children-come',
    era: 'Jesus',
    title: 'Jesus: "Let the Little Children Come to Me"',
    scriptureRef: 'Matthew 19:14 · John 3:16',
    narration:
      'Everything in the Bible leads to Jesus! When people tried to hold kids back, Jesus smiled and said: Let the little children come to Me, and do not hinder them, for to such belongs the kingdom of heaven. Jesus healed the sick, calmed storms, and rose again so we can live with God forever.',
    tapSecret: 'Tap Discovery: Jesus loves children so much that He said the Kingdom of Heaven belongs to hearts just like yours!',
    skyColor: 0x7dd3fc,
    groundColor: 0x22c55e,
    accentColor: 0xffffff,
    propKind: 'jesus',
  },
];

function playGentleChime(): void {
  if (typeof window === 'undefined') return;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  try {
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.12, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.36);
    });
  } catch {}
}

export default function KidStorybook3D({
  isDark = false,
  onAskWednesday,
}: {
  isDark?: boolean;
  onAskWednesday?: (prompt: string) => void;
}) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [autoPlayVideoBook, setAutoPlayVideoBook] = useState(true);
  const [showTapSecret, setShowTapSecret] = useState(false);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const spinBoostRef = useRef(0);

  const chapter = BIBLE_STORY_CHAPTERS[chapterIdx % BIBLE_STORY_CHAPTERS.length];

  // Read narration aloud whenever chapter changes
  useEffect(() => {
    setShowTapSecret(false);
    try {
      speakUtterance({
        text: `${chapter.title}. ${chapter.narration}`,
        rate: 0.94,
        source: 'kid-storybook',
      });
    } catch {}
  }, [chapterIdx, chapter.title, chapter.narration]);

  // Auto-advance Video Storybook timer (gentle 18s per animated scene)
  useEffect(() => {
    if (!autoPlayVideoBook) return;
    const id = window.setInterval(() => {
      setChapterIdx(i => (i + 1) % BIBLE_STORY_CHAPTERS.length);
    }, 18000);
    return () => window.clearInterval(id);
  }, [autoPlayVideoBook]);

  useEffect(() => () => stopSpeaking(), []);

  // Three.js Living 3D Storybook Diorama
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(280, container.clientWidth || 360);
    const height = Math.max(220, container.clientHeight || 270);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(chapter.skyColor);
    scene.fog = new THREE.FogExp2(chapter.skyColor, 0.022);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 4.2, 9.5);
    camera.lookAt(0, 1.4, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);
    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.2);
    sunLight.position.set(6, 12, 8);
    scene.add(sunLight);

    // 3D Ground / Water Stage
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 0.6, 24),
      new THREE.MeshStandardMaterial({ color: chapter.groundColor, roughness: 0.75 })
    );
    ground.position.y = -0.3;
    scene.add(ground);

    // Centerpiece Interactive 3D Diorama Group
    const diorama = new THREE.Group();
    scene.add(diorama);

    const goldMat = new THREE.MeshStandardMaterial({
      color: chapter.accentColor,
      emissive: chapter.accentColor,
      emissiveIntensity: 0.25,
      roughness: 0.35,
    });

    if (chapter.propKind === 'garden') {
      // Tree of Life + Glowing Sun
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x78350f }));
      trunk.position.y = 1.4;
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), new THREE.MeshStandardMaterial({ color: 0x22c55e }));
      canopy.position.y = 3.2;
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 16), goldMat);
      sun.position.set(2.8, 4.2, -1);
      diorama.add(trunk, canopy, sun);
    } else if (chapter.propKind === 'ark') {
      // Wooden Ark + Rainbow Arch
      const hull = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.3, 1.8), new THREE.MeshStandardMaterial({ color: 0x92400e }));
      hull.position.y = 0.8;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.3), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
      cabin.position.y = 1.85;
      const rainbow = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.22, 10, 28, Math.PI), goldMat);
      rainbow.position.set(0, 1.2, -1.5);
      diorama.add(hull, cabin, rainbow);
    } else if (chapter.propKind === 'tribes12') {
      // 12 Glowing Stars for the 12 Tribes of Israel
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldMat);
        star.position.set(Math.cos(angle) * 3.1, 2.2 + Math.sin(i * 1.3) * 0.55, Math.sin(angle) * 2.2);
        diorama.add(star);
      }
    } else if (chapter.propKind === 'sea') {
      // Parted Blue Water Walls
      const waterMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.82 });
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 5.5), waterMat);
      wallL.position.set(-2.5, 1.8, 0);
      const wallR = wallL.clone();
      wallR.position.set(2.5, 1.8, 0);
      diorama.add(wallL, wallR);
    } else if (chapter.propKind === 'pillars') {
      // Two Stone Temple Pillars
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.6 });
      const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.2, 12), stoneMat);
      p1.position.set(-1.7, 2.1, 0);
      const p2 = p1.clone();
      p2.position.set(1.7, 2.1, 0);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.6, 1.2), goldMat);
      lintel.position.set(0, 4.3, 0);
      diorama.add(p1, p2, lintel);
    } else if (chapter.propKind === 'crown') {
      // Royal Golden Crown for Esther & Ruth
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.35, 1.1, 16, 1, true), goldMat);
      ring.position.y = 1.9;
      diorama.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), new THREE.MeshStandardMaterial({ color: 0xec4899 }));
        jewel.position.set(Math.cos(a) * 1.5, 2.65, Math.sin(a) * 1.5);
        diorama.add(jewel);
      }
    } else if (chapter.propKind === 'harp') {
      // Golden Harp for David
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.2, 10, 24), goldMat);
      frame.position.y = 2.1;
      diorama.add(frame);
    } else if (chapter.propKind === 'scroll') {
      // Glowing Prophet Scroll (Isaiah 43:1)
      const parchment = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.25), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
      parchment.position.y = 2.1;
      const rodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 12), goldMat);
      rodTop.rotation.z = Math.PI / 2;
      rodTop.position.y = 3.2;
      const rodBot = rodTop.clone();
      rodBot.position.y = 1.0;
      diorama.add(parchment, rodTop, rodBot);
    } else {
      // Jesus — Radiant Light & Shepherd's Staff + Circle of Hearts/Stars
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.18, 12, 32), goldMat);
      halo.position.y = 2.4;
      diorama.add(halo);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const childOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), new THREE.MeshStandardMaterial({ color: 0xfde047 }));
        childOrb.position.set(Math.cos(a) * 2.4, 1.1, Math.sin(a) * 2.4);
        diorama.add(childOrb);
      }
    }

    let rafId = 0;
    let t = 0;
    const animate = () => {
      t += 0.015;
      const speed = 0.45 + spinBoostRef.current;
      spinBoostRef.current = Math.max(0, spinBoostRef.current - 0.03);

      diorama.rotation.y += 0.012 * speed;
      diorama.position.y = Math.sin(t * 1.8) * 0.14;
      camera.position.x = Math.sin(t * 0.5) * 1.2;
      camera.lookAt(0, 1.6, 0);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [chapter]);

  const handleTapScene = () => {
    spinBoostRef.current = 4.5;
    playGentleChime();
    setShowTapSecret(true);
    try {
      speakUtterance({ text: chapter.tapSecret.replace('Tap Discovery: ', ''), rate: 0.95, source: 'kid-storybook' });
    } catch {}
  };

  const cardSurface = isDark
    ? 'border-white/15 bg-[#1b2b25] text-[#eef2ee]'
    : 'border-[#dfd9c7] bg-[#fffdf7] text-[#223830]';

  return (
    <div className={`space-y-4 rounded-3xl border p-4 sm:p-5 ${cardSurface}`}>
      {/* Top Storybook Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            {chapter.era}
          </span>
          <span className="text-xs font-bold opacity-75">
            Scene {chapterIdx + 1} of {BIBLE_STORY_CHAPTERS.length} · {chapter.scriptureRef}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoPlayVideoBook(v => !v)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${
              autoPlayVideoBook ? 'bg-[#d96b27] text-white' : 'border border-current/20 opacity-85'
            }`}
          >
            {autoPlayVideoBook ? <Pause size={13} /> : <Play size={13} />}
            {autoPlayVideoBook ? 'Video Book: ON' : 'Auto-Play'}
          </button>
          <button
            type="button"
            onClick={() =>
              speakUtterance({ text: `${chapter.title}. ${chapter.narration}`, rate: 0.94, source: 'kid-storybook' })
            }
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-bold"
          >
            <Volume2 size={13} /> Read Again
          </button>
        </div>
      </div>

      {/* Chapter Quick Jump Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {BIBLE_STORY_CHAPTERS.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChapterIdx(idx)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
              idx === chapterIdx ? 'bg-[#366b58] text-white shadow-sm' : 'border border-current/15 opacity-75'
            }`}
          >
            {idx + 1}. {ch.title.split(':')[0]}
          </button>
        ))}
      </div>

      {/* Living 3D Animated Picture Stage */}
      <div className="relative">
        <div
          ref={mountRef}
          onClick={handleTapScene}
          role="button"
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') handleTapScene();
          }}
          aria-label={`Interactive 3D Bible story scene for ${chapter.title}`}
          className="h-64 w-full cursor-pointer overflow-hidden rounded-2xl border-2 border-[#45695a]/35 shadow-inner sm:h-72"
        />
        <span className="pointer-events-none absolute bottom-2.5 right-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
          ✨ Tap the 3D scene!
        </span>
      </div>

      {/* Story Narration Card */}
      <div className="rounded-2xl border border-current/10 bg-black/[0.03] p-4 dark:bg-white/[0.03]">
        <h2 className="font-display text-xl font-bold sm:text-2xl">{chapter.title}</h2>
        <p className="mt-2 text-sm leading-relaxed opacity-90">{chapter.narration}</p>

        {showTapSecret && (
          <div className="mt-3 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200">
            <Sparkles size={14} className="mr-1 inline text-[#d96b27]" />
            {chapter.tapSecret}
          </div>
        )}
      </div>

      {/* Gentle Page Turn & Optional Wednesday Wonder Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setChapterIdx(i => (i - 1 + BIBLE_STORY_CHAPTERS.length) % BIBLE_STORY_CHAPTERS.length)}
          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-4 py-2 text-xs font-bold"
        >
          <ChevronLeft size={15} /> Previous Scene
        </button>

        {onAskWednesday && (
          <button
            type="button"
            onClick={() =>
              onAskWednesday(`Tell a gentle, wonder-filled bedtime story for kids about ${chapter.title} (${chapter.scriptureRef}) with no quiz.`)
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-4 py-2 text-xs font-bold text-[#366b58] dark:text-[#86c7ad]"
          >
            <BookOpen size={14} /> Hear More Story
          </button>
        )}

        <button
          type="button"
          onClick={() => setChapterIdx(i => (i + 1) % BIBLE_STORY_CHAPTERS.length)}
          className="inline-flex items-center gap-1 rounded-full bg-[#366b58] px-4 py-2 text-xs font-bold text-white shadow-sm"
        >
          Next Scene <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
