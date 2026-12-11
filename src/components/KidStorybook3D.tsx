import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { BookOpen, ChevronLeft, ChevronRight, Pause, Play, Sparkles, Volume2 } from 'lucide-react';
import { speakStoryPassage, speakUtterance, stopSpeaking } from '../lib/voice-service';

export interface BibleStoryChapter {
  id: string;
  era: 'Genesis' | 'Lineage & Judges' | 'Women of Faith' | 'Kings & Prophets' | 'Jesus';
  title: string;
  scriptureRef: string;
  subtitleLine: string;
  narration: string;
  tapSecret: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  groundColor: number;
  propKind: 'garden' | 'ark' | 'tribes12' | 'sea' | 'pillars' | 'crown' | 'harp' | 'scroll' | 'jesus';
}

export const BIBLE_STORY_CHAPTERS: BibleStoryChapter[] = [
  {
    id: 'creation-adam-eve-seth',
    era: 'Genesis',
    title: 'In the Beginning: Creation, Adam, Eve & Seth',
    scriptureRef: 'Genesis 1–4',
    subtitleLine: '“God saw everything that He had made, and behold, it was very good.”',
    narration:
      'In the beginning, God painted light across the sky, shaped green hills, and filled the garden with life. He created Adam and Eve in His image to walk with Him in Eden, and blessed their family with Seth to carry forward the promise of life.',
    tapSecret: 'Tap Discovery: Every tree, star, and person was handcrafted by God with love—including you!',
    skyTop: 0x0284c7,
    skyBottom: 0xfef08a,
    fogColor: 0xbae6fd,
    groundColor: 0x15803d,
    propKind: 'garden',
  },
  {
    id: 'noah-ark',
    era: 'Genesis',
    title: 'Noah & the Floating Ark of Promise',
    scriptureRef: 'Genesis 6–9',
    subtitleLine: '“I have set My rainbow in the cloud, and it shall be for a sign of the covenant.”',
    narration:
      'Noah trusted God and built a great wooden ark before a single raindrop fell. God kept Noah, his family, and the animals safe across the deep waters, then arched a radiant seven-color rainbow across the clouds as His forever promise.',
    tapSecret: 'Tap Discovery: Watch the ark ride the gentle waves beneath God’s seven-color rainbow!',
    skyTop: 0x1d4ed8,
    skyBottom: 0x93c5fd,
    fogColor: 0x93c5fd,
    groundColor: 0x0369a1,
    propKind: 'ark',
  },
  {
    id: 'abraham-isaac-jacob-12tribes',
    era: 'Lineage & Judges',
    title: 'Abraham, Isaac, Jacob & the 12 Tribes of Israel',
    scriptureRef: 'Genesis 12–49',
    subtitleLine: '“Look now toward heaven, and count the stars if you are able to number them.”',
    narration:
      'Under a velvet desert sky, God promised Abraham a family as countless as the stars. Through Isaac and Jacob came the Twelve Tribes of Israel—Reuben, Simeon, Levi, Judah, Dan, Naphtali, Gad, Asher, Issachar, Zebulun, Joseph, and Benjamin—and Joseph’s wisdom saved them all.',
    tapSecret: 'Tap Discovery: Count the 12 golden stars shining over the desert camp—one for each tribe of Israel!',
    skyTop: 0x090d16,
    skyBottom: 0x1e1b4b,
    fogColor: 0x1e1b4b,
    groundColor: 0xb45309,
    propKind: 'tribes12',
  },
  {
    id: 'moses-joshua',
    era: 'Lineage & Judges',
    title: 'Moses, Joshua & the Parted Red Sea',
    scriptureRef: 'Exodus 14 · Joshua 1',
    subtitleLine: '“Be strong and of good courage; for the Lord your God is with you wherever you go.”',
    narration:
      'At the edge of the sea, Moses lifted his wooden staff and God rolled back the ocean into towering walls of shimmering water so His people could walk through on dry sand! Later, God led Joshua across the river into the Promised Land.',
    tapSecret: 'Tap Discovery: Shimmering walls of ocean water parted right down the middle to make a dry path!',
    skyTop: 0x0369a1,
    skyBottom: 0xfde68a,
    fogColor: 0x7dd3fc,
    groundColor: 0xd97706,
    propKind: 'sea',
  },
  {
    id: 'samson-judges',
    era: 'Lineage & Judges',
    title: 'Samson & the Judges',
    scriptureRef: 'Judges 13–16',
    subtitleLine: '“O Lord God, remember me, I pray! Strengthen me, I pray, just this once!”',
    narration:
      'In the time of the Judges—alongside wise Deborah and brave Gideon—God gave Samson mighty strength to rescue Israel. Standing between the towering carved stone pillars, Samson prayed with all his heart and God answered.',
    tapSecret: 'Tap Discovery: Real strength comes from praying and trusting God with your whole heart!',
    skyTop: 0x9a3412,
    skyBottom: 0xfbbf24,
    fogColor: 0xfcd34d,
    groundColor: 0x78350f,
    propKind: 'pillars',
  },
  {
    id: 'ruth-esther',
    era: 'Women of Faith',
    title: 'Ruth & Queen Esther: Courageous Women of Faith',
    scriptureRef: 'Ruth 1–4 · Esther 4:14',
    subtitleLine: '“Yet who knows whether you have come to the kingdom for such a time as this?”',
    narration:
      'Faithful Ruth stayed lovingly beside Naomi in the golden harvest fields and became the great-grandmother of King David. Years later, brave Queen Esther wore her royal crown into the throne room and saved her entire people!',
    tapSecret: 'Tap Discovery: God fills brave girls and women with courage and kindness to rescue families!',
    skyTop: 0x9d174d,
    skyBottom: 0xfbcfe8,
    fogColor: 0xf9a8d4,
    groundColor: 0xd97706,
    propKind: 'crown',
  },
  {
    id: 'samuel-eli-david-solomon',
    era: 'Kings & Prophets',
    title: 'Samuel, Eli, David & King Solomon',
    scriptureRef: '1 Samuel 3 · 1 Samuel 17 · 1 Kings 3',
    subtitleLine: '“Speak, Lord, for Your servant hears.”',
    narration:
      'In the warm lantern light of the tabernacle, wise Eli taught young Samuel how to listen for God’s voice. Later, shepherd boy David defeated Goliath with faith, played praise songs on his golden harp, and King Solomon built God’s glorious temple.',
    tapSecret: 'Tap Discovery: God loves to hear kids pray and sing—just like young Samuel and David!',
    skyTop: 0x312e81,
    skyBottom: 0xf59e0b,
    fogColor: 0x4338ca,
    groundColor: 0x166534,
    propKind: 'harp',
  },
  {
    id: 'daniel-jeremiah-isaiah',
    era: 'Kings & Prophets',
    title: 'Daniel, Jeremiah & Isaiah: Called by Name',
    scriptureRef: 'Isaiah 43:1 · Jeremiah 29:11 · Daniel 6',
    subtitleLine: '“Fear not, for I have redeemed you; I have called you by your name; You are Mine.”',
    narration:
      'Daniel knelt and prayed every day, and God’s angel kept the lions peaceful all night long. Jeremiah proclaimed God’s plans of hope and a bright future, and Isaiah wrote God’s personal promise: I have called you by your name—you are Mine!',
    tapSecret: 'Tap Discovery: Isaiah 43:1 — God knows your exact name and watches over you day and night!',
    skyTop: 0x1e1b4b,
    skyBottom: 0xf97316,
    fogColor: 0x312e81,
    groundColor: 0x92400e,
    propKind: 'scroll',
  },
  {
    id: 'jesus-let-the-children-come',
    era: 'Jesus',
    title: 'Jesus: “Let the Little Children Come to Me”',
    scriptureRef: 'Matthew 19:14 · John 3:16',
    subtitleLine: '“Let the little children come to Me, and do not forbid them; for of such is the kingdom of heaven.”',
    narration:
      'Every story in the Bible points straight to Jesus! On a sunlit hillside overlooking Galilee, Jesus welcomed the children into His arms and said the Kingdom of Heaven belongs to hearts just like theirs. He healed the sick, calmed storms, and rose again in glory.',
    tapSecret: 'Tap Discovery: Jesus smiles when children come to Him—His love for you never ends!',
    skyTop: 0x0284c7,
    skyBottom: 0xfef9c3,
    fogColor: 0xbae6fd,
    groundColor: 0x16a34a,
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
      gain.gain.setValueAtTime(0.11, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.36);
    });
  } catch {}
}

