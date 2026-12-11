import { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Pause, Play, SkipBack, SkipForward, Sparkles, Volume2 } from 'lucide-react';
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
  imageSrc: string;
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
    imageSrc: '/images/genesis/before.svg',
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
    imageSrc: '/images/genesis/day1.svg',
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
    imageSrc: '/images/genesis/day2.svg',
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
    imageSrc: '/images/genesis/day3.svg',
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
    imageSrc: '/images/genesis/day4.svg',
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
    imageSrc: '/images/genesis/day5.svg',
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
    imageSrc: '/images/genesis/day6.svg',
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
    imageSrc: '/images/genesis/day7.svg',
    ambient: 'harp',
    narration:
      'By the seventh day, the heavens and the earth were finished in all their beauty. God rested from all His work, blessed the seventh day, and set it apart as a peaceful, holy day of rest.',
    wonderQuestion: 'What is your favorite peaceful way to rest and thank God on a quiet day?',
  },
];

export default function KidStorybook3D({ isDark = false }: KidStorybook3DProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [bedtimeAudioMode, setBedtimeAudioMode] = useState(false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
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
      {/* Header Card with Clean Non-Clipping Padding */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-current/15 bg-white/85 px-4 py-4 shadow-sm dark:bg-white/5">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 shrink-0 rounded-full bg-emerald-700 px-3 py-1 text-xs font-black text-white">
            {page.dayLabel}
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-extrabold leading-snug">{page.title}</h3>
            <p className="mt-0.5 text-xs opacity-75">{page.scriptureRef} • Genesis Chapter 1</p>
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
            <Moon size={13} /> {bedtimeAudioMode ? 'Bedtime Audio ON' : 'Bedtime Audio Mode'}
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

      {/* Pre-Made Cute Storybook Picture OR Clean Non-Overlapping Bedtime Card */}
      {bedtimeAudioMode ? (
        <div className="rounded-3xl bg-slate-950 p-6 text-center text-amber-100 shadow-inner">
          <Moon className="mx-auto text-amber-300" size={34} />
          <p className="mt-2 font-display text-lg font-bold">Bedtime Audio Wind-Down</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed opacity-80">
            Screen dimmed for peaceful rest while Wednesday reads {page.dayLabel} with gentle ambient soundscapes.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-current/15 bg-slate-900 shadow-md">
          <img
            src={page.imageSrc}
            alt={page.title}
            className="block h-56 w-full object-cover sm:h-64"
          />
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
            <SkipBack size={14} /> Prev Day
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
            Next Day <SkipForward size={14} />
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
          <Sparkles className="shrink-0 text-amber-600" size={16} />
          <span className="font-bold">{page.wonderQuestion}</span>
        </div>
        <button
          type="button"
          onClick={() =>
            speakStoryWithWordSync(page.wonderQuestion, { rate: 0.92, source: 'kid-prompt' })
          }
          className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-extrabold text-slate-950"
        >
          <Volume2 size={13} /> Read Question
        </button>
      </div>
    </div>
  );
}
