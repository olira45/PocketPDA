import { useEffect, useMemo, useRef, useState } from 'react';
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

interface CreationPage {
  id: string;
  dayLabel: string;
  title: string;
  scriptureRef: string;
  ambient: AmbientScene;
  narration: string;
  wonderQuestion: string;
}

const GENESIS_ONE_PAGES: CreationPage[] = [
  {
    id: 'before',
    dayLabel: 'Before Day 1',
    title: 'In the Beginning: Darkness & Deep Waters',
    scriptureRef: 'Genesis 1:1–2',
    ambient: 'ocean',
    narration:
      'In the beginning, God created the heavens and the earth. The earth had no shape yet, darkness covered the deep waters, and the Spirit of God hovered gently over the water.',
    wonderQuestion: 'Imagine everything completely quiet and dark before the very first sunrise—what do you think it felt like?',
  },
  {
    id: 'day1',
    dayLabel: 'Day 1',
    title: 'Let There Be Light: Day & Night',
    scriptureRef: 'Genesis 1:3–5',
    ambient: 'harp',
    narration:
      'Then God spoke and said, Let there be light, and bright light shone across the darkness. God saw that the light was good, and He separated the light from the darkness, calling the light Day and the darkness Night.',
    wonderQuestion: 'Why did God call the light good right after He spoke it into being?',
  },
  {
    id: 'day2',
    dayLabel: 'Day 2',
    title: 'The Great Blue Sky & Clouds Above',
    scriptureRef: 'Genesis 1:6–8',
    ambient: 'meadow',
    narration:
      'On the second day, God made a wide dome of sky to divide the waters below from the clouds and waters above. God called the wide blue expanse Heaven, and evening and morning made the second day.',
    wonderQuestion: 'When you look up at drifting white clouds in a blue sky, what shapes do you like to spot?',
  },
  {
    id: 'day3',
    dayLabel: 'Day 3',
    title: 'Dry Land, Rolling Seas & Fruit Trees',
    scriptureRef: 'Genesis 1:9–13',
    ambient: 'meadow',
    narration:
      'On the third day, God gathered the waters into oceans and seas so dry land appeared. Then God commanded the earth to sprout green grass, seed-bearing plants, and fruit trees of every kind, and God saw that it was good.',
    wonderQuestion: 'What is your favorite fruit, flower, or tree that God made on Day Three?',
  },
  {
    id: 'day4',
    dayLabel: 'Day 4',
    title: 'The Sun, the Moon & Sparkling Stars',
    scriptureRef: 'Genesis 1:14–19',
    ambient: 'night',
    narration:
      'On the fourth day, God placed bright lights in the sky to mark days, seasons, and years—the golden sun to rule the day, the silver moon to rule the night, and countless stars across the heavens.',
    wonderQuestion: 'Have you ever looked closely at the moon or constellations at night? Which shines brightest to you?',
  },
  {
    id: 'day5',
    dayLabel: 'Day 5',
    title: 'Fish in the Seas & Birds in the Sky',
    scriptureRef: 'Genesis 1:20–23',
    ambient: 'ocean',
    narration:
      'On the fifth day, God filled the oceans with swimming fish and great sea creatures, and filled the open sky with winged birds of every color. God blessed them and saw that it was good.',
    wonderQuestion: 'If you could swim like a dolphin or soar like an eagle from Day Five, which would you pick?',
  },
  {
    id: 'day6',
    dayLabel: 'Day 6',
    title: 'Land Animals & People Made in God’s Image',
    scriptureRef: 'Genesis 1:24–31',
    ambient: 'meadow',
    narration:
      'On the sixth day, God made wild animals, livestock, and creatures that move along the ground. Then God formed man and woman in His own image to care for the earth, looked at everything He had made, and saw that it was very good.',
    wonderQuestion: 'What does it mean that God made every person in His own image and called His creation very good?',
  },
  {
    id: 'day7',
    dayLabel: 'Day 7',
    title: 'God Rested & Blessed the Seventh Day',
    scriptureRef: 'Genesis 2:1–3',
    ambient: 'harp',
    narration:
      'By the seventh day, the heavens and the earth were finished in all their beauty. God rested from all His work, blessed the seventh day, and set it apart as a peaceful, holy day of rest.',
    wonderQuestion: 'What is your favorite peaceful way to rest and thank God on a quiet day?',
  },
];