function createSkyGradientTexture(topHex: number, bottomHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, `#${topHex.toString(16).padStart(6, '0')}`);
    grad.addColorStop(1, `#${bottomHex.toString(16).padStart(6, '0')}`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildStoryFigure(robeHex: number, sashHex: number, skinHex = 0xfde68a, hairHex = 0x451a03): THREE.Group {
  const fig = new THREE.Group();
  // Flowing robe body
  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.52, 1.45, 14),
    new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.65 })
  );
  robe.position.y = 0.72;
  fig.add(robe);

  // Sash / mantle
  const sash = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.08, 8, 16),
    new THREE.MeshStandardMaterial({ color: sashHex, roughness: 0.5 })
  );
  sash.rotation.x = Math.PI / 2.3;
  sash.position.y = 1.15;
  fig.add(sash);

  // Head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 16),
    new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.5 })
  );
  head.position.y = 1.75;
  fig.add(head);

  // Hair / Headpiece
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.8 })
  );
  hair.position.set(0, 1.78, -0.04);
  fig.add(hair);

  // Arms
  const armMat = new THREE.MeshStandardMaterial({ color: robeHex, roughness: 0.65 });
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 6, 10), armMat);
  leftArm.position.set(-0.46, 1.15, 0);
  leftArm.rotation.z = 0.25;
  leftArm.name = 'leftArm';
  fig.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.55, 6, 10), armMat);
  rightArm.position.set(0.46, 1.15, 0);
  rightArm.rotation.z = -0.25;
  rightArm.name = 'rightArm';
  fig.add(rightArm);

  return fig;
}

