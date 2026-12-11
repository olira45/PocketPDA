import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  CalendarPlus,
  Check,
  Copy,
  Download,
  FileArchive,
  GraduationCap,
  HelpCircle,
  Layers,
  Mic,
  Plus,
  Quote,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  Wind,
} from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import AcademicStudioHelpDrawer from './AcademicStudioHelpDrawer';
import { ExportBridgeButton } from './ExportBridgeButton';
import type { SharePayload } from './ShareSheetModal';
import { buildStudyPlanExportPayload } from '../lib/export-bridge';
import { toLocalDateIso } from '../lib/pda-db';
import { SabbathRestCurtain } from './SabbathRestCurtain';
import { evaluateSabbathState, shiftDateOffSunday, type SabbathState } from '../lib/sabbath';
import { HorizonRoutePicker } from './HorizonRoutePicker';
import { localDateIsoFromDate, routeHorizonDirect, type HorizonRouteRequest } from '../lib/schedule-unified';
import type { Book } from '../lib/library-db';
import {
  buildClassPackZip,
  calculateReadingPace,
  createFlashcard,
  exportFlashcardsCsv,
  formatCitation,
  importFlashcardsCsv,
  inspectClassPackZip,
  loadExamGoals,
  loadFlashcards,
  generateMondaySaturdayStudyPlan,
  parseSyllabusText,
  parseSyllabusWithGemini,
  reviewFlashcard,
  saveExamGoals,
  saveFlashcards,
  syllabusItemsToStoreRecords,
  type CitationStyle,
  type ExamGoal,
  type Flashcard,
  type SyllabusExtractedItem,
} from '../lib/academic-db';
import { downloadIcsCalendarEvent, importCalendarFromText } from '../lib/importers';
import type { SheetData, SlideItem } from '../lib/office-suite';
import { shouldIgnoreKeyboardShortcut } from '../lib/keyboard-hub';
import { exportForgeDocument } from '../lib/document-forge';
import { buildFlashcardsOfflineHtml } from '../lib/offline-html-export';
import { exportBinaryFile, exportDownloadFile, getEducationStageMeta, loadEducationStage, loadGeminiApiKey, type EducationStage, type PdaEvent, type PdaTask } from '../lib/pda-db';
import { parseTextWithCitations } from '../lib/source-notebook';
import { dispatchWednesdayAction } from '../lib/wednesday';
import { extractPdfTextFromFile } from '../lib/pdf-tools';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { speakUtterance, startListening, stopListening, stopSpeaking } from '../lib/voice-service';

export type AcademicTab = 'flashcards' | 'syllabus' | 'exams' | 'citations';

interface AcademicStudioModalProps {
  initialTab?: AcademicTab;
  educationStage?: EducationStage;
  books: Book[];
  events: PdaEvent[];
  onImportEventsAndTasks: (events: PdaEvent[], tasks: PdaTask[]) => void;
  onRouteHorizon?: (req: HorizonRouteRequest) => void;
  onSaveGuideNote?: (title: string, body: string) => void;
  onOpenBible?: () => void;
  onOpenStillness?: () => void;
  onOpenNotes?: () => void;
  onShare?: (payload: SharePayload) => void;
  onClose: () => void;
}

