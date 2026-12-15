import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { BookOpen, ChevronDown, Download, ExternalLink, GraduationCap, Layers, NotebookPen, Plus, Sparkles } from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { PipelineRaceSimulator } from './multimodal/PipelineRaceSimulator';
import { HowAiThinksLab } from './multimodal/HowAiThinksLab';
import { HardwareFieldGuide } from './multimodal/HardwareFieldGuide';
import { FrontierLimitationsLab } from './multimodal/FrontierLimitationsLab';
import { SabbathRestCurtain } from './SabbathRestCurtain';
import { evaluateSabbathState, type SabbathState } from '../lib/sabbath';
import type { Book } from '../lib/library-db';
import {
  EDUCATION_STAGES,
  exportDownloadFile,
  getEducationStageMeta,
  loadEducationStage,
  saveEducationStage,
  type EducationStage,
  type PdaNote,
} from '../lib/pda-db';
import { buildLearningHubOfflineHtml } from '../lib/offline-html-export';
import {
  assignBookToSubject,
  getSubjectForStage,
  getSubjectsForStage,
  loadSubjectBookMap,
  noteMatchesSubject,
  type SubjectId,
} from '../lib/learning-hub';
import { getOfflineSubjectPrimer, type OfflineSubjectPrimer } from '../lib/offline-packs';
import { parseTextWithCitations } from '../lib/source-notebook';
import { useI18n } from '../lib/i18n';
import { loadPdaStore, savePdaStore, toLocalDateIso } from '../lib/pda-db';
import { useTheme } from '../lib/theme';
import { PhotoScanSheet } from './PhotoScanSheet';
import { setActiveDeskSnapshot } from '../lib/wednesday';
import { loadFlashcards, saveFlashcards } from '../lib/academic-db';
import { buildOfflineFlashcardCandidates, extractKeyTermsNlp, materializeSelectedFlashcards } from '../lib/wednesday-offline-nlp';
import type { SharePayload } from './ShareSheetModal';
import SourceNotebookPanel from './SourceNotebookPanel';
import KidGamesHub from './KidGamesHub';
import LearningHubArtsStudio from './LearningHubArtsStudio';

interface LearningHubModalProps {
  initialSubject?: SubjectId;
  educationStage?: EducationStage;
  initialView?: 'guide' | 'notebook';
  books: Book[];
  notes: PdaNote[];
  onClose: () => void;
  onSaveToNotes: (title: string, body: string, tags: string[]) => void;
  onAskWednesday: (prompt: string) => void;
  onShare?: (payload: SharePayload) => void;
  onOpenAcademicStudio?: () => void;
  onOpenBible?: () => void;
  onOpenStillness?: () => void;
  onOpenNotes?: () => void;
}