// Custom 16-bit / illustrated canvas renderer per day of Genesis 1 (zero reused placeholders)
function drawCreationIllustration(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pageId: string,
  t: number
) {
  ctx.clearRect(0, 0, w, h);

  if (pageId === 'before') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#050811');
    g.addColorStop(0.55, '#0f172a');
    g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Gentle silver Spirit-hover shimmer over dark waves
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 3;
    for (let row = 0; row < 5; row++) {
      const y = h * 0.58 + row * 22;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const wy = y + Math.sin(x * 0.03 + t * 2 + row) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    // Soft dove-like light shimmer above water
    ctx.fillStyle = 'rgba(224, 242, 254, 0.16)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5 + Math.sin(t) * 18, h * 0.36, 70, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pageId === 'day1') {
    // Split Day (left golden beam) & Night (right deep indigo)
    ctx.fillStyle = '#090d16';
    ctx.fillRect(w * 0.5, 0, w * 0.5, h);
    const dayGrad = ctx.createLinearGradient(0, 0, w * 0.55, h);
    dayGrad.addColorStop(0, '#fef08a');
    dayGrad.addColorStop(0.6, '#facc15');
    dayGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = dayGrad;
    ctx.fillRect(0, 0, w * 0.5, h);

    // Radiant light rays bursting across center line
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(t * 0.15);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.24)';
      ctx.fillRect(0, -6, w * 0.45, 12);
    }
    ctx.restore();
  } else if (pageId === 'day2') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#0284c7');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.72);

    // Sea below
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    // Fluffy clouds drifting across sky
    ctx.fillStyle = '#ffffff';
    [0.2, 0.55, 0.85].forEach((cx, idx) => {
      const x = ((cx * w + t * (14 + idx * 4)) % (w + 120)) - 60;
      const y = h * (0.2 + idx * 0.12);
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.arc(x + 22, y - 6, 28, 0, Math.PI * 2);
      ctx.arc(x + 46, y, 22, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (pageId === 'day3') {
    // Sky, blue sea on right, lush green hill & fruit trees on left
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(w * 0.55, h * 0.62, w * 0.45, h * 0.38);

    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.55);
    ctx.quadraticCurveTo(w * 0.42, h * 0.48, w * 0.68, h);
    ctx.closePath();
    ctx.fill();

    // Two fruit trees with red apples
    [w * 0.22, w * 0.42].forEach((tx, idx) => {
      const ty = h * (0.52 + idx * 0.06);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(tx - 6, ty - 28, 12, 34);
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(tx, ty - 42, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(tx - 9, ty - 44, 4, 0, Math.PI * 2);
      ctx.arc(tx + 10, ty - 38, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (pageId === 'day4') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1e1b4b');
    g.addColorStop(1, '#090d16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Golden Sun on left
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(w * 0.26, h * 0.42, 36 + Math.sin(t * 2) * 2, 0, Math.PI * 2);
    ctx.fill();

    // Crescent Silver Moon on right
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.36, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(w * 0.77, h * 0.33, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling stars
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 73) % 94 + 3) * 0.01 * w;
      const sy = ((i * 41) % 86 + 6) * 0.01 * h;
      const r = 1.5 + Math.abs(Math.sin(t * 2 + i)) * 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pageId === 'day5') {
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(0, 0, w, h * 0.52);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, h * 0.52, w, h * 0.48);

    // Soaring birds in sky
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    [0.25, 0.5, 0.75].forEach((bx, i) => {
      const x = ((bx * w + t * 28) % (w + 60)) - 30;
      const y = h * (0.2 + (i % 2) * 0.12) + Math.sin(t * 4 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 4);
      ctx.quadraticCurveTo(x - 5, y - 8, x, y);
      ctx.quadraticCurveTo(x + 5, y - 8, x + 12, y + 4);
      ctx.stroke();
    });

    // Swimming colorful fish in sea
    [
      { x: 0.3, y: 0.68, c: '#f97316' },
      { x: 0.65, y: 0.78, c: '#facc15' },
      { x: 0.48, y: 0.88, c: '#38bdf8' },
    ].forEach((f, i) => {
      const fx = ((f.x * w + t * (22 + i * 6)) % (w + 80)) - 40;
      const fy = f.y * h;
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 14, fy);
      ctx.lineTo(fx - 24, fy - 8);
      ctx.lineTo(fx - 24, fy + 8);
      ctx.closePath();
      ctx.fill();
    });
  } else if (pageId === 'day6') {
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(0, 0, w, h * 0.62);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);

    // Sunburst warmth
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.24, 54, 0, Math.PI * 2);
    ctx.fill();

    // Friendly lion, lamb & two people standing together in Eden
    ctx.font = '38px serif';
    ctx.textAlign = 'center';
    ctx.fillText('🦁', w * 0.22, h * 0.68);
    ctx.fillText('🧑🏽', w * 0.44, h * 0.66);
    ctx.fillText('👩🏽', w * 0.56, h * 0.66);
    ctx.fillText('🐑', w * 0.78, h * 0.68);
  } else {
    // Day 7: Peaceful golden Sabbath sunset over quiet garden
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#312e81');
    g.addColorStop(0.55, '#f59e0b');
    g.addColorStop(1, '#15803d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.55, 42, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
  }
}

export default function KidStorybook3D({ isDark = false }: KidStorybook3DProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [bedtimeAudioMode, setBedtimeAudioMode] = useState(false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopNarrationRef = useRef<(() => void) | null>(null);

  const page = GENESIS_ONE_PAGES[pageIdx % GENESIS_ONE_PAGES.length];
  const words = useMemo(() => page.narration.split(/\s+/).filter(Boolean), [page.narration]);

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

  useEffect(() => {
    if (bedtimeAudioMode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const render = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      drawCreationIllustration(ctx, w, h, page.id, (now - start) / 1000);
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [page.id, bedtimeAudioMode]);

  useEffect(() => {
    if (!isPlaying) {
      stopNarrationRef.current?.();
      stopAmbientSoundscape();
      return;
    }

    startAmbientSoundscape(page.ambient);
    stopNarrationRef.current = speakStoryWithWordSync(page.narration, {
      rate: 0.9,
      source: 'genesis-one-story',
      onWordIndex: idx => setActiveWordIdx(idx),
      onDone: () => {
        if (pageIdx + 1 < GENESIS_ONE_PAGES.length) {
          window.setTimeout(() => setPageIdx(p => p + 1), 750);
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
  }, [isPlaying, page, pageIdx]);

  useEffect(
    () => () => {
      stopSpeaking();
      stopAmbientSoundscape();
    },
    []
  );

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/85 p-4 shadow-sm dark:bg-white/5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-black text-white">
            {page.dayLabel}
          </span>
          <div>
            <h3 className="font-display text-base font-extrabold">{page.title}</h3>
            <p className="text-xs opacity-75">{page.scriptureRef} • Genesis Chapter 1</p>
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
            <Moon size={13}/> {bedtimeAudioMode ? 'Bedtime Audio ON' : 'Bedtime Audio Mode'}
          </button>
          {bedtimeAudioMode && (
            <button
              type="button"
              onClick={() => setSleepMinutesLeft(m => (m === 15 ? null : 15))}
              className="rounded-full bg-amber-600 px-3 py-1.5 text-xs font-bold text-white"
            >
              {sleepMinutesLeft !== null ? `Sleep: ${sleepMinutesLeft}m` : '15m Sleep Timer'}
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Day Illustration OR Clean Non-Overlapping Bedtime Card */}
      {bedtimeAudioMode ? (
        <div className="rounded-3xl bg-slate-950 p-6 text-center text-amber-100 shadow-inner">
          <Moon className="mx-auto text-amber-300" size={34}/>
          <p className="mt-2 font-display text-lg font-bold">Bedtime Audio Wind-Down</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed opacity-80">
            Screen dimmed for peaceful rest while Wednesday reads {page.dayLabel} with gentle ambient soundscapes.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-current/15 shadow-md">
          <canvas ref={canvasRef} className="block h-56 w-full sm:h-64" />
        </div>
      )}

      {/* Bimodal Word-by-Word Highlighted Narration */}
      <div className="rounded-3xl bg-slate-900 p-5 text-white shadow-lg">
        <p className="text-center font-display text-base leading-relaxed sm:text-lg">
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
                      : 'text-white/95'
                }`}
              >
                {word}
              </span>
            );
          })}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(p => (p - 1 + GENESIS_ONE_PAGES.length) % GENESIS_ONE_PAGES.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
          >
            <SkipBack size={14}/> Prev Day
          </button>

          <button
            type="button"
            onClick={() => {
              playAppSound('tap', { kidMode: true });
              setIsPlaying(p => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-6 py-2.5 text-sm font-black text-slate-950 shadow-md"
          >
            {isPlaying ? <Pause size={16}/> : <Play size={16}/>}
            {isPlaying ? 'Pause' : 'Read Aloud'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(p => (p + 1) % GENESIS_ONE_PAGES.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
          >
            Next Day <SkipForward size={14}/>
          </button>
        </div>
      </div>

      {/* Day 1 – Day 7 Pill Selector */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {GENESIS_ONE_PAGES.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveWordIdx(-1);
              setPageIdx(idx);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${
              pageIdx === idx ? 'bg-emerald-700 text-white' : 'border border-current/25'
            }`}
          >
            {p.dayLabel}
          </button>
        ))}
      </div>

      {/* Family Wonder Question */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles className="shrink-0 text-amber-600" size={16}/>
          <span className="font-bold">{page.wonderQuestion}</span>
        </div>
        <button
          type="button"
          onClick={() =>
            speakStoryWithWordSync(page.wonderQuestion, { rate: 0.92, source: 'kid-prompt' })
          }
          className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-extrabold text-slate-950"
        >
          <Volume2 size={13}/> Read Question
        </button>
      </div>
    </div>
  );
}
