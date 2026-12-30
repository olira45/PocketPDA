// PalmFolioTrilogy.tsx
// 3-Book, 9-Trial Interactive Mystery & Teaching Shell for The Palm Folio

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  Lock,
  PanelRightOpen,
  Radio,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { CipherMakerDrawer } from './CipherMakerDrawer';
import { PalmFolioToolRenderer } from './PalmFolioTools';
import { FolioSymbolIcon } from './PalmFolioSymbols';
import { SlideOutCloset, SpatialRoomShell } from './SpatialRoomShell';
import {
  buildMorseSequence,
  folioAudio,
  MORSE_FAMILIES,
  MORSE_TABLE,
  REVERSE_MORSE_TABLE,
} from './palmFolioAudio';
import {
  CORE_SYMBOLS,
  DEFAULT_TRILOGY_PROGRESS,
  FOLIO_BOOKS,
  FOLIO_TRIALS,
  loadPalmFolioProgress,
  savePalmFolioProgress,
  TRIAL_INSCRIPTION_SLOTS,
  UI_COPY,
  type FolioLang,
  type SymbolId,
  type TrilogyProgress,
} from './palmFolioData';
import { useI18n } from '../lib/i18n';
import { loadFrameState, saveFrameState } from '../lib/modular-frame';
import { Native64BitEngineStrip } from './Native64BitEngineStrip';
import { PalmFolioHardwareDeckBar } from './Parlor64Upgrades';
import { universalHighScores } from '../lib/arcade-scores-v612';

const EXTENDED_BOOK_SEALS: Record<number, { id: string; title: string; clue: string; answer: string }[]> = {
  1: [
    { id: 'b1-4', title: 'Trial IV · Mirror Script', clue: 'Read backwards to reveal the watchword: THGIL', answer: 'LIGHT' },
    { id: 'b1-5', title: 'Trial V · Caesar +1', clue: 'Shift each letter back by 1: USVUI', answer: 'TRUTH' },
    { id: 'b1-6', title: 'Trial VI · Acrostic Margin', clue: 'First letters of: "Watchful Eyes Always Tally Hours"', answer: 'WEATH' },
    { id: 'b1-7', title: 'Trial VII · Numbered Alphabet', clue: 'A=1..Z=26: 19 - 5 - 5', answer: 'SEE' },
  ],
  2: [
    { id: 'b2-4', title: 'Trial IV · Atbash Mirror', clue: 'A↔Z, B↔Y: Decode SVZIG', answer: 'HEART' },
    { id: 'b2-5', title: 'Trial V · Caesar +2', clue: 'Shift each letter back by 2: YKUFQO', answer: 'WISDOM' },
    { id: 'b2-6', title: 'Trial VI · Vowel Drop', clue: 'Restore the vowels in the virtue: P_T__NC_', answer: 'PATIENCE' },
    { id: 'b2-7', title: 'Trial VII · Roman Sum', clue: 'What English word is spelled by initials of North, East, West, South?', answer: 'NEWS' },
  ],
  3: [
    { id: 'b3-4', title: 'Trial IV · Reverse Cipher', clue: 'Read backwards: ECAEP', answer: 'PEACE' },
    { id: 'b3-5', title: 'Trial V · Caesar +3', clue: 'Shift each letter back by 3: JUDFH', answer: 'GRACE' },
    { id: 'b3-6', title: 'Trial VI · Triad Lock', clue: 'A=1..Z=26: 12 - 15 - 22 - 5', answer: 'LOVE' },
    { id: 'b3-7', title: 'Trial VII · Master Capstone', clue: 'Complete the Folio motto: "Stillness precedes _____" (7 letters, starts with C)', answer: 'CLARITY' },
  ],
};


const tr = (lang: FolioLang, en: string, es: string, fr: string) =>
  lang === 'es' ? es : lang === 'fr' ? fr : en;


function playBrassTumblerEarcon(unlocked = false) {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const freqs = unlocked ? [440, 554.37, 659.25] : [260, 195];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = unlocked ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(unlocked ? 0.08 : 0.055, now + idx * 0.045 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + (unlocked ? 0.24 : 0.09));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + (unlocked ? 0.28 : 0.11));
    });
  } catch {}
}

interface PalmFolioTrilogyProps {
  closetOpen: boolean;
  onSetClosetOpen: (open: boolean) => void;
  onBack: () => void;
}

