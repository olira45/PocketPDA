// PalmFolioTrilogy.tsx
// 3-Book, 9-Trial Interactive Mystery & Teaching Shell for The Palm Folio

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  Lock,
  PanelRightOpen,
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
import { folioAudio, MORSE_FAMILIES, MORSE_TABLE } from './palmFolioAudio';
import {
  CORE_SYMBOLS,
  FOLIO_BOOKS,
  FOLIO_TRIALS,
  UI_COPY,
  type SymbolId,
} from './palmFolioData';
import { useI18n } from '../lib/i18n';

const TRILOGY_STORAGE_KEY = 'pocket-palm-folio-trilogy-v1';

interface TrilogyProgress {
  activeTrialId: number;
  unlockedUpTo: number;
  solvedTrials: Record<number, boolean>;
  unlockedSymbols: SymbolId[];
  unlockedMorse: string[];
}

const DEFAULT_PROGRESS: TrilogyProgress = {
  activeTrialId: 1,
  unlockedUpTo: 1,
  solvedTrials: {},
  unlockedSymbols: [],
  unlockedMorse: [],
};

function loadProgress(): TrilogyProgress {
  try {
    const raw = localStorage.getItem(TRILOGY_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<TrilogyProgress>;
    return {
      activeTrialId: Math.min(9, Math.max(1, parsed.activeTrialId || 1)),
      unlockedUpTo: Math.min(9, Math.max(1, parsed.unlockedUpTo || 1)),
      solvedTrials: parsed.solvedTrials || {},
      unlockedSymbols: Array.isArray(parsed.unlockedSymbols) ? parsed.unlockedSymbols : [],
      unlockedMorse: Array.isArray(parsed.unlockedMorse) ? parsed.unlockedMorse : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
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
  const [progress, setProgress] = useState<TrilogyProgress>(loadProgress);
  const [hintStep, setHintStep] = useState<0 | 1 | 2 | 3>(0);
  const [drawerTab, setDrawerTab] = useState<'hints' | 'compendium'>('hints');
  const [muted, setMuted] = useState(false);
  const [showCipherMaker, setShowCipherMaker] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(TRILOGY_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }, [progress]);

  useEffect(() => {
    folioAudio.setMuted(muted);
  }, [muted]);

  const activeTrial = useMemo(
    () => FOLIO_TRIALS.find(tr => tr.id === progress.activeTrialId) || FOLIO_TRIALS[0],
    [progress.activeTrialId]
  );

  const activeBook = useMemo(
    () => FOLIO_BOOKS.find(b => b.id === activeTrial.book) || FOLIO_BOOKS[0],
    [activeTrial.book]
  );

  const solvedCount = useMemo(
    () => Object.values(progress.solvedTrials).filter(Boolean).length,
    [progress.solvedTrials]
  );

  const isTrialSolved = Boolean(progress.solvedTrials[activeTrial.id]);
  const isTrilogyComplete = solvedCount >= 9;

  const selectTrial = (trialId: number) => {
    if (trialId > progress.unlockedUpTo) return;
    folioAudio.playClick(460);
    setHintStep(0);
    setProgress(prev => ({ ...prev, activeTrialId: trialId }));
  };

  const selectBook = (bookId: 1 | 2 | 3) => {
    const firstInBook = FOLIO_TRIALS.find(tr => tr.book === bookId);
    if (!firstInBook || firstInBook.id > progress.unlockedUpTo) return;
    const latestInBook = [...FOLIO_TRIALS]
      .reverse()
      .find(tr => tr.book === bookId && tr.id <= progress.unlockedUpTo);
    selectTrial((latestInBook || firstInBook).id);
  };

  const handleSolveActiveTrial = () => {
    setProgress(prev => {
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
    folioAudio.playClick(300);
    setHintStep(0);
    setProgress(DEFAULT_PROGRESS);
    onSetClosetOpen(false);
  };

  const openDrawer = (tab: 'hints' | 'compendium') => {
    setDrawerTab(tab);
    onSetClosetOpen(true);
  };

  return (
    <SpatialRoomShell
      zIndexClass="z-50"
      backLabel={t('gamesParlor')}
      breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', UI_COPY.gameTitle[lang]]}
      title={UI_COPY.gameTitle[lang]}
      subtitle={`${solvedCount} / 9 ${UI_COPY.solvedBadge[lang]} · ${UI_COPY.bookLabel[lang]} ${activeBook.roman}: ${activeBook.title[lang]}`}
      onBack={onBack}
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted(m => !m)}
            className="inline-flex items-center gap-1 rounded-full border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5"
            aria-label={muted ? UI_COPY.soundOff[lang] : UI_COPY.soundOn[lang]}
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          <button
            type="button"
            onClick={() => openDrawer('compendium')}
            className="inline-flex items-center gap-1 rounded-full border border-current/25 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <BookOpen size={13} /> {progress.unlockedSymbols.length}/6
          </button>

          <button
            type="button"
            onClick={() => openDrawer('hints')}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <PanelRightOpen size={13} /> {UI_COPY.hintsBtn[lang]} ({hintStep}/3)
          </button>
        </div>
      }
    >
      <div className="mx-auto max-w-2xl space-y-3 pb-6">
        <div className="grid grid-cols-3 gap-1.5">
          {FOLIO_BOOKS.map(book => {
            const firstId = (book.id - 1) * 3 + 1;
            const unlocked = firstId <= progress.unlockedUpTo;
            const isCurrent = book.id === activeBook.id;
            const bookSolved = FOLIO_TRIALS.filter(
              tr => tr.book === book.id && progress.solvedTrials[tr.id]
            ).length;

            return (
              <button
                key={book.id}
                type="button"
                disabled={!unlocked}
                onClick={() => selectBook(book.id)}
                className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition ${
                  isCurrent
                    ? 'border-[#8c6d46] bg-[#faf3e3] text-[#2b2118] shadow-sm ring-2 ring-[#b88635]/40'
                    : unlocked
                    ? 'border-current/20 bg-white/75 text-[#2b2118] hover:bg-[#faf3e3]'
                    : 'cursor-not-allowed border-current/10 bg-black/5 opacity-45'
                }`}
              >
                <div className="flex w-full items-center justify-between text-[10px] font-black uppercase tracking-wider">
                  <span style={{ color: book.accentHex }}>
                    {UI_COPY.bookLabel[lang]} {book.roman}
                  </span>
                  {unlocked ? <span>{bookSolved}/3</span> : <Lock size={11} />}
                </div>
                <div className="mt-0.5 line-clamp-1 text-xs font-extrabold">{book.title[lang]}</div>
                <div className="text-[10px] opacity-70">{book.rank[lang]}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {FOLIO_TRIALS.filter(tr => tr.book === activeBook.id).map(tr => {
            const unlocked = tr.id <= progress.unlockedUpTo;
            const solved = Boolean(progress.solvedTrials[tr.id]);
            const isCurrent = tr.id === activeTrial.id;

            return (
              <button
                key={tr.id}
                type="button"
                disabled={!unlocked}
                onClick={() => selectTrial(tr.id)}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                  isCurrent
                    ? 'border-[#b88635] bg-[#b88635] text-white shadow'
                    : solved
                    ? 'border-[#45695a]/50 bg-[#45695a]/15 text-[#2b2118]'
                    : unlocked
                    ? 'border-[#8c6d46]/35 bg-white/80 text-[#2b2118] hover:bg-amber-50'
                    : 'cursor-not-allowed border-current/10 bg-black/5 opacity-40'
                }`}
              >
                <span>
                  #{tr.id} · {tr.subtitle[lang].split(' ')[0]}
                </span>
                {solved ? <CheckCircle2 size={13} /> : !unlocked ? <Lock size={12} /> : <Compass size={12} />}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118] shadow-sm space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: activeBook.accentHex }}>
                {UI_COPY.bookLabel[lang]} {activeBook.roman} · {activeBook.rank[lang]}
              </p>
              <h2 className="text-base font-black">{activeTrial.title[lang]}</h2>
              <p className="text-xs font-semibold opacity-75">{activeTrial.subtitle[lang]}</p>
            </div>
            {isTrialSolved && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[11px] font-bold text-white">
                <CheckCircle2 size={12} /> {UI_COPY.solvedBadge[lang]}
              </span>
            )}
          </div>

          <p className="rounded-xl border border-[#8c6d46]/25 bg-white/75 p-3 text-xs leading-relaxed">
            {activeTrial.archivistNote[lang]}
          </p>
        </div>

        <PalmFolioToolRenderer
          key={activeTrial.id}
          tool={activeTrial.tool}
          lang={lang}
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
                    ? UI_COPY.trilogyComplete[lang]
                    : activeBook.title[lang]}
                </p>
                <p>{activeTrial.completionInsight[lang]}</p>
              </div>
            </div>

            {activeTrial.teachesSymbol && (
              <div className="flex items-center gap-3 rounded-xl border border-[#45695a]/30 bg-white/80 p-2.5">
                <FolioSymbolIcon id={activeTrial.teachesSymbol} size={34} showMark />
                <div className="text-xs">
                  <div className="font-bold">
                    {CORE_SYMBOLS[activeTrial.teachesSymbol].name[lang]} (
                    {CORE_SYMBOLS[activeTrial.teachesSymbol].latinMark})
                  </div>
                  <div className="opacity-80">{CORE_SYMBOLS[activeTrial.teachesSymbol].meaning[lang]}</div>
                </div>
              </div>
            )}

            {activeTrial.id < 9 && (
              <button
                type="button"
                onClick={() => selectTrial(activeTrial.id + 1)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#45695a] py-2.5 text-xs font-black text-white shadow hover:bg-[#375548]"
              >
                {UI_COPY.nextTrial[lang]} <ChevronRight size={14} />
              </button>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowCipherMaker(v => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold opacity-80 hover:opacity-100"
          >
            <Wrench size={12} /> Cipher Maker Studio
          </button>
        </div>

        {showCipherMaker && <CipherMakerDrawer />}
      </div>

      <SlideOutCloset
        open={closetOpen}
        title={drawerTab === 'hints' ? UI_COPY.hintsBtn[lang] : UI_COPY.compendium[lang]}
        subtitle={activeTrial.title[lang]}
        onClose={() => onSetClosetOpen(false)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#8c6d46]/30 p-1">
            <button
              type="button"
              onClick={() => setDrawerTab('hints')}
              className={`rounded-lg py-1.5 text-xs font-bold ${
                drawerTab === 'hints' ? 'bg-[#b88635] text-white' : 'opacity-75'
              }`}
            >
              <HelpCircle size={12} className="mr-1 inline" />
              {UI_COPY.hintsBtn[lang]}
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('compendium')}
              className={`rounded-lg py-1.5 text-xs font-bold ${
                drawerTab === 'compendium' ? 'bg-[#45695a] text-white' : 'opacity-75'
              }`}
            >
              <BookOpen size={12} className="mr-1 inline" />
              {UI_COPY.compendium[lang]}
            </button>
          </div>

          {drawerTab === 'hints' ? (
            <div className="space-y-3 rounded-xl border border-[#8c6d46]/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-black">{activeTrial.hints.skillTitle[lang]}</p>
                <button
                  type="button"
                  onClick={() => setHintStep(s => (s < 3 ? ((s + 1) as 0 | 1 | 2 | 3) : 0))}
                  className="rounded-full bg-[#b88635] px-2.5 py-1 text-[11px] font-bold text-white"
                >
                  {hintStep < 3 ? `${UI_COPY.nextHint[lang]} (${hintStep}/3)` : 'Reset Steps'}
                </button>
              </div>

              {hintStep === 0 && (
                <p className="text-xs opacity-75">
                  {lang === 'es'
                    ? 'Cada paso enseña la habilidad real antes de mostrar la primera jugada.'
                    : lang === 'fr'
                    ? 'Chaque étape enseigne la méthode réelle avant de montrer le premier geste.'
                    : 'Each step teaches the real-world code or symbol skill before guiding your first move.'}
                </p>
              )}

              {hintStep >= 1 && (
                <div className="rounded-lg bg-[#8c6d46]/10 p-2.5 text-xs leading-relaxed">
                  <strong>{UI_COPY.stepLabel[lang]} 1 (Skill):</strong> {activeTrial.hints.step1TeachSkill[lang]}
                </div>
              )}
              {hintStep >= 2 && (
                <div className="rounded-lg bg-[#8c6d46]/10 p-2.5 text-xs leading-relaxed">
                  <strong>{UI_COPY.stepLabel[lang]} 2 (Pattern):</strong> {activeTrial.hints.step2SpotPattern[lang]}
                </div>
              )}
              {hintStep >= 3 && (
                <div className="rounded-lg bg-[#45695a]/15 p-2.5 text-xs leading-relaxed">
                  <strong>{UI_COPY.stepLabel[lang]} 3 (First Move):</strong> {activeTrial.hints.step3GuidedMove[lang]}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider opacity-75">
                  Unlocked Margin Symbols ({progress.unlockedSymbols.length}/6)
                </p>
                {progress.unlockedSymbols.length === 0 ? (
                  <p className="rounded-xl border border-current/15 p-3 text-xs opacity-70">
                    Complete Trial I to record your first classical margin symbol.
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
                              {sym.name[lang]} · {sym.latinWord} ({sym.latinMark})
                            </div>
                            <div className="opacity-85">{sym.meaning[lang]}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-wider opacity-75">
                  Morse Rhythm Compendium
                </p>
                <div className="space-y-1.5 rounded-xl border border-[#8c6d46]/30 p-2.5 text-xs">
                  {MORSE_FAMILIES.map(fam => (
                    <div key={fam.id} className="space-y-1">
                      <div className="text-[10px] font-bold opacity-70">{fam.label}</div>
                      <div className="flex flex-wrap gap-1">
                        {fam.letters.map(ch => {
                          const earned = progress.unlockedMorse.includes(ch);
                          return (
                            <span
                              key={ch}
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                earned
                                  ? 'border-[#45695a]/50 bg-[#45695a]/15'
                                  : 'border-current/15 opacity-35'
                              }`}
                            >
                              {ch} {earned ? MORSE_TABLE[ch] : '?'}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleResetTrail}
            className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-current/20 px-3 py-2 text-xs font-semibold opacity-80 hover:opacity-100"
          >
            <RotateCcw size={12} /> Reset Folio Trail
          </button>
        </div>
      </SlideOutCloset>
    </SpatialRoomShell>
  );
};