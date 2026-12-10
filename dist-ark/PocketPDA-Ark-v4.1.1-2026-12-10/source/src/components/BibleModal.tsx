import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Award, BookOpen, CalendarPlus, Check, ChevronLeft, ChevronRight, Layers, LocateFixed, NotebookPen, Plus, Search, Volume2, X } from 'lucide-react';
import { createFlashcard, loadFlashcards, saveFlashcards } from '../lib/academic-db';
import { SpatialRoomShell } from './SpatialRoomShell';
import {
  BIBLE_CANONS,
  getBibleCornerstoneText,
  getLocalizedLiturgyHour,
  getLocalizedSolarTemplate,
  DIRECT_TO_GOD_PRAYERS,
  LITURGY_OF_THE_HOURS,
  PRAYER_TEMPLATES,
  getCanonTotalVerses,
  getDailyVerse,
  getDayOfYear,
  getRecentDailyVerses,
  getSequentialCanonBookmark,
  getSuggestedLiturgyHour,
  getVerseForArcPosition,
  localizeReference,
  loadBibleProgress,
  loadLiturgyPrefs,
  lookupBiblePassage,
  saveBibleProgress,
  saveLiturgyPrefs,
  type BibleCanonId,
  type BibleThreadProgress,
} from '../lib/bible-prayer';
import { useI18n } from '../lib/i18n';
import { downloadIcsCalendarEvent } from '../lib/importers';
import { loadEducationStage, toLocalDateIso, type EducationStage, type PdaReminder } from '../lib/pda-db';
import { useTheme } from '../lib/theme';
import { speakUtterance } from '../lib/voice-service';
import { Torah613Tab } from './Torah613Tab';
import { WwjdTab } from './WwjdTab';