function buildLushTree(leafHex = 0x16a34a): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 1.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })
  );
  trunk.position.y = 0.9;
  tree.add(trunk);

  const puffMat = new THREE.MeshStandardMaterial({ color: leafHex, roughness: 0.7 });
  const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 14), puffMat);
  c1.position.set(0, 2.2, 0);
  const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 12), puffMat);
  c2.position.set(-0.65, 1.9, 0.3);
  const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 12), puffMat);
  c3.position.set(0.65, 1.95, -0.2);
  tree.add(c1, c2, c3);
  return tree;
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
  const actionPulseRef = useRef(0);

  const chapter = BIBLE_STORY_CHAPTERS[chapterIdx % BIBLE_STORY_CHAPTERS.length];

  useEffect(() => {
    setShowTapSecret(false);
    try {
      void speakStoryPassage(`${chapter.title}. ${chapter.narration}`, {
        baseRate: 0.91,
        source: 'kid-storybook',
      });
    } catch {}
  }, [chapterIdx, chapter.title, chapter.narration]);

  useEffect(() => {
    if (!autoPlayVideoBook) return;
    const id = window.setInterval(() => {
      setChapterIdx(i => (i + 1) % BIBLE_STORY_CHAPTERS.length);
    }, 19000);
    return () => window.clearInterval(id);
  }, [autoPlayVideoBook]);

  useEffect(() => () => stopSpeaking(), []);

  // Rich Storybook 3D Diorama Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(280, container.clientWidth || 360);
    const height = Math.max(240, container.clientHeight || 300);

    const scene = new THREE.Scene();
    scene.background = createSkyGradientTexture(chapter.skyTop, chapter.skyBottom);
    scene.fog = new THREE.FogExp2(chapter.fogColor, 0.024);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    camera.position.set(0, 3.6, 9.2);
    camera.lookAt(0, 1.5, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Storybook Three-Point Warm Lighting
    const hemiLight = new THREE.HemisphereLight(0xfffbeb, chapter.groundColor, 0.95);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(7, 13, 9);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xfde047, 0.65);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    // Rolling Landscape Stage + Background Hills
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 11, 0.8, 36),
      new THREE.MeshStandardMaterial({ color: chapter.groundColor, roughness: 0.85 })
    );
    ground.position.y = -0.4;
    scene.add(ground);

    const hillMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(chapter.groundColor).multiplyScalar(0.82),
      roughness: 0.9,
    });
    const backHillL = new THREE.Mesh(new THREE.SphereGeometry(4.2, 20, 14), hillMat);
    backHillL.scale.set(1.5, 0.55, 1);
    backHillL.position.set(-4.5, 0.2, -5.5);
    const backHillR = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 14), hillMat);
    backHillR.scale.set(1.6, 0.6, 1);
    backHillR.position.set(4.8, 0.25, -6.2);
    scene.add(backHillL, backHillR);

    // Floating Golden Storybook Dust Motes
    const moteGeo = new THREE.BufferGeometry();
    const moteCount = 48;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 12;
      motePositions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({ color: 0xfef08a, size: 0.14, transparent: true, opacity: 0.85 })
    );
    scene.add(motes);

    const stage = new THREE.Group();
    scene.add(stage);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.3,
      roughness: 0.3,
    });

    let heroObj: THREE.Object3D | null = null;
    let secondaryObj: THREE.Object3D | null = null;

    if (chapter.propKind === 'garden') {
      const treeL = buildLushTree(0x16a34a);
      treeL.position.set(-2.9, 0, -1.6);
      const treeR = buildLushTree(0x22c55e);
      treeR.position.set(3.0, 0, -1.3);
      const adam = buildStoryFigure(0xd97706, 0xfef3c7, 0xfde68a, 0x451a03);
      adam.position.set(-0.85, 0, 0.6);
      const eve = buildStoryFigure(0x0d9488, 0xfef08a, 0xfde68a, 0x78350f);
      eve.position.set(0.85, 0, 0.6);
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 20), goldMat);
      sun.position.set(0, 4.3, -3.5);
      stage.add(treeL, treeR, adam, eve, sun);
      heroObj = adam;
      secondaryObj = eve;
    } else if (chapter.propKind === 'ark') {
      const ark = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 1.35, 2.1),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      hull.position.y = 0.7;
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(3.3, 1.05, 1.55),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 })
      );
      deck.position.y = 1.85;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.5, 0.75, 4),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.75;
      const noah = buildStoryFigure(0xfef3c7, 0x92400e);
      noah.scale.setScalar(0.75);
      noah.position.set(1.9, 1.35, 0.4);
      ark.add(hull, deck, roof, noah);

      // Multi-band Rainbow
      const rainbowColors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x8b5cf6];
      rainbowColors.forEach((hex, idx) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(4.4 - idx * 0.18, 0.09, 8, 36, Math.PI),
          new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.25 })
        );
        arc.position.set(0, 0.6, -2.6);
        stage.add(arc);
      });
      stage.add(ark);
      heroObj = ark;
    } else if (chapter.propKind === 'tribes12') {
      const abraham = buildStoryFigure(0xfef3c7, 0xb45309, 0xfde68a, 0xe2e8f0);
      abraham.position.set(-0.9, 0, 0.9);
      const joseph = buildStoryFigure(0x2563eb, 0xfacc15);
      joseph.position.set(0.9, 0, 0.9);
      const starsGroup = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
        star.position.set(Math.cos(a) * 3.1, 3.3 + Math.sin(i * 1.4) * 0.45, Math.sin(a) * 1.8 - 1.2);
        starsGroup.add(star);
      }
      stage.add(abraham, joseph, starsGroup);
      heroObj = starsGroup;
      secondaryObj = joseph;
    } else if (chapter.propKind === 'sea') {
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.78,
        roughness: 0.2,
      });
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 7.5), waterMat);
      wallL.position.set(-2.8, 1.9, -0.5);
      const wallR = wallL.clone();
      wallR.position.set(2.8, 1.9, -0.5);
      const moses = buildStoryFigure(0x991b1b, 0xfef3c7, 0xfde68a, 0xe2e8f0);
      moses.position.set(0, 0, 0.8);
      const staff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x78350f })
      );
      staff.position.set(0.62, 1.25, 0.95);
      stage.add(wallL, wallR, moses, staff);
      heroObj = moses;
    } else if (chapter.propKind === 'pillars') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.65 });
      const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 4.4, 14), stoneMat);
      pL.position.set(-1.55, 2.2, 0);
      const pR = pL.clone();
      pR.position.set(1.55, 2.2, 0);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.65, 1.3), stoneMat);
      beam.position.set(0, 4.5, 0);
      const samson = buildStoryFigure(0xb45309, 0xfacc15, 0xfde68a, 0x1c1917);
      samson.position.set(0, 0, 0.2);
      const rArm = samson.getObjectByName('rightArm');
      const lArm = samson.getObjectByName('leftArm');
      if (lArm && rArm) {
        lArm.rotation.z = 1.25;
        rArm.rotation.z = -1.25;
      }
      stage.add(pL, pR, beam, samson);
      heroObj = samson;
    } else if (chapter.propKind === 'crown') {
      const esther = buildStoryFigure(0xdb2777, 0xfacc15, 0xfde68a, 0x1c1917);
      esther.position.set(-0.85, 0, 0.7);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.22, 12), goldMat);
      crown.position.set(-0.85, 2.12, 0.7);
      const ruth = buildStoryFigure(0xf59e0b, 0xfef3c7, 0xfde68a, 0x451a03);
      ruth.position.set(0.95, 0, 0.7);
      // Golden wheat sheaves
      for (let i = -2; i <= 2; i++) {
        const wheat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.1, 8), goldMat);
        wheat.position.set(i * 1.35, 0.55, -1.6);
        stage.add(wheat);
      }
      stage.add(esther, crown, ruth);
      heroObj = esther;
      secondaryObj = ruth;
    } else if (chapter.propKind === 'harp') {
      const david = buildStoryFigure(0x1d4ed8, 0xfacc15, 0xfde68a, 0x78350f);
      david.position.set(-0.8, 0, 0.7);
      const samuel = buildStoryFigure(0xfef3c7, 0x4f46e5, 0xfde68a, 0x451a03);
      samuel.scale.setScalar(0.85);
      samuel.position.set(1.0, 0, 0.8);
      const harp = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.09, 10, 24), goldMat);
      harp.position.set(-0.1, 1.35, 1.0);
      stage.add(david, samuel, harp);
      heroObj = harp;
    } else if (chapter.propKind === 'scroll') {
      const daniel = buildStoryFigure(0x4338ca, 0xfacc15);
      daniel.position.set(0, 0, 0.5);
      // Two golden lions resting peacefully
      [-1.7, 1.7].forEach(lx => {
        const lion = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.65, 0.55),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
        );
        body.position.y = 0.35;
        const mane = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 12, 12),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
        );
        mane.position.set(lx < 0 ? 0.45 : -0.45, 0.65, 0);
        lion.add(body, mane);
        lion.position.set(lx, 0, 0.8);
        stage.add(lion);
      });
      const isaiahScroll = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.2, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 0.15 })
      );
      isaiahScroll.position.set(0, 3.1, -1.5);
      stage.add(daniel, isaiahScroll);
      heroObj = isaiahScroll;
    } else {
      // Jesus welcoming the children on a sunlit hillside
      const jesus = buildStoryFigure(0xffffff, 0xdc2626, 0xfde68a, 0x451a03);
      jesus.scale.setScalar(1.12);
      jesus.position.set(0, 0, 0.3);
      const lArm = jesus.getObjectByName('leftArm');
      const rArm = jesus.getObjectByName('rightArm');
      if (lArm && rArm) {
        lArm.rotation.z = 0.85;
        rArm.rotation.z = -0.85;
      }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 10, 28), goldMat);
      halo.position.set(0, 2.35, 0.25);

      const child1 = buildStoryFigure(0x38bdf8, 0xfacc15);
      child1.scale.setScalar(0.68);
      child1.position.set(-1.15, 0, 0.95);
      const child2 = buildStoryFigure(0xf472b6, 0xfef08a);
      child2.scale.setScalar(0.68);
      child2.position.set(1.15, 0, 0.95);

      const treeBg = buildLushTree(0x22c55e);
      treeBg.position.set(-3.2, 0, -2.5);
      stage.add(jesus, halo, child1, child2, treeBg);
      heroObj = halo;
      secondaryObj = child1;
    }

    let rafId = 0;
    let t = 0;
    const animate = () => {
      t += 0.016;
      const pulse = actionPulseRef.current;
      actionPulseRef.current = Math.max(0, pulse - 0.025);

      // Gentle storybook "Video Book" camera glide
      camera.position.x = Math.sin(t * 0.42) * 1.45;
      camera.position.y = 3.55 + Math.sin(t * 0.65) * 0.22;
      camera.lookAt(0, 1.45, 0);

      // Subtle living motion
      motes.rotation.y = t * 0.08;
      if (heroObj) {
        if (chapter.propKind === 'ark') {
          heroObj.rotation.z = Math.sin(t * 1.6) * 0.06;
          heroObj.position.y = Math.sin(t * 2.1) * 0.1;
        } else if (chapter.propKind === 'tribes12' || chapter.propKind === 'harp' || chapter.propKind === 'jesus') {
          heroObj.rotation.y += 0.012 + pulse * 0.08;
        } else {
          heroObj.position.y = Math.abs(Math.sin(t * 2.2)) * (0.06 + pulse * 0.25);
        }
      }
      if (secondaryObj) {
        secondaryObj.position.y = Math.abs(Math.cos(t * 2.4)) * (0.05 + pulse * 0.2);
      }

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
    actionPulseRef.current = 1.0;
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
              void speakStoryPassage(`${chapter.title}. ${chapter.narration}`, { baseRate: 0.91, source: 'kid-storybook' })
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

      {/* Living 3D Storybook Stage with Cinema Subtitle Bar */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#45695a]/40 shadow-md">
        <div
          ref={mountRef}
          onClick={handleTapScene}
          role="button"
          tabIndex={0}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') handleTapScene();
          }}
          aria-label={`Interactive 3D Bible story scene for ${chapter.title}`}
          className="h-72 w-full cursor-pointer sm:h-80"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-4 pb-3 pt-8 text-center">
          <p className="font-display text-sm font-bold text-amber-200 drop-shadow-xs sm:text-base">
            {chapter.subtitleLine}
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-white/80">✨ Tap the picture to interact</p>
        </div>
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
