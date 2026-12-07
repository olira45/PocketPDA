import { useState, type FormEvent } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Plus, Search, Volume2, X } from 'lucide-react';
import {
  getDailyVerse,
  getDayOfYear,
  getRecentDailyVerses,
  getVerseForArcDay,
  loadBibleProgress,
  lookupBiblePassage,
  saveBibleProgress,
  type BibleThreadProgress,
} from '../lib/bible-prayer';
import { useI18n } from '../lib/i18n';
import { toLocalDateIso } from '../lib/pda-db';
import { useTheme } from '../lib/theme';
import { speakWord } from '../lib/voice-service';

interface BibleModalProps {
  onClose: () => void;
  onSaveToNotes: (title: string, body: string) => void;
  onProgressChange?: () => void;
}

const QUICK_PASSAGES = [
  'John 3:16',
  'Psalm 23',
  'Romans 8:1-6',
  'Proverbs 3:5-6',
  'Matthew 11:28-30',
  'Philippians 4:6-7',
  'Isaiah 53:4-6',
];

export default function BibleModal({ onClose, onSaveToNotes, onProgressChange }: BibleModalProps) {
  const { isDark } = useTheme();
  const { lang, t } = useI18n();
  const today = toLocalDateIso();
  const [progress, setProgress] = useState<BibleThreadProgress>(loadBibleProgress);
  const activeDay = progress.mode === 'sequential' ? progress.sequentialDay : getDayOfYear(today);
  const dailyVerse = progress.mode === 'sequential' ? getVerseForArcDay(activeDay) : getDailyVerse(today);
  const recentThread = getRecentDailyVerses(6, today);

  const [tab, setTab] = useState<'thread' | 'lookup'>('thread');
  const [refQuery, setRefQuery] = useState('');
  const [passage, setPassage] = useState<{ reference: string; text: string; translation: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function updateProgress(next: BibleThreadProgress) {
    setProgress(next);
    saveBibleProgress(next);
    onProgressChange?.();
  }

  function toggleCompleted(dayNum: number) {
    const exists = progress.completedDays.includes(dayNum);
    const completedDays = exists
      ? progress.completedDays.filter(d => d !== dayNum)
      : [...progress.completedDays, dayNum].sort((a, b) => a - b);
    updateProgress({ ...progress, completedDays });
  }

  function stepSequential(delta: number) {
    const nextDay = Math.max(1, Math.min(365, progress.sequentialDay + delta));
    updateProgress({ ...progress, mode: 'sequential', sequentialDay: nextDay });
  }

  async function runLookup(ref: string) {
    setTab('lookup');
    setRefQuery(ref);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await lookupBiblePassage(ref);
      setPassage(res);
    } catch (e) {
      setError((e as Error).message || 'Could not load passage.');
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!refQuery.trim()) return;
    void runLookup(refQuery);
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';
  const isCompleted = progress.completedDays.includes(dailyVerse.dayNumber);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <BookOpen size={18} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg">Holy Bible · 365-Day Redemptive Thread</h2>
              <p className={`truncate text-[10px] ${subText}`}>
                Anchored in Jesus Christ · {progress.completedDays.length}/365 days completed
              </p>
            </div>
          </div>
          <button type="button" aria-label="Close Bible" onClick={onClose} className="shrink-0 rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mb-2.5 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={refQuery}
              onChange={e => setRefQuery(e.target.value)}
              placeholder="Read passage (e.g. John 3:16, Isaiah 53, Psalm 23)…"
              className={`w-full rounded-full border py-2 pl-9 pr-3 text-xs outline-none ${inputCls}`}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !refQuery.trim()}
            className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? '…' : 'Open'}
          </button>
        </form>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab('thread')}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                tab === 'thread' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
              }`}
            >
              365-Day Arc Thread
            </button>
            <button
              type="button"
              onClick={() => setTab('lookup')}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                tab === 'lookup' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
              }`}
            >
              Passage Reader
            </button>
          </div>
          {tab === 'thread' && (
            <div className="flex items-center gap-1 rounded-full border border-current/15 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => updateProgress({ ...progress, mode: 'calendar' })}
                className={`rounded-full px-2.5 py-0.5 ${progress.mode === 'calendar' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
              >
                Calendar Day
              </button>
              <button
                type="button"
                onClick={() => updateProgress({ ...progress, mode: 'sequential' })}
                className={`rounded-full px-2.5 py-0.5 ${progress.mode === 'sequential' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
              >
                Sequential
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
          {notice && <p className="rounded-xl bg-[#45695a]/15 px-3 py-2 font-semibold text-[#45695a]">{notice}</p>}
          {error && <p className="rounded-xl bg-[#fbede7] px-3 py-2 text-[#874c3e]">{error}</p>}

          {tab === 'thread' ? (
            <>
              <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                    {dailyVerse.arcStep} · {dailyVerse.theme}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakWord(`${dailyVerse.reference}. ${dailyVerse.text}`, 'en', 1)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                    >
                      <Volume2 size={11} /> {t('listen')}
                    </button>
                    <button
                      type="button"
                      onClick={() => speakWord(`${dailyVerse.reference}. ${dailyVerse.text}`, 'en', 0.72)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      0.7x
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 font-display text-base leading-relaxed">&ldquo;{dailyVerse.text}&rdquo;</p>
                <p className="mt-1 text-xs font-bold text-[#45695a]">— {dailyVerse.reference}</p>
                <p className={`mt-1.5 ${subText}`}>{dailyVerse.reflection}</p>
                <p className="mt-1.5 rounded-xl bg-black/[0.04] px-2.5 py-1.5 text-[11px] font-medium">
                  {dailyVerse.arcConnection}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCompleted(dailyVerse.dayNumber)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                      isCompleted ? 'bg-[#45695a] text-white' : 'border border-current/20'
                    }`}
                  >
                    <Check size={12} /> {isCompleted ? 'Day Completed' : 'Mark Day Complete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToNotes(
                        `Scripture (${dailyVerse.arcStep}): ${dailyVerse.reference}`,
                        `"${dailyVerse.text}"\n— ${dailyVerse.reference}\n\nReflection: ${dailyVerse.reflection}\nArc: ${dailyVerse.arcConnection}`
                      );
                      setNotice(`Saved ${dailyVerse.reference} to Notes.`);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    <Plus size={12} /> Save to Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => void runLookup(dailyVerse.reference)}
                    className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    Read Context
                  </button>
                </div>

                {progress.mode === 'sequential' && (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                    <button
                      type="button"
                      disabled={progress.sequentialDay <= 1}
                      onClick={() => stepSequential(-1)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft size={13} /> Prev Day
                    </button>
                    <span className="text-[11px] font-bold">
                      Sequential Day {progress.sequentialDay} / 365
                    </span>
                    <button
                      type="button"
                      disabled={progress.sequentialDay >= 365}
                      onClick={() => {
                        if (!isCompleted) toggleCompleted(dailyVerse.dayNumber);
                        stepSequential(1);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                    >
                      Next Day <ChevronRight size={13} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <p className={`mb-2 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Connected Daily Verse Thread
                </p>
                <div className="space-y-2">
                  {recentThread.slice(1).map(item => (
                    <div key={`${item.date}-${item.verse.dayNumber}`} className="rounded-2xl border border-current/15 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#45695a]">
                          Day {item.verse.dayNumber}: {item.verse.reference} ({item.verse.theme})
                        </span>
                        <span className={`text-[10px] ${subText}`}>{item.date}</span>
                      </div>
                      <p className="mt-1 italic leading-relaxed">&ldquo;{item.verse.text}&rdquo;</p>
                      <p className={`mt-1 ${subText}`}>{item.verse.reflection}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PASSAGES.map(ref => (
                  <button
                    key={ref}
                    type="button"
                    onClick={() => void runLookup(ref)}
                    className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
                  >
                    {ref}
                  </button>
                ))}
              </div>
              {busy ? (
                <p className={`py-8 text-center ${subText}`}>Loading passage…</p>
              ) : passage ? (
                <div className="rounded-2xl border border-current/15 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg">{passage.reference}</h3>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#45695a]">
                        {passage.translation}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakWord(`${passage.reference}. ${passage.text}`, lang === 'es' ? 'es' : lang === 'fr' ? 'fr' : 'en', 1)}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                      >
                        <Volume2 size={11} /> {t('listen')}
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{passage.text}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToNotes(`Scripture: ${passage.reference}`, `${passage.text}\n— ${passage.reference} (${passage.translation})`);
                      setNotice(`Saved ${passage.reference} to Notes.`);
                    }}
                    className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <Plus size={13} /> Save Passage to Notes
                  </button>
                </div>
              ) : (
                <p className={`py-8 text-center ${subText}`}>Pick a quick passage above or search any chapter/verse.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