interface BibleModalProps {
  onClose: () => void;
  onSaveToNotes: (title: string, body: string) => void;
  onReflectInNotes?: (title: string, body: string, tags: string[]) => void;
  onProgressChange?: () => void;
  educationStage?: EducationStage;
  reminders?: PdaReminder[];
  onToggleReminder?: (id: string) => void;
  onEnablePrayers?: () => void;
  onSyncPrayerGps?: () => void;
  prayerLocLabel?: string;
  locBusy?: boolean;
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

export default function BibleModal({ onClose, onSaveToNotes, onReflectInNotes, onProgressChange, educationStage: propStage, reminders = [], onToggleReminder, onEnablePrayers, onSyncPrayerGps, prayerLocLabel, locBusy = false }: BibleModalProps) {
  const [educationStage, setEducationStage] = useState<EducationStage>(() => propStage ?? loadEducationStage());
  useEffect(() => { if (propStage) setEducationStage(propStage); }, [propStage]);
  useEffect(() => { const fn = (e: Event) => { const v = (e as CustomEvent<EducationStage>).detail; if (v) setEducationStage(v); }; window.addEventListener('pocket-education-stage-changed', fn); return () => window.removeEventListener('pocket-education-stage-changed', fn); }, []);
  const { isDark } = useTheme();
  const { lang, t } = useI18n();
  const today = toLocalDateIso();
  const [progress, setProgress] = useState<BibleThreadProgress>(loadBibleProgress);
  const totalTarget = getCanonTotalVerses(progress);
  const activePos = progress.mode === 'sequential' ? progress.currentVerse : getDayOfYear(today);
  const dailyVerse =
    progress.mode === 'sequential'
      ? getVerseForArcPosition(activePos, totalTarget, lang)
      : getDailyVerse(today, lang);
  const recentThread = getRecentDailyVerses(6, today, lang);

  const [tab, setTab] = useState<'thread' | 'lookup' | 'torah' | 'wwjd' | 'liturgy' | 'solar'>('thread');
  const [returnTab, setReturnTab] = useState<'torah' | 'wwjd' | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [liturgyPrefs, setLiturgyPrefs] = useState(loadLiturgyPrefs);
  const suggestedHour = getSuggestedLiturgyHour();
  const canonBookmark = getSequentialCanonBookmark(progress, lang);
  const [refQuery, setRefQuery] = useState('');
  const [passage, setPassage] = useState<{ reference: string; text: string; translation: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customVersesInput, setCustomVersesInput] = useState(String(progress.customTotalVerses || 31102));

  function updateProgress(next: BibleThreadProgress) {
    const cap = getCanonTotalVerses(next);
    const clamped: BibleThreadProgress = {
      ...next,
      currentVerse: Math.max(1, Math.min(cap, next.currentVerse)),
      completedVerses: Math.max(0, Math.min(cap, next.completedVerses)),
    };
    setProgress(clamped);
    saveBibleProgress(clamped);
    onProgressChange?.();
    if (clamped.completedVerses >= cap && !next.completedMilestoneNotified) {
      setNotice(
        `Milestone Completed! You have completed all ${cap.toLocaleString()} verses in your tracked Bible canon!`
      );
    }
  }

  function advanceVerses(count: number) {
    const cap = getCanonTotalVerses(progress);
    const nextCompleted = Math.min(cap, progress.completedVerses + count);
    const nextVerse = Math.min(cap, progress.currentVerse + count);
    updateProgress({
      ...progress,
      completedVerses: nextCompleted,
      currentVerse: nextVerse,
      completedMilestoneNotified: progress.completedMilestoneNotified,
    });
    if (nextCompleted >= cap) {
      setNotice(
        `Bible Completed! All ${cap.toLocaleString()} verses in your tracked Bible canon are now complete!`
      );
    } else {
      setNotice(`Logged +${count} verse${count === 1 ? '' : 's'} (${nextCompleted.toLocaleString()} / ${cap.toLocaleString()}).`);
    }
  }

  function switchCanon(canon: BibleCanonId) {
    const customNum = Math.max(1, Number(customVersesInput) || 31102);
    updateProgress({
      ...progress,
      canon,
      customTotalVerses: canon === 'custom' ? customNum : progress.customTotalVerses,
    });
  }

  async function runLookup(ref: string, fromTab: 'torah' | 'wwjd' | null = null) {
    setReturnTab(fromTab);
    setTab('lookup');
    scrollRef.current?.scrollTo({ top: 0 });
    setRefQuery(ref);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await lookupBiblePassage(ref, lang);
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
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#5b6d65]';

  const pct = Math.min(100, Number(((progress.completedVerses / Math.max(1, totalTarget)) * 100).toFixed(2)));
  const isBibleComplete = progress.completedVerses >= totalTarget;

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('bibleBreadcrumb')]}
      title={t('bibleTitle')}
      subtitle={`${t('bibleSubtitlePrefix')} · ${progress.completedVerses.toLocaleString()} / ${totalTarget.toLocaleString()} (${pct}%)`}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-4xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >

        <form onSubmit={handleSubmit} className="mb-2.5 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={refQuery}
              onChange={e => setRefQuery(e.target.value)}
              placeholder={t('searchPassagePlaceholder')}
              className={`w-full rounded-full border py-2 pl-9 pr-3 text-xs outline-none ${inputCls}`}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !refQuery.trim()}
            className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? '…' : t('openBtn')}
          </button>
        </form>

        <div className="mb-2.5 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/[0.06] px-3 py-2 text-[11px] leading-relaxed">
          <span className="font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">{t('christCornerstoneLabel')} </span>
          <span>{getBibleCornerstoneText(lang)}</span>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => { setReturnTab(null); setTab('thread'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'thread' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabVerseProgress')}
            </button>
            <button
              type="button"
              onClick={() => { setReturnTab(null); setTab('lookup'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'lookup' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabPassageReader')}
            </button>
            <button
              type="button"
              data-testid="bible-tab-torah"
              onClick={() => { setReturnTab(null); setTab('torah'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'torah' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabTorah613')}
            </button>
            <button
              type="button"
              data-testid="bible-tab-wwjd"
              onClick={() => { setReturnTab(null); setTab('wwjd'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'wwjd' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabWwjd')}
            </button>
            <button
              type="button"
              data-testid="bible-tab-liturgy"
              onClick={() => { setReturnTab(null); setTab('liturgy'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'liturgy' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabLiturgy')}
            </button>
            <button
              type="button"
              data-testid="bible-tab-solar"
              onClick={() => { setReturnTab(null); setTab('solar'); }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:text-xs ${
                tab === 'solar' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              {t('tabSolarPrayers')}
            </button>
          </div>
          {tab === 'thread' && (
            <div className="flex items-center gap-1 rounded-full border border-current/15 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => updateProgress({ ...progress, mode: 'calendar' })}
                className={`rounded-full px-2.5 py-0.5 ${progress.mode === 'calendar' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
              >
                {t('calendarMode')}
              </button>
              <button
                type="button"
                onClick={() => updateProgress({ ...progress, mode: 'sequential' })}
                className={`rounded-full px-2.5 py-0.5 ${progress.mode === 'sequential' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
              >
                {t('sequentialMode')}
              </button>
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
          {isBibleComplete && (
            <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-[#8da078] bg-[#45695a] p-3.5 text-white shadow-sm">
              <Award size={20} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">Milestone Complete — Full Bible Read!</p>
                <p className="mt-0.5 text-[11px] opacity-95">
                  Praise God! You have completed all {totalTarget.toLocaleString()} verses in your tracked Bible canon.
                </p>
              </div>
            </div>
          )}

          {notice && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#45695a]/15 px-3 py-2 font-semibold text-[#2e5a47] dark:text-[#9ad4b5]">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')}><X size={13} /></button>
            </div>
          )}
          {error && <p className="rounded-xl bg-[#fbede7] px-3 py-2 text-[#874c3e]">{error}</p>}

          {tab === 'thread' ? (
            <>
              {/* Full-Bible Canon Progress Tracker */}
              <div className="rounded-2xl border border-current/15 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                      {t('canonProgressLabel')} ({progress.completedVerses.toLocaleString()} / {totalTarget.toLocaleString()})
                    </p>
                    <p className="text-[11px] font-medium">
                      {t('canon66Label')}
                    </p>
                  </div>
                  <select
                    aria-label="Bible canon"
                    value={progress.canon}
                    onChange={e => switchCanon(e.target.value as BibleCanonId)}
                    className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold outline-none ${inputCls}`}
                  >
                    <option value="protestant">{BIBLE_CANONS.protestant.label}</option>
                    <option value="catholic">{BIBLE_CANONS.catholic.label}</option>
                    <option value="orthodox">{BIBLE_CANONS.orthodox.label}</option>
                    <option value="custom">Custom Canon Verse Count</option>
                  </select>
                </div>

                {progress.canon === 'custom' && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={customVersesInput}
                      onChange={e => setCustomVersesInput(e.target.value)}
                      className={`w-32 rounded-lg border px-2.5 py-1 text-xs outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateProgress({
                          ...progress,
                          canon: 'custom',
                          customTotalVerses: Math.max(1, Number(customVersesInput) || 31102),
                        })
                      }
                      className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Set Verse Total
                    </button>
                  </div>
                )}

                <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-current/10">
                  <div
                    className="h-full rounded-full bg-[#45695a] transition-all"
                    style={{ width: `${Math.max(progress.completedVerses > 0 ? 2 : 0, pct)}%` }}
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => advanceVerses(1)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    <Check size={12} /> {t('plus1Verse')}
                  </button>
                  <button
                    type="button"
                    onClick={() => advanceVerses(10)}
                    className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    {t('plus10Verses')}
                  </button>
                  <button
                    type="button"
                    onClick={() => advanceVerses(25)}
                    className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    {t('plus25Chapter')}
                  </button>
                  {progress.completedVerses > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateProgress({
                          ...progress,
                          completedVerses: 0,
                          currentVerse: 1,
                          completedMilestoneNotified: false,
                        })
                      }
                      className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] opacity-75"
                    >
                      {t('resetBtn')}
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
                    {dailyVerse.arcStep} · {dailyVerse.theme}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        speakUtterance({
                          text: `${dailyVerse.reference}. ${dailyVerse.text}`,
                          lang, rate: 1, preferMale: true, source: 'bible',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                    >
                      <Volume2 size={11} /> {t('listen')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        speakUtterance({
                          text: `${dailyVerse.reference}. ${dailyVerse.text}`,
                          lang,
                          rate: 0.7,
                          preferMale: true,
                          source: 'bible',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                    >
                      0.7x
                    </button>
                  </div>
                </div>
                <p className={`mt-0.5 text-[11px] font-medium ${subText}`}>{dailyVerse.bookLocation}</p>
                <p className={`mt-0.5 text-[10px] font-semibold opacity-75`}>{canonBookmark.label}</p>
                <p className="mt-1.5 font-display text-base leading-relaxed">&ldquo;{dailyVerse.text}&rdquo;</p>
                <p className="mt-1 text-xs font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">— {dailyVerse.reference}</p>
                <p className={`mt-1.5 ${subText}`}>{dailyVerse.reflection}</p>
                <p className="mt-1.5 rounded-xl bg-black/[0.04] px-2.5 py-1.5 text-[11px] font-medium">
                  {dailyVerse.arcConnection}
                </p>

                <div className={`mt-2.5 rounded-xl border p-2.5 ${isDark ? 'border-white/15 bg-[#14201a] text-[#e6e4d8]' : 'border-[#45695a]/25 bg-white/80 text-[#263e37]'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-[#9ad4b5]' : 'text-[#2f5d4b]'}`}>
                      {t('prayerOfTheDayDirect')}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        speakUtterance({
                          text: dailyVerse.prayerOfTheDay,
                          lang, rate: 1, preferMale: true, source: 'bible',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      <Volume2 size={10} /> {t('listen')}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed">{dailyVerse.prayerOfTheDay}</p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToNotes(
                        `Scripture (${dailyVerse.arcStep}): ${dailyVerse.reference}`,
                        `"${dailyVerse.text}"\n— ${dailyVerse.reference}\n\nReflection: ${dailyVerse.reflection}\nArc: ${dailyVerse.arcConnection}\n\nPrayer of the Day:\n${dailyVerse.prayerOfTheDay}`
                      );
                      setNotice(`Saved ${dailyVerse.reference} to Notes.`);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    <Plus size={12} /> {t('saveToNotes')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void runLookup(dailyVerse.reference)}
                    className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    {t('readContextBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const card = createFlashcard({
                        deck: 'Scripture Daily',
                        front: `${dailyVerse.reference} (${dailyVerse.theme})`,
                        back: `"${dailyVerse.text}"\n\n${dailyVerse.reflection}`,
                      });
                      saveFlashcards([card, ...loadFlashcards()]);
                      setNotice(`${t('toFlashcardBtn')}: ${dailyVerse.reference}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    <Layers size={11} /> {t('toFlashcardBtn')}
                  </button>
                  {onReflectInNotes && (
                    <button
                      type="button"
                      onClick={() => onReflectInNotes(`Scripture: ${dailyVerse.reference}`, `"${dailyVerse.text}"\n— ${dailyVerse.reference}\n\nMy reflection:\n`, ['bible', 'religion'])}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                    >
                      <NotebookPen size={11} /> {t('reflectInNotesBtn')}
                    </button>
                  )}
                </div>

                {progress.mode === 'sequential' && (
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                    <button
                      type="button"
                      disabled={progress.currentVerse <= 1}
                      onClick={() =>
                        updateProgress({ ...progress, mode: 'sequential', currentVerse: progress.currentVerse - 1 })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft size={13} /> {t('prevVerse')}
                    </button>
                    <span className="text-[11px] font-bold">
                      Verse {progress.currentVerse.toLocaleString()} / {totalTarget.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      disabled={progress.currentVerse >= totalTarget}
                      onClick={() => advanceVerses(1)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                    >
                      {t('nextVerse')} <ChevronRight size={13} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <p className={`mb-2 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  {t('connectedThreadTitle')}
                </p>
                <div className="space-y-2">
                  {recentThread.slice(1).map(item => (
                    <div key={`${item.date}-${item.verse.verseNumber}`} className="rounded-2xl border border-current/15 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#2f5d4b] dark:text-[#9ad4b5]">
                          Verse {item.verse.verseNumber.toLocaleString()}: {item.verse.reference} ({item.verse.theme})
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
          ) : tab === 'torah' ? (
            <Torah613Tab
              educationStage={educationStage}
              onOpenReference={ref => void runLookup(ref, 'torah')}
              onSaveToNotes={(title, body) => onSaveToNotes(title, body)}
              onReflectInNotes={onReflectInNotes}
              onNotice={setNotice}
            />
          ) : tab === 'wwjd' ? (
            <WwjdTab
              educationStage={educationStage}
              onOpenReference={ref => void runLookup(ref, 'wwjd')}
              onSaveToNotes={(title, body) => onSaveToNotes(title, body)}
              onReflectInNotes={onReflectInNotes}
              onNotice={setNotice}
            />
          ) : tab === 'liturgy' ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
                  {t('liturgyTitle')} ({t('directToGodBadge')})
                </p>
                <p className={`mt-0.5 text-[11px] ${subText}`}>
                  {t('liturgySubtitle')}
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {LITURGY_OF_THE_HOURS.map(rawHour => {
                    const hour = getLocalizedLiturgyHour(rawHour, lang);
                    const isCurrent = hour.id === suggestedHour.id;
                    const isPreferred = hour.id === liturgyPrefs.preferredHourId;
                    const fullSpoken = `${hour.name}. ${hour.openingVersicle} ${hour.appointedPsalmRef}: ${hour.appointedPsalmExcerpt} ${hour.shortReadingRef}: ${hour.shortReadingText} ${hour.prayerText}`;
                    return (
                      <div
                        key={hour.id}
                        className={`rounded-xl border p-3 ${
                          isCurrent ? 'border-[#45695a] bg-white/75 dark:bg-black/25' : 'border-current/15'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-bold">{hour.name}</span>
                          {isCurrent && (
                            <span className="rounded-full bg-[#45695a] px-2 py-0.5 text-[9px] font-bold uppercase text-white">
                              {t('currentHourBadge')}
                            </span>
                          )}
                        </div>
                        <p className={`text-[10px] font-semibold ${subText}`}>
                          {hour.canonicalTime} · {hour.subtitle}
                        </p>
                        <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed">
                          <p>
                            <strong className="opacity-80">{t('openingVersicleLabel')}</strong> {hour.openingVersicle}
                          </p>
                          <p>
                            <strong className="opacity-80">{t('appointedPsalmLabel')} ({hour.appointedPsalmRef}):</strong>{' '}
                            <em>&ldquo;{hour.appointedPsalmExcerpt}&rdquo;</em>
                          </p>
                          <p>
                            <strong className="opacity-80">{t('shortReadingLabel')} ({hour.shortReadingRef}):</strong>{' '}
                            {hour.shortReadingText}
                          </p>
                          <p className="rounded-lg bg-black/[0.03] p-2 dark:bg-white/[0.04]">
                            <strong className="opacity-85">{t('collectLabel')}</strong> {hour.prayerText}
                          </p>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              speakUtterance({
                                text: fullSpoken,
                                lang, rate: 1, preferMale: true, source: 'bible',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                          >
                            <Volume2 size={10} /> {t('listen')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSaveToNotes(
                                `Liturgy: ${hour.name}`,
                                `${hour.canonicalTime}\nOpening: ${hour.openingVersicle}\nPsalm (${hour.appointedPsalmRef}): ${hour.appointedPsalmExcerpt}\nReading (${hour.shortReadingRef}): ${hour.shortReadingText}\n\nCollect: ${hour.prayerText}`
                              );
                              setNotice(`Saved ${hour.name} to Notes.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                          >
                            <Plus size={10} /> Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...liturgyPrefs, preferredHourId: hour.id };
                              setLiturgyPrefs(next);
                              saveLiturgyPrefs(next);
                            }}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              isPreferred ? 'border-[#45695a] text-[#45695a]' : 'border-current/20 opacity-75'
                            }`}
                          >
                            {isPreferred ? t('preferredCheck') : t('pinHour')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const timeById: Record<string, string> = {
                                lauds: '06:00',
                                midday: '12:00',
                                vespers: '18:00',
                                compline: '21:00',
                              };
                              downloadIcsCalendarEvent(
                                {
                                  title: `Liturgy: ${hour.name}`,
                                  description: `${hour.scriptureAnchor} — ${hour.prayerText}`,
                                  timeHHMM: timeById[hour.id] || '07:00',
                                  durationMinutes: 15,
                                  alarmMinutesBefore: 5,
                                  repeatDaily: true,
                                },
                                `liturgy-${hour.id}.ics`
                              );
                              setNotice(`Downloaded ${hour.name} (.ics) daily alarm for your Phone Calendar.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                          >
                            <CalendarPlus size={10} /> .ics Alarm
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Direct-to-God Prayers (Spiritual Defense, Courage &amp; Wisdom)
                </p>
                {DIRECT_TO_GOD_PRAYERS.map(prayer => (
                  <div key={prayer.id} className="rounded-2xl border border-current/15 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold">{prayer.title}</p>
                        <p className={`text-[10px] font-semibold ${subText}`}>{prayer.scriptureAnchor}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakUtterance({
                              text: prayer.prayerText,
                              lang, rate: 1, preferMale: true, source: 'bible',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                        >
                          <Volume2 size={10} /> {t('listen')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSaveToNotes(prayer.title, `${prayer.scriptureAnchor}\n\n${prayer.prayerText}`);
                            setNotice(`Saved "${prayer.title}" to Notes.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                        >
                          <Plus size={10} /> Save
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed">{prayer.prayerText}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : tab === 'solar' ? (
            <div className="space-y-3.5">
              <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
                      {t('solarTitle')}
                    </p>
                    <p className={`mt-0.5 text-[11px] ${subText}`}>
                      {t('solarSubtitle')}
                    </p>
                    {prayerLocLabel && (
                      <p className="mt-1 text-[11px] font-semibold text-[#36594d] dark:text-[#b7d6c6]">
                        {t('solarLocationLabel')} {prayerLocLabel}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {onSyncPrayerGps && (
                      <button
                        type="button"
                        disabled={locBusy}
                        onClick={onSyncPrayerGps}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 bg-white/60 px-3 py-1 text-[11px] font-semibold hover:bg-white dark:bg-black/25 disabled:opacity-50"
                      >
                        <LocateFixed size={11} /> {locBusy ? t('syncingEllipsis') : t('syncGpsTimes')}
                      </button>
                    )}
                    {onEnablePrayers && (
                      <button
                        type="button"
                        onClick={() => {
                          onEnablePrayers();
                          setNotice('Enabled all 5 daily solar prayer reminders (synced with Schedule Reminders).');
                        }}
                        className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        {t('enableAll5Prayers')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {PRAYER_TEMPLATES.map(rawTpl => {
                  const tpl = getLocalizedSolarTemplate(rawTpl, lang);
                  const activeRem = reminders.find(r => r.id === `prayer-${tpl.key}`);
                  const displayTime = activeRem?.prayerMeta?.prayerTime || tpl.defaultTime;
                  const isEnabled = Boolean(activeRem?.enabled);
                  return (
                    <div key={tpl.key} className="rounded-2xl border border-current/15 p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-base font-semibold">
                              {tpl.name} — {tpl.translation}
                            </p>
                            <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 font-mono text-[11px] font-bold text-[#36594d] dark:text-[#b7d6c6]">
                              {displayTime}
                            </span>
                          </div>
                          <p className={`mt-0.5 text-[11px] ${subText}`}>{tpl.windowMeaning}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (activeRem && onToggleReminder) {
                                onToggleReminder(activeRem.id);
                              } else if (onEnablePrayers) {
                                onEnablePrayers();
                              }
                            }}
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                              isEnabled
                                ? 'bg-[#45695a] text-white'
                                : 'border border-current/20 opacity-80 hover:opacity-100'
                            }`}
                          >
                            {isEnabled ? t('alarmOn') : activeRem ? t('paused') : t('enable')}
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 space-y-1.5 text-[11px] leading-relaxed">
                        <p>
                          <strong className="opacity-80">{t('stillnessFocusLabel')}</strong> {tpl.preparationFocus}
                        </p>
                        <p>
                          <strong className="opacity-80">{t('scriptureReflectionLabel')}</strong> <em>{tpl.scriptureReflection}</em>
                        </p>
                        <p className="rounded-lg bg-black/[0.03] p-2 dark:bg-white/[0.04]">
                          <strong className="opacity-85">{t('directToGodDevotionLabel')}</strong> {tpl.christPrayer}
                        </p>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakUtterance({
                              text: `${tpl.name}, ${tpl.translation}. ${tpl.scriptureReflection}. ${tpl.christPrayer}`,
                              lang, rate: 1, preferMale: true, source: 'bible',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                        >
                          <Volume2 size={10} /> {t('listen')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSaveToNotes(
                              `Solar Prayer: ${tpl.name} (${tpl.translation})`,
                              `Window (${displayTime}): ${tpl.windowMeaning}\nStillness: ${tpl.preparationFocus}\nScripture: ${tpl.scriptureReflection}\n\nPrayer: ${tpl.christPrayer}`
                            );
                            setNotice(`Saved ${tpl.name} prayer to Notes.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                        >
                          <Plus size={10} /> Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {returnTab && (
                <button
                  type="button"
                  onClick={() => {
                    const dest = returnTab;
                    setReturnTab(null);
                    setTab(dest);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1 text-[11px] font-semibold text-[#36594d] dark:text-[#b7d6c6]"
                >
                  &larr; {returnTab === 'torah' ? t('backToTorah') : t('backToWwjd')}
                </button>
              )}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PASSAGES.map(ref => (
                  <button
                    key={ref}
                    type="button"
                    onClick={() => void runLookup(ref)}
                    className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
                  >
                    {localizeReference(ref, lang)}
                  </button>
                ))}
              </div>
              {busy ? (
                <p className={`py-8 text-center ${subText}`}>{t('loadingPassage')}</p>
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
                        onClick={() =>
                          speakUtterance({
                            text: `${passage.reference}. ${passage.text}`,
                            lang: lang === 'es' ? 'es' : lang === 'fr' ? 'fr' : 'en',
                            rate: 1,
                            preferMale: true,
                            source: 'bible',
                          })
                        }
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
                    <Plus size={13} /> {t('savePassageNotes')}
                  </button>
                </div>
              ) : (
                <p className={`py-8 text-center ${subText}`}>{t('pickQuickPassage')}</p>
              )}
            </div>
          )}
        </div>
    </SpatialRoomShell>
  );
}