export const PalmFolioTrilogy: React.FC<PalmFolioTrilogyProps> = ({
  closetOpen,
  onSetClosetOpen,
  onBack,
}) => {
  const { lang, t } = useI18n();
  const folioLang: FolioLang = lang;
  const [obsidianInk, setObsidianInk] = useState(false);
  const [extendedSolved, setExtendedSolved] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('palm-folio-ext-v1') || '[]'); } catch { return []; } });
  const [extInputs, setExtInputs] = useState<Record<string, string>>({});
  const [activeExtSealId, setActiveExtSealId] = useState<string | null>(null);
  const [progress, setProgress] = useState<TrilogyProgress>(loadPalmFolioProgress);
  const [hintStep, setHintStep] = useState<0 | 1 | 2 | 3>(0);
  const [drawerTab, setDrawerTab] = useState<'hints' | 'compendium'>('hints');
  const [muted, setMuted] = useState(false);
  const [showCipherMaker, setShowCipherMaker] = useState(false);
  const [coachEnabled, setCoachEnabled] = useState(false);
  const [signalLampLit, setSignalLampLit] = useState(false);

  // Compendium audio preview & Free-Practice Brass Telegraph Key state
  const [playingMorseChar, setPlayingMorseChar] = useState<string | null>(null);
  const [practiceDualPaddle, setPracticeDualPaddle] = useState(false);
  const [practiceBuffer, setPracticeBuffer] = useState('');
  const [practiceMessage, setPracticeMessage] = useState('');
  const [practicePlayingBack, setPracticePlayingBack] = useState(false);

  const keyDownAtRef = useRef<number>(0);
  const autoCommitTimerRef = useRef<number | null>(null);
  const audioTimersRef = useRef<number[]>([]);

  const clearScheduledAudio = useCallback(() => {
    audioTimersRef.current.forEach(id => window.clearTimeout(id));
    audioTimersRef.current = [];
    if (autoCommitTimerRef.current !== null) {
      window.clearTimeout(autoCommitTimerRef.current);
      autoCommitTimerRef.current = null;
    }
    keyDownAtRef.current = 0;
    setPlayingMorseChar(null);
    setPracticePlayingBack(false);
    folioAudio.stopAll();
  }, []);

  // Audio lifecycle cleanup on unmount, background/tab switch, trial change, or drawer teardown
  useEffect(() => () => clearScheduledAudio(), [clearScheduledAudio]);

  useEffect(() => {
    clearScheduledAudio();
  }, [progress.activeTrialId, clearScheduledAudio]);

  useEffect(() => {
    if (!closetOpen || drawerTab !== 'compendium') {
      clearScheduledAudio();
    }
  }, [closetOpen, drawerTab, clearScheduledAudio]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearScheduledAudio();
    };
    const onPageHide = () => clearScheduledAudio();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [clearScheduledAudio]);

  useEffect(() => {
    folioAudio.setMuted(muted);
  }, [muted]);

  // Listen for remote Live Sync updates applied to 'palm-folio'
  useEffect(() => {
    const onLiveSynced = (ev: Event) => {
      const slots = (ev as CustomEvent<{ slots?: string[] }>).detail?.slots;
      if (!slots || slots.includes('palm-folio')) {
        setProgress(loadPalmFolioProgress());
      }
    };
    window.addEventListener('pocket-live-sync-applied', onLiveSynced);
    return () => window.removeEventListener('pocket-live-sync-applied', onLiveSynced);
  }, []);

  const activeTrial = useMemo(
    () => FOLIO_TRIALS.find(tItem => tItem.id === progress.activeTrialId) || FOLIO_TRIALS[0],
    [progress.activeTrialId]
  );

  const activeBook = useMemo(
    () => FOLIO_BOOKS.find(b => b.id === activeTrial.book) || FOLIO_BOOKS[0],
    [activeTrial.book]
  );

  const solvedCount = useMemo(
    () => FOLIO_TRIALS.filter(tItem => Boolean(progress.solvedTrials[tItem.id])).length,
    [progress.solvedTrials]
  );

  const isTrialSolved = Boolean(progress.solvedTrials[activeTrial.id]);
  const isTrilogyComplete = solvedCount >= 9;
  const activeSlotLengths = TRIAL_INSCRIPTION_SLOTS[activeTrial.id];

  const commitLocalProgress = useCallback((updater: (prev: TrilogyProgress) => TrilogyProgress) => {
    setProgress(prev => savePalmFolioProgress(updater(prev)));
  }, []);

  const selectTrial = (trialId: number) => {
    if (trialId > progress.unlockedUpTo) return;
    folioAudio.playClick(460);
    setHintStep(0);
    commitLocalProgress(prev => ({ ...prev, activeTrialId: trialId }));
  };

  const selectBook = (bookId: 1 | 2 | 3) => {
    const firstInBook = FOLIO_TRIALS.find(tItem => tItem.book === bookId);
    if (!firstInBook || firstInBook.id > progress.unlockedUpTo) return;
    const latestInBook = [...FOLIO_TRIALS]
      .reverse()
      .find(tItem => tItem.book === bookId && tItem.id <= progress.unlockedUpTo);
    selectTrial((latestInBook || firstInBook).id);
  };

  const handleSolveActiveTrial = () => {
    commitLocalProgress(prev => {
      const nextSymbols = new Set<SymbolId>(prev.unlockedSymbols);
      if (activeTrial.teachesSymbol) nextSymbols.add(activeTrial.teachesSymbol);

      const nextMorse = new Set<string>(prev.unlockedMorse);
      activeTrial.unlocksMorseLetters?.forEach(ch => nextMorse.add(ch));

      return {
        ...prev,
        unlockedUpTo: Math.max(prev.unlockedUpTo, Math.min(9, activeTrial.id + 1)),
        solvedTrials: { ...prev.solvedTrials, [activeTrial.id]: true },
        unlockedSymbols: Array.from(nextSymbols),
        unlockedMorse: Array.from(nextMorse),
      };
    });
  };

  const handleResetTrail = () => {
    clearScheduledAudio();
    folioAudio.playClick(300);
    setHintStep(0);
    commitLocalProgress(() => ({
      ...DEFAULT_TRILOGY_PROGRESS,
      solvedTrials: {},
      unlockedSymbols: [],
      unlockedMorse: [],
    }));
    onSetClosetOpen(false);
  };

  const openDrawer = (tab: 'hints' | 'compendium') => {
    setDrawerTab(tab);
    onSetClosetOpen(true);
  };

  const playCompendiumLetter = (ch: string) => {
    clearScheduledAudio();
    setPlayingMorseChar(ch);
    const steps = buildMorseSequence(ch, 110);
    let elapsed = 0;

    steps.forEach(step => {
      audioTimersRef.current.push(
        window.setTimeout(() => {
          if (step.type !== 'gap') {
            folioAudio.playMorsePulse(110, step.type === 'dah', 650);
          }
        }, elapsed)
      );
      elapsed += step.durationMs;
    });

    audioTimersRef.current.push(
      window.setTimeout(() => {
        setPlayingMorseChar(null);
      }, elapsed + 40)
    );
  };

  const flushPracticeBuffer = useCallback((buf: string) => {
    if (!buf) return;
    const decoded = REVERSE_MORSE_TABLE[buf] || '?';
    setPracticeMessage(prev => (prev + decoded).slice(-48));
    setPracticeBuffer('');
  }, []);

  const appendPracticeSymbol = useCallback(
    (sym: '.' | '-') => {
      if (autoCommitTimerRef.current !== null) {
        window.clearTimeout(autoCommitTimerRef.current);
      }
      setPracticeBuffer(prev => {
        const next = (prev + sym).slice(0, 6);
        autoCommitTimerRef.current = window.setTimeout(() => {
          autoCommitTimerRef.current = null;
          setPracticeBuffer(latest => {
            if (latest) {
              const decoded = REVERSE_MORSE_TABLE[latest] || '?';
              setPracticeMessage(msg => (msg + decoded).slice(-48));
            }
            return '';
          });
        }, 680);
        return next;
      });
    },
    []
  );

  const handlePracticeKeyDown = (e: React.PointerEvent) => {
    e.preventDefault();
    keyDownAtRef.current = performance.now();
    setSignalLampLit(true);
    folioAudio.startLiveTone(640);
  };

  const handlePracticeKeyUp = (e: React.PointerEvent) => {
    e.preventDefault();
    setSignalLampLit(false);
    folioAudio.stopLiveTone();
    if (!keyDownAtRef.current) return;
    const heldMs = performance.now() - keyDownAtRef.current;
    keyDownAtRef.current = 0;
    appendPracticeSymbol(heldMs >= 220 ? '-' : '.');
  };

  const cancelPracticeKey = () => {
    setSignalLampLit(false);
    if (keyDownAtRef.current) {
      folioAudio.stopLiveTone();
      keyDownAtRef.current = 0;
    }
  };

  const playPracticeMessage = () => {
    const text = practiceMessage.trim();
    if (!text) return;
    clearScheduledAudio();
    setPracticePlayingBack(true);
    const steps = buildMorseSequence(text, 105);
    let elapsed = 0;

    steps.forEach(step => {
      audioTimersRef.current.push(
        window.setTimeout(() => {
          if (step.type !== 'gap') {
            folioAudio.playMorsePulse(105, step.type === 'dah', 640);
          }
        }, elapsed)
      );
      elapsed += step.durationMs;
    });

    audioTimersRef.current.push(
      window.setTimeout(() => {
        setPracticePlayingBack(false);
      }, elapsed + 50)
    );
  };

  useEffect(() => {
    const totalDone = solvedCount + extendedSolved.length;
    if (totalDone > 0) universalHighScores.recordScore('PARLOR', 'palm-folio-trilogy-64', totalDone, totalDone);
  }, [solvedCount, extendedSolved.length]);

  const liveBufferMatch = practiceBuffer ? REVERSE_MORSE_TABLE[practiceBuffer] || '?' : '—';

  return (
    <SpatialRoomShell
      zIndexClass="z-50"
      backLabel={t('gamesParlor')}
      breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', UI_COPY.gameTitle[folioLang]]}
      title={UI_COPY.gameTitle[folioLang]}
      subtitle={`${solvedCount + extendedSolved.length} / 21 ${UI_COPY.solvedBadge[folioLang]} · ${UI_COPY.bookLabel[folioLang]} ${activeBook.roman}: ${activeBook.title[folioLang]}`}
      onBack={() => {
        clearScheduledAudio();
        onBack();
      }}
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted(m => !m)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5"
            aria-label={muted ? UI_COPY.soundOff[folioLang] : UI_COPY.soundOn[folioLang]}
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          <button
            type="button"
            onClick={() => openDrawer('compendium')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <BookOpen size={13} /> {progress.unlockedSymbols.length}/6 · 26
          </button>

          <button
            type="button"
            onClick={() => openDrawer('hints')}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <PanelRightOpen size={13} /> {UI_COPY.hintsBtn[folioLang]} ({hintStep}/3)
          </button>
        </div>
      }
    >
      <div className={`mx-auto max-w-2xl space-y-3 pb-6 transition-colors ${obsidianInk ? 'rounded-2xl bg-[#0b101b] p-3 text-zinc-100' : ''}`}>
        <Native64BitEngineStrip subsystem="PALM FOLIO 64 · 21 SEALS" lookupMs={4.2} ramMb={37.8} compact />
        <PalmFolioHardwareDeckBar solved={solvedCount + extendedSolved.length} total={21} symbols={progress.unlockedSymbols.length} obsidian={obsidianInk} onToggleInk={() => setObsidianInk(v => !v)} onSyncWidget={() => saveFrameState({ ...loadFrameState(), module: 'palm_folio' })} />
        {/* Book Switcher — min-h anchored for EN/ES/FR stability */}
        <div className="grid grid-cols-3 gap-1.5">
          {FOLIO_BOOKS.map(book => {
            const firstId = (book.id - 1) * 3 + 1;
            const unlocked = firstId <= progress.unlockedUpTo;
            const isCurrent = book.id === activeBook.id;
            const bookSolved = FOLIO_TRIALS.filter(
              tItem => tItem.book === book.id && progress.solvedTrials[tItem.id]
            ).length;

            return (
              <button
                key={book.id}
                type="button"
                disabled={!unlocked}
                onClick={() => selectBook(book.id)}
                className={`flex min-h-[70px] flex-col items-start justify-between rounded-xl border px-3 py-2 text-left transition ${
                  isCurrent
                    ? 'border-[#8c6d46] bg-[#faf3e3] text-[#2b2118] shadow-sm ring-2 ring-[#b88635]/40'
                    : unlocked
                    ? 'border-current/20 bg-white/75 text-[#2b2118] hover:bg-[#faf3e3]'
                    : 'cursor-not-allowed border-zinc-600/80 bg-[#161d2e] text-zinc-100'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[10px] font-black uppercase tracking-wider">
                  <span style={{ color: unlocked ? book.accentHex : "#fcd34d" }}>
                    {UI_COPY.bookLabel[folioLang]} {book.roman}
                  </span>
                  {unlocked ? <span>{bookSolved + (EXTENDED_BOOK_SEALS[book.id] || []).filter(s => extendedSolved.includes(s.id)).length}/7</span> : <Lock size={11} />}
                </div>
                <div className="mt-0.5 line-clamp-1 w-full text-xs font-extrabold">{book.title[folioLang]}</div>
                <div className="line-clamp-1 w-full text-[10px] opacity-70">{book.rank[folioLang]}</div>
              </button>
            );
          })}
        </div>

        {/* Native Parchment Stage for Trials IV–VII when selected */}
        {activeExtSealId && (() => {
          const seal = (EXTENDED_BOOK_SEALS[activeBook.id] || []).find(s => s.id === activeExtSealId);
          if (!seal) return null;
          const solved = extendedSolved.includes(seal.id);
          return (
            <div className="rounded-2xl border-2 border-[#8c6d46]/45 bg-[#faf3e3] p-4 text-[#2b2118] shadow-sm dark:border-amber-400/30 dark:bg-[#1a2230] dark:text-slate-100">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-[#8c6d46]">
                    Book {activeBook.roman} · Folio Seal
                  </div>
                  <h3 className="font-display text-base font-black text-[#263e37] dark:text-amber-100">{seal.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveExtSealId(null)}
                  className="rounded-full border border-[#8c6d46]/35 bg-white/80 px-2.5 py-1 text-[11px] font-bold text-[#5b4120]"
                >
                  Core Tools
                </button>
              </div>
              <p className="mt-2 rounded-xl border border-[#8c6d46]/20 bg-white/75 p-3 text-xs leading-relaxed dark:border-amber-400/20 dark:bg-black/30 dark:text-slate-100">
                {seal.clue}
              </p>
              {solved ? (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                  <CheckCircle2 size={14} /> Unsealed — {seal.answer}
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={extInputs[seal.id] || ''}
                    onChange={e => setExtInputs(prev => ({ ...prev, [seal.id]: e.target.value }))}
                    placeholder="Enter decoded watchword..."
                    className="min-w-0 flex-1 rounded-xl border border-[#8c6d46]/40 bg-white px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#263e37] dark:border-amber-400/30 dark:bg-[#0f1622] dark:text-amber-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if ((extInputs[seal.id] || '').trim().toUpperCase() === seal.answer) {
                        const next = [...extendedSolved, seal.id];
                        setExtendedSolved(next);
                        playBrassTumblerEarcon(true);
                        try { localStorage.setItem('palm-folio-ext-v1', JSON.stringify(next)); } catch {}
                      } else {
                        playBrassTumblerEarcon(false);
                      }
                    }}
                    className="rounded-xl bg-[#8c6d46] px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-[#755836]"
                  >
                    Unseal
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {/* Unified 7-Trial Switcher (#1–#3 Core + #4–#7 Extended Seals) */}
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-7">
          {FOLIO_TRIALS.filter(tItem => tItem.book === activeBook.id).map(tItem => {
            const unlocked = tItem.id <= progress.unlockedUpTo;
            const solved = Boolean(progress.solvedTrials[tItem.id]);
            const isCurrent = tItem.id === activeTrial.id;

            return (
              <button
                key={tItem.id}
                type="button"
                disabled={!unlocked}
                onClick={() => { setActiveExtSealId(null); playBrassTumblerEarcon(false); selectTrial(tItem.id); }}
                className={`flex min-h-[42px] items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                  isCurrent
                    ? 'border-[#b88635] bg-[#b88635] text-white shadow'
                    : solved
                    ? 'border-emerald-400/80 bg-gradient-to-r from-[#0a291f] via-[#103b2c] to-[#173022] text-emerald-200 shadow-sm ring-1 ring-amber-400/35'
                    : unlocked
                    ? 'border-[#8c6d46]/35 bg-white/80 text-[#2b2118] hover:bg-amber-50'
                    : 'cursor-not-allowed border-zinc-700/70 bg-[#121826]/75 text-zinc-400'
                }`}
              >
                <span className="truncate">
                  #{tItem.id} · {tItem.subtitle[folioLang].split(' ')[0]}
                </span>
                <span className="shrink-0">
                  {solved ? <CheckCircle2 size={13} /> : !unlocked ? <Lock size={12} /> : <Compass size={12} />}
                </span>
              </button>
            );
          })}
          {(EXTENDED_BOOK_SEALS[activeBook.id] || []).map((seal, idx) => {
            const solved = extendedSolved.includes(seal.id);
            const isCurrent = activeExtSealId === seal.id;
            return (
              <button
                key={seal.id}
                type="button"
                onClick={() => {
                  setActiveExtSealId(seal.id);
                  playBrassTumblerEarcon(false);
                }}
                className={`flex min-h-[42px] items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                  isCurrent
                    ? 'border-[#b88635] bg-[#b88635] text-white shadow'
                    : solved
                    ? 'border-emerald-400/80 bg-gradient-to-r from-[#0a291f] via-[#103b2c] to-[#173022] text-emerald-200 shadow-sm ring-1 ring-amber-400/35'
                    : 'border-[#8c6d46]/35 bg-white/80 text-[#2b2118] hover:bg-amber-50'
                }`}
              >
                <span className="truncate">#{idx + 4} · Seal</span>
                <span className="shrink-0">
                  {solved ? <CheckCircle2 size={13} /> : <Compass size={12} />}
                </span>
              </button>
            );
          })}

        </div>

        {/* Trial Header & Bilingual Inscription Slot Anchor */}
        <div className="space-y-2 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118] shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: activeBook.accentHex }}>
                {UI_COPY.bookLabel[folioLang]} {activeBook.roman} · {activeBook.rank[folioLang]}
              </p>
              <h2 className="text-base font-black">{activeTrial.title[folioLang]}</h2>
              <p className="text-xs font-semibold opacity-75">{activeTrial.subtitle[folioLang]}</p>
            </div>
            {isTrialSolved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[11px] font-bold text-white">
                <CheckCircle2 size={12} /> {UI_COPY.solvedBadge[folioLang]}
              </span>
            )}
          </div>

          <p className="rounded-xl border border-[#8c6d46]/25 bg-white/75 p-3 text-xs leading-relaxed dark:border-amber-400/20 dark:bg-black/30 dark:text-slate-100">
            {activeTrial.archivistNote[folioLang]}
          </p>

          {activeSlotLengths && activeSlotLengths.length > 0 && (
            <div
              data-testid="bilingual-slot-anchor"
              className="flex min-h-[38px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8c6d46]/30 bg-[#f3e7ce] px-3 py-1.5"
            >
              <span className="text-[11px] font-bold text-[#5b4120]">
                {tr(
                  folioLang,
                  `Classical Watchword Slots (${activeSlotLengths.join(' + ')}):`,
                  `Casillas de Clave Inglesa (${activeSlotLengths.join(' + ')}):`,
                  `Cases du Mot-Clé Anglais (${activeSlotLengths.join(' + ')}) :`
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {activeSlotLengths.map((len, wordIdx) => (
                  <div key={`${activeTrial.id}-w-${wordIdx}`} className="flex items-center gap-1">
                    {Array.from({ length: len }).map((_, charIdx) => (
                      <span
                        key={`${wordIdx}-${charIdx}`}
                        className="inline-flex h-5 w-4 items-center justify-center rounded border border-[#8c6d46]/45 bg-white/90 font-mono text-[10px] font-black text-[#5b4120]"
                      >
                        _
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <PalmFolioToolRenderer
          key={activeTrial.id}
          tool={activeTrial.tool}
          lang={folioLang}
          solved={isTrialSolved}
          onSolve={handleSolveActiveTrial}
        />

        {isTrialSolved && (
          <div className="parlor-piece-enter space-y-3 rounded-2xl border-2 border-[#45695a]/50 bg-[#eef6f2] p-4 text-[#1d2d25]">
            <div className="flex items-start gap-2.5">
              <Sparkles size={18} className="mt-0.5 shrink-0 text-[#45695a]" />
              <div className="space-y-1 text-xs leading-relaxed">
                <p className="font-black uppercase tracking-wider text-[#2f5244]">
                  {isTrilogyComplete && activeTrial.id === 9
                    ? UI_COPY.trilogyComplete[folioLang]
                    : activeBook.title[folioLang]}
                </p>
                <p>{activeTrial.completionInsight[folioLang]}</p>
              </div>
            </div>

            {activeTrial.teachesSymbol && (
              <div className="flex items-center gap-3 rounded-xl border border-[#45695a]/30 bg-white/80 p-2.5">
                <FolioSymbolIcon id={activeTrial.teachesSymbol} size={34} showMark />
                <div className="text-xs">
                  <div className="font-bold">
                    {CORE_SYMBOLS[activeTrial.teachesSymbol].name[folioLang]} (
                    {CORE_SYMBOLS[activeTrial.teachesSymbol].latinMark})
                  </div>
                  <div className="opacity-80">{CORE_SYMBOLS[activeTrial.teachesSymbol].meaning[folioLang]}</div>
                </div>
              </div>
            )}

            {activeTrial.id < 9 && (
              <button
                type="button"
                onClick={() => selectTrial(activeTrial.id + 1)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#45695a] py-2.5 text-xs font-black text-white shadow hover:bg-[#375548]"
              >
                {UI_COPY.nextTrial[folioLang]} <ChevronRight size={14} />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => openDrawer('compendium')}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold opacity-85 hover:opacity-100"
          >
            <Radio size={12} />{' '}
            {tr(folioLang, 'Telegraph & 26-Letter Morse', 'Telégrafo y Morse (26)', 'Télégraphe & Morse (26)')}
          </button>

          <button
            type="button"
            onClick={() => setShowCipherMaker(v => !v)}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold opacity-85 hover:opacity-100"
          >
            <Wrench size={12} />{' '}
            {tr(folioLang, 'Cipher Maker Studio', 'Estudio de Cifrado', 'Atelier de Chiffrement')}
          </button>

          <button
            type="button"
            onClick={() => setCoachEnabled(c => !c)}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
              coachEnabled
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-current/20 opacity-85 hover:opacity-100'
            }`}
          >
            🎓 Coach: {coachEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {coachEnabled && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/80 px-3 py-2 text-[11px] text-emerald-100">
            <strong className="text-emerald-300">🎓 Cryptanalysis Tip:</strong> Look for short 2–3 letter words, double letters, or ratchet shift progressions. Rotate the Brass Wheel directly by dragging its ring!
          </div>
        )}

        {showCipherMaker && <CipherMakerDrawer />}
      </div>

      <SlideOutCloset
        open={closetOpen}
        title={drawerTab === 'hints' ? UI_COPY.hintsBtn[folioLang] : UI_COPY.compendium[folioLang]}
        subtitle={activeTrial.title[folioLang]}
        onClose={() => {
          clearScheduledAudio();
          onSetClosetOpen(false);
        }}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#8c6d46]/30 p-1">
            <button
              type="button"
              onClick={() => setDrawerTab('hints')}
              className={`min-h-[34px] rounded-lg py-1.5 text-xs font-bold ${
                drawerTab === 'hints' ? 'bg-[#b88635] text-white' : 'opacity-75'
              }`}
            >
              <HelpCircle size={12} className="mr-1 inline" />
              {UI_COPY.hintsBtn[folioLang]}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('compendium')}
              className={`min-h-[34px] rounded-lg py-1.5 text-xs font-bold ${
                drawerTab === 'compendium' ? 'bg-[#45695a] text-white' : 'opacity-75'
              }`}
            >
              <BookOpen size={12} className="mr-1 inline" />
              {UI_COPY.compendium[folioLang]}
            </button>
          </div>

          {drawerTab === 'hints' ? (
            <div className="space-y-3 rounded-xl border border-[#8c6d46]/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black">{activeTrial.hints.skillTitle[folioLang]}</p>
                <button
                  type="button"
                  onClick={() => setHintStep(s => (s < 3 ? ((s + 1) as 0 | 1 | 2 | 3) : 0))}
                  className="rounded-full bg-[#b88635] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {hintStep < 3
                    ? `${UI_COPY.nextHint[folioLang]} (${hintStep}/3)`
                    : tr(folioLang, 'Reset Steps', 'Reiniciar Pasos', 'Réinitialiser')}
                </button>
              </div>

              {hintStep === 0 && (
                <p className="text-xs opacity-75">
                  {tr(
                    folioLang,
                    'Each step teaches the real-world code or symbol skill before guiding your first move.',
                    'Cada paso enseña la habilidad real antes de mostrar la primera jugada.',
                    'Chaque étape enseigne la méthode réelle avant de montrer le premier geste.'
                  )}
                </p>
              )}

              {hintStep >= 1 && (
                <div className="rounded-lg bg-[#8c6d46]/10 p-2.5 text-xs leading-relaxed">
                  <strong>
                    {UI_COPY.stepLabel[folioLang]} 1 ({tr(folioLang, 'Skill', 'Habilidad', 'Méthode')}):
                  </strong>{' '}
                  {activeTrial.hints.step1TeachSkill[folioLang]}
                </div>
              )}
              {hintStep >= 2 && (
                <div className="rounded-lg bg-[#8c6d46]/10 p-2.5 text-xs leading-relaxed">
                  <strong>
                    {UI_COPY.stepLabel[folioLang]} 2 ({tr(folioLang, 'Pattern', 'Patrón', 'Motif')}):
                  </strong>{' '}
                  {activeTrial.hints.step2SpotPattern[folioLang]}
                </div>
              )}
              {hintStep >= 3 && (
                <div className="rounded-lg bg-[#45695a]/15 p-2.5 text-xs leading-relaxed">
                  <strong>
                    {UI_COPY.stepLabel[folioLang]} 3 ({tr(folioLang, 'First Move', 'Primer Paso', 'Premier Geste')}):
                  </strong>{' '}
                  {activeTrial.hints.step3GuidedMove[folioLang]}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Free-Practice Brass Telegraph Key */}
              <div className="space-y-2.5 rounded-xl border border-[#8c6d46]/40 bg-[#f6ebd3] p-3 text-[#2c1f14]">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-black uppercase tracking-wider text-[#6e5230]">
                    {tr(folioLang, 'Free-Practice Telegraph Key', 'Práctica Libre de Telégrafo', 'Clé Morse Libre')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPracticeDualPaddle(v => !v)}
                    className="rounded-full border border-[#8c6d46]/40 bg-white/80 px-2 py-0.5 text-[10px] font-bold hover:bg-white"
                  >
                    {practiceDualPaddle
                      ? tr(folioLang, 'Single Key', 'Llave Única', 'Clé Unique')
                      : tr(folioLang, 'Dit / Dah Paddles', 'Paletas Dit / Dah', 'Palettes Dit / Dah')}
                  </button>
                </div>

                <div className="rounded-lg bg-[#2b2118] px-2.5 py-2 font-mono text-xs text-amber-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`inline-block h-2.5 w-2.5 rounded-full transition-all ${
                          signalLampLit ? 'bg-amber-300 shadow-[0_0_10px_#fcd34d]' : 'bg-zinc-600'
                        }`}
                      />
                      {tr(folioLang, 'Pulse:', 'Pulso:', 'Signal :')}{' '}
                      <strong className="tracking-[0.2em] text-white">{practiceBuffer || '—'}</strong>
                    </span>
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-black text-amber-300">
                      → {liveBufferMatch}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-amber-200/15 pt-1">
                    <span className="min-h-[18px] break-all font-bold tracking-wider text-emerald-300">
                      {practiceMessage || tr(folioLang, '(tap to compose)', '(pulsa para escribir)', '(frappez pour écrire)')}
                    </span>
                  </div>
                </div>

                {!practiceDualPaddle ? (
                  <button
                    type="button"
                    onPointerDown={handlePracticeKeyDown}
                    onPointerUp={handlePracticeKeyUp}
                    onPointerCancel={cancelPracticeKey}
                    onPointerLeave={cancelPracticeKey}
                    style={{ touchAction: 'none' }}
                    className="flex w-full select-none flex-col items-center justify-center rounded-xl border-2 border-[#7c5c33] bg-gradient-to-b from-[#d8a74a] to-[#a97626] py-3 text-white shadow active:translate-y-0.5"
                  >
                    <span className="text-xs font-black tracking-wide">
                      {tr(folioLang, 'HOLD BRASS KEY', 'PULSAR LLAVE', 'MAINTENIR LA CLÉ')}
                    </span>
                    <span className="text-[10px] opacity-90">
                      {tr(folioLang, '<0.22s = · Dit  |  ≥0.22s = — Dah', 'Corto = · Dit  |  Largo = — Dah', 'Bref = · Dit  |  Long = — Dah')}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSignalLampLit(true);
                        window.setTimeout(() => setSignalLampLit(false), 110);
                        folioAudio.playMorsePulse(105, false);
                        appendPracticeSymbol('.');
                      }}
                      className="rounded-xl border-2 border-[#7c5c33] bg-gradient-to-b from-[#d8a74a] to-[#b88635] py-2.5 text-xs font-black text-white shadow active:translate-y-0.5"
                    >
                      · DIT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSignalLampLit(true);
                        window.setTimeout(() => setSignalLampLit(false), 240);
                        folioAudio.playMorsePulse(105, true);
                        appendPracticeSymbol('-');
                      }}
                      className="rounded-xl border-2 border-[#5b4120] bg-gradient-to-b from-[#9c6f27] to-[#74511a] py-2.5 text-xs font-black text-white shadow active:translate-y-0.5"
                    >
                      — DAH
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      flushPracticeBuffer(practiceBuffer);
                      setPracticeMessage(m => (m.endsWith(' ') || !m ? m : `${m} `));
                    }}
                    className="rounded-lg border border-[#8c6d46]/40 bg-white/80 py-1.5 hover:bg-white"
                  >
                    ␣ {tr(folioLang, 'Space', 'Espacio', 'Espace')}
                  </button>
                  <button
                    type="button"
                    onClick={playPracticeMessage}
                    disabled={!practiceMessage.trim()}
                    className="rounded-lg border border-[#45695a]/40 bg-[#45695a] py-1.5 text-white disabled:opacity-40"
                  >
                    <Volume2 size={11} className="mr-0.5 inline" />
                    {practicePlayingBack ? '...' : tr(folioLang, 'Play', 'Oír', 'Lire')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (practiceBuffer) {
                        setPracticeBuffer('');
                      } else {
                        setPracticeMessage(m => m.slice(0, -1));
                      }
                    }}
                    className="rounded-lg border border-[#8c6d46]/40 bg-white/80 py-1.5 hover:bg-white"
                  >
                    ⌫ {tr(folioLang, 'Back', 'Borrar', 'Eff.')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      clearScheduledAudio();
                      setPracticeBuffer('');
                      setPracticeMessage('');
                    }}
                    className="rounded-lg border border-[#8c6d46]/40 bg-white/80 py-1.5 hover:bg-white"
                  >
                    {tr(folioLang, 'Clear', 'Limpiar', 'Vider')}
                  </button>
                </div>
              </div>

              {/* 26-Letter Playable Morse Compendium */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-black uppercase tracking-wider opacity-75">
                    {tr(
                      folioLang,
                      '26-Letter Morse Compendium',
                      'Compendio Morse (26 Letras)',
                      'Compendium Morse (26 Lettres)'
                    )}
                  </p>
                  <span className="text-[10px] font-bold opacity-70">
                    {progress.unlockedMorse.length}/26 {tr(folioLang, 'earned', 'ganadas', 'acquises')}
                  </span>
                </div>
                <div className="space-y-2 rounded-xl border border-[#8c6d46]/30 p-2.5 text-xs">
                  {MORSE_FAMILIES.map(fam => (
                    <div key={fam.id} className="space-y-1">
                      <div className="text-[10px] font-bold opacity-70">{fam.label}</div>
                      <div className="flex flex-wrap gap-1">
                        {fam.letters.map(ch => {
                          const earned = progress.unlockedMorse.includes(ch);
                          const isPlaying = playingMorseChar === ch;
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => playCompendiumLetter(ch)}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                                isPlaying
                                  ? 'border-[#b88635] bg-[#b88635] text-white'
                                  : earned
                                  ? 'border-[#45695a]/50 bg-[#45695a]/15 hover:bg-[#45695a]/25'
                                  : 'border-current/20 bg-white/60 hover:bg-amber-50'
                              }`}
                              title={`${ch}: ${MORSE_TABLE[ch]}`}
                            >
                              <span>{ch}</span>
                              <span className="opacity-85">{MORSE_TABLE[ch]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Margin Symbols Compendium */}
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider opacity-75">
                  {tr(folioLang, 'Unlocked Margin Symbols', 'Símbolos Desbloqueados', 'Symboles Débloqués')} (
                  {progress.unlockedSymbols.length}/6)
                </p>
                {progress.unlockedSymbols.length === 0 ? (
                  <p className="rounded-xl border border-current/15 p-3 text-xs opacity-70">
                    {tr(
                      folioLang,
                      'Complete Trial I to record your first classical margin symbol.',
                      'Completa la Prueba I para registrar tu primer símbolo clásico.',
                      'Terminez l’Épreuve I pour noter votre premier symbole.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {progress.unlockedSymbols.map(symId => {
                      const sym = CORE_SYMBOLS[symId];
                      return (
                        <div
                          key={symId}
                          className="flex items-start gap-2.5 rounded-xl border border-[#8c6d46]/30 p-2.5"
                        >
                          <FolioSymbolIcon id={symId} size={30} showMark />
                          <div className="text-xs leading-snug">
                            <div className="font-bold">
                              {sym.name[folioLang]} · {sym.latinWord} ({sym.latinMark})
                            </div>
                            <div className="opacity-85">{sym.meaning[folioLang]}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleResetTrail}
            className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-current/20 px-3 py-2 text-xs font-semibold opacity-80 hover:opacity-100"
          >
            <RotateCcw size={12} /> {tr(folioLang, 'Reset Folio Trail', 'Reiniciar Folio', 'Réinitialiser le Folio')}
          </button>
        </div>
      </SlideOutCloset>

      </SpatialRoomShell>
  );
};
