import beforeImg from '../assets/genesis/before.jpg';
import day1Img from '../assets/genesis/day1.jpg';
import day2Img from '../assets/genesis/day2.jpg';
import day3Img from '../assets/genesis/day3.jpg';
import day4Img from '../assets/genesis/day4.jpg';
import day5Img from '../assets/genesis/day5.jpg';
import day6Img from '../assets/genesis/day6.jpg';
import day7Img from '../assets/genesis/day7.jpg';
import edenImg from '../assets/genesis/eden.jpg';
import mistakeImg from '../assets/genesis/mistake.jpg';
import leavingImg from '../assets/genesis/leaving.jpg';
import cainAbelImg from '../assets/genesis/cain-abel.jpg';
import sethImg from '../assets/genesis/seth.jpg';
import enochNoahImg from '../assets/genesis/enoch-noah.jpg';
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

const GENESIS_PAGES: CreationPage[] = [
  {
    id: 'before',
    dayLabel: 'Page 1 · Before Day 1',
    title: 'Darkness & Deep Waters',
    scriptureRef: 'Genesis 1:1–2',
    imageSrc: beforeImg,
    ambient: 'ocean',
    narration:
      "Shhh… look! Everything is dark and quiet. There are no trees yet. There are no stars yet. Just deep, gentle water—whoosh, whoosh. And God's Spirit is right there, floating softly over the water, getting ready to make a brand-new world!",
    wonderQuestion: "Can you make a soft 'whoosh' sound like the water?",
  },
  {
    id: 'day1',
    dayLabel: 'Page 2 · Day 1',
    title: 'Let There Be Light: Day & Night',
    scriptureRef: 'Genesis 1:3–5',
    imageSrc: day1Img,
    ambient: 'harp',
    narration:
      "Then God spoke! He said, 'Let there be light!' Pop! Bright, warm golden light shined everywhere! God smiled and saw that the light was good. He called the bright time Day, and the cozy dark time Night.",
    wonderQuestion: 'Point to the bright yellow Day—now point to the sleepy Night!',
  },
  {
    id: 'day2',
    dayLabel: 'Page 3 · Day 2',
    title: 'The Sky & Clouds Above',
    scriptureRef: 'Genesis 1:6–8',
    imageSrc: day2Img,
    ambient: 'meadow',
    narration:
      'On Day Two, God looked at all the water and made a big, wide blue sky! Up went the fluffy white clouds—float, float, float. Down below stayed the cool blue water. Look how tall and open the sky is!',
    wonderQuestion: 'Can you point to a fluffy white cloud?',
  },
  {
    id: 'day3',
    dayLabel: 'Page 4 · Day 3',
    title: 'Dry Land, Rolling Seas & Fruit Trees',
    scriptureRef: 'Genesis 1:9–13',
    imageSrc: day3Img,
    ambient: 'meadow',
    narration:
      'On Day Three, God gathered the water into big oceans so dry land could pop up! Then—sprout, sprout, sprout! Soft green grass, pretty flowers, and tall trees with yummy fruit grew everywhere. God saw it, and it was good!',
    wonderQuestion: 'Tap the red apples on the tree! What is your favorite fruit?',
  },
  {
    id: 'day4',
    dayLabel: 'Page 5 · Day 4',
    title: 'The Sun, the Moon & Sparkling Stars',
    scriptureRef: 'Genesis 1:14–19',
    imageSrc: day4Img,
    ambient: 'night',
    narration:
      'On Day Four, God decorated the sky! He put the warm, golden sun in the sky to shine all day. Then He hung the silver moon and lots of tiny, twinkling stars to glow at night. Twinkle, twinkle!',
    wonderQuestion: "Let's count three twinkling stars together—one, two, three!",
  },
  {
    id: 'day5',
    dayLabel: 'Page 6 · Day 5',
    title: 'Fish in the Seas & Birds in the Sky',
    scriptureRef: 'Genesis 1:20–23',
    imageSrc: day5Img,
    ambient: 'ocean',
    narration:
      'On Day Five, God filled the water and the air with life! Splash, splash! Little bright fish and big whales swam through the sea. Flap, flap, tweet! Colorful birds flew high in the sky. God blessed them all and saw it was good!',
    wonderQuestion: 'Can you flap your arms like a bird? Tweet, tweet!',
  },
  {
    id: 'day6',
    dayLabel: 'Page 7 · Day 6',
    title: 'Cute Animals & People',
    scriptureRef: 'Genesis 1:24–31',
    imageSrc: day6Img,
    ambient: 'meadow',
    narration:
      'On Day Six, God made all the animals on the land! Fluffy lambs—baa! Gentle lions—roar! Puppies, bunnies, and cows too. Then, most special of all, God made people in His own image to love Him and care for the earth. God looked at everything He made—including you—and called it VERY good!',
    wonderQuestion: "Point to the fluffy sheep and say 'baa'!",
  },
  {
    id: 'day7',
    dayLabel: 'Page 8 · Day 7',
    title: 'Peaceful Sunset Rest',
    scriptureRef: 'Genesis 2:1–3',
    imageSrc: day7Img,
    ambient: 'harp',
    narration:
      "On Day Seven, the whole world was finished and full of beauty. The sun dipped low in a warm orange and pink sky. God rested from all His work, blessed the seventh day, and made it a quiet, peaceful day to rest and say, 'Thank You, God.'",
    wonderQuestion: 'Take one big, cozy deep breath and rest just like God did on Day Seven.',
  },
  {
    id: 'eden',
    dayLabel: 'Page 9 · Eden',
    title: 'The Garden of Eden & Naming the Animals',
    scriptureRef: 'Genesis 2:4–25',
    imageSrc: edenImg,
    ambient: 'meadow',
    narration:
      "God planted a sparkling, sunny garden called Eden, with a clear river—splash, splash—and yummy fruit trees everywhere! God brought all the animals to Adam to give each one a name. 'You are Bunny!' Hop, hop! 'You are Elephant!' Stomp, stomp! Then God made Eve to be Adam’s best friend so they could love each other and care for the garden together.",
    wonderQuestion: 'Point to the little bird on Adam’s hand—can you give a little tweet?',
  },
  {
    id: 'mistake',
    dayLabel: 'Page 10 · The Mistake',
    title: 'The Mistake in the Garden',
    scriptureRef: 'Genesis 3:1–13',
    imageSrc: mistakeImg,
    ambient: 'harp',
    narration:
      "In the pretty garden, God gave Adam and Eve one big rule to keep them safe: 'Do not eat from that one special tree.' But one day, they didn’t listen. Uh-oh! They took a bite—crunch, crunch—and hid behind the big green leaves. 'Where are you?' God called softly. Even when we make a mistake, God still loves us.",
    wonderQuestion: 'Can you peek out from behind your hands like Adam and Eve?',
  },
  {
    id: 'leaving',
    dayLabel: 'Page 11 · New Home',
    title: 'Leaving the Garden',
    scriptureRef: 'Genesis 3:21–24',
    imageSrc: leavingImg,
    ambient: 'meadow',
    narration:
      'Because they broke the rule, Adam and Eve had to leave the special garden. Step, step, step! God made them cozy clothes and stayed close by to help them work, plant seeds, and care for their new home outside the gate.',
    wonderQuestion: 'Let’s march our feet—step, step, step—just like Adam and Eve walking out of the garden!',
  },
  {
    id: 'cain-abel',
    dayLabel: 'Page 12 · Brothers',
    title: 'Cain and Abel',
    scriptureRef: 'Genesis 4:1–15',
    imageSrc: cainAbelImg,
    ambient: 'meadow',
    narration:
      'Soon, Adam and Eve had two little boys named Cain and Abel. Cain grew yummy food in the dirt—dig, dig, dig. Abel took care of fluffy white sheep—baa, baa! One day, Cain felt super mad and jealous inside, and he hurt his brother. That made God very sad. God wants us to use gentle hands and share love with our family.',
    wonderQuestion: 'Can you show me gentle, kind hands?',
  },
  {
    id: 'seth',
    dayLabel: 'Page 13 · Baby Seth',
    title: 'Baby Seth',
    scriptureRef: 'Genesis 4:25–26',
    imageSrc: sethImg,
    ambient: 'night',
    narration:
      'God saw how sad Adam and Eve were, so He gave them a brand-new baby boy named Seth! Shhh… look at little baby Seth sleeping so sweetly. Seth grew up loving God, praying, and reminding everyone that God always keeps His promises.',
    wonderQuestion: "Shhh… can you wave softly and say 'hi' to baby Seth?",
  },
  {
    id: 'enoch-noah',
    dayLabel: 'Page 14 · Walking With God',
    title: 'Walking With God: From Seth to Noah',
    scriptureRef: 'Genesis 5:1–32',
    imageSrc: enochNoahImg,
    ambient: 'harp',
    narration:
      'As baby Seth grew up, his family grew bigger and bigger—grandpas, moms, dads, and lots of little kids! One man in that family named Enoch loved God so much that he walked and talked with God every single day—step by step, side by side. And soon, in that same family, a kind boy named Noah was born, who would one day build a great big boat!',
    wonderQuestion: 'Can you take two happy steps in place like Enoch walking with God?',
  },
];

export default function KidStorybook3D({ isDark = false }: KidStorybook3DProps) {
  const [pageIdx, setPageIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIdx, setActiveWordIdx] = useState<number>(-1);
  const [bedtimeAudioMode, setBedtimeAudioMode] = useState(false);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const stopNarrationRef = useRef<(() => void) | null>(null);

  const page = GENESIS_PAGES[pageIdx % GENESIS_PAGES.length];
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
        if (pageIdx + 1 < GENESIS_PAGES.length) {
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
            <p className="mt-0.5 text-xs opacity-75">{page.scriptureRef} • Genesis Chapters 1–5</p>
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
              setPageIdx(p => (p - 1 + GENESIS_PAGES.length) % GENESIS_PAGES.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
          >
            <SkipBack size={14} /> Prev Page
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
              setPageIdx(p => (p + 1) % GENESIS_PAGES.length);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-xs font-bold hover:bg-white/25"
          >
            Next Page <SkipForward size={14} />
          </button>
        </div>
      </div>

      {/* Page 1 – Page 14 Pill Selector */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {GENESIS_PAGES.map((p, idx) => (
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
            {p.dayLabel.replace(/^Page \d+ · /, `${idx + 1}. `)}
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
