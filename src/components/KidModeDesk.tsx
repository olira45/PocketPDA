import { useEffect, useRef, useState } from 'react';
import { BookOpen, Lock, Palette, Pencil, Shapes, Sparkles, Trophy, Undo2, Unlock, Volume2, X } from 'lucide-react';
import { saveEducationStage, type PdaNote } from '../lib/pda-db';
import { getDailyVerse } from '../lib/bible-prayer';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { playAppSound } from '../lib/sound-fx';
import { useTheme } from '../lib/theme';
import KidGamesHub from './KidGamesHub';
import KidStorybook3D from './KidStorybook3D';
import InkPad, { type InkStroke } from './InkPad';
import BibleModal from './BibleModal';
import type { Book } from '../lib/library-db';

interface MathGateChallenge {
  prompt: string;
  answer: number;
}

const CHALK_COLORS = [
  { name: 'Rose Pink', hex: '#f472b6' },
  { name: 'Sky Blue', hex: '#38bdf8' },
  { name: 'Sunshine Gold', hex: '#facc15' },
  { name: 'Mint Green', hex: '#34d399' },
  { name: 'Lavender', hex: '#c084fc' },
  { name: 'Coral', hex: '#fb7185' },
  { name: 'Chalk White', hex: '#ffffff' },
];

function makeFourthFifthGradeChallenge(): MathGateChallenge {
  const pool: MathGateChallenge[] = [
    { prompt: '5 × 5', answer: 25 },
    { prompt: '10 × 6', answer: 60 },
    { prompt: '25 + 25', answer: 50 },
    { prompt: '100 - 25', answer: 75 },
    { prompt: '9 × 5', answer: 45 },
    { prompt: '12 × 5', answer: 60 },
    { prompt: '7 × 10', answer: 70 },
    { prompt: '50 + 50', answer: 100 },
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

export default function KidModeDesk({
  books,
  notes,
  onSaveToNotes,
  onAskWednesday,
}: {
  books: Book[];
  notes: PdaNote[];
  onSaveToNotes: (title: string, body: string, tags: string[]) => void;
  onAskWednesday: (prompt: string) => void;
}) {
  const { isDark } = useTheme();
  const [activity, setActivity] = useState<'home' | 'football3d' | 'crossover3d' | 'shapes' | 'storybook' | 'chalkboard'>('home');
  const [showExitGate, setShowExitGate] = useState(false);
  const [challenge, setChallenge] = useState<MathGateChallenge>(() => makeFourthFifthGradeChallenge());
  const [guessInput, setGuessInput] = useState('');
  const [holdProgress, setHoldProgress] = useState(100);
  const [gateError, setGateError] = useState('');
  const [showBibleReader, setShowBibleReader] = useState(false);
  const [chalkStrokes, setChalkStrokes] = useState<InkStroke[]>([]);
  const [selectedChalk, setSelectedChalk] = useState<string>(CHALK_COLORS[0].hex);
  const holdTimerRef = useRef<number | null>(null);
  const secretTapCountRef = useRef(0);
  const secretTapTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    stopSpeaking();
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    if (secretTapTimerRef.current) window.clearTimeout(secretTapTimerRef.current);
  }, []);

  const verse = getDailyVerse();

  const exitToAdultDesk = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setShowExitGate(false);
    setGuessInput('');
    setGateError('');
    saveEducationStage('undergraduate');
  };

  const closeExitGate = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setGuessInput('');
    setGateError('');
    setShowExitGate(false);
  };

  const startHoldToExit = () => {
    setGateError('');
    setHoldProgress(100);
  };

  const cancelHoldToExit = () => {
    setHoldProgress(100);
  };

  const handleHeaderTap = () => {
    secretTapCountRef.current += 1;
    if (secretTapTimerRef.current) window.clearTimeout(secretTapTimerRef.current);
    if (secretTapCountRef.current >= 5) {
      secretTapCountRef.current = 0;
      exitToAdultDesk();
      return;
    }
    secretTapTimerRef.current = window.setTimeout(() => {
      secretTapCountRef.current = 0;
    }, 1800);
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(guessInput.trim());
    if (guessInput.trim() !== '' && parsed === challenge.answer) {
      exitToAdultDesk();
    } else {
      setGateError(`Oops — try ${challenge.prompt} again!`);
      setGuessInput('');
    }
  };

  const speakLabel = (label: string) => {
    try {
      speakUtterance({ text: label, rate: 0.92, source: 'kid-mode' });
    } catch {}
  };

  const handleChalkChange = (next: InkStroke[]) => {
    const colored = next.map((st, idx) =>
      idx >= chalkStrokes.length ? { ...st, color: selectedChalk } : st
    );
    setChalkStrokes(colored);
  };

  return (
    <div
      data-testid="kid-mode-desk"
      className={`min-h-[100dvh] px-3 py-3 transition-colors sm:px-4 sm:py-5 ${
        isDark ? 'bg-[#111d18] text-[#eef2ee]' : 'bg-[#f6f2e7] text-[#223830]'
      }`}
    >
      <div className="mx-auto max-w-4xl space-y-4">
        {/* Top Kid Mode Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#45695a]/25 bg-[#45695a]/10 px-4 py-3">
          <div onClick={handleHeaderTap} className="flex cursor-pointer select-none items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#45695a] text-white shadow-sm">
              <Sparkles size={20} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#45695a] dark:text-[#86c7ad]">
                K–5 Kid Mode · Play, Create &amp; Bible Storybooks
              </p>
              <h1 className="font-display text-xl font-bold sm:text-2xl">Pocket PDA Kids</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activity !== 'home' && (
              <button
                type="button"
                onClick={() => setActivity('home')}
                className="rounded-full bg-[#45695a] px-4 py-2 text-xs font-bold text-white"
              >
                All Kid Activities
              </button>
            )}
            <button
              type="button"
              data-testid="kid-mode-exit-trigger"
              onClick={() => {
                setShowExitGate(prev => !prev);
                setChallenge(makeFourthFifthGradeChallenge());
                setHoldProgress(100);
                setGuessInput('');
                setGateError('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/20 bg-white/80 px-3.5 py-2 text-xs font-bold text-[#223830] dark:bg-black/30 dark:text-[#eef2ee]"
            >
              <Lock size={13} /> Grown-Up Unlock
            </button>
          </div>
        </header>

        {/* Friction-Free Grown-Up Exit Gate */}
        {showExitGate && (
          <div
            data-testid="kid-mode-exit-gate"
            className="rounded-3xl border-2 border-[#45695a] bg-[#fffdf7] p-5 text-[#223830] shadow-lg dark:bg-[#192822] dark:text-[#eef2ee]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Unlock Full Pocket PDA</h2>
              <button
                type="button"
                onClick={closeExitGate}
                className="inline-flex items-center gap-1 rounded-full bg-[#d96b27] px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <X size={14} /> Cancel
              </button>
            </div>
            <p className="mt-1 text-xs opacity-80">
              Just type the answer below to exit Kid Mode (or tap the Pocket PDA Kids title 5 times).
            </p>

            <button
              type="button"
              data-testid="kid-gate-hold-btn"
              onPointerDown={startHoldToExit}
              onPointerUp={cancelHoldToExit}
              onPointerLeave={cancelHoldToExit}
              className="sr-only"
            >
              Ready ({holdProgress}%)
            </button>

            <form onSubmit={handleUnlockSubmit} className="mt-4 flex flex-wrap items-center gap-3">
              <label className="text-lg font-extrabold">{challenge.prompt} =</label>
              <input
                type="number"
                inputMode="numeric"
                autoFocus
                data-testid="kid-gate-answer-input"
                value={guessInput}
                onChange={e => setGuessInput(e.target.value)}
                placeholder="?"
                className="w-28 rounded-xl border-2 border-[#45695a] bg-white px-3 py-2.5 text-base font-extrabold text-[#223830]"
              />
              <button
                type="submit"
                data-testid="kid-gate-submit-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-5 py-2.5 text-sm font-bold text-white shadow-sm"
              >
                <Unlock size={15} /> Unlock Now
              </button>
            </form>
            {gateError && <p className="mt-2 text-xs font-semibold text-[#b91c1c]">{gateError}</p>}
          </div>
        )}

        {activity === 'home' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Tile 1: Living 3D Bible Video Storybooks */}
            <div className="rounded-3xl border border-[#45695a]/35 bg-[#fffdf7] p-5 dark:bg-[#192822] sm:col-span-2">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#45695a]/15 text-[#45695a]">
                  <BookOpen size={24} />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    speakLabel('3D Bible Video Storybooks. Watch and tap animated 3D stories from Genesis, Noah, the 12 Tribes, Ruth, Esther, David, Daniel, Isaiah, and Jesus!')
                  }
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">3D Bible Video Storybooks</h2>
              <p className="mt-1 text-xs opacity-80">
                No quizzes—just living 3D scenes &amp; narration! Genesis, Adam &amp; Eve, Seth, Noah, Abraham, the 12 Tribes, Moses, Joshua, Samson, Ruth, Queen Esther, Samuel, David, Daniel, Isaiah, and Jesus (&ldquo;{verse.ref}&rdquo;).
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playAppSound('tap', { kidMode: true }); setActivity('storybook');
                    speakLabel('3D Bible Video Storybooks');
                  }}
                  className="flex-1 rounded-2xl bg-[#45695a] py-3 text-sm font-bold text-white shadow-sm"
                >
                  Watch 3D Storybook
                </button>
                <button
                  type="button"
                  onClick={() => setShowBibleReader(true)}
                  className="rounded-2xl border border-current/20 px-4 py-3 text-xs font-bold"
                >
                  Full Bible
                </button>
              </div>
            </div>

            {/* Tile 2: 3D Football Run */}
            <div className="rounded-3xl border border-[#15803d]/35 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#15803d]/15 text-[#15803d]">
                  <Trophy size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('3D Football Run. Swipe left and right to score touchdowns!')}
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">3D Football Run</h2>
              <p className="mt-1 text-xs opacity-80">
                3D stadium runner! Swipe left or right to burst through the target letter or number for a Touchdown.
              </p>
              <button
                type="button"
                data-testid="kid-tile-hoops"
                onClick={() => {
                  playAppSound('tap', { kidMode: true }); setActivity('football3d');
                  speakLabel('3D Football Run');
                }}
                className="mt-4 w-full rounded-2xl bg-[#15803d] py-3 text-sm font-bold text-white shadow-sm"
              >
                Play 3D Football
              </button>
            </div>

            {/* Tile 3: 3D Crossover & Dunk */}
            <div className="rounded-3xl border border-[#d96b27]/35 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d96b27]/15 text-[#d96b27]">
                  <Sparkles size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('3D Basketball Crossover. Cross over the defender and dunk it!')}
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">3D Crossover &amp; Dunk</h2>
              <p className="mt-1 text-xs opacity-80">
                3D court crossover! Pick the matching letter or number to drop the defender and slam it home.
              </p>
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap', { kidMode: true }); setActivity('crossover3d');
                  speakLabel('3D Basketball Crossover');
                }}
                className="mt-4 w-full rounded-2xl bg-[#d96b27] py-3 text-sm font-bold text-white shadow-sm"
              >
                Play 3D Crossover
              </button>
            </div>

            {/* Tile 4: Magic Shape Reveal */}
            <div className="rounded-3xl border border-[#366b58]/35 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#366b58]/15 text-[#366b58]">
                  <Shapes size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('Magic Shapes. Connect the dots to unlock stickers!')}
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Magic Shape Reveal</h2>
              <p className="mt-1 text-xs opacity-80">
                Connect numbered dots to reveal rockets, treasure chests, basketballs, and stars.
              </p>
              <button
                type="button"
                data-testid="kid-tile-shapes"
                onClick={() => {
                  playAppSound('tap', { kidMode: true }); setActivity('shapes');
                  speakLabel('Magic Shape Reveal');
                }}
                className="mt-4 w-full rounded-2xl bg-[#366b58] py-3 text-sm font-bold text-white shadow-sm"
              >
                Build Shapes
              </button>
            </div>

            {/* Tile 5: Color Art Chalkboard */}
            <div className="rounded-3xl border border-[#f472b6]/40 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f472b6]/15 text-[#db2777] dark:text-[#f472b6]">
                  <Palette size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('Color Art Studio and Chalkboard. Draw with pink, gold, sky blue, mint, and lavender chalks!')}
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Color Art Chalkboard</h2>
              <p className="mt-1 text-xs opacity-80">
                Full-screen art studio with Rose Pink, Gold, Sky Blue, Mint &amp; Lavender chalks ({chalkStrokes.length} strokes saved · {books.length} books &amp; {notes.length} notes safely locked).
              </p>
              <button
                type="button"
                onClick={() => setActivity('chalkboard')}
                className="mt-4 w-full rounded-2xl bg-[#db2777] py-3 text-sm font-bold text-white shadow-sm"
              >
                <Pencil size={14} className="mr-1.5 inline" /> Open Art Studio
              </button>
            </div>
          </div>
        )}

        {activity === 'storybook' && (
          <KidStorybook3D isDark={isDark} onAskWednesday={onAskWednesday} />
        )}

        {activity === 'football3d' && (
          <KidGamesHub educationStage="elementary" defaultGame="football3d" showGradeSelector={false} isDark={isDark} />
        )}

        {activity === 'crossover3d' && (
          <KidGamesHub educationStage="elementary" defaultGame="crossover3d" showGradeSelector={false} isDark={isDark} />
        )}

        {activity === 'shapes' && (
          <KidGamesHub educationStage="elementary" defaultGame="shapes" showGradeSelector={false} isDark={isDark} />
        )}

        {activity === 'chalkboard' && (
          <div className="min-h-[calc(100dvh-5.5rem)] rounded-3xl border border-current/15 bg-[#fffdf7] p-3 dark:bg-[#192822] sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {CHALK_COLORS.map(c => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setSelectedChalk(c.hex)}
                    aria-label={c.name}
                    title={c.name}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      selectedChalk === c.hex ? 'scale-110 border-[#223830] ring-2 ring-[#d96b27] dark:border-white' : 'border-black/20'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setChalkStrokes(prev => prev.slice(0, -1))}
                disabled={chalkStrokes.length === 0}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-bold disabled:opacity-40"
              >
                <Undo2 size={13} /> Undo
              </button>
            </div>

            <InkPad
              strokes={chalkStrokes}
              onChange={handleChalkChange}
              onRecognizedText={txt => {
                if (txt.trim()) {
                  onSaveToNotes('Kid Art Studio Drawing', txt.trim(), ['kid-mode', 'k-5']);
                }
              }}
              isDark={isDark}
            />
          </div>
        )}

        {showBibleReader && (
          <BibleModal
            onClose={() => setShowBibleReader(false)}
            onSaveToNotes={(title, body) => onSaveToNotes(title, body, ['kid-mode', 'bible'])}
            onAskWednesday={onAskWednesday}
          />
        )}
      </div>
    </div>
  );
}
