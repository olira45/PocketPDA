import { useEffect, useRef, useState } from 'react';
import { BookOpen, Lock, Pencil, Shapes, Sparkles, Trophy, Unlock, Volume2 } from 'lucide-react';
import { saveEducationStage, type PdaNote } from '../lib/pda-db';
import { getDailyVerse } from '../lib/bible-prayer';
import { speakUtterance, stopSpeaking } from '../lib/voice-service';
import { useTheme } from '../lib/theme';
import KidGamesHub from './KidGamesHub';
import InkPad from './InkPad';
import BibleModal from './BibleModal';
import type { Book } from '../lib/library-db';

interface MathGateChallenge {
  prompt: string;
  answer: number;
}

function makeFourthFifthGradeChallenge(): MathGateChallenge {
  const pool: MathGateChallenge[] = [
    { prompt: '8 × 7', answer: 56 },
    { prompt: '9 × 6', answer: 54 },
    { prompt: '12 × 8', answer: 96 },
    { prompt: '144 ÷ 12', answer: 12 },
    { prompt: '84 ÷ 7', answer: 12 },
    { prompt: '15 × 4', answer: 60 },
    { prompt: '96 ÷ 8', answer: 12 },
    { prompt: '11 × 9', answer: 99 },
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
  const [activity, setActivity] = useState<'home' | 'hoops' | 'shapes' | 'story' | 'chalkboard'>('home');
  const [showExitGate, setShowExitGate] = useState(false);
  const [challenge, setChallenge] = useState<MathGateChallenge>(() => makeFourthFifthGradeChallenge());
  const [guessInput, setGuessInput] = useState('');
  const [holdProgress, setHoldProgress] = useState(0);
  const [gateError, setGateError] = useState('');
  const [showBibleReader, setShowBibleReader] = useState(false);
  const holdTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    stopSpeaking();
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
  }, []);

  const verse = getDailyVerse();

  const startHoldToExit = () => {
    setGateError('');
    setHoldProgress(0);
    if (holdTimerRef.current) window.clearInterval(holdTimerRef.current);
    const start = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - start) / 2000) * 100));
      setHoldProgress(pct);
      if (pct >= 100 && holdTimerRef.current) {
        window.clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, 50);
  };

  const cancelHoldToExit = () => {
    if (holdTimerRef.current) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(prev => (prev >= 100 ? 100 : 0));
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (holdProgress < 100) {
      setGateError('Hold the Hold-to-Unlock button for 2 full seconds first.');
      return;
    }
    const parsed = Number(guessInput.trim());
    if (parsed === challenge.answer) {
      setShowExitGate(false);
      setGuessInput('');
      setHoldProgress(0);
      setGateError('');
      saveEducationStage('undergraduate');
    } else {
      setGateError('Not quite—check your multiplication or division and try again.');
      setChallenge(makeFourthFifthGradeChallenge());
      setGuessInput('');
    }
  };

  const speakLabel = (label: string) => {
    try {
      speakUtterance({ text: label, rate: 0.92, source: 'kid-mode' });
    } catch {}
  };

  return (
    <div
      data-testid="kid-mode-desk"
      className={`min-h-[100dvh] px-4 py-5 transition-colors ${
        isDark ? 'bg-[#111d18] text-[#eef2ee]' : 'bg-[#f6f2e7] text-[#223830]'
      }`}
    >
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Top Kid Mode Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#45695a]/25 bg-[#45695a]/10 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[#45695a] text-white shadow-sm">
              <Sparkles size={22} />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#45695a] dark:text-[#86c7ad]">
                K–5 Kid Mode · Locked Play &amp; Study Desk
              </p>
              <h1 className="font-display text-2xl font-bold">Pocket PDA Kids</h1>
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
                setShowExitGate(true);
                setChallenge(makeFourthFifthGradeChallenge());
                setHoldProgress(0);
                setGateError('');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/20 bg-white/70 px-3.5 py-2 text-xs font-bold text-[#223830] dark:bg-black/30 dark:text-[#eef2ee]"
            >
              <Lock size={13} /> Grown-Up / 4th–5th Unlock
            </button>
          </div>
        </header>

        {/* 4th/5th-Grade Math + 2s Hold Exit Gate */}
        {showExitGate && (
          <div
            data-testid="kid-mode-exit-gate"
            className="rounded-3xl border-2 border-[#45695a] bg-[#fffdf7] p-5 text-[#223830] shadow-md dark:bg-[#192822] dark:text-[#eef2ee]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Unlock Full Pocket PDA</h2>
              <button
                type="button"
                onClick={() => setShowExitGate(false)}
                className="rounded-full border border-current/20 px-3 py-1 text-xs font-semibold"
              >
                Stay in Kid Mode
              </button>
            </div>
            <p className="mt-1 text-xs opacity-80">
              Protected so little kids stay in K–5 Kid Mode. Hold the button for 2 seconds and solve the 4th/5th-grade math check.
            </p>

            <div className="mt-4">
              <button
                type="button"
                data-testid="kid-gate-hold-btn"
                onPointerDown={startHoldToExit}
                onPointerUp={cancelHoldToExit}
                onPointerLeave={cancelHoldToExit}
                className="w-full rounded-2xl border border-[#45695a]/40 bg-[#45695a]/15 px-4 py-3 text-xs font-bold"
              >
                {holdProgress >= 100
                  ? 'Hold Complete — Now Enter the Answer Below'
                  : `Press & Hold for 2 Seconds (${holdProgress}%)`}
              </button>
            </div>

            <form onSubmit={handleUnlockSubmit} className="mt-3 flex flex-wrap items-center gap-2">
              <label className="text-sm font-bold">{challenge.prompt} =</label>
              <input
                type="number"
                data-testid="kid-gate-answer-input"
                value={guessInput}
                onChange={e => setGuessInput(e.target.value)}
                placeholder="Answer"
                className="w-28 rounded-xl border border-current/25 bg-white px-3 py-2 text-sm font-bold text-[#223830]"
              />
              <button
                type="submit"
                data-testid="kid-gate-submit-btn"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 text-xs font-bold text-white"
              >
                <Unlock size={14} /> Unlock
              </button>
            </form>
            {gateError && <p className="mt-2 text-xs font-semibold text-[#b91c1c]">{gateError}</p>}
          </div>
        )}

        {activity === 'home' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Tile 1: Reading & Spelling Hoops */}
            <div className="rounded-3xl border border-[#d96b27]/35 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#d96b27]/15 text-[#d96b27]">
                  <Trophy size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('Reading and Spelling Hoops. Make goals in a row until a miss!')}
                  aria-label="Read Reading and Spelling Hoops aloud"
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Reading &amp; Spelling Hoops</h2>
              <p className="mt-1 text-xs opacity-80">
                Kindergarten &amp; 1st Grade streak basketball—shoot letters and words until your first miss.
              </p>
              <button
                type="button"
                data-testid="kid-tile-hoops"
                onClick={() => {
                  setActivity('hoops');
                  speakLabel('Reading and Spelling Hoops');
                }}
                className="mt-4 w-full rounded-2xl bg-[#d96b27] py-3 text-sm font-bold text-white shadow-sm"
              >
                Play Hoops
              </button>
            </div>

            {/* Tile 2: Connect-the-Dots Shapes */}
            <div className="rounded-3xl border border-[#366b58]/35 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#366b58]/15 text-[#366b58]">
                  <Shapes size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('Connect the Dots Shapes. Connect the numbered dots to build shapes!')}
                  aria-label="Read Connect the Dots Shapes aloud"
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Connect-the-Dots Shapes</h2>
              <p className="mt-1 text-xs opacity-80">
                Connect numbered dots in order to build circles, triangles, squares, hexagons, octagons, and polygons.
              </p>
              <button
                type="button"
                data-testid="kid-tile-shapes"
                onClick={() => {
                  setActivity('shapes');
                  speakLabel('Connect the Dots Shapes');
                }}
                className="mt-4 w-full rounded-2xl bg-[#366b58] py-3 text-sm font-bold text-white shadow-sm"
              >
                Build Shapes
              </button>
            </div>

            {/* Tile 3: Bible & Story Time */}
            <div className="rounded-3xl border border-[#45695a]/30 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#45695a]/15 text-[#45695a]">
                  <BookOpen size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel(`Today's verse is ${verse.ref}: ${verse.text}`)}
                  aria-label="Read today's verse aloud"
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Story &amp; Verse Time</h2>
              <p className="mt-1 text-xs opacity-80">
                {verse.ref}: &ldquo;{verse.text}&rdquo;
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowBibleReader(true)}
                  className="flex-1 rounded-2xl bg-[#45695a] py-3 text-xs font-bold text-white"
                >
                  Open Bible
                </button>
                <button
                  type="button"
                  onClick={() => onAskWednesday(`Explain ${verse.ref} simply for a kindergarten or 1st grade kid.`)}
                  className="rounded-2xl border border-current/20 px-4 py-3 text-xs font-bold"
                >
                  Ask Wednesday
                </button>
              </div>
            </div>

            {/* Tile 4: Chalkboard & Drawing Pad */}
            <div className="rounded-3xl border border-[#45695a]/30 bg-[#fffdf7] p-5 dark:bg-[#192822]">
              <div className="flex items-start justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#45695a]/15 text-[#45695a]">
                  <Pencil size={24} />
                </div>
                <button
                  type="button"
                  onClick={() => speakLabel('Drawing Chalkboard. Draw letters, numbers, or pictures!')}
                  aria-label="Read Drawing Chalkboard aloud"
                  className="rounded-full border border-current/15 p-2 opacity-75 hover:opacity-100"
                >
                  <Volume2 size={15} />
                </button>
              </div>
              <h2 className="font-display mt-3 text-2xl font-bold">Drawing Chalkboard</h2>
              <p className="mt-1 text-xs opacity-80">
                Practice writing letters, numbers, and shapes on a safe kid board ({books.length} books &amp; {notes.length} adult notes safely locked).
              </p>
              <button
                type="button"
                onClick={() => setActivity('chalkboard')}
                className="mt-4 w-full rounded-2xl border-2 border-[#45695a] py-3 text-xs font-bold text-[#45695a] dark:text-[#86c7ad]"
              >
                Open Chalkboard
              </button>
            </div>
          </div>
        )}

        {activity === 'hoops' && (
          <KidGamesHub educationStage="elementary" defaultGame="hoops" showGradeSelector={false} isDark={isDark} />
        )}

        {activity === 'shapes' && (
          <KidGamesHub educationStage="elementary" defaultGame="shapes" showGradeSelector={false} isDark={isDark} />
        )}

        {activity === 'chalkboard' && (
          <div className="rounded-3xl border border-current/15 bg-[#fffdf7] p-4 dark:bg-[#192822]">
            <h2 className="font-display mb-3 text-xl font-bold">Kid Chalkboard</h2>
            <InkPad
              strokes={[]}
              onChange={() => {}}
              onRecognizedText={txt => {
                if (txt.trim()) {
                  onSaveToNotes('Kid Chalkboard Drawing', txt.trim(), ['kid-mode', 'k-5']);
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