export default function AcademicStudioModal({
  initialTab = 'flashcards',
  educationStage: propEducationStage,
  books,
  events,
  onImportEventsAndTasks,
  onRouteHorizon,
  onSaveGuideNote,
  onOpenBible,
  onOpenStillness,
  onOpenNotes,
  onShare,
  onClose,
}: AcademicStudioModalProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [tab, setTab] = useState<AcademicTab>(initialTab);
  const [educationStage, setEducationStage] = useState<EducationStage>(() => propEducationStage ?? loadEducationStage());
  useEffect(() => { if (propEducationStage) setEducationStage(propEducationStage); }, [propEducationStage]);
  useEffect(() => {
    const fn = (e: Event) => { const v = (e as CustomEvent<EducationStage>).detail; if (v) setEducationStage(v); };
    window.addEventListener('pocket-education-stage-changed', fn);
    return () => window.removeEventListener('pocket-education-stage-changed', fn);
  }, []);
  const [banner, setBanner] = useState('');
  const [showRecallScience, setShowRecallScience] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [quickActionTitle, setQuickActionTitle] = useState('');

  // Flashcards SM-2 state
  const [cards, setCards] = useState<Flashcard[]>(loadFlashcards);
  const [deckFilter, setDeckFilter] = useState<string>('ALL');
  const [flipped, setFlipped] = useState(false);
  const [newDeck, setNewDeck] = useState('General');
  const [newFront, setNewFront] = useState('');
  const [newBack, setNewBack] = useState('');
  const [voiceQuizActive, setVoiceQuizActive] = useState(false);
  const [voiceAnswer, setVoiceAnswer] = useState('');
  const csvInputRef = useRef<HTMLInputElement>(null);

  // Sabbath Rest state
  const [sabbathState, setSabbathState] = useState<SabbathState>(() => evaluateSabbathState());
  useEffect(() => {
    const refresh = () => setSabbathState(evaluateSabbathState());
    window.addEventListener('pocket-sabbath-changed', refresh);
    window.addEventListener('pocket-quiet-focus-changed', refresh);
    return () => {
      window.removeEventListener('pocket-sabbath-changed', refresh);
      window.removeEventListener('pocket-quiet-focus-changed', refresh);
    };
  }, []);

  // Syllabus Planner state (Mon-Sat 6-day pacing ON by default)
  const [syllabusRaw, setSyllabusRaw] = useState('');
  const [extracted, setExtracted] = useState<SyllabusExtractedItem[]>([]);
  const [syllabusBusy, setSyllabusBusy] = useState(false);
  const [protectSunday, setProtectSunday] = useState(true);
  const sylInputRef = useRef<HTMLInputElement>(null);

  // Exam Pace state
  const [examGoals, setExamGoals] = useState<ExamGoal[]>(loadExamGoals);
  const [examTitle, setExamTitle] = useState('');
  const [examCourse, setExamCourse] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examBookId, setExamBookId] = useState('');

  // Citations & Professor Class Pack state
  const [citBookId, setCitBookId] = useState<string>(() => books[0]?.id || '');
  const [citStyle, setCitStyle] = useState<CitationStyle>('mla');
  const [citPage, setCitPage] = useState('');
  const [citCopied, setCitCopied] = useState(false);

  const [courseName, setCourseName] = useState('CS 101 — Foundations');
  const [instructor, setInstructor] = useState('Prof. Rivera');
  const [slideTopic, setSlideTopic] = useState('Week 1 Lecture Overview');
  const [packBusy, setPackBusy] = useState(false);
  const [showHelpDrawer, setShowHelpDrawer] = useState(false);
  const packInputRef = useRef<HTMLInputElement>(null);

  function notify(msg: string) {
    setBanner(msg);
    window.setTimeout(() => setBanner(prev => (prev === msg ? '' : prev)), 3500);
  }

  // Flashcard helpers
  const decks = useMemo(() => Array.from(new Set(cards.map(c => c.deck))).sort(), [cards]);
  const dueQueue = useMemo(() => {
    const now = Date.now();
    return cards
      .filter(c => (deckFilter === 'ALL' || c.deck === deckFilter) && c.dueAt <= now)
      .sort((a, b) => a.dueAt - b.dueAt);
  }, [cards, deckFilter]);

  const activeCard = dueQueue[0] ?? null;

  function persistCards(next: Flashcard[]) {
    setCards(next);
    saveFlashcards(next);
  }

  function handleAddCard() {
    if (!newFront.trim() || !newBack.trim()) return;
    const card = createFlashcard({ deck: newDeck || 'General', front: newFront, back: newBack });
    persistCards([card, ...cards]);
    setNewFront('');
    setNewBack('');
    notify('Flashcard added to queue.');
  }

  function handleGradeCard(quality: 0 | 2 | 3 | 5) {
    if (!activeCard) return;
    const updated = reviewFlashcard(activeCard, quality);
    persistCards(cards.map(c => (c.id === updated.id ? updated : c)));
    setFlipped(false);
    setVoiceAnswer('');
    if (voiceQuizActive) {
      stopSpeaking();
    }
  }

  // Pixelbook Go Keyboard Hub for Flashcards (Space to flip, 1-4 to grade)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tab !== 'flashcards' || !activeCard) return;
      if (shouldIgnoreKeyboardShortcut(e)) return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped(f => !f);
        return;
      }
      if (!flipped) return;
      if (e.key === '1') { e.preventDefault(); handleGradeCard(0); }
      else if (e.key === '2') { e.preventDefault(); handleGradeCard(2); }
      else if (e.key === '3') { e.preventDefault(); handleGradeCard(3); }
      else if (e.key === '4') { e.preventDefault(); handleGradeCard(5); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tab, activeCard, flipped, cards]);


  function handleVoiceQuizPrompt() {
    if (!activeCard) return;
    setVoiceQuizActive(true);
    setFlipped(false);
    setVoiceAnswer('');
    speakUtterance({
      text: `Question from ${activeCard.deck}. ${activeCard.front}`,
      source: 'wednesday',
      onEnd: () => {
        void startListening().then(res => {
          if (res.ok && res.transcript) {
            setVoiceAnswer(res.transcript);
          }
          setFlipped(true);
          speakUtterance({ text: `Answer: ${activeCard.back}`, source: 'wednesday' });
        });
      },
    });
  }

  async function handleCsvUpload(file: File | undefined) {
    if (!file) return;
    const text = await file.text();
    const imported = importFlashcardsCsv(text, newDeck || 'Imported');
    if (imported.length === 0) {
      notify('No flashcard rows found in CSV/TSV file.');
      return;
    }
    persistCards([...imported, ...cards]);
    notify(`Imported ${imported.length} flashcard(s).`);
  }

  // Syllabus helpers
  async function handleSyllabusFile(file: File | undefined) {
    if (!file) return;
    setSyllabusBusy(true);
    try {
      let text = '';
      if (/\.pdf$/i.test(file.name)) {
        text = await extractPdfTextFromFile(file);
      } else {
        text = await file.text();
      }
      setSyllabusRaw(text);
      const parsed = parseSyllabusText(text);
      setExtracted(parsed);
      notify(parsed.length ? `Extracted ${parsed.length} date(s) from ${file.name}.` : 'Loaded file text; tap Extract or try AI.');
    } catch (err) {
      notify((err as Error)?.message || 'Could not read syllabus file.');
    } finally {
      setSyllabusBusy(false);
    }
  }

  async function handleParseSyllabus(useAi: boolean) {
    if (!syllabusRaw.trim()) return;
    if (!useAi) {
      const items = parseSyllabusText(syllabusRaw);
      setExtracted(items);
      notify(items.length ? `Parsed ${items.length} syllabus item(s) offline.` : 'No explicit dates detected. Try AI Parse or include MM/DD dates.');
      return;
    }
    const key = loadGeminiApiKey();
    if (!key) {
      notify('Set your Gemini API key in Settings to use AI Syllabus Parse, or use Offline Parse.');
      return;
    }
    setSyllabusBusy(true);
    try {
      const items = await parseSyllabusWithGemini(syllabusRaw, key);
      setExtracted(items);
      notify(`AI extracted ${items.length} structured item(s).`);
    } catch (err) {
      notify((err as Error)?.message || 'AI syllabus extraction failed; using offline parser.');
      setExtracted(parseSyllabusText(syllabusRaw));
    } finally {
      setSyllabusBusy(false);
    }
  }

  function handleImportExtracted() {
    const { events: evs, tasks, shiftedCount } = syllabusItemsToStoreRecords(extracted, {
      protectSundayRest: protectSunday,
    });
    if (evs.length === 0 && tasks.length === 0) {
      notify('Select at least one extracted item first.');
      return;
    }
    onImportEventsAndTasks(evs, tasks);
    notify(
      shiftedCount > 0
        ? `Added ${evs.length} event(s) and ${tasks.length} task(s) (${shiftedCount} Sunday item(s) paced Mon–Sat).`
        : `Added ${evs.length} event(s) and ${tasks.length} task(s) to Pocket PDA.`
    );
  }

  function handleGenerateMonSatPlan() {
    const studyBlocks = generateMondaySaturdayStudyPlan(extracted);
    if (studyBlocks.length === 0) {
      notify('Select at least one extracted syllabus item first.');
      return;
    }
    onImportEventsAndTasks([], studyBlocks);
    notify(`Scheduled ${studyBlocks.length} Mon–Sat study block(s) — Sundays kept clear.`);
  }

  // Exam Pace helpers
  function persistExams(next: ExamGoal[]) {
    setExamGoals(next);
    saveExamGoals(next);
  }

  function handleAddExam() {
    if (!examTitle.trim() || !examDate) return;
    const goal: ExamGoal = {
      id: crypto.randomUUID(),
      title: examTitle.trim(),
      course: examCourse.trim(),
      examDate,
      bookId: examBookId || undefined,
      completed: false,
      createdAt: Date.now(),
    };
    persistExams([goal, ...examGoals]);
    setExamTitle('');
    setExamCourse('');
    notify('Exam countdown added.');
  }

  // Citations & Class Pack helpers
  const selectedBook = books.find(b => b.id === citBookId) ?? books[0];
  const citationText = selectedBook
    ? formatCitation(selectedBook, citStyle, citPage ? Number(citPage) : undefined)
    : 'Add a PDF book in Library to generate formatted citations.';

  async function handleExportClassPack() {
    setPackBusy(true);
    try {
      const slides: SlideItem[] = [
        { id: 's1', title: courseName || 'Course Lecture', bullets: [`Instructor: ${instructor}`,
        `Study Level: ${getEducationStageMeta(educationStage).label} — ${getEducationStageMeta(educationStage).description}`, slideTopic, 'Review key learning objectives before next session'], notes: '' },
        { id: 's2', title: 'Reading & Deadlines', bullets: examGoals.slice(0, 4).map(e => `${e.title} — ${e.examDate}`).concat(examGoals.length ? [] : ['Complete assigned readings and flashcard review']), notes: '' },
      ];
      const sheet: SheetData = {
        name: 'Gradebook & Rubric',
        rows: [
          ['Component', 'Weight %', 'Notes'],
          ['Participation & Reading', '20', 'Active notes + flashcards'],
          ['Midterm Assessment', '35', 'In-class / open study'],
          ['Final Project / Exam', '45', 'Cumulative synthesis'],
        ],
      };
      const studyGuide = [
        `COURSE CLASS PACK: ${courseName}`,
        `Instructor: ${instructor}`,
        '',
        'KEY READING LIST',
        ...books.slice(0, 8).map(b => `- ${formatCitation(b, 'apa')}`),
      ].join('\n');

      const bytes = await buildClassPackZip({
        courseName,
        instructor,
        slides,
        sheet,
        events: events.slice(0, 20),
        guideText: studyGuide,
      });
      const slug = (courseName || 'class-pack').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
      exportBinaryFile(`${slug}.pocketpack.zip`, 'application/zip', bytes);
      notify(`Exported ${slug}.pocketpack.zip (PPTX + XLSX + ICS + Guide).`);
    } catch (err) {
      notify((err as Error)?.message || 'Could not package class bundle.');
    } finally {
      setPackBusy(false);
    }
  }

  async function handleImportClassPack(file: File | undefined) {
    if (!file) return;
    setPackBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const info = await inspectClassPackZip(bytes);
      let importedCount = 0;
      if (info.icsText) {
        const parsedEvents = importCalendarFromText(info.icsText);
        if (parsedEvents.length) {
          onImportEventsAndTasks(parsedEvents, []);
          importedCount = parsedEvents.length;
        }
      }
      if (info.guideText && onSaveGuideNote) {
        onSaveGuideNote(`${info.courseName} — Study Guide`, info.guideText);
      }
      notify(`Opened "${info.courseName}" (${info.fileNames.length} files, ${importedCount} calendar event(s)).`);
    } catch (err) {
      notify((err as Error)?.message || 'Could not inspect class pack archive.');
    } finally {
      setPackBusy(false);
    }
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('academicStudioTitle')]}
      title={t('academicStudioTitle')}
      subtitle={`${getEducationStageMeta(educationStage).shortLabel} · ${t('acadSubtitle')}`}
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="button-academic-help"
            onClick={() => setShowHelpDrawer(true)}
            className="inline-flex items-center gap-1 rounded-full border border-current/25 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
          >
            <HelpCircle size={12} /> Help &amp; Guides
          </button>
          {onShare && (
            <ExportBridgeButton
              compact
              onSelectFormat={format =>
                onShare(
                  buildStudyPlanExportPayload({
                    syllabusItems: extracted,
                    cards,
                    examGoals,
                    format,
                    dateIso: toLocalDateIso(),
                  })
                )
              }
            />
          )}
          <span className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">
            {getEducationStageMeta(educationStage).shortLabel}
          </span>
        </div>
      }
      onBack={() => {
        stopSpeaking();
        stopListening();
        onClose();
      }}
      contentClassName="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >

        {sabbathState.sabbathActive ? (
          <SabbathRestCurtain
            toolName="Academic Studio"
            sabbathState={sabbathState}
            onOpenBible={onOpenBible}
            onOpenStillness={onOpenStillness}
            onOpenNotes={onOpenNotes}
            onCloseRoom={onClose}
            onOverrideApplied={() => setSabbathState(evaluateSabbathState())}
          />
        ) : (
        <>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {([
            ['flashcards', `${t('tabFlashcards')} (${dueQueue.length})`, Layers],
            ['syllabus', t('tabSyllabus'), CalendarPlus],
            ['exams', `${t('tabExams')} (${examGoals.filter(g => !g.completed).length})`, CalendarClock],
            ['citations', t('tabCitations'), Quote],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                tab === key ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80 hover:opacity-100'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        {tab === 'flashcards' && (
          <div className={`rounded-xl border px-3 py-2 text-xs ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('pocket-open-stillness', { detail: { door: 'meditate', contextTitle: 'Pre-Study Attention Reset' } }))}
                className="inline-flex items-center gap-1.5 font-semibold text-[#3d6b59] dark:text-[#98d4b4]"
              >
                <Wind size={13} /> 60s Attention-Residue Reset
              </button>
              <button
                type="button"
                onClick={() => setShowRecallScience(v => !v)}
                className="text-[11px] font-semibold underline opacity-80 hover:opacity-100"
              >
                {showRecallScience ? 'Hide Learning Science' : 'Expand: Why Active Recall + SM-2 Works'}
              </button>
            </div>
            {showRecallScience && (
              <p className="mt-2 border-t border-current/10 pt-2 text-[11px] leading-relaxed opacity-85">
                <strong>Testing Effect &amp; Spacing:</strong> Rereading feels fluent yet fades quickly. Struggling briefly to pull an answer from memory before flipping triggers synaptic consolidation, while SM-2 intervals re-test right before Ebbinghaus forgetting drops.
              </p>
            )}
          </div>
        )}

        {banner && (
          <div className="mb-3 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#36594d] dark:text-[#b7d6c6]">
            {banner}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
          <div className={`rounded-xl border px-3 py-2 text-xs ${cardCls}`}>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setQuickActionOpen(v => !v)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#2b5845] dark:text-[#98d4b4]"
              >
                <CalendarPlus size={13} /> Quick Study Action (Today / Tomorrow / Calendar) {quickActionOpen ? '▴' : '▾'}
              </button>
            </div>
            {quickActionOpen && (
              <div className="mt-2 space-y-2 border-t border-current/10 pt-2">
                <input
                  type="text"
                  value={quickActionTitle}
                  onChange={e => setQuickActionTitle(e.target.value)}
                  placeholder="Capture study follow-up, assignment, or review item…"
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                />
                {quickActionTitle.trim().length > 0 && (
                  <HorizonRoutePicker
                    todayIso={localDateIsoFromDate(new Date())}
                    compact
                    isDark={isDark}
                    onSelect={(horizon, dateIso) => {
                      const req: HorizonRouteRequest = {
                        horizon,
                        title: quickActionTitle.trim(),
                        notes: `Captured in Academic Studio (${tab})`,
                        dateIso,
                        category: 'study',
                      };
                      if (onRouteHorizon) {
                        onRouteHorizon(req);
                        notify(`Routed "${req.title}" cleanly.`);
                      } else {
                        const msg = routeHorizonDirect(req);
                        if (msg) notify(msg);
                      }
                      setQuickActionTitle('');
                      setQuickActionOpen(false);
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {tab === 'flashcards' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <select
                    value={deckFilter}
                    onChange={e => {
                      setDeckFilter(e.target.value);
                      setFlipped(false);
                    }}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  >
                    <option value="ALL">{t('allDecks')} ({cards.length})</option>
                    {decks.map(d => (
                      <option key={d} value={d}>
                        {d} ({cards.filter(c => c.deck === d).length})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!activeCard}
                    onClick={handleVoiceQuizPrompt}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-3 py-1.5 font-semibold text-white disabled:opacity-45"
                  >
                    <Mic size={13} /> {t('voiceQuiz')}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={csvInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt"
                    className="hidden"
                    onChange={e => void handleCsvUpload(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => csvInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-xl border border-current/20 px-2.5 py-1.5 font-semibold"
                  >
                    <Upload size={12} /> {t('importCsv')}
                  </button>
                  <button
                    type="button"
                    disabled={cards.length === 0}
                    onClick={() => exportDownloadFile('flashcards-sm2.csv', 'text/csv', exportFlashcardsCsv(cards))}
                    className="inline-flex items-center gap-1 rounded-xl border border-current/20 px-2.5 py-1.5 font-semibold disabled:opacity-45"
                  >
                    <Download size={12} /> Export CSV
                  </button>
                  <button
                    type="button"
                    data-testid="button-export-flashcards-html"
                    onClick={() => {
                      const html = buildFlashcardsOfflineHtml({
                        deckTitle: 'Pocket PDA Flashcards',
                        stageLabel: getEducationStageMeta(educationStage).label,
                        cards: cards.map(c => ({ deck: c.deck, front: c.front, back: c.back })),
                      });
                      exportDownloadFile('pocket-pda-flashcards-offline.html', 'text/html;charset=utf-8', html);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#36594d] dark:text-[#b7d6c6]"
                  >
                    Offline .HTML
                  </button>
                  {(['pdf', 'docx', 'pptx'] as const).map(fmt => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={cards.length === 0}
                      onClick={() => {
                        const doc = {
                          title: 'Pocket PDA Flashcards',
                          subtitle: `${getEducationStageMeta(educationStage).label} · ${cards.length} SM-2 cards`,
                          summary: `Study deck of ${cards.length} active SM-2 flashcards exported offline.`,
                          sections: cards.slice(0, 40).map((c, idx) => ({
                            heading: `${idx + 1}. [${c.deck}] ${c.front}`,
                            bullets: [`Answer: ${c.back}`],
                          })),
                          sources: ['Pocket PDA — Academic Studio (SM-2)'],
                        };
                        void exportForgeDocument(fmt, 'pocket-pda-flashcards', doc).then(() =>
                          notify(`Exported ${cards.length} flashcards as .${fmt.toUpperCase()}.`)
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-45"
                    >
                      <Download size={11} /> .{fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {activeCard ? (
                <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/[0.06] p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-85">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span>
                        Deck: <strong>{activeCard.deck}</strong>
                      </span>
                      {activeCard.sourceBookId && activeCard.page && (
                        <button
                          type="button"
                          onClick={() => {
                            stopSpeaking();
                            stopListening();
                            onClose();
                            dispatchWednesdayAction({
                              type: 'open-book-page',
                              bookId: activeCard.sourceBookId!,
                              page: activeCard.page!,
                            });
                          }}
                          className="inline-flex items-center rounded-md bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#36594d]"
                        >
                          [{books.find(b => b.id === activeCard.sourceBookId)?.title || activeCard.deck}, p. {activeCard.page}]
                        </button>
                      )}
                    </span>
                    <span>
                      Interval: {activeCard.intervalDays}d • EF {activeCard.easeFactor}
                    </span>
                  </div>
                  <p className="py-3 text-center text-sm font-bold">{activeCard.front}</p>
                  {voiceAnswer && (
                    <p className="mb-2 text-center text-[11px] italic opacity-75">You said: “{voiceAnswer}”</p>
                  )}
                  {!flipped ? (
                    <div className="flex justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setFlipped(true);
                          speakUtterance({ text: activeCard.back, source: 'wednesday' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-5 py-2 font-semibold text-white"
                      >
                        <Volume2 size={13} /> Reveal Answer
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3 border-t border-current/15 pt-3">
                      <p className="text-center text-sm leading-relaxed">
                        {parseTextWithCitations(activeCard.back).map((seg, idx) => {
                          if (seg.type === 'citation' && seg.page && seg.bookTitle) {
                            const matchBook =
                              books.find(b => b.id === activeCard.sourceBookId) ||
                              books.find(b => b.title.toLowerCase() === seg.bookTitle!.toLowerCase()) ||
                              books.find(b => b.title.toLowerCase().includes(seg.bookTitle!.toLowerCase()));
                            if (matchBook) {
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    stopSpeaking();
                                    stopListening();
                                    onClose();
                                    dispatchWednesdayAction({
                                      type: 'open-book-page',
                                      bookId: matchBook.id,
                                      page: seg.page!,
                                    });
                                  }}
                                  className="mx-0.5 inline-flex items-center rounded-md bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#36594d]"
                                >
                                  {seg.raw}
                                </button>
                              );
                            }
                          }
                          return <span key={idx}>{seg.raw}</span>;
                        })}
                      </p>
                      <div className="grid grid-cols-4 gap-2">
                        {([
                          [0, 'Again', 'bg-rose-600 text-white'],
                          [2, 'Hard', 'bg-amber-600 text-white'],
                          [3, 'Good', 'bg-[#45695a] text-white'],
                          [5, 'Easy', 'bg-emerald-700 text-white'],
                        ] as const).map(([q, label, cls]) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleGradeCard(q)}
                            className={`rounded-xl py-2 font-bold ${cls}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-current/15 p-5 text-center">
                  <p className="text-sm font-semibold">You’re caught up for this deck!</p>
                  <p className={`mt-1 ${subText}`}>Add a new card below or highlight sentences in any PDF Reader book.</p>
                </div>
              )}

              <div className="rounded-2xl border border-current/15 p-3.5 space-y-2">
                <p className="font-bold uppercase tracking-wider text-[10px] opacity-70">Create Flashcard</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    value={newDeck}
                    onChange={e => setNewDeck(e.target.value)}
                    placeholder={t('deckPlaceholder')}
                    className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                  <input
                    value={newFront}
                    onChange={e => setNewFront(e.target.value)}
                    placeholder={t('frontPlaceholder')}
                    className={`sm:col-span-2 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    value={newBack}
                    onChange={e => setNewBack(e.target.value)}
                    placeholder={t('backPlaceholder')}
                    className={`flex-1 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={handleAddCard}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#45695a] px-4 py-2 font-semibold text-white"
                  >
                    <Plus size={14} /> Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'syllabus' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className={subText}>
                  Upload a syllabus (<code>.pdf</code>, <code>.txt</code>, <code>.csv</code>) or paste lines below to extract exams, deadlines, and readings.
                </p>
                <input
                  ref={sylInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.ics"
                  className="hidden"
                  onChange={e => void handleSyllabusFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => sylInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3 py-1.5 font-semibold"
                >
                  <Upload size={13} /> Upload Syllabus
                </button>
              </div>
              <textarea
                rows={5}
                value={syllabusRaw}
                onChange={e => setSyllabusRaw(e.target.value)}
                placeholder={'Example:\n02/18/2026 Problem Set 1 Due\nMar 12, 2026 Midterm Exam at 10:00am\n2026-05-04 Final Paper Submission'}
                className={`w-full rounded-2xl border p-3 outline-none ${inputCls}`}
              />
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#45695a]/30 bg-[#45695a]/5 px-3 py-2 text-xs">
                <span>
                  <strong>6-Day Syllabus Pacing (Mon–Sat)</strong>
                  <span className={`ml-1.5 ${subText}`}>
                    Automatically shifts Sunday coursework onto Saturday or Monday so Sunday stays free.
                  </span>
                </span>
                <input
                  type="checkbox"
                  data-testid="toggle-syllabus-mon-sat"
                  checked={protectSunday}
                  onChange={e => setProtectSunday(e.target.checked)}
                  className="h-4 w-4 accent-[#45695a]"
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={syllabusBusy || !syllabusRaw.trim()}
                  onClick={() => void handleParseSyllabus(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 font-semibold text-white disabled:opacity-45"
                >
                  Extract Offline
                </button>
                <button
                  type="button"
                  disabled={syllabusBusy || !syllabusRaw.trim()}
                  onClick={() => void handleParseSyllabus(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a] px-4 py-2 font-semibold text-[#45695a] dark:text-[#b7d6c6] disabled:opacity-45"
                >
                  <Sparkles size={13} /> Extract with Gemini AI
                </button>
                {extracted.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleGenerateMonSatPlan}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a]/45 bg-[#45695a]/10 px-3.5 py-2 font-semibold text-[#36594d] dark:text-[#b7d6c6]"
                    >
                      <CalendarPlus size={14} /> Plan Mon–Sat Study Blocks
                    </button>
                    <button
                      type="button"
                      onClick={handleImportExtracted}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white"
                    >
                      <Check size={14} /> Import Selected ({extracted.filter(x => x.selected).length})
                    </button>
                  </>
                )}
              </div>

              {extracted.length > 0 && (
                <div className="space-y-1.5">
                  {extracted.map(item => (
                    <label
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl border border-current/15 px-3 py-2"
                    >
                      <input
                        type="checkbox"
                        checked={item.selected}
                        onChange={() =>
                          setExtracted(prev => prev.map(x => (x.id === item.id ? { ...x, selected: !x.selected } : x)))
                        }
                        className="mt-0.5 accent-[#45695a]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#36594d] dark:text-[#b7d6c6]">
                            {item.kind}
                          </span>
                          <span className="font-semibold">{item.title}</span>
                        </div>
                        <p className={`text-[11px] ${subText}`}>
                          {(() => {
                            const shift =
                              protectSunday && item.kind === 'task'
                                ? shiftDateOffSunday(item.date, item.title, 'auto')
                                : { date: item.date, shiftedFromSunday: false, direction: null };
                            return shift.shiftedFromSunday
                              ? `${shift.date} • ${item.time} (Moved off Sun ${item.date} → ${shift.direction === 'saturday' ? 'Sat' : 'Mon'})`
                              : `${item.date} • ${item.time}`;
                          })()}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'exams' && (
            <div className="space-y-4">
              <div className="grid gap-2 rounded-2xl border border-current/15 p-3.5 sm:grid-cols-2">
                <input
                  value={examTitle}
                  onChange={e => setExamTitle(e.target.value)}
                  placeholder={t('examTitlePlaceholder')}
                  className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  value={examCourse}
                  onChange={e => setExamCourse(e.target.value)}
                  placeholder={t('courseCodePlaceholder')}
                  className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="date"
                  value={examDate}
                  onChange={e => setExamDate(e.target.value)}
                  className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <select
                  value={examBookId}
                  onChange={e => setExamBookId(e.target.value)}
                  className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="">{t('linkBookPlaceholder')}</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title} ({b.currentPage}/{b.totalPages}p)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddExam}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 font-semibold text-white"
                >
                  <Plus size={14} /> Add Exam / Pace Tracker
                </button>
              </div>

              <div className="space-y-2">
                {examGoals.length === 0 ? (
                  <p className={`py-4 text-center ${subText}`}>
                    No exam targets yet. Link any textbook above to calculate your required pages/day reading pace.
                  </p>
                ) : (
                  examGoals.map(goal => {
                    const linkedBook = books.find(b => b.id === goal.bookId);
                    const pace = linkedBook
                      ? calculateReadingPace(linkedBook, goal.examDate)
                      : calculateReadingPace({ currentPage: 0, totalPages: 1 }, goal.examDate);
                    return (
                      <div key={goal.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {goal.title} {goal.course ? `• ${goal.course}` : ''}
                          </p>
                          <p className={`text-[11px] ${subText}`}>
                            Target: {goal.examDate} ({pace.daysLeft >= 0 ? `${pace.daysLeft} day(s) left` : `${Math.abs(pace.daysLeft)} day(s) overdue`})
                          </p>
                          {linkedBook && (
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#45695a] dark:text-[#b7d6c6]">
                              <BookOpen size={12} /> {linkedBook.title}: {pace.pagesRemaining}p left → {pace.pagesPerDay} pages/day
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              downloadIcsCalendarEvent(
                                {
                                  title: `Exam: ${goal.title}${goal.course ? ` (${goal.course})` : ''}`,
                                  description: linkedBook
                                    ? `Reading pace: ${pace.pagesRemaining} pages remaining (${pace.pagesPerDay} p/day) in ${linkedBook.title}.`
                                    : 'Academic Studio exam target reminder.',
                                  date: goal.examDate,
                                  timeHHMM: '08:30',
                                  durationMinutes: 90,
                                  alarmMinutesBefore: 60,
                                },
                                `exam-${goal.examDate}.ics`
                              );
                              notify(`Downloaded .ics alarm for ${goal.title}.`);
                            }}
                            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold hover:bg-black/5"
                          >
                            <CalendarPlus size={11} /> Add to Phone Calendar / Alarm (.ics)
                          </button>
                          <button
                            type="button"
                            aria-label="Delete exam goal"
                            onClick={() => persistExams(examGoals.filter(g => g.id !== goal.id))}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'citations' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-current/15 p-3.5 space-y-2.5">
                <p className="font-bold uppercase tracking-wider text-[10px] opacity-70">Citation Generator</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    value={selectedBook?.id || ''}
                    onChange={e => setCitBookId(e.target.value)}
                    className={`sm:col-span-2 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  >
                    {books.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                  <input
                    value={citPage}
                    onChange={e => setCitPage(e.target.value.replace(/\D+/g, ''))}
                    placeholder="Page # (opt)"
                    className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['mla', 'apa', 'chicago', 'bibtex'] as CitationStyle[]).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setCitStyle(s)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                        citStyle === s ? 'bg-[#45695a] text-white' : 'border border-current/15'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(citationText);
                      setCitCopied(true);
                      window.setTimeout(() => setCitCopied(false), 2000);
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 font-semibold text-white"
                  >
                    <Copy size={12} /> {citCopied ? 'Copied!' : 'Copy Citation'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-xl bg-black/5 p-3 font-mono text-[11px]">{citationText}</pre>
              </div>

              <div className="rounded-2xl border border-current/15 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold uppercase tracking-wider text-[10px] opacity-70">
                    Professor Mode — Class Bundle (.pocketpack.zip)
                  </p>
                  <input
                    ref={packInputRef}
                    type="file"
                    accept=".zip,.pocketpack.zip"
                    className="hidden"
                    onChange={e => void handleImportClassPack(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => packInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    <Upload size={11} /> Import Class Pack
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    value={courseName}
                    onChange={e => setCourseName(e.target.value)}
                    placeholder={t('courseNamePlaceholder')}
                    className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                  <input
                    value={instructor}
                    onChange={e => setInstructor(e.target.value)}
                    placeholder={t('instructorPlaceholder')}
                    className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                  <input
                    value={slideTopic}
                    onChange={e => setSlideTopic(e.target.value)}
                    placeholder={t('slideTopicPlaceholder')}
                    className={`rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                </div>
                <button
                  type="button"
                  disabled={packBusy}
                  onClick={() => void handleExportClassPack()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 font-semibold text-white disabled:opacity-50"
                >
                  <FileArchive size={14} /> {packBusy ? 'Packaging…' : 'Export Course Bundle (.pocketpack.zip)'}
                </button>
              </div>
            </div>
          )}
        </div>
        </>
        )}
        {showHelpDrawer && (
          <AcademicStudioHelpDrawer
            isDark={isDark}
            onClose={() => setShowHelpDrawer(false)}
            onJumpToTab={(cat) => {
              if (cat === 'flashcards') setTab('flashcards');
              else if (cat === 'planning') setTab('syllabus');
              else if (cat === 'citations') setTab('citations');
            }}
          />
        )}
    </SpatialRoomShell>
  );
}