export default function LearningHubModal({
  initialSubject,
  educationStage: propEducationStage,
  initialView = 'guide',
  books,
  notes,
  onClose,
  onSaveToNotes,
  onAskWednesday,
  onShare,
  onOpenAcademicStudio,
  onOpenBible,
  onOpenStillness,
  onOpenNotes,
}: LearningHubModalProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [showHubPhotoScan, setShowHubPhotoScan] = useState(false);
  const [, setLocation] = useLocation();
  const [activeId, setActiveId] = useState<SubjectId>(initialSubject || 'math');
  const [educationStage, setEducationStage] = useState<EducationStage>(
    () => propEducationStage ?? loadEducationStage()
  );
  const [centerView, setCenterView] = useState<'guide' | 'notebook' | 'games' | 'practice'>(initialView);
  const [bookMap, setBookMap] = useState<Record<string, SubjectId>>(loadSubjectBookMap);
  const [drillNote, setDrillNote] = useState('');
  const [primer, setPrimer] = useState<OfflineSubjectPrimer | null>(null);
  const [peekOpen, setPeekOpen] = useState(false);
  const [peekStage, setPeekStage] = useState<EducationStage>('high_school');
  const [sabbathState, setSabbathState] = useState<SabbathState>(() => evaluateSabbathState());
  const [flashcardNotice, setFlashcardNotice] = useState('');

  useEffect(() => {
    const refresh = () => setSabbathState(evaluateSabbathState());
    window.addEventListener('pocket-sabbath-changed', refresh);
    window.addEventListener('pocket-quiet-focus-changed', refresh);
    return () => {
      window.removeEventListener('pocket-sabbath-changed', refresh);
      window.removeEventListener('pocket-quiet-focus-changed', refresh);
    };
  }, []);

  useEffect(() => {
    if (propEducationStage) setEducationStage(propEducationStage);
  }, [propEducationStage]);

  useEffect(() => {
    const fn = (e: Event) => {
      const v = (e as CustomEvent<EducationStage>).detail;
      if (v) setEducationStage(v);
    };
    window.addEventListener('pocket-education-stage-changed', fn);
    return () => window.removeEventListener('pocket-education-stage-changed', fn);
  }, []);

  const stageMeta = getEducationStageMeta(educationStage);
  const stageSubjects = getSubjectsForStage(educationStage);
  const active = stageSubjects.find(s => s.id === activeId) ?? stageSubjects[0];

  useEffect(() => {
    let cancelled = false;
    if (active.useCollegePrimer) {
      void getOfflineSubjectPrimer(activeId).then(p => {
        if (!cancelled) setPrimer(p);
      });
    } else {
      setPrimer(null);
    }
    setFlashcardNotice('');
    setActiveDeskSnapshot({ activeSubject: { id: active.id, title: active.title } });
    return () => {
      cancelled = true;
    };
  }, [activeId, active.title, active.useCollegePrimer]);

  const otherStages = EDUCATION_STAGES.filter(s => s.id !== educationStage);
  const effectivePeekStage = otherStages.some(s => s.id === peekStage) ? peekStage : otherStages[0].id;
  const peekSubject = getSubjectForStage(active.id, effectivePeekStage);

  const handleSelectStage = (next: EducationStage) => {
    setEducationStage(next);
    saveEducationStage(next);
  };

  const assignedBooks = books.filter(
    b =>
      bookMap[b.id] === active.id ||
      b.genre.toLowerCase().includes(active.tagSlug) ||
      b.tags.some(t => t.toLowerCase().includes(active.tagSlug))
  );
  const subjectNotes = notes.filter(n => noteMatchesSubject(n, active.id, active.tagSlug));
  const subjectKeyTerms = extractKeyTermsNlp(
    subjectNotes.map(n => `${n.title}. ${n.body}`).join('\n'),
    6
  );
  const subjectCitations = Array.from(
    new Map(
      subjectNotes
        .flatMap(n => parseTextWithCitations(n.body || ''))
        .filter(seg => seg.type === 'citation' && seg.page && seg.bookTitle)
        .map(seg => {
          const target =
            books.find(b => b.title.toLowerCase() === (seg.bookTitle || '').toLowerCase()) ||
            books.find(
              b =>
                b.title.toLowerCase().includes((seg.bookTitle || '').toLowerCase()) ||
                (seg.bookTitle || '').toLowerCase().includes(b.title.toLowerCase())
            );
          return [seg.raw, { raw: seg.raw, bookId: target?.id, page: seg.page! }] as const;
        })
    ).values()
  );

  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  const oerHeading =
    educationStage === 'kids' || educationStage === 'elem_lower' || educationStage === 'elementary' || educationStage === 'middle_school'
      ? `Free Kid-Safe Learning Platforms (${stageMeta.shortLabel})`
      : educationStage === 'high_school'
        ? 'Free High School Learning Platforms (Khan Academy, OpenStax, CK-12, CommonLit)'
        : 'Open-Access Repositories (OpenStax, LibreTexts, MIT OCW, Scholarly Archives)';

  return (
    <SpatialRoomShell
      breadcrumbs={['Home', 'Learning Hub', active.shortTitle]}
      title={t('learningHubHeader')}
      subtitle={`${stageMeta.label} • Tailored topics, free learning links & Wednesday study drills`}
      onBack={onClose}
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHubPhotoScan(true)}
            className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <Sparkles size={12} /> {t('scanPhoto')}
          </button>
          {onOpenAcademicStudio && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAcademicStudio();
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Sparkles size={12} /> Academic Studio
            </button>
          )}
        </div>
      }
      contentClassName="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >
      {sabbathState.sabbathActive ? (
        <SabbathRestCurtain
          toolName="Learning Hub"
          sabbathState={sabbathState}
          onOpenBible={onOpenBible}
          onOpenStillness={onOpenStillness}
          onOpenNotes={onOpenNotes}
          onCloseRoom={onClose}
          onOverrideApplied={() => setSabbathState(evaluateSabbathState())}
        />
      ) : (
      <>
      {/* Inline One-Tap Grade Bubble Selector */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-current/12 bg-black/[0.025] px-3 py-2 dark:bg-white/[0.03]">
        <span className={`inline-flex items-center gap-1 pr-1 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
          <GraduationCap size={13} className="text-[#45695a]" /> Grade Level:
        </span>
        {EDUCATION_STAGES.map(st => {
          const isActive = st.id === educationStage;
          return (
            <button
              key={st.id}
              type="button"
              data-testid={`hub-stage-${st.id}`}
              onClick={() => handleSelectStage(st.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                isActive
                  ? 'bg-[#45695a] text-white shadow-sm'
                  : 'border border-current/15 opacity-80 hover:opacity-100'
              }`}
            >
              {st.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Subject Tabs + Guide / Source Notebook Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {stageSubjects.map(center => (
            <button
              key={center.id}
              type="button"
              onClick={() => setActiveId(center.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                activeId === center.id ? 'text-white shadow-sm' : 'border border-current/20 opacity-80'
              }`}
              style={activeId === center.id ? { backgroundColor: center.color } : undefined}
            >
              {center.shortTitle}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-full border border-current/15 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setCenterView('guide')}
            className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'guide' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
          >
            {t('guideAndOer')}
          </button>
          <button
            type="button"
            data-testid="button-hub-source-notebook"
            onClick={() => setCenterView('notebook')}
            className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'notebook' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
          >
            {t('sourceNotebookLabel')}
          </button>
          {(activeId === 'music' || activeId === 'art') && (
            <button
              type="button"
              data-testid="button-hub-arts-studio"
              onClick={() => setCenterView('practice')}
              className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'practice' ? 'bg-[#9a5b25] text-white' : 'opacity-75'}`}
            >
              {activeId === 'music' ? 'Vocal & Piano' : 'Art Studio'}
            </button>
          )}
          <button
            type="button"
            data-testid="button-hub-games"
            onClick={() => setCenterView('games')}
            className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'games' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
          >
            Games
          </button>
        </div>
      </div>

      {centerView === 'practice' && (activeId === 'music' || activeId === 'art') ? (
        <div className="flex-1 overflow-y-auto pr-0.5">
          <LearningHubArtsStudio
            mode={activeId}
            educationStage={educationStage}
            isDark={isDark}
            onSaveToNotes={onSaveToNotes}
          />
        </div>
      ) : centerView === 'games' ? (
        <div className="flex-1 overflow-y-auto pr-0.5">
          <KidGamesHub educationStage={educationStage} isDark={isDark} />
        </div>
      ) : centerView === 'notebook' ? (
        <div className="flex-1 overflow-y-auto pr-0.5">
          <SourceNotebookPanel
            key={active.id}
            books={books}
            defaultSelectedBookIds={assignedBooks.map(b => b.id)}
            notes={subjectNotes.length ? subjectNotes : notes.slice(0, 12)}
            titleHint={`${active.shortTitle} — Source Notebook`}
            isDark={isDark}
            onJumpToBookPage={(bookId, p) => {
              try {
                sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: bookId, page: p }));
              } catch {}
              onClose();
              setLocation(`/read/${bookId}`);
            }}
            onShare={payload => {
              if (onShare) onShare(payload);
            }}
            onSaveToNotes={(title, body) => onSaveToNotes(title, body, [active.tagSlug, 'source-notebook'])}
          />
        </div>
      ) : (
        <div className="flex-1 space-y-4 overflow-y-auto pr-0.5 text-xs">
          {/* Active Subject Hero Banner */}
          <div className="rounded-2xl border p-4" style={{ borderColor: `${active.color}55`, backgroundColor: `${active.color}12` }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl" style={{ color: isDark ? '#e6e4d8' : active.color }}>
                {active.title}
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#36594d] dark:text-[#b7d6c6]">
                  {stageMeta.label}
                </span>
                <button
                  type="button"
                  data-testid="button-export-offline-html-packet"
                  onClick={() => {
                    const html = buildLearningHubOfflineHtml({
                      subject: active,
                      stageMeta,
                      notes: subjectNotes,
                    });
                    exportDownloadFile(`pocket-pda-${active.id}-${educationStage}-packet.html`, 'text/html;charset=utf-8', html);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white shadow-sm"
                >
                  <Download size={11} /> Export Offline .HTML Packet
                </button>
              </div>
            </div>
            <p className={`mt-0.5 text-xs ${subText}`}>{active.tagline}</p>
            <p className="mt-2 leading-relaxed">{active.starterGuide}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {active.topics.map(topic => (
                <span key={topic} className="rounded-full border border-current/15 bg-black/[0.04] px-2.5 py-0.5 text-[10px] font-semibold">
                  {topic}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {/* Stage-Matched Open-Access Resources */}
            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                {oerHeading}
              </p>
              <div className="space-y-2">
                {active.resources.map(res => (
                  <a
                    key={res.url + res.title}
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 rounded-xl border border-current/12 p-2.5 no-underline text-inherit hover:bg-black/5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {res.title}{' '}
                        <span className="ml-1 rounded-full bg-[#45695a]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#45695a]">
                          {res.provider}
                        </span>
                      </p>
                      <p className={`mt-0.5 text-[11px] ${subText}`}>{res.summary}</p>
                    </div>
                    <ExternalLink size={13} className="mt-0.5 shrink-0 opacity-60" />
                  </a>
                ))}
              </div>
            </div>

            {/* Grade-Locked Wednesday Study Drills & Quick Note */}
            <div className="space-y-3 rounded-2xl border border-current/15 p-3.5">
              <div>
                <p className={`mb-2 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Wednesday Study Drills ({stageMeta.shortLabel})
                </p>
                <div className="space-y-1.5">
                  {active.prompts.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        onAskWednesday(`[${active.title} · ${stageMeta.label}] ${p}`);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-current/15 px-3 py-2 text-left text-xs font-medium hover:bg-black/5"
                    >
                      <span>{p}</span>
                      <Sparkles size={13} className="shrink-0 text-[#45695a]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-current/10 pt-2.5">
                <p className={`mb-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Quick Subject Note ({active.shortTitle})
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={drillNote}
                    onChange={e => setDrillNote(e.target.value)}
                    placeholder={`Write a ${active.shortTitle} takeaway or note…`}
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={!drillNote.trim()}
                    onClick={() => {
                      onSaveToNotes(`${active.shortTitle}: ${drillNote.trim().slice(0, 36)}`, drillNote.trim(), [active.tagSlug, 'learning']);
                      setDrillNote('');
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-45"
                  >
                    <Plus size={13} /> Save
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Stage-Matched Offline Reference Cards (K-12) OR Built-In College/Seminary Primer */}
          {!active.useCollegePrimer && active.offlineCards.length > 0 && (
            <div className="space-y-2.5 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/[0.05] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#36594d] dark:text-[#b7d6c6]">
                  Offline Study Cards · {stageMeta.label}
                </p>
                <span className={`text-[10px] ${subText}`}>
                  {active.offlineCards.length} plain-English essentials · 100% offline
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {active.offlineCards.map(c => (
                  <div key={c.term} className="rounded-xl border border-current/12 bg-white/60 p-2.5 dark:bg-black/20">
                    <p className="font-semibold">{c.term}</p>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${subText}`}>{c.summary}</p>
                    <p className="mt-1 text-[10px] italic opacity-75">Example: {c.example}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {active.useCollegePrimer && primer && (
            <div className="space-y-3 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/[0.05] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#36594d] dark:text-[#b7d6c6]">
                  Offline Subject Primer · Built-In {stageMeta.shortLabel} Reference
                </p>
                <span className={`text-[10px] ${subText}`}>
                  {primer.foundationalConcepts.length} concepts · {primer.keyThinkers.length} thinkers · 100% offline
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {primer.foundationalConcepts.map(c => (
                  <div key={c.term} className="rounded-xl border border-current/12 bg-white/60 p-2.5 dark:bg-black/20">
                    <p className="font-semibold">{c.term}</p>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${subText}`}>{c.summary}</p>
                    <p className="mt-1 text-[10px] italic opacity-75">Ex: {c.example}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-current/12 bg-white/50 p-2.5 dark:bg-black/15">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-75">Key Thinkers &amp; Timeline</p>
                  <div className="space-y-1.5">
                    {primer.keyThinkers.map(k => (
                      <p key={k.name} className="text-[11px]">
                        <strong>{k.name}</strong> ({k.era}): {k.contribution}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-current/12 bg-white/50 p-2.5 dark:bg-black/15">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-75">
                    Frameworks, Fallacies &amp; Ethical Lenses
                  </p>
                  <div className="space-y-1.5">
                    {primer.primaryFrameworks.map(f => (
                      <p key={f.title} className="text-[11px]">
                        <strong>{f.title}:</strong> {f.steps.join(' -> ')}
                      </p>
                    ))}
                    {primer.logicalFallaciesAndLenses.map(l => (
                      <p key={l.name} className="text-[11px]">
                        <strong>{l.name}:</strong> {l.description} <em>({l.checkQuestion})</em>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Assigned Books & Subject Notes */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Books in {active.shortTitle} ({assignedBooks.length})
                </p>
                {books.length > 0 && (
                  <select
                    value=""
                    onChange={e => {
                      if (!e.target.value) return;
                      setBookMap(assignBookToSubject(e.target.value, active.id));
                    }}
                    className={`max-w-[170px] rounded-full border px-2.5 py-1 text-[10px] font-semibold outline-none ${inputCls}`}
                  >
                    <option value="">+ Assign a book…</option>
                    {books.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {assignedBooks.length === 0 ? (
                <p className={`py-3 ${subText}`}>Assign books from your Pocket Library shelf to organize this center.</p>
              ) : (
                <div className="space-y-1.5">
                  {assignedBooks.map(b => (
                    <div key={b.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2">
                      <Link href={`/read/${b.id}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2 font-semibold no-underline text-inherit">
                        <BookOpen size={13} className="shrink-0 text-[#45695a]" />
                        <span className="truncate">{b.title}</span>
                      </Link>
                      {bookMap[b.id] === active.id && (
                        <button
                          type="button"
                          onClick={() => setBookMap(assignBookToSubject(b.id, null))}
                          className="text-[10px] opacity-60 hover:opacity-100"
                        >
                          Unassign
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Notes Tagged #{active.tagSlug} ({subjectNotes.length})
                </p>
                <button
                  type="button"
                  data-testid="button-hub-generate-flashcards"
                  disabled={subjectNotes.length === 0}
                  onClick={() => {
                    const combined = subjectNotes.map(n => `${n.title}. ${n.body || ''}`).join('\n');
                    const candidates = buildOfflineFlashcardCandidates(combined, active.shortTitle, undefined, undefined, undefined, 6);
                    const created = materializeSelectedFlashcards(candidates);
                    if (created.length === 0) {
                      setFlashcardNotice('Add a little more detail to your subject notes first.');
                      return;
                    }
                    const existing = loadFlashcards();
                    const seenFronts = new Set(existing.map(c => c.front.trim().toLowerCase()));
                    const fresh = created.filter(c => !seenFronts.has(c.front.trim().toLowerCase()));
                    if (fresh.length === 0) {
                      setFlashcardNotice(`Flashcards for these ${active.shortTitle} notes are already in Academic Studio.`);
                      return;
                    }
                    saveFlashcards([...fresh, ...existing]);
                    window.dispatchEvent(new Event('pocket-live-sync-applied'));
                    setFlashcardNotice(`Created ${fresh.length} SM-2 flashcard${fresh.length === 1 ? '' : 's'} in ${active.shortTitle}!`);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white disabled:opacity-40"
                >
                  <Layers size={11} /> 1-Tap Flashcards
                </button>
              </div>
              {flashcardNotice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#45695a]/30 bg-[#45695a]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#2f5244] dark:text-[#b7d6c6]">
                  <span>{flashcardNotice}</span>
                  {onOpenAcademicStudio && (
                    <button type="button" onClick={onOpenAcademicStudio} className="underline">
                      Open Academic Studio
                    </button>
                  )}
                </div>
              )}
              {subjectNotes.length === 0 ? (
                <p className={`py-3 ${subText}`}>Save a takeaway above or tag any PDA note with #{active.tagSlug}.</p>
              ) : (
                <div className="space-y-2">
                  {(subjectKeyTerms.length > 0 || subjectCitations.length > 0) && (
                    <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/[0.06] p-2 text-[10px]">
                      {subjectKeyTerms.length > 0 && (
                        <p className="leading-relaxed">
                          <strong>Extracted Key Terms:</strong> {subjectKeyTerms.join(' · ')}
                        </p>
                      )}
                      {subjectCitations.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <strong>PDF Citations:</strong>
                          {subjectCitations.map(c =>
                            c.bookId ? (
                              <Link
                                key={c.raw}
                                href={`/read/${c.bookId}`}
                                onClick={onClose}
                                className="rounded bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white no-underline"
                              >
                                {c.raw}
                              </Link>
                            ) : (
                              <span key={c.raw} className="rounded border border-current/20 px-1.5 py-0.5 text-[10px]">
                                {c.raw}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {subjectNotes.slice(0, 6).map(n => (
                      <div key={n.id} className="rounded-xl border border-current/10 px-3 py-2">
                        <p className="flex items-center gap-1.5 font-semibold">
                          <NotebookPen size={12} className="text-[#45695a]" /> {n.title}
                        </p>
                        {n.body && <p className={`mt-0.5 line-clamp-2 ${subText}`}>{n.body}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quiet Collapsible "Peek Other Grade Folders" Drawer */}
          <div className="rounded-2xl border border-current/15 p-3">
            <button
              type="button"
              data-testid="toggle-peek-grade-folders"
              onClick={() => setPeekOpen(v => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <div>
                <p className="text-xs font-bold">{t('peekOtherGrades')}</p>
                <p className={`text-[11px] ${subText}`}>
                  Preview another grade’s topics for {active.shortTitle} without changing your saved level
                </p>
              </div>
              <ChevronDown size={16} className={`shrink-0 transition-transform ${peekOpen ? 'rotate-180' : ''}`} />
            </button>

            {peekOpen && (
              <div className="mt-3 space-y-3 border-t border-current/10 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  {otherStages.map(st => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setPeekStage(st.id)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        effectivePeekStage === st.id
                          ? 'bg-[#45695a] text-white'
                          : 'border border-current/20 opacity-80 hover:opacity-100'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-current/12 bg-black/[0.02] p-3 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold">{peekSubject.title}</p>
                      <p className={`text-[11px] ${subText}`}>{peekSubject.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectStage(effectivePeekStage);
                        setPeekOpen(false);
                      }}
                      className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Switch to this level
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {peekSubject.topics.map(t => (
                      <span key={t} className="rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-medium">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {showHubPhotoScan && (
        <PhotoScanSheet
          title={t('scanPhoto')}
          focus="study-notes"
          onClose={() => setShowHubPhotoScan(false)}
          onApplyExtracted={extractedText => {
            if (!extractedText) return;
            const st = loadPdaStore();
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title: `Photo Scan (${activeId})`,
              body: extractedText,
              kind: 'note',
              date: toLocalDateIso(),
              pinned: false,
              tags: ['learning-hub', activeId],
              createdAt: now,
              updatedAt: now,
            };
            savePdaStore({ ...st, notes: [item, ...st.notes] });
            window.dispatchEvent(new CustomEvent('pocket-wednesday-action', { detail: { type: 'store-updated' } }));
          }}
        />
      )}
      </>
      )}
    </SpatialRoomShell>
  );
}