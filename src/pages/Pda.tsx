import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import {
  Activity,
  BarChart3,
  Bell,
  BellRing,
  BookMarked,
  BookOpen,
  Calculator,
  Calendar as CalendarIcon,
  CalendarPlus,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Home,
  Image as ImageIcon,
  Layers,
  LocateFixed,
  Mail,
  MapPin,
  Monitor,
  Moon,
  NotebookPen,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Sun,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import AcademicStudioModal, { type AcademicTab } from '../components/AcademicStudioModal';
import AudioRecorderBar from '../components/AudioRecorderBar';
import BackupModal from '../components/BackupModal';
import BibleModal from '../components/BibleModal';
import CalculatorModal from '../components/CalculatorModal';
import DictionaryModal from '../components/DictionaryModal';
import InkPad from '../components/InkPad';
import LearningHubModal from '../components/LearningHubModal';
import SettingsModal from '../components/SettingsModal';
import ShareSheetModal, { type SharePayload } from '../components/ShareSheetModal';
import StudyHelperModal from '../components/StudyHelperModal';
import { SpatialRoomShell } from '../components/SpatialRoomShell';
import SystemCheckModal from '../components/SystemCheckModal';
import UniversalSuiteModal from '../components/UniversalSuiteModal';
import UsageInsightsModal from '../components/UsageInsightsModal';
import WeatherRoom, { CompactWeatherBubble } from '../components/WeatherRoom';
import type { ParlorGameId } from '../components/WednesdayParlor';
import { loadFlashcards, saveFlashcards } from '../lib/academic-db';
import {
  PRAYER_TEMPLATES,
  buildPrayerReminder,
  calculatePrayerTimes,
  fetchAlAdhanPrayerTimes,
  getCanonTotalVerses,
  getDailyVerse,
  getRecentDailyVerses,
  loadBibleProgress,
  loadPrayerLocation,
  savePrayerLocation,
  type PrayerKey,
} from '../lib/bible-prayer';
import { formatLexicalNoteBody, getWordOfTheDay, loadWordHistory, pronounceWord } from '../lib/dictionary';
import { saveDailyRecoveryPointIfNeeded } from '../lib/cloud-sync';
import { saveVaultFile, type VaultFile } from '../lib/files-vault';
import { runGlobalOfflineSearch, type GlobalSearchHit, type GlobalSearchJumpTarget } from '../lib/global-search';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import { downloadIcsCalendarEvent, importCalendarFromText, importTasksFromText } from '../lib/importers';
import { SUBJECT_CENTERS, type SubjectId } from '../lib/learning-hub';
import type { Book } from '../lib/library-db';
import { getBooks, saveBook } from '../lib/library-db';
import {
  cancelTaskNativeAlarm,
  getMonthDayMarkers,
  getUnscheduledTasks,
  projectUnifiedDayItems,
  syncTaskNativeAlarm,
} from '../lib/schedule-unified';
import {
  advanceReminderTime,
  base64ToBytes,
  callAndroidAsync,
  cancelNativeReminder,
  computeAlarmRequestCode,
  dismissNativeNotification,
  isDueWindowDismissed,
  isRunningInAndroidApp,
  loadDisplayPrefs,
  loadGeminiApiKey,
  loadPdaStore,
  loadStudyPrefs,
  markDueWindowDismissed,
  savePdaStore,
  syncNativeReminder,
  toLocalDateIso,
  type DisplayPrefs,
  type EventCategory,
  type IncomingDeviceFile,
  type InkStroke,
  type LocationTag,
  type PdaContact,
  type PdaEvent,
  type PdaNote,
  type PdaReminder,
  type PdaStore,
  type PdaStudySession,
  type PdaTask,
  type ReminderKind,
  type ReminderRepeat,
  type TaskPriority,
} from '../lib/pda-db';
import { saveNoteMediaBlob, useResolvedMediaUrl } from '../lib/media-vault';
import { readPdf } from '../lib/pdf-tools';
import { loadIndexedBookPagesAsync, parseTextWithCitations } from '../lib/source-notebook';
import { formatNoteWithHelper, type NoteFormatMode } from '../lib/study-helper';
import { useTheme } from '../lib/theme';
import { recordFeatureSeconds, type TrackedFeature } from '../lib/usage-tracker';
import { speakUtterance } from '../lib/voice-service';
import {
  getActiveDeskSnapshot,
  setActiveDeskSnapshot,
  type WednesdayActionType,
} from '../lib/wednesday';
import { loadQuietFocusMode, saveQuietFocusMode } from '../lib/wednesday-memory';
import {
  buildOfflineFlashcardCandidates,
  materializeSelectedFlashcards,
  summarizeOfflineText,
  type OfflineFlashcardCandidate,
} from '../lib/wednesday-offline-nlp';

type PdaTab = 'today' | 'calendar' | 'notes' | 'contacts';
type ScheduleSubTab = 'calendar' | 'tasks' | 'reminders';

const PRIORITY_BADGE: Record<TaskPriority, { light: string; dark: string; label: string }> = {
  high: { light: 'bg-[#fbede7] text-[#9b3d2c]', dark: 'bg-[#4f241d] text-[#f5b4a7]', label: 'High' },
  medium: { light: 'bg-[#fef3c7] text-[#8a5b08]', dark: 'bg-[#4a3812] text-[#f8d57e]', label: 'Medium' },
  low: { light: 'bg-[#e8eadb] text-[#557567]', dark: 'bg-[#293c33] text-[#c7decb]', label: 'Low' },
};

const CATEGORY_BADGE: Record<EventCategory, { light: string; dark: string; label: string }> = {
  reading: { light: 'bg-[#dfe5cd] text-[#36594d]', dark: 'bg-[#293c33] text-[#cde3cf]', label: 'Reading' },
  study: { light: 'bg-[#e0f2fe] text-[#0c4a6e]', dark: 'bg-[#1b3a54] text-[#bae6fd]', label: 'Study' },
  personal: { light: 'bg-[#fef3c7] text-[#8a5b08]', dark: 'bg-[#4a3812] text-[#fde68a]', label: 'Personal' },
  work: { light: 'bg-[#ede9fe] text-[#5b21b6]', dark: 'bg-[#35265c] text-[#ddd6fe]', label: 'Work' },
};

const CONTACT_ROLES = ['Professor', 'Study Partner', 'Tutor', 'Classmate', 'Advisor', 'Personal'] as const;

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateTimeLocal(ms: number): { date: string; time: string } {
  const d = new Date(ms);
  const date = toLocalDateIso(d);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { date, time };
}

function parseDateTimeToMs(dateIso: string, timeStr: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

function NotePhotoPreview({ src, alt, className }: { src?: string; alt: string; className: string }) {
  const resolved = useResolvedMediaUrl(src);
  if (!resolved) return null;
  return <img src={resolved} alt={alt} className={className} />;
}

export default function Pda() {
  const { isDark, themeMode, setThemeMode } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [, setLocation] = useLocation();
  const search = useSearch();
  const rawTabParam = useMemo(() => new URLSearchParams(search).get('tab'), [search]);
  const initialTab = useMemo<PdaTab>(() => {
    if (rawTabParam === 'notes' || rawTabParam === 'contacts') return rawTabParam;
    if (rawTabParam === 'tasks' || rawTabParam === 'calendar' || rawTabParam === 'reminders') return 'calendar';
    return 'today';
  }, [rawTabParam]);
  const initialScheduleSubTab = useMemo<ScheduleSubTab>(() => {
    if (rawTabParam === 'tasks' || rawTabParam === 'reminders') return rawTabParam;
    return 'calendar';
  }, [rawTabParam]);
  const [tab, setTab] = useState<PdaTab>(initialTab);
  const [scheduleSubTab, setScheduleSubTab] = useState<ScheduleSubTab>(initialScheduleSubTab);
  const [anytimeTasksOpen, setAnytimeTasksOpen] = useState(false);
  const [showWeather, setShowWeather] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [activeParlorGame, setActiveParlorGame] = useState<ParlorGameId>('launcher');
  const [gameClosetOpen, setGameClosetOpen] = useState(false);
  const [store, setStore] = useState<PdaStore>(loadPdaStore);
  const [books, setBooks] = useState<Book[]>([]);
  const [displayPrefs, setDisplayPrefs] = useState<DisplayPrefs>(loadDisplayPrefs);
  const [showBackup, setShowBackup] = useState(false);
  const [showBible, setShowBible] = useState(false);
  const [bibleProgressTick, setBibleProgressTick] = useState(0);
  const [showVerseThread, setShowVerseThread] = useState(false);
  const [showStudyHelper, setShowStudyHelper] = useState(false);
  const [wednesdayTab, setWednesdayTab] = useState<'companion' | 'memory' | 'controls' | 'games'>('companion');
  const [wednesdayPrompt, setWednesdayPrompt] = useState('');
  const [showLearningHub, setShowLearningHub] = useState(false);
  const [learningSubject, setLearningSubject] = useState<SubjectId | undefined>(undefined);
  const [learningView, setLearningView] = useState<'guide' | 'notebook'>('guide');
  const [showAcademicStudio, setShowAcademicStudio] = useState(false);
  const [academicTab, setAcademicTab] = useState<AcademicTab>('flashcards');
  const [showOfficeSuite, setShowOfficeSuite] = useState(false);
  const [officeTab, setOfficeTab] = useState<'sheets' | 'slides' | 'zip' | 'vault'>('sheets');
  const [incomingVaultFile, setIncomingVaultFile] = useState<VaultFile | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showSystemCheck, setShowSystemCheck] = useState(false);
  const [showUsage, setShowUsage] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [dictWord, setDictWord] = useState<string | null>(null);
  const [detailReminder, setDetailReminder] = useState<PdaReminder | null>(null);
  const [dueAlert, setDueAlert] = useState<{ reminder: PdaReminder; windowTriggerAt: number } | null>(null);
  const [prayerLocLabel, setPrayerLocLabel] = useState<string>(() => loadPrayerLocation()?.label || '');
  const [prayerCityInput, setPrayerCityInput] = useState<string>(() => loadPrayerLocation()?.city || '');
  const [prayerTimes, setPrayerTimes] = useState<Record<PrayerKey, string>>(() => {
    const initial = loadPdaStore().reminders;
    const savedLoc = loadPrayerLocation();
    const calc =
      savedLoc && typeof savedLoc.lat === 'number' && typeof savedLoc.lng === 'number'
        ? calculatePrayerTimes(new Date(), savedLoc.lat, savedLoc.lng)
        : null;
    const map: Record<PrayerKey, string> = {
      fajr: calc?.fajr || '05:30',
      dhuhr: calc?.dhuhr || '12:15',
      asr: calc?.asr || '15:30',
      maghrib: calc?.maghrib || '17:45',
      isha: calc?.isha || '19:15',
    };
    for (const tpl of PRAYER_TEMPLATES) {
      const existing = initial.find(r => r.id === `prayer-${tpl.key}`);
      if (existing?.prayerMeta?.prayerTime) map[tpl.key] = existing.prayerMeta.prayerTime;
    }
    return map;
  });
  const [toast, setToast] = useState('');
  const taskImportRef = useRef<HTMLInputElement>(null);
  const calImportRef = useRef<HTMLInputElement>(null);
  const [importingCal, setImportingCal] = useState(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const isAndroid = useMemo(() => isRunningInAndroidApp(), []);
  const today = toLocalDateIso();

  // Study timer / session state
  const [timerBookId, setTimerBookId] = useState('');
  const [timerStartMs, setTimerStartMs] = useState<number | null>(null);
  const [timerElapsedSec, setTimerElapsedSec] = useState(0);
  const [sessionModal, setSessionModal] = useState<Partial<PdaStudySession> | null>(null);

  // Task state
  const [taskFilter, setTaskFilter] = useState<'active' | 'all' | 'done' | 'high'>('active');
  const [taskModal, setTaskModal] = useState<Partial<PdaTask> | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [eventModal, setEventModal] = useState<Partial<PdaEvent> | null>(null);
  const [eventWithReminder, setEventWithReminder] = useState(true);
  const [locBusy, setLocBusy] = useState(false);

  // Notes / Journal state
  const [noteFilter, setNoteFilter] = useState<'all' | 'note' | 'journal'>('all');
  const [noteQuery, setNoteQuery] = useState('');
  const [noteModal, setNoteModal] = useState<Partial<PdaNote> | null>(null);
  const [noteCardDrafts, setNoteCardDrafts] = useState<OfflineFlashcardCandidate[]>([]);
  const [homeSearch, setHomeSearch] = useState('');
  const [homeSearchHits, setHomeSearchHits] = useState<GlobalSearchHit[]>([]);
  const [showAllSearchHits, setShowAllSearchHits] = useState(false);
  const searchSeqRef = useRef(0);
  const [quietFocus, setQuietFocus] = useState<boolean>(loadQuietFocusMode);
  const globalSearchInputRef = useRef<HTMLInputElement>(null);
  const [noteFormatBusy, setNoteFormatBusy] = useState(false);
  const [showInkPad, setShowInkPad] = useState(true);
  const audioRecStateRef = useRef<{ active: boolean; elapsedMs: number }>({ active: false, elapsedMs: 0 });
  const photoGalleryRef = useRef<HTMLInputElement>(null);
  const photoCameraRef = useRef<HTMLInputElement>(null);

  // Reminders state
  const [remModal, setRemModal] = useState<{
    id?: string;
    title: string;
    body: string;
    date: string;
    time: string;
    repeat: ReminderRepeat;
    kind: ReminderKind;
  } | null>(null);

  // Contacts state
  const [contactQuery, setContactQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [roleFilter, setRoleFilter] = useState('All');
  const [contactModal, setContactModal] = useState<Partial<PdaContact> | null>(null);
  const [importingContacts, setImportingContacts] = useState(false);

  useEffect(() => {
    setTab(initialTab);
    setScheduleSubTab(initialScheduleSubTab);
    const params = new URLSearchParams(search);
    const act = params.get('action');
    if (act === 'wednesday') setShowStudyHelper(true);
    else if (act === 'bible') setShowBible(true);
  }, [initialTab, initialScheduleSubTab, search]);

  useEffect(() => {
    const onQuiet = () => setQuietFocus(loadQuietFocusMode());
    window.addEventListener('pocket-quiet-focus-changed', onQuiet);
    return () => window.removeEventListener('pocket-quiet-focus-changed', onQuiet);
  }, []);

  // Pixel Back Stack synchronization: Side Closet -> Parlor Game / Editor Modal -> Room -> Home
  const currentHistoryDepthRef = useRef(0);
  const pendingUiBackRef = useRef(0);

  const hasInnerModalOpen = Boolean(
    noteModal ||
      taskModal ||
      eventModal ||
      remModal ||
      contactModal ||
      sessionModal ||
      detailReminder ||
      sharePayload
  );
  const hasRoomOpen = Boolean(
    tab !== 'today' ||
      showWeather ||
      showGlobalSearch ||
      showStudyHelper ||
      showBible ||
      showLearningHub ||
      showAcademicStudio ||
      showOfficeSuite ||
      showSettings ||
      showSystemCheck ||
      showUsage ||
      showBackup ||
      dictWord !== null
  );
  const desiredBackDepth =
    (hasRoomOpen ? 1 : 0) +
    (hasInnerModalOpen || (showStudyHelper && wednesdayTab === 'games' && activeParlorGame !== 'launcher') ? 1 : 0) +
    (showStudyHelper && wednesdayTab === 'games' && activeParlorGame !== 'launcher' && gameClosetOpen ? 1 : 0);

  useEffect(() => {
    while (currentHistoryDepthRef.current < desiredBackDepth) {
      currentHistoryDepthRef.current += 1;
      try {
        window.history.pushState({ pocketDepth: currentHistoryDepthRef.current }, '', window.location.href);
      } catch {}
    }
  }, [desiredBackDepth]);

  const closeTopmostDoorway = () => {
    if (showStudyHelper && wednesdayTab === 'games' && activeParlorGame !== 'launcher' && gameClosetOpen) {
      setGameClosetOpen(false);
      return;
    }
    if (sharePayload) { setSharePayload(null); return; }
    if (noteModal) { setNoteModal(null); return; }
    if (taskModal) { setTaskModal(null); return; }
    if (eventModal) { setEventModal(null); return; }
    if (remModal) { setRemModal(null); return; }
    if (contactModal) { setContactModal(null); return; }
    if (sessionModal) { setSessionModal(null); return; }
    if (detailReminder) { setDetailReminder(null); return; }
    if (showStudyHelper && wednesdayTab === 'games' && activeParlorGame !== 'launcher') {
      setActiveParlorGame('launcher');
      return;
    }
    if (showWeather) { setShowWeather(false); return; }
    if (showGlobalSearch) { setShowGlobalSearch(false); return; }
    if (showStudyHelper) { setShowStudyHelper(false); setWednesdayPrompt(''); return; }
    if (showBible) { setShowBible(false); return; }
    if (showLearningHub) { setShowLearningHub(false); return; }
    if (showAcademicStudio) { setShowAcademicStudio(false); return; }
    if (showOfficeSuite) { setShowOfficeSuite(false); setIncomingVaultFile(null); return; }
    if (showSettings) { setShowSettings(false); return; }
    if (showSystemCheck) { setShowSystemCheck(false); return; }
    if (showUsage) { setShowUsage(false); return; }
    if (showBackup) { setShowBackup(false); return; }
    if (dictWord !== null) { setDictWord(null); return; }
    if (tab !== 'today') { setTab('today'); }
  };

  const stepBackUi = (customClose?: () => void) => {
    if (customClose) customClose();
    else closeTopmostDoorway();
    if (currentHistoryDepthRef.current > 0) {
      pendingUiBackRef.current += 1;
      currentHistoryDepthRef.current = Math.max(0, currentHistoryDepthRef.current - 1);
      try {
        window.history.back();
      } catch {}
    }
  };

  useEffect(() => {
    const onPopState = () => {
      if (pendingUiBackRef.current > 0) {
        pendingUiBackRef.current -= 1;
        return;
      }
      currentHistoryDepthRef.current = Math.max(0, currentHistoryDepthRef.current - 1);
      closeTopmostDoorway();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  });

  // Pixelbook Go / Desktop keyboard shortcuts: Ctrl/Cmd+K -> Global Search, Ctrl+/ -> Wednesday, Esc -> Close topmost doorway
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowGlobalSearch(true);
        window.setTimeout(() => globalSearchInputRef.current?.focus(), 40);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        setShowStudyHelper(v => !v);
      } else if (e.key === 'Escape') {
        if (desiredBackDepth > 0) {
          stepBackUi();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Flush unsaved Note Modal drafts when Android/iOS backgrounds
  useEffect(() => {
    const flush = () => {
      try {
        if (noteModal && (noteModal.title?.trim() || noteModal.body?.trim())) {
          localStorage.setItem('pocket-pda-draft-note-v1', JSON.stringify(noteModal));
        } else {
          localStorage.removeItem('pocket-pda-draft-note-v1');
        }
      } catch {}
    };
    window.addEventListener('pocket-flush-drafts', flush);
    return () => {
      window.removeEventListener('pocket-flush-drafts', flush);
    };
  }, [noteModal]);

  useEffect(() => {
    const q = homeSearch.trim();
    if (q.length < 2) {
      setHomeSearchHits([]);
      setShowAllSearchHits(false);
      return;
    }
    const seq = ++searchSeqRef.current;
    const tId = window.setTimeout(() => {
      void runGlobalOfflineSearch(q, store, books, lang).then(hits => {
        if (searchSeqRef.current === seq) {
          setHomeSearchHits(hits);
        }
      });
    }, 180);
    return () => {
      window.clearTimeout(tId);
    };
  }, [homeSearch, store, books, lang]);

  useEffect(() => {
    void getBooks()
      .then(list => {
        setBooks(list);
        void saveDailyRecoveryPointIfNeeded(list);
        list.forEach(b => {
          void loadIndexedBookPagesAsync(b.id);
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Usage tracker: pauses cleanly when backgrounded or idle (>60s)
  useEffect(() => {
    let lastActive = Date.now();
    const markActive = () => {
      lastActive = Date.now();
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    window.addEventListener('scroll', markActive, { passive: true });

    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActive > 60000) return;
      let activeFeature: TrackedFeature = 'notes';
      if (showBible) activeFeature = 'bible';
      else if (showLearningHub) activeFeature = 'learning';
      else if (showOfficeSuite) activeFeature = 'office';
      else if (dictWord !== null) activeFeature = 'dictionary';
      else if (showStudyHelper) activeFeature = 'wednesday';
      else if (showSettings || showUsage) activeFeature = 'settings';
      else if (tab === 'calendar') activeFeature = scheduleSubTab === 'tasks' ? 'tasks' : scheduleSubTab === 'reminders' ? 'reminders' : 'calendar';
      else if (tab === 'notes' || tab === 'contacts') {
        activeFeature = tab;
      } else {
        activeFeature = 'notes';
      }
      recordFeatureSeconds(activeFeature, 5);
    }, 5000);

    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.removeEventListener('scroll', markActive);
      window.clearInterval(id);
    };
  }, [tab, scheduleSubTab, showBible, showLearningHub, showOfficeSuite, dictWord, showStudyHelper, showSettings, showUsage]);

  // Sync spatial awareness snapshot for Wednesday across views and modals
  useEffect(() => {
    const activeModal = showBible
      ? 'bible'
      : showWeather
        ? 'weather'
        : showLearningHub
          ? 'learning'
          : showAcademicStudio
            ? 'academic'
            : showOfficeSuite
              ? 'office'
              : showSettings
                ? 'settings'
                : showSystemCheck
                  ? 'system-check'
                  : showUsage
                    ? 'usage'
                    : dictWord !== null
                      ? 'dictionary'
                      : showStudyHelper
                        ? 'wednesday'
                        : undefined;
    const subj = learningSubject ? SUBJECT_CENTERS.find(s => s.id === learningSubject) : undefined;
    setActiveDeskSnapshot({
      activeView: tab === 'today' ? 'home' : tab === 'calendar' ? scheduleSubTab : tab,
      activeModal,
      sideClosetOpen: Boolean(showStudyHelper && wednesdayTab === 'games' && activeParlorGame !== 'launcher' && gameClosetOpen),
      activeNote: noteModal?.body
        ? { id: noteModal.id || 'draft', title: noteModal.title || 'Active Note', body: noteModal.body }
        : null,
      activeSubject: subj ? { id: subj.id, title: subj.title } : null,
    });
  }, [
    tab,
    scheduleSubTab,
    showWeather,
    showBible,
    showLearningHub,
    showAcademicStudio,
    showOfficeSuite,
    showSettings,
    showSystemCheck,
    showUsage,
    dictWord,
    showStudyHelper,
    wednesdayTab,
    activeParlorGame,
    gameClosetOpen,
    noteModal,
    learningSubject,
  ]);

  // Listen for Wednesday companion actions (from floating bubble or modal)
  useEffect(() => {
    const applyAction = (action: WednesdayActionType) => {
      if (action.type === 'store-updated') {
        setStore(loadPdaStore());
        return;
      }
      if (action.type === 'open-bible') {
        setShowBible(true);
        return;
      }
      if (action.type === 'open-dictionary') {
        setDictWord(action.word || '');
        return;
      }
      if (action.type === 'open-learning') {
        setLearningSubject((action.subject as SubjectId) || undefined);
        setLearningView(action.view || 'guide');
        setShowLearningHub(true);
        return;
      }
      if (action.type === 'open-academic') {
        setAcademicTab(action.tab || 'flashcards');
        setShowAcademicStudio(true);
        return;
      }
      if (action.type === 'open-office') {
        setOfficeTab('sheets');
        setShowOfficeSuite(true);
        return;
      }
      if (action.type === 'open-settings') {
        setShowSettings(true);
        return;
      }
      if (action.type === 'open-system-check') {
        setShowSystemCheck(true);
        return;
      }
      if (action.type === 'open-usage') {
        setShowUsage(true);
        return;
      }
      if (action.type === 'open-calculator') {
        setShowCalculator(true);
        return;
      }
      if (action.type === 'open-weather') {
        setShowWeather(true);
        return;
      }
      if (action.type === 'open-memory') {
        setWednesdayTab('memory');
        setShowStudyHelper(true);
        return;
      }
      if (action.type === 'enable-prayers') {
        enableAllPrayerReminders();
        return;
      }
      if (action.type === 'open-book-page') {
        try {
          sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: action.bookId, page: action.page }));
        } catch {}
        setLocation(`/read/${action.bookId}`);
        return;
      }
      if (action.type === 'navigate') {
        if (action.target === '/library') {
          setLocation('/library');
        } else if (action.target === 'tasks' || action.target === 'reminders') {
          setScheduleSubTab(action.target);
          setTab('calendar');
        } else if (
          action.target === 'today' ||
          action.target === 'calendar' ||
          action.target === 'notes' ||
          action.target === 'contacts'
        ) {
          if (action.target === 'calendar') setScheduleSubTab('calendar');
          setTab(action.target);
        }
      }
    };

    try {
      const pendingRaw = sessionStorage.getItem('pocket-pending-wednesday-action');
      if (pendingRaw) {
        sessionStorage.removeItem('pocket-pending-wednesday-action');
        applyAction(JSON.parse(pendingRaw) as WednesdayActionType);
      }
    } catch {}

    const handler = (ev: Event) => {
      const action = (ev as CustomEvent<WednesdayActionType>).detail;
      if (action) applyAction(action);
    };
    window.addEventListener('pocket-wednesday-action', handler);
    return () => window.removeEventListener('pocket-wednesday-action', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setLocation]);

  // Handle files sent/opened via Android VIEW/SEND intents or PWA Share Target
  useEffect(() => {
    const processIncoming = async (payload: IncomingDeviceFile) => {
      if (!payload?.name || !payload?.base64) return;
      try {
        const bytes = base64ToBytes(payload.base64);
        if (payload.name.toLowerCase().endsWith('.pdf')) {
          const copy = new Uint8Array(bytes.byteLength);
          copy.set(bytes);
          const file = new File([copy.buffer], payload.name, { type: 'application/pdf' });
          const parsed = await readPdf(file);
          const bookObj: Book = {
            id: crypto.randomUUID(),
            ...parsed,
            genre: 'Imported',
            tags: ['imported'],
            pdf: file,
            currentPage: 1,
            addedAt: Date.now(),
            lastReadAt: null,
          };
          await saveBook(bookObj);
          setBooks(await getBooks());
          setToast(`Added "${parsed.title}" to Pocket Library.`);
          return;
        }
        const saved = await saveVaultFile({
          name: payload.name,
          mimeType: payload.mimeType || 'application/octet-stream',
          data: bytes,
          source: 'received',
        });
        setIncomingVaultFile(saved);
        setOfficeTab('vault');
        setShowOfficeSuite(true);
        setToast(`Opened "${payload.name}" in Universal File Suite.`);
      } catch {
        setToast(`Could not open "${payload.name}".`);
      }
    };

    window.__pocketIncomingFile = (jsonStr: string) => {
      try {
        void processIncoming(JSON.parse(jsonStr) as IncomingDeviceFile);
      } catch {}
    };

    if (window.AndroidBridge?.consumePendingIncomingFile) {
      const pending = window.AndroidBridge.consumePendingIncomingFile();
      if (pending) {
        try {
          void processIncoming(JSON.parse(pending) as IncomingDeviceFile);
        } catch {}
      }
    }

    // PWA Share Target check
    if (typeof caches !== 'undefined' && new URLSearchParams(window.location.search).has('received-share')) {
      void (async () => {
        try {
          const cache = await caches.open('pocket-pda-share-v1');
          const fileRes = await cache.match('/__shared_file__');
          if (fileRes) {
            const rawName = decodeURIComponent(fileRes.headers.get('X-Filename') || 'shared-file');
            const mimeType = fileRes.headers.get('Content-Type') || 'application/octet-stream';
            const buf = new Uint8Array(await fileRes.arrayBuffer());
            await cache.delete('/__shared_file__');
            const saved = await saveVaultFile({ name: rawName, mimeType, data: buf, source: 'pwa-share' });
            setIncomingVaultFile(saved);
            setOfficeTab('vault');
            setShowOfficeSuite(true);
            setToast(`Received "${rawName}" via Share.`);
          } else {
            const metaRes = await cache.match('/__shared_meta__');
            if (metaRes) {
              const meta = (await metaRes.json()) as { title?: string; text?: string; url?: string };
              await cache.delete('/__shared_meta__');
              const combined = [meta.text, meta.url].filter(Boolean).join('\n');
              if (combined) {
                const now = Date.now();
                const item: PdaNote = {
                  id: crypto.randomUUID(),
                  title: meta.title || 'Shared Note',
                  body: combined,
                  kind: 'note',
                  date: toLocalDateIso(),
                  pinned: false,
                  tags: ['shared'],
                  createdAt: now,
                  updatedAt: now,
                };
                updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
                setTab('notes');
                setToast('Saved shared text to Notes.');
              }
            }
          }
        } catch {}
      })();
    }

    return () => {
      window.__pocketIncomingFile = undefined;
    };
  }, []);

  useEffect(() => {
    if (timerStartMs === null) return;
    const id = window.setInterval(() => {
      setTimerElapsedSec(Math.max(0, Math.floor((Date.now() - timerStartMs) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerStartMs]);

  function updateStore(updater: (prev: PdaStore) => PdaStore) {
    setStore(prev => {
      const next = updater(prev);
      savePdaStore(next);
      return next;
    });
  }

  function dismissDueAlert() {
    if (!dueAlert) return;
    const { reminder, windowTriggerAt } = dueAlert;
    setDueAlert(null);
    markDueWindowDismissed(reminder.id, windowTriggerAt);
    dismissNativeNotification(reminder.id, windowTriggerAt);
    updateStore(s => ({
      ...s,
      reminders: s.reminders.map(r =>
        r.id === reminder.id ? { ...r, dismissedTriggerAt: windowTriggerAt } : r
      ),
    }));
  }

  // Foreground reminder watcher (for Chrome / PWA and in-app banner)
  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      const curStore = loadPdaStore();
      let fired: { reminder: PdaReminder; windowTriggerAt: number } | null = null;
      const toSync: PdaReminder[] = [];
      let changed = false;

      const nextReminders = curStore.reminders.map(r => {
        const alreadyDismissed =
          r.dismissedTriggerAt === r.triggerAt || isDueWindowDismissed(r.id, r.triggerAt);
        if (
          r.enabled &&
          r.triggerAt <= now &&
          (!r.lastFiredAt || now - r.lastFiredAt > 30000) &&
          !alreadyDismissed
        ) {
          changed = true;
          const windowTriggerAt = r.triggerAt;
          fired = { reminder: r, windowTriggerAt };
          const next = advanceReminderTime(r, now);
          toSync.push(next);
          return next;
        }
        return r;
      });

      if (changed) {
        const updated = { ...curStore, reminders: nextReminders };
        savePdaStore(updated);
        setStore(updated);
        for (const rem of toSync) syncNativeReminder(rem);
      }

      if (fired) {
        const due = fired as { reminder: PdaReminder; windowTriggerAt: number };
        setDueAlert(due);
        if (!isAndroid && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(due.reminder.title, {
              body: due.reminder.body || 'Pocket PDA Reminder',
              icon: '/icon-192.png',
              tag: `${due.reminder.id}-${due.windowTriggerAt}`,
            });
          } catch {}
        }
      }
    };
    checkDue();
    const id = window.setInterval(checkDue, 15000);
    return () => window.clearInterval(id);
  }, [isAndroid]);

  async function requestNotifications() {
    if (isAndroid && window.AndroidBridge?.requestNotificationPermission) {
      try {
        const res = await callAndroidAsync<{ ok?: boolean; error?: string }>(
          reqId => window.AndroidBridge?.requestNotificationPermission?.(reqId),
          20000
        );
        setToast(res.ok ? 'Pixel notifications enabled.' : res.error || 'Notification permission denied.');
      } catch {}
      return;
    }
    if (typeof Notification === 'undefined') {
      setToast('Browser notifications are not supported here.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      setToast(perm === 'granted' ? 'Notifications enabled.' : 'Notification permission not granted.');
    } catch {}
  }

  async function ensureAndroidNotifOptIn() {
    if (isAndroid && window.AndroidBridge?.requestNotificationPermission) {
      try {
        await callAndroidAsync<{ ok?: boolean }>(
          reqId => window.AndroidBridge?.requestNotificationPermission?.(reqId),
          20000
        );
      } catch {}
    }
  }

  // Derived data
  const bookTitleMap = useMemo(() => new Map(books.map(b => [b.id, b.title])), [books]);
  const recentBook = useMemo(() => {
    if (!books.length) return null;
    return [...books].sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt))[0];
  }, [books]);

  const activeTasks = useMemo(() => store.tasks.filter(t => !t.completed), [store.tasks]);
  const todayTasks = useMemo(
    () => activeTasks.filter(t => !t.dueDate || t.dueDate <= today),
    [activeTasks, today]
  );
  const todayEvents = useMemo(
    () => store.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [store.events, today]
  );
  const upcomingReminders = useMemo(
    () => store.reminders.filter(r => r.enabled).sort((a, b) => a.triggerAt - b.triggerAt),
    [store.reminders]
  );

  // Quick Task add
  function handleQuickTask(e: FormEvent) {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    const item: PdaTask = {
      id: crypto.randomUUID(),
      title,
      notes: '',
      dueDate: today,
      dueTime: '',
      priority: 'medium',
      completed: false,
      createdAt: Date.now(),
    };
    updateStore(s => ({ ...s, tasks: [item, ...s.tasks] }));
    setQuickTaskTitle('');
    setToast('Task added for today.');
  }

  function toggleTask(id: string) {
    let updatedTask: PdaTask | null = null;
    updateStore(s => ({
      ...s,
      tasks: s.tasks.map(t => {
        if (t.id !== id) return t;
        updatedTask = { ...t, completed: !t.completed, completedAt: !t.completed ? Date.now() : null };
        return updatedTask;
      }),
    }));
    if (updatedTask) syncTaskNativeAlarm(updatedTask);
  }

  function saveTaskModal(e: FormEvent) {
    e.preventDefault();
    if (!taskModal) return;
    const title = (taskModal.title || '').trim();
    if (!title) return;
    const taskId = taskModal.id || crypto.randomUUID();
    const item: PdaTask = {
      id: taskId,
      title,
      notes: (taskModal.notes || '').trim(),
      dueDate: taskModal.dueDate || '',
      dueTime: taskModal.dueTime || '',
      priority: taskModal.priority || 'medium',
      completed: Boolean(taskModal.completed),
      bookId: taskModal.bookId || undefined,
      layer: 'task',
      alarmRequestCode: taskModal.alarmRequestCode ?? computeAlarmRequestCode(`task-${taskId}`),
      createdAt: taskModal.createdAt || Date.now(),
      completedAt: taskModal.completedAt ?? null,
    };
    updateStore(s => ({
      ...s,
      tasks: taskModal.id ? s.tasks.map(t => (t.id === item.id ? item : t)) : [item, ...s.tasks],
    }));
    syncTaskNativeAlarm(item);
    setTaskModal(null);
    setToast('Task saved.');
  }

  function deleteTask(id: string) {
    const existing = store.tasks.find(t => t.id === id);
    cancelTaskNativeAlarm(id, existing?.alarmRequestCode);
    updateStore(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }));
    setToast('Task deleted.');
  }

  function saveEventModal(e: FormEvent) {
    e.preventDefault();
    if (!eventModal) return;
    const title = (eventModal.title || '').trim();
    if (!title) return;
    const eventId = eventModal.id || crypto.randomUUID();
    const item: PdaEvent = {
      id: eventId,
      title,
      date: eventModal.date || selectedDate,
      startTime: eventModal.startTime || '09:00',
      endTime: eventModal.endTime || '10:00',
      category: eventModal.category || 'study',
      location: (eventModal.location || '').trim(),
      notes: (eventModal.notes || '').trim(),
      layer: 'schedule',
      dueTime: eventModal.startTime || '09:00',
      alarmRequestCode: eventModal.alarmRequestCode ?? computeAlarmRequestCode(`evt-${eventId}`),
      createdAt: eventModal.createdAt || Date.now(),
    };
    let linkedRem: PdaReminder | null = null;
    const triggerAt = parseDateTimeToMs(item.date, item.startTime);
    const existingLinkedRem = store.reminders.find(r => r.id === `evt-${item.id}`);
    if ((eventWithReminder || existingLinkedRem) && triggerAt > Date.now()) {
      linkedRem = {
        id: `evt-${item.id}`,
        title: item.title,
        body: `${formatShortDate(item.date)} at ${item.startTime}${item.location ? ` · ${item.location}` : ''}`,
        triggerAt,
        repeat: 'none',
        enabled: existingLinkedRem ? existingLinkedRem.enabled : true,
        kind: 'event',
        layer: 'schedule',
        dueTime: item.startTime,
        alarmRequestCode: item.alarmRequestCode,
        createdAt: existingLinkedRem?.createdAt || Date.now(),
      };
    }
    updateStore(s => ({
      ...s,
      events: eventModal.id ? s.events.map(ev => (ev.id === item.id ? item : ev)) : [...s.events, item],
      reminders: linkedRem
        ? existingLinkedRem
          ? s.reminders.map(r => (r.id === linkedRem!.id ? linkedRem! : r))
          : [linkedRem, ...s.reminders]
        : s.reminders,
    }));
    if (linkedRem) syncNativeReminder(linkedRem);
    setEventModal(null);
    setToast(linkedRem ? 'Event & alarm saved.' : 'Event saved.');
  }

  function deleteEvent(id: string) {
    const existing = store.events.find(ev => ev.id === id);
    cancelNativeReminder(`evt-${id}`, existing?.alarmRequestCode);
    updateStore(s => ({
      ...s,
      events: s.events.filter(ev => ev.id !== id),
      reminders: s.reminders.filter(r => r.id !== `evt-${id}`),
    }));
    setToast('Event deleted.');
  }

  function saveNoteModal(e: FormEvent) {
    e.preventDefault();
    if (!noteModal) return;
    const body = (noteModal.body || '').trim();
    const title = (noteModal.title || '').trim();
    const hasInk = Boolean(noteModal.inkStrokes?.length || noteModal.inkImage);
    if (!body && !title && !hasInk && !noteModal.photoAttachment) return;
    const now = Date.now();
    const item: PdaNote = {
      id: noteModal.id || crypto.randomUUID(),
      title:
        title ||
        (noteModal.kind === 'journal'
          ? `Journal · ${formatShortDate(noteModal.date || today)}`
          : hasInk
            ? `Handwritten Note · ${formatShortDate(noteModal.date || today)}`
            : 'Quick Note'),
      body,
      kind: noteModal.kind || 'note',
      date: noteModal.date || today,
      pinned: Boolean(noteModal.pinned),
      tags: Array.isArray(noteModal.tags) ? noteModal.tags : [],
      inkStrokes: noteModal.inkStrokes,
      inkImage: noteModal.inkImage,
      audioDataUrl: noteModal.audioDataUrl,
      inkTimestamps: noteModal.inkTimestamps,
      displayMode: noteModal.displayMode || 'both',
      originalText: noteModal.originalText,
      photoAttachment: noteModal.photoAttachment,
      locationTag: noteModal.locationTag,
      bookId: noteModal.bookId || undefined,
      createdAt: noteModal.createdAt || now,
      updatedAt: now,
    };
    updateStore(s => ({
      ...s,
      notes: noteModal.id ? s.notes.map(n => (n.id === item.id ? item : n)) : [item, ...s.notes],
    }));
    setNoteModal(null);
    try { localStorage.removeItem('pocket-pda-draft-note-v1'); } catch {}
    setToast('Note saved.');
  }

  async function applyNoteFormatting(mode: NoteFormatMode) {
    if (!noteModal) return;
    const sourceText = (noteModal.body || noteModal.originalText || '').trim();
    if (!sourceText) {
      setToast('Convert handwriting or type some text first.');
      return;
    }
    setNoteFormatBusy(true);
    try {
      const prefs = loadStudyPrefs();
      const apiKey = loadGeminiApiKey();
      const res = await formatNoteWithHelper(sourceText, mode, {
        localOnly: prefs.localOnly,
        apiKey,
      });
      setNoteModal(prev =>
        prev
          ? {
              ...prev,
              originalText: prev.originalText ?? sourceText,
              body: res.text,
              displayMode: prev.displayMode === 'ink' ? 'both' : prev.displayMode || 'both',
            }
          : prev
      );
      setToast(res.usedAi ? 'Formatted with Gemini (original preserved).' : 'Formatted locally (original preserved).');
    } finally {
      setNoteFormatBusy(false);
    }
  }

  function sendChecklistToTasks() {
    if (!noteModal?.body) return;
    const lines = noteModal.body
      .split(/\r?\n/)
      .map(l => l.replace(/^(\[\s*\]|\[x\]|[-*•]|\d+[.)])\s*/i, '').trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const created: PdaTask[] = lines.slice(0, 15).map(title => ({
      id: crypto.randomUUID(),
      title,
      notes: `From note: ${noteModal.title || 'Untitled'}`,
      dueDate: today,
      dueTime: '',
      priority: 'medium',
      completed: false,
      bookId: noteModal.bookId,
      createdAt: Date.now(),
    }));
    updateStore(s => ({ ...s, tasks: [...created, ...s.tasks] }));
    setToast(`Added ${created.length} task${created.length === 1 ? '' : 's'} from note.`);
  }

  async function handleAttachPhoto(source: 'gallery' | 'camera') {
    if (isAndroid && window.AndroidBridge?.pickOrCapturePhoto) {
      try {
        const res = await callAndroidAsync<{ ok?: boolean; dataUrl?: string; error?: string }>(
          reqId => window.AndroidBridge?.pickOrCapturePhoto?.(reqId, source),
          45000
        );
        if (res.ok && res.dataUrl) {
          const mediaRef = await saveNoteMediaBlob('photo', res.dataUrl).catch(() => res.dataUrl!);
          setNoteModal(prev => (prev ? { ...prev, photoAttachment: mediaRef } : prev));
          setToast('Photo attached.');
        } else if (res.error && !res.error.includes('cancelled') && !res.error.includes('No photo')) {
          setToast(res.error);
        }
      } catch (err) {
        setToast((err as Error).message || 'Could not attach photo.');
      }
      return;
    }
    if (source === 'camera') photoCameraRef.current?.click();
    else photoGalleryRef.current?.click();
  }

  function handleWebPhotoFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 960;
        const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        void saveNoteMediaBlob('photo', dataUrl)
          .catch(() => dataUrl)
          .then(mediaRef => {
            setNoteModal(prev => (prev ? { ...prev, photoAttachment: mediaRef } : prev));
            setToast('Photo attached.');
          });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    if (photoGalleryRef.current) photoGalleryRef.current.value = '';
    if (photoCameraRef.current) photoCameraRef.current.value = '';
  }

  async function handleTagLocation(target: 'note' | 'event', mode: 'coarse' | 'precise') {
    setLocBusy(true);
    try {
      let tag: LocationTag | null = null;
      if (isAndroid && window.AndroidBridge?.requestCurrentLocation) {
        const res = await callAndroidAsync<{
          ok?: boolean;
          lat?: number;
          lng?: number;
          accuracy?: 'coarse' | 'precise';
          label?: string;
          error?: string;
        }>(reqId => window.AndroidBridge?.requestCurrentLocation?.(reqId, mode), 25000);
        if (!res.ok || typeof res.lat !== 'number' || typeof res.lng !== 'number') {
          setToast(res.error || 'Could not get location.');
          return;
        }
        tag = {
          lat: res.lat,
          lng: res.lng,
          accuracy: res.accuracy === 'precise' ? 'precise' : 'coarse',
          label: res.label || `${res.lat.toFixed(4)}, ${res.lng.toFixed(4)}`,
        };
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: mode === 'precise',
            timeout: 12000,
            maximumAge: 60000,
          })
        );
        tag = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: mode,
          label: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        };
      } else {
        setToast('Location is unavailable in this browser.');
        return;
      }

      if (target === 'note') {
        setNoteModal(prev => (prev ? { ...prev, locationTag: tag } : prev));
      } else {
        setEventModal(prev =>
          prev
            ? {
                ...prev,
                locationTag: tag,
                location: prev.location?.trim() ? prev.location : tag.label,
              }
            : prev
        );
      }
      setToast(`Tagged ${tag.accuracy} location: ${tag.label}`);
    } catch (err) {
      const code = (err as GeolocationPositionError)?.code;
      setToast(
        code === 1
          ? 'Location permission was denied.'
          : (err as Error).message || 'Could not determine location.'
      );
    } finally {
      setLocBusy(false);
    }
  }

  function togglePinNote(id: string) {
    updateStore(s => ({
      ...s,
      notes: s.notes.map(n => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  }

  function deleteNote(id: string) {
    updateStore(s => ({ ...s, notes: s.notes.filter(n => n.id !== id) }));
    setToast('Note deleted.');
  }

  function saveReminderModal(e: FormEvent) {
    e.preventDefault();
    if (!remModal) return;
    const title = remModal.title.trim();
    if (!title) return;
    void ensureAndroidNotifOptIn();
    let triggerAt = parseDateTimeToMs(remModal.date || today, remModal.time || '20:00');
    if (triggerAt <= Date.now() && remModal.repeat !== 'none') {
      const step = remModal.repeat === 'daily' ? 86400000 : 7 * 86400000;
      while (triggerAt <= Date.now()) triggerAt += step;
    }
    const remId = remModal.id || crypto.randomUUID();
    const item: PdaReminder = {
      id: remId,
      title,
      body: remModal.body.trim(),
      triggerAt,
      repeat: remModal.repeat,
      enabled: true,
      kind: remModal.kind,
      layer: 'reminder',
      dueTime: remModal.time || '20:00',
      alarmRequestCode: computeAlarmRequestCode(remId),
      createdAt: Date.now(),
    };
    updateStore(s => ({
      ...s,
      reminders: remModal.id ? s.reminders.map(r => (r.id === item.id ? item : r)) : [item, ...s.reminders],
    }));
    syncNativeReminder(item);
    setRemModal(null);
    setToast('Reminder scheduled.');
  }

  function addPresetReminder(preset: 'daily-reading' | 'gentle-nudge' | 'focus-break' | 'hydrate-break') {
    void ensureAndroidNotifOptIn();
    let item: PdaReminder;
    let msg: string;
    if (preset === 'daily-reading') {
      const target = new Date();
      target.setHours(20, 0, 0, 0);
      if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
      item = {
        id: crypto.randomUUID(),
        title: 'Daily Reading Time',
        body: recentBook ? `Continue "${recentBook.title}" (Page ${recentBook.currentPage})` : 'Time for a quiet reading session.',
        triggerAt: target.getTime(),
        repeat: 'daily',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      msg = 'Daily reading reminder set for 8:00 PM.';
    } else if (preset === 'gentle-nudge') {
      item = {
        id: crypto.randomUUID(),
        title: 'Gentle Reading Nudge',
        body: recentBook ? `Just a few pages of "${recentBook.title}" keeps momentum going.` : 'Ready for a calm 10-minute reading check-in?',
        triggerAt: Date.now() + 15 * 60 * 1000,
        repeat: 'none',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      msg = 'Gentle 15-minute reading nudge set.';
    } else if (preset === 'hydrate-break') {
      item = {
        id: crypto.randomUUID(),
        title: 'Study Stretch & Hydrate',
        body: 'Pause for 5 minutes, rest your eyes, and stretch.',
        triggerAt: Date.now() + 45 * 60 * 1000,
        repeat: 'none',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      msg = '45-minute break nudge scheduled.';
    } else {
      item = {
        id: crypto.randomUUID(),
        title: 'Study Focus Check-In',
        body: '25 minutes complete — review your highlights or take a short break.',
        triggerAt: Date.now() + 25 * 60 * 1000,
        repeat: 'none',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      msg = '25-minute study timer reminder set.';
    }
    updateStore(s => ({ ...s, reminders: [item, ...s.reminders] }));
    syncNativeReminder(item);
    setToast(msg);
  }

  function toggleReminder(id: string) {
    let toggled: PdaReminder | null = null;
    updateStore(s => ({
      ...s,
      reminders: s.reminders.map(r => {
        if (r.id !== id) return r;
        toggled = { ...r, enabled: !r.enabled };
        return toggled;
      }),
    }));
    if (toggled) {
      syncNativeReminder(toggled);
      if (!(toggled as PdaReminder).enabled) {
        dismissNativeNotification(id);
        setDueAlert(prev => (prev?.reminder.id === id ? null : prev));
      }
    }
  }

  function deleteReminder(id: string) {
    cancelNativeReminder(id);
    dismissNativeNotification(id);
    setDueAlert(prev => (prev?.reminder.id === id ? null : prev));
    updateStore(s => ({ ...s, reminders: s.reminders.filter(r => r.id !== id) }));
    setToast('Reminder removed.');
  }

  function saveContactModal(e: FormEvent) {
    e.preventDefault();
    if (!contactModal) return;
    const name = (contactModal.name || '').trim();
    if (!name) return;
    const item: PdaContact = {
      id: contactModal.id || crypto.randomUUID(),
      name,
      phone: (contactModal.phone || '').trim(),
      email: (contactModal.email || '').trim(),
      org: (contactModal.org || '').trim(),
      roleTag: (contactModal.roleTag || '').trim() || undefined,
      notes: (contactModal.notes || '').trim(),
      favorite: Boolean(contactModal.favorite),
      createdAt: contactModal.createdAt || Date.now(),
    };
    updateStore(s => ({
      ...s,
      contacts: contactModal.id ? s.contacts.map(c => (c.id === item.id ? item : c)) : [item, ...s.contacts],
    }));
    setContactModal(null);
    setToast('Contact saved.');
  }

  async function importPhoneContacts() {
    if (!isAndroid || !window.AndroidBridge?.requestContactsImport) {
      setToast('Phone contact import runs inside the Pocket PDA Pixel APK.');
      return;
    }
    setImportingContacts(true);
    try {
      const res = await callAndroidAsync<{
        ok?: boolean;
        contacts?: Array<{ name?: string; phone?: string; email?: string }>;
        error?: string;
      }>(reqId => window.AndroidBridge?.requestContactsImport?.(reqId), 30000);
      if (!res.ok || !Array.isArray(res.contacts)) {
        setToast(res.error || 'Could not import phone contacts.');
        return;
      }
      let added = 0;
      updateStore(s => {
        const existing = new Set(s.contacts.map(c => `${c.name.toLowerCase()}::${c.phone}`));
        const incoming: PdaContact[] = [];
        for (const raw of res.contacts!) {
          const name = (raw.name || '').trim();
          const phone = (raw.phone || '').trim();
          const email = (raw.email || '').trim();
          if (!name) continue;
          const key = `${name.toLowerCase()}::${phone}`;
          if (existing.has(key)) continue;
          existing.add(key);
          incoming.push({
            id: crypto.randomUUID(),
            name,
            phone,
            email,
            org: '',
            roleTag: 'Personal',
            notes: 'Imported from Pixel Contacts',
            favorite: false,
            createdAt: Date.now(),
          });
        }
        added = incoming.length;
        return { ...s, contacts: [...incoming, ...s.contacts] };
      });
      setToast(added > 0 ? `Imported ${added} contact${added === 1 ? '' : 's'}.` : 'All phone contacts are already on your list.');
    } catch (err) {
      setToast((err as Error).message || 'Contact import failed.');
    } finally {
      setImportingContacts(false);
    }
  }

  function saveStudySessionModal(e: FormEvent) {
    e.preventDefault();
    if (!sessionModal) return;
    const chosenBook = books.find(b => b.id === sessionModal.bookId);
    const bookTitle = (sessionModal.bookTitle || chosenBook?.title || 'General Study').trim();
    const item: PdaStudySession = {
      id: sessionModal.id || crypto.randomUUID(),
      bookId: sessionModal.bookId || undefined,
      bookTitle,
      minutes: Math.max(1, Number(sessionModal.minutes) || 15),
      pagesRead: Math.max(0, Number(sessionModal.pagesRead) || 0),
      notes: (sessionModal.notes || '').trim(),
      date: sessionModal.date || today,
      createdAt: Date.now(),
    };
    updateStore(s => ({ ...s, sessions: [item, ...s.sessions] }));
    setSessionModal(null);
    setToast(`Logged ${item.minutes} min study session.`);
  }

  function stopAndLogTimer() {
    if (timerStartMs === null) return;
    const mins = Math.max(1, Math.round((Date.now() - timerStartMs) / 60000));
    const chosen = books.find(b => b.id === timerBookId) || recentBook;
    setTimerStartMs(null);
    setTimerElapsedSec(0);
    setSessionModal({
      bookId: chosen?.id,
      bookTitle: chosen?.title || 'General Study',
      minutes: mins,
      pagesRead: 0,
      notes: '',
      date: today,
    });
  }

  function deleteContact(id: string) {
    updateStore(s => ({ ...s, contacts: s.contacts.filter(c => c.id !== id) }));
    setToast('Contact deleted.');
  }

  // Filtered lists
  const visibleTasks = useMemo(() => {
    const prioRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return store.tasks
      .filter(t => {
        if (taskFilter === 'active') return !t.completed;
        if (taskFilter === 'done') return t.completed;
        if (taskFilter === 'high') return !t.completed && t.priority === 'high';
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (prioRank[a.priority] !== prioRank[b.priority]) return prioRank[a.priority] - prioRank[b.priority];
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return b.createdAt - a.createdAt;
      });
  }, [store.tasks, taskFilter]);

  const calendarCells = useMemo(() => {
    const first = new Date(calMonth.year, calMonth.month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  const dayEvents = useMemo(
    () => store.events.filter(ev => ev.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [store.events, selectedDate]
  );
  const dayTasks = useMemo(
    () => store.tasks.filter(t => t.dueDate === selectedDate),
    [store.tasks, selectedDate]
  );

  const visibleNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    return store.notes
      .filter(n => {
        if (noteFilter !== 'all' && n.kind !== noteFilter) return false;
        if (!q) return true;
        return [n.title, n.body, ...n.tags].some(v => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [store.notes, noteFilter, noteQuery]);

  const contactRoles = useMemo(() => {
    const set = new Set<string>(CONTACT_ROLES);
    store.contacts.forEach(c => {
      if (c.roleTag) set.add(c.roleTag);
    });
    return ['All', ...Array.from(set)];
  }, [store.contacts]);

  const visibleContacts = useMemo(() => {
    const q = contactQuery.trim().toLowerCase();
    return store.contacts
      .filter(c => {
        if (favoritesOnly && !c.favorite) return false;
        if (roleFilter !== 'All' && (c.roleTag || '') !== roleFilter) return false;
        if (!q) return true;
        return [c.name, c.phone, c.email, c.org, c.roleTag || '', c.notes].some(v => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [store.contacts, contactQuery, favoritesOnly, roleFilter]);

  const todayStudyMinutes = useMemo(
    () => store.sessions.filter(s => s.date === today).reduce((acc, s) => acc + s.minutes, 0),
    [store.sessions, today]
  );
  const wordOfDay = useMemo(() => getWordOfTheDay(today, lang), [today, lang]);
  const wordHistoryCount = useMemo(() => loadWordHistory().length, [dictWord, today, lang]);
  const bibleProgress = useMemo(() => {
    void bibleProgressTick;
    return loadBibleProgress();
  }, [bibleProgressTick]);
  const bibleTotalVerses = getCanonTotalVerses(bibleProgress);
  const dailyVerse = useMemo(() => {
    void bibleProgressTick;
    return getDailyVerse(today);
  }, [today, bibleProgressTick]);
  const recentVerseThread = useMemo(() => {
    void bibleProgressTick;
    return getRecentDailyVerses(4, today);
  }, [today, bibleProgressTick]);

  function enableAllPrayerReminders(timesOverride?: Record<PrayerKey, string>) {
    void ensureAndroidNotifOptIn();
    const times = timesOverride ?? prayerTimes;
    const generated = PRAYER_TEMPLATES.map(tpl => buildPrayerReminder(tpl, times[tpl.key]));
    updateStore(s => {
      const nonPrayer = s.reminders.filter(r => !r.id.startsWith('prayer-'));
      return { ...s, reminders: [...generated, ...nonPrayer] };
    });
    for (const rem of generated) syncNativeReminder(rem);
    setToast('Enabled all 5 daily prayer reminders (5 min before prayer time).');
  }

  function updateSinglePrayerTime(key: PrayerKey, nextHHMM: string) {
    setPrayerTimes(prev => ({ ...prev, [key]: nextHHMM }));
    const tpl = PRAYER_TEMPLATES.find(p => p.key === key);
    if (!tpl) return;
    const existing = store.reminders.find(r => r.id === `prayer-${key}`);
    if (existing) {
      const rebuilt = buildPrayerReminder(tpl, nextHHMM);
      rebuilt.enabled = existing.enabled;
      updateStore(s => ({
        ...s,
        reminders: s.reminders.map(r => (r.id === rebuilt.id ? rebuilt : r)),
      }));
      syncNativeReminder(rebuilt);
    }
  }

  async function fetchPrayersByCity() {
    const raw = prayerCityInput.trim();
    if (!raw) {
      setToast('Enter a city (e.g. Riverside, US) to fetch AlAdhan times.');
      return;
    }
    setLocBusy(true);
    try {
      const parts = raw.split(',').map(s => s.trim()).filter(Boolean);
      const city = parts[0];
      const country = parts[1] || 'US';
      const res = await fetchAlAdhanPrayerTimes({ city, country, label: `${city}${country ? `, ${country}` : ''}` });
      savePrayerLocation({ city, country, label: res.label, source: 'aladhan-city' });
      setPrayerLocLabel(`${res.label} (${res.source === 'cache' ? 'AlAdhan cached' : 'AlAdhan'})`);
      setPrayerTimes(res.times);
      enableAllPrayerReminders(res.times);
    } catch (e) {
      setToast((e as Error).message || 'Could not fetch AlAdhan times for that city.');
    } finally {
      setLocBusy(false);
    }
  }

  async function calculatePrayersFromLocation() {
    setLocBusy(true);
    try {
      let coords: { lat: number; lng: number; label: string } | null = null;
      if (isAndroid && window.AndroidBridge?.requestCurrentLocation) {
        const res = await callAndroidAsync<{
          ok?: boolean;
          lat?: number;
          lng?: number;
          label?: string;
          error?: string;
        }>(reqId => window.AndroidBridge?.requestCurrentLocation?.(reqId, 'coarse'), 25000);
        if (!res.ok || typeof res.lat !== 'number' || typeof res.lng !== 'number') {
          setToast(res.error || 'Could not read location for prayer times.');
          return;
        }
        coords = { lat: res.lat, lng: res.lng, label: res.label || `${res.lat.toFixed(2)}, ${res.lng.toFixed(2)}` };
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000 })
        );
        coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
        };
      } else {
        setToast('Location unavailable; enter a city or adjust prayer times manually.');
        return;
      }
      const res = await fetchAlAdhanPrayerTimes({ lat: coords.lat, lng: coords.lng, label: coords.label });
      savePrayerLocation({
        lat: coords.lat,
        lng: coords.lng,
        label: res.label,
        source: res.source === 'solar' ? 'solar' : 'aladhan-coords',
      });
      setPrayerLocLabel(`${res.label} (${res.source === 'solar' ? 'Offline solar' : 'AlAdhan'})`);
      setPrayerTimes(res.times);
      enableAllPrayerReminders(res.times);
    } catch {
      setToast('Location permission denied; enter a city or adjust prayer times manually.');
    } finally {
      setLocBusy(false);
    }
  }

  async function handleTasksImportFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    try {
      const incoming = importTasksFromText(await file.text(), file.name);
      if (incoming.length === 0) {
        setToast('No tasks found in that file.');
        return;
      }
      let added = 0;
      updateStore(s => {
        const existing = new Set(s.tasks.map(t => `${t.title.toLowerCase()}::${t.dueDate}`));
        const fresh = incoming.filter(t => !existing.has(`${t.title.toLowerCase()}::${t.dueDate}`));
        added = fresh.length;
        return { ...s, tasks: [...fresh, ...s.tasks] };
      });
      setToast(added > 0 ? `Imported ${added} task${added === 1 ? '' : 's'}.` : 'All tasks from file are already present.');
    } catch {
      setToast('Could not import tasks file.');
    } finally {
      if (taskImportRef.current) taskImportRef.current.value = '';
    }
  }

  async function handleCalendarImportFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    try {
      const incoming = importCalendarFromText(await file.text());
      if (incoming.length === 0) {
        setToast('No calendar events found in that file.');
        return;
      }
      let added = 0;
      updateStore(s => {
        const existing = new Set(s.events.map(e => `${e.title.toLowerCase()}::${e.date}::${e.startTime}`));
        const fresh = incoming.filter(e => !existing.has(`${e.title.toLowerCase()}::${e.date}::${e.startTime}`));
        added = fresh.length;
        return { ...s, events: [...s.events, ...fresh] };
      });
      setToast(added > 0 ? `Imported ${added} calendar event${added === 1 ? '' : 's'}.` : 'All calendar events are already on your calendar.');
    } catch {
      setToast('Could not import calendar file.');
    } finally {
      if (calImportRef.current) calImportRef.current.value = '';
    }
  }

  async function importPhoneCalendar() {
    if (!isAndroid || !window.AndroidBridge?.requestCalendarImport) {
      calImportRef.current?.click();
      return;
    }
    setImportingCal(true);
    try {
      const res = await callAndroidAsync<{
        ok?: boolean;
        events?: Array<{ title?: string; dtstart?: number; dtend?: number; location?: string; description?: string }>;
        error?: string;
      }>(reqId => window.AndroidBridge?.requestCalendarImport?.(reqId), 30000);
      if (!res.ok || !Array.isArray(res.events)) {
        setToast(res.error || 'Could not import phone calendar.');
        return;
      }
      let added = 0;
      updateStore(s => {
        const existing = new Set(s.events.map(e => `${e.title.toLowerCase()}::${e.date}::${e.startTime}`));
        const incoming: PdaEvent[] = [];
        for (const raw of res.events!) {
          const title = (raw.title || '').trim();
          if (!title || !raw.dtstart) continue;
          const start = formatDateTimeLocal(raw.dtstart);
          const end = formatDateTimeLocal(raw.dtend || raw.dtstart + 3600000);
          const key = `${title.toLowerCase()}::${start.date}::${start.time}`;
          if (existing.has(key)) continue;
          existing.add(key);
          incoming.push({
            id: crypto.randomUUID(),
            title,
            date: start.date,
            startTime: start.time,
            endTime: end.time,
            category: 'personal',
            location: (raw.location || '').trim(),
            notes: (raw.description || 'Imported from Android Calendar').trim(),
            createdAt: Date.now(),
          });
        }
        added = incoming.length;
        return { ...s, events: [...s.events, ...incoming] };
      });
      setToast(added > 0 ? `Imported ${added} event${added === 1 ? '' : 's'} from Android Calendar.` : 'All recent device events are already imported.');
    } catch (e) {
      setToast((e as Error).message || 'Calendar import failed.');
    } finally {
      setImportingCal(false);
    }
  }

  const cardCls = isDark
    ? 'border-white/12 bg-[#1e2d26] text-[#e6e4d8]'
    : 'border-[#e4e2d8] bg-[#fffdf7] text-[#263e37]';
  const subText = isDark ? 'text-[#adc0b5]' : 'text-[#556a61]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#7f8d85]';

  const containerWidth = displayPrefs.wideLayout ? 'max-w-6xl' : 'max-w-4xl';

  return (
    <main className="min-h-[100dvh] w-full overflow-x-clip pb-28">
      <div className="app-grain" aria-hidden="true" />

      <header
        className={`relative z-20 border-b backdrop-blur-sm ${
          isDark ? 'border-white/10 bg-[#15201b]/95' : 'border-[#e3e0d3] bg-[#f6f4ec]/95'
        }`}
      >
        <div className={`mx-auto flex ${containerWidth} items-center justify-between gap-2 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-3 sm:px-8 sm:py-3.5 ${displayPrefs.compactLandscape ? 'landscape-compact-header' : ''}`}>
          <button
            type="button"
            onClick={() => setTab('today')}
            className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-inherit"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-[#45695a] text-[#f5f3ec] shadow-sm sm:h-11 sm:w-11 sm:rounded-[14px]">
              <Home size={18} />
            </span>
            <span className="min-w-0">
              <span className="font-display block text-[19px] leading-tight sm:text-[22px]">Pocket PDA</span>
              <span className={`mt-0.5 block text-[10px] font-bold uppercase tracking-[.12em] ${subText}`}>
                {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                <span className="hidden sm:inline"> · Mark II</span>
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <select
              aria-label="App language"
              data-testid="select-app-language"
              value={lang}
              onChange={e => setLang(e.target.value as AppLang)}
              className={`h-8 rounded-full border px-2 text-[11px] font-bold outline-none transition sm:h-9 sm:px-3 sm:text-xs ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              {(['en', 'es', 'fr'] as AppLang[]).map(code => (
                <option key={code} value={code}>
                  {APP_LANG_LABELS[code].code} · {APP_LANG_LABELS[code].name}
                </option>
              ))}
            </select>
            <button
              type="button"
              data-testid="button-quiet-focus"
              title="Toggle Quiet Focus / Sabbath Mode"
              onClick={() => saveQuietFocusMode(!quietFocus)}
              className={`hidden h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition sm:inline-flex sm:h-9 ${
                quietFocus
                  ? 'border-[#45695a] bg-[#45695a] text-white'
                  : isDark
                    ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]'
                    : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <span>{quietFocus ? 'Quiet On' : 'Quiet'}</span>
            </button>
            <button
              type="button"
              data-testid="button-pda-search"
              aria-label="Search all tools (Ctrl+K)"
              title="Search all tools (Ctrl+K)"
              onClick={() => {
                setShowGlobalSearch(true);
                window.setTimeout(() => globalSearchInputRef.current?.focus(), 40);
              }}
              className={`grid h-8 w-8 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <Search size={15} />
            </button>
            <button
              type="button"
              data-testid="button-pda-backup"
              aria-label="Backup and restore"
              onClick={() => setShowBackup(true)}
              className={`inline-flex h-8 items-center gap-1 rounded-full border px-2 text-xs font-semibold transition sm:h-9 sm:px-3 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <Download size={14} />
              <span className="hidden sm:inline">{t('backup')}</span>
            </button>
            <button
              type="button"
              data-testid="button-pda-system-check"
              aria-label="System Check Diagnostic"
              title="System Check Diagnostic"
              onClick={() => setShowSystemCheck(true)}
              className={`grid h-8 w-8 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <Activity size={15} />
            </button>
            <button
              type="button"
              data-testid="button-pda-settings"
              aria-label="Settings"
              onClick={() => setShowSettings(true)}
              className={`grid h-8 w-8 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <Settings size={15} />
            </button>
            <button
              type="button"
              aria-label={`Theme mode: ${themeMode} (tap to cycle)`}
              title={`Theme: ${themeMode}`}
              onClick={() => {
                const next = themeMode === 'auto' ? 'light' : themeMode === 'light' ? 'dark' : 'auto';
                setThemeMode(next);
                setToast(`Theme: ${next === 'auto' ? 'Automatic Day/Night' : next === 'dark' ? 'Dark' : 'Light'}`);
              }}
              className={`grid h-8 w-8 place-items-center rounded-full border transition sm:h-9 sm:w-9 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              {themeMode === 'auto' ? <Monitor size={14} /> : isDark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium md:flex ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#a4b2a9]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#687970]'
              }`}
            >
              <ShieldCheck size={14} className="text-[#557567]" />
              <span>{t('onThisDevice')}</span>
            </div>
          </div>
        </div>
      </header>

      {dueAlert && (
        <div className={`relative z-20 mx-auto mt-4 ${containerWidth} px-3.5 sm:px-8`}>
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#8da078] bg-[#45695a] p-4 text-white shadow-lg">
            <div className="flex min-w-0 items-start gap-3">
              <BellRing size={20} className="mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">Reminder Due</p>
                <p className="text-sm font-semibold">{dueAlert.reminder.title}</p>
                {dueAlert.reminder.prayerMeta ? (
                  <div className="space-y-1 text-xs opacity-95">
                    <p><strong>1) Title:</strong> {dueAlert.reminder.title}</p>
                    <p><strong>2) English Meaning:</strong> {dueAlert.reminder.prayerMeta.translation}</p>
                    <p><strong>3) Daily Cycle Window ({dueAlert.reminder.prayerMeta.prayerTime}):</strong> {dueAlert.reminder.prayerMeta.windowMeaning}</p>
                    <p className="italic"><strong>4) Prayer in Christ:</strong> {dueAlert.reminder.prayerMeta.christPrayer}</p>
                  </div>
                ) : (
                  dueAlert.reminder.body && <p className="whitespace-pre-wrap text-xs opacity-90">{dueAlert.reminder.body}</p>
                )}
                <div className="pt-1.5">
                  <button
                    type="button"
                    data-testid="button-dismiss-due-alert"
                    onClick={dismissDueAlert}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold text-white hover:bg-white/30"
                  >
                    <Check size={12} /> Dismiss / Mark Handled
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss due reminder"
              onClick={dismissDueAlert}
              className="shrink-0 rounded-full p-1 hover:bg-white/15"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <section className={`relative z-10 mx-auto mt-4 min-w-0 overflow-x-clip ${containerWidth} pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:mt-5 sm:px-8`}>
        {tab === 'today' && (
          <div className="space-y-5">
            {/* Compact Weather Bubble right above Holy Bible */}
            <CompactWeatherBubble isDark={isDark} onOpenWeather={() => setShowWeather(true)} />

            <div>
              <p className={`mb-2.5 text-[10px] font-bold uppercase tracking-[.18em] ${subText}`}>{t('apps')}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {/* Full-Width Top Bible Tile spanning both columns */}
                <div className={`col-span-2 w-full min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm ${cardCls}`}>
                  <button
                    type="button"
                    data-testid="button-open-bible"
                    onClick={() => setShowBible(true)}
                    className="flex w-full min-w-0 items-center gap-3 text-left"
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#45695a] text-white shadow-sm">
                      <BookOpen size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                        Holy Bible · {bibleProgress.completedVerses.toLocaleString()} / {bibleTotalVerses.toLocaleString()} verses
                      </p>
                      <p className="text-sm font-semibold leading-snug">
                        {dailyVerse.reference} — {dailyVerse.theme}
                      </p>
                      <p className={`text-[11px] ${subText}`}>{dailyVerse.bookLocation}</p>
                      {dailyVerse.canonBookmarkLabel && (
                        <p className={`text-[10px] font-semibold opacity-75 ${subText}`}>{dailyVerse.canonBookmarkLabel}</p>
                      )}
                    </div>
                  </button>

                  {bibleProgress.completedVerses >= bibleTotalVerses && (
                    <div className="mt-2.5 rounded-xl bg-[#45695a] px-3 py-2 text-xs font-semibold text-white">
                      Bible Canon Completed! Every verse ({bibleTotalVerses.toLocaleString()}) has been read.
                    </div>
                  )}

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Listen to daily verse"
                      onClick={() =>
                        speakUtterance({
                          text: `${dailyVerse.reference}. ${dailyVerse.text}`,
                          lang: 'en',
                          rate: 1,
                          preferMale: true,
                          source: 'bible',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold"
                    >
                      <Volume2 size={12} /> {t('listen')}
                    </button>
                    <button
                      type="button"
                      aria-label="Listen slowly to daily verse"
                      onClick={() =>
                        speakUtterance({
                          text: `${dailyVerse.reference}. ${dailyVerse.text}`,
                          lang: 'en',
                          rate: 0.7,
                          preferMale: true,
                          source: 'bible',
                        })
                      }
                      className="rounded-full border border-current/25 px-2.5 py-1 text-[11px] font-semibold"
                    >
                      0.7x
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBible(true)}
                      className="rounded-full bg-[#45695a] px-3.5 py-1 text-[11px] font-semibold text-white"
                    >
                      Open Bible
                    </button>
                  </div>

                  <div className="paper-grain-surface mt-3 rounded-xl border border-current/12 bg-black/[0.025] p-3">
                    <p className="font-display text-sm leading-relaxed">&ldquo;{dailyVerse.text}&rdquo;</p>
                    <p className={`mt-1 text-xs ${subText}`}>{dailyVerse.reflection}</p>
                    <p className={`mt-1 text-[11px] font-medium ${subText}`}>{dailyVerse.arcConnection}</p>
                    <div className="mt-2 rounded-lg border border-[#45695a]/20 bg-white/50 p-2 dark:bg-black/20">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#36594d] dark:text-[#b7d6c6]">
                          Prayer of the Day (Direct to God)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakUtterance({
                              text: dailyVerse.prayerOfTheDay,
                              lang: 'en',
                              rate: 1,
                              preferMale: true,
                              source: 'bible',
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          <Volume2 size={10} /> {t('listen')}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed">{dailyVerse.prayerOfTheDay}</p>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const now = Date.now();
                          const item: PdaNote = {
                            id: crypto.randomUUID(),
                            title: `Scripture (${dailyVerse.arcStep}): ${dailyVerse.reference}`,
                            body: `"${dailyVerse.text}"\n— ${dailyVerse.reference}\n\n${dailyVerse.reflection}\n\nPrayer of the Day:\n${dailyVerse.prayerOfTheDay}`,
                            kind: 'journal',
                            date: today,
                            pinned: false,
                            tags: ['bible', 'religion'],
                            createdAt: now,
                            updatedAt: now,
                          };
                          updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
                          setToast(`Saved ${dailyVerse.reference} to Notes.`);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-current/25 px-2.5 py-1 text-[10px] font-semibold"
                      >
                        <Plus size={11} /> Save Verse
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowVerseThread(v => !v)}
                        className="text-[11px] font-bold text-[#2b5845] underline underline-offset-2 dark:text-[#98d4b4]"
                      >
                        {showVerseThread ? 'Hide Verse Thread' : 'View Daily Verse Thread'}
                      </button>
                    </div>

                    {showVerseThread && (
                      <div className="mt-2.5 space-y-1.5 border-t border-current/10 pt-2.5">
                        {recentVerseThread.slice(1).map(item => (
                          <div key={`${item.date}-${item.verse.verseNumber}`} className="text-[11px]">
                            <span className="font-semibold text-[#2b5845] dark:text-[#98d4b4]">
                              Verse {item.verse.verseNumber.toLocaleString()} · {item.verse.reference}
                            </span>{' '}
                            <span className={subText}>({item.date})</span> —{' '}
                            <span className="italic">&ldquo;{item.verse.text}&rdquo;</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Remaining Apps in 2-column half-width grid underneath */}
                <Link
                  href="/library"
                  data-testid="app-tile-library"
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center no-underline transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#45695a] text-white shadow-sm">
                    <BookOpen size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('pocketLibrary')}</span>
                  <span className={`text-[10px] ${subText}`}>
                    {books.length} {books.length === 1 ? 'book' : 'books'}
                  </span>
                </Link>

                <button
                  type="button"
                  data-testid="app-tile-learning"
                  onClick={() => {
                    setLearningSubject(undefined);
                    setLearningView('guide');
                    setShowLearningHub(true);
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#4e6b8a] text-white shadow-sm">
                    <GraduationCap size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('learningHub')}</span>
                  <span className={`text-[10px] ${subText}`}>6 Subject Centers</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-office"
                  onClick={() => {
                    setOfficeTab('sheets');
                    setShowOfficeSuite(true);
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#2f6f5e] text-white shadow-sm">
                    <FileSpreadsheet size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('sheetsAndSlides')}</span>
                  <span className={`text-[10px] ${subText}`}>.xlsx · .pptx · .zip</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-calendar"
                  onClick={() => {
                    setScheduleSubTab('calendar');
                    setTab('calendar');
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#3d6d7a] text-white shadow-sm">
                    <CalendarIcon size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('calendar')}</span>
                  <span className={`text-[10px] ${subText}`}>
                    {todayEvents.length} events · {activeTasks.length} tasks · {upcomingReminders.length} alerts
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-notes"
                  onClick={() => setTab('notes')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#8c6d46] text-white shadow-sm">
                    <NotebookPen size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('notesAndJournal')}</span>
                  <span className={`text-[10px] ${subText}`}>{store.notes.length}</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-contacts"
                  onClick={() => setTab('contacts')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#576075] text-white shadow-sm">
                    <Users size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('contacts')}</span>
                  <span className={`text-[10px] ${subText}`}>{store.contacts.length}</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-wednesday"
                  onClick={() => {
                    setWednesdayTab('companion');
                    setShowStudyHelper(true);
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#54755e] text-white shadow-sm">
                    <Sparkles size={20} />
                  </span>
                  <span className="text-xs font-semibold tracking-wider">W.E.D.N.E.S.D.A.Y.</span>
                  <span className={`text-[10px] ${subText}`}>Companion · Study · Games</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-usage"
                  onClick={() => setShowUsage(true)}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#6a6378] text-white shadow-sm">
                    <BarChart3 size={20} />
                  </span>
                  <span className="text-xs font-semibold">{t('usageInsights')}</span>
                  <span className={`text-[10px] ${subText}`}>Time &amp; Insights</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-academic"
                  onClick={() => {
                    setAcademicTab('flashcards');
                    setShowAcademicStudio(true);
                  }}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#3c6e60] text-white shadow-sm">
                    <Layers size={20} />
                  </span>
                  <span className="text-xs font-semibold">Academic Studio</span>
                  <span className={`text-[10px] ${subText}`}>Cards · Syllabus · Cite</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-calculator"
                  onClick={() => setShowCalculator(true)}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#47606b] text-white shadow-sm">
                    <Calculator size={20} />
                  </span>
                  <span className="text-xs font-semibold">Calculator</span>
                  <span className={`text-[10px] ${subText}`}>Standard · Sci · Graph · Eng</span>
                </button>

                {/* Bottom Full-Width Settings & Sync Bookend Tile */}
                <button
                  type="button"
                  data-testid="app-tile-settings"
                  onClick={() => setShowSettings(true)}
                  className={`col-span-2 flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#55635d] text-white shadow-sm">
                      <Settings size={20} />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold">Settings &amp; Sync</span>
                      <span className={`block truncate text-[11px] ${subText}`}>Keys · Drive / iCloud Backup · Recovery Points · Prayer Alerts · Updates</span>
                    </div>
                  </div>
                  <ChevronRight size={17} className="shrink-0 opacity-55" />
                </button>
              </div>
            </div>

            <form onSubmit={handleQuickTask} className={`flex gap-2 rounded-2xl border p-3 shadow-sm ${cardCls}`}>
              <input
                type="text"
                value={quickTaskTitle}
                onChange={e => setQuickTaskTitle(e.target.value)}
                placeholder={t('quickAddTask')}
                className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`}
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={15} /> {t('add')}
              </button>
            </form>

            {recentBook && (
              <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${cardCls}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#45695a] text-white">
                    <BookOpen size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>{t('continueReading')}</p>
                    <p className="truncate text-sm font-semibold">{recentBook.title}</p>
                    <p className={`text-xs ${subText}`}>
                      Page {recentBook.currentPage} / {recentBook.totalPages}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/read/${recentBook.id}`}
                  className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white no-underline"
                >
                  {t('openBook')}
                </Link>
              </div>
            )}

            <div className={`rounded-2xl border p-4 ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>{t('studyCompanion')}</p>
                  <h2 className="font-display text-lg">{t('studyTrackerTitle')}</h2>
                  <p className={`text-xs ${subText}`}>{todayStudyMinutes} min · {store.sessions.length} session{store.sessions.length === 1 ? '' : 's'}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="button-open-dictionary"
                    onClick={() => setDictWord('')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3.5 py-2 text-xs font-semibold"
                  >
                    <BookMarked size={14} /> {t('dictionary')}
                  </button>
                  <button
                    type="button"
                    data-testid="button-open-study-helper"
                    onClick={() => setShowStudyHelper(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white shadow-sm"
                  >
                    <Sparkles size={14} /> {t('studyHelper')}
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-current/10 pt-3">
                {books.length > 0 && (
                  <select
                    value={timerBookId || recentBook?.id || ''}
                    onChange={e => setTimerBookId(e.target.value)}
                    disabled={timerStartMs !== null}
                    className={`min-w-0 flex-1 basis-[180px] rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  >
                    <option value="">General Study (no book)</option>
                    {books.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                )}
                {timerStartMs === null ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!timerBookId && recentBook) setTimerBookId(recentBook.id);
                      setTimerStartMs(Date.now());
                      setTimerElapsedSec(0);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Play size={13} /> {t('startTimer')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopAndLogTimer}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#b24b3a] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <Square size={12} fill="currentColor" /> Stop ({formatElapsed(timerElapsedSec)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const chosen = books.find(b => b.id === (timerBookId || recentBook?.id)) || recentBook;
                    setSessionModal({
                      bookId: chosen?.id,
                      bookTitle: chosen?.title || 'General Study',
                      minutes: 25,
                      pagesRead: 0,
                      notes: '',
                      date: today,
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-2 text-xs font-semibold"
                >
                  <Plus size={13} /> {t('logSession')}
                </button>
              </div>

              {store.sessions.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {store.sessions.slice(0, 3).map(sess => (
                    <div key={sess.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{sess.bookTitle}</p>
                        <p className={`text-[11px] ${subText}`}>
                          {formatShortDate(sess.date)} · {sess.minutes} min{sess.pagesRead > 0 ? ` · ${sess.pagesRead} pages` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete session"
                        onClick={() => updateStore(s => ({ ...s, sessions: s.sessions.filter(x => x.id !== sess.id) }))}
                        className="shrink-0 rounded-full p-1 text-[#b24b3a] opacity-70 hover:opacity-100"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={`rounded-2xl border p-4 ${cardCls}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    {t('wordOfTheDay')} ({APP_LANG_LABELS[lang].code}) · {formatShortDate(today)}
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline gap-2">
                    <h2 className="font-display text-2xl capitalize">{wordOfDay.word}</h2>
                    {wordOfDay.phonetic && <span className={`text-xs ${subText}`}>{wordOfDay.phonetic}</span>}
                    {wordOfDay.meanings[0]?.partOfSpeech && (
                      <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                        {wordOfDay.meanings[0].partOfSpeech}
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={t('listen')}
                      onClick={() => pronounceWord(wordOfDay.word, lang, 1)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                    >
                      <Volume2 size={11} /> {t('listen')}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('listen')} ${t('listenSlow')}`}
                      onClick={() => pronounceWord(wordOfDay.word, lang, 0.68)}
                      className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                    >
                      0.7x
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDictWord(wordOfDay.word)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold"
                >
                  <BookMarked size={12} /> {t('thesaurus')} ({wordHistoryCount})
                </button>
              </div>
              {wordOfDay.meanings[0]?.definitions[0] && (
                <div className="mt-2 space-y-1 text-xs">
                  <p className="leading-relaxed">{wordOfDay.meanings[0].definitions[0].definition}</p>
                  {wordOfDay.meanings[0].definitions[0].example && (
                    <p className={`italic ${subText}`}>&ldquo;{wordOfDay.meanings[0].definitions[0].example}&rdquo;</p>
                  )}
                </div>
              )}
              {wordOfDay.relatedWords.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1">
                  <span className={`mr-1 text-[10px] font-bold uppercase ${subText}`}>{t('synonyms')}:</span>
                  {wordOfDay.relatedWords.slice(0, 5).map(syn => (
                    <button
                      key={syn}
                      type="button"
                      onClick={() => setDictWord(syn)}
                      className="rounded-full border border-current/15 px-2 py-0.5 text-[11px] font-medium hover:bg-black/5"
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowInkPad(false);
                    setNoteModal({
                      title: `${t('wordOfTheDay')}: ${wordOfDay.word}`,
                      body: formatLexicalNoteBody(wordOfDay),
                      kind: 'journal',
                      date: today,
                      pinned: false,
                      displayMode: 'text',
                      inkStrokes: [],
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-[11px] font-semibold text-white"
                >
                  <Plus size={12} /> {t('addToNote')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const item: PdaTask = {
                      id: crypto.randomUUID(),
                      title: `${t('practice')}: ${wordOfDay.word}`,
                      notes: wordOfDay.meanings[0]?.definitions[0]?.definition || '',
                      dueDate: today,
                      dueTime: '',
                      priority: 'low',
                      completed: false,
                      createdAt: Date.now(),
                    };
                    updateStore(s => ({ ...s, tasks: [item, ...s.tasks] }));
                    setToast(`Added task for "${wordOfDay.word}".`);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold"
                >
                  <CheckSquare size={12} /> {t('createStudyTask')}
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg">{t('todaysTasks')}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleSubTab('tasks');
                      setTab('calendar');
                    }}
                    className="text-xs font-semibold text-[#45695a] underline underline-offset-2"
                  >
                    {t('manage')}
                  </button>
                </div>
                {todayTasks.length === 0 ? (
                  <p className={`py-4 text-xs ${subText}`}>{t('allCaughtUp')}</p>
                ) : (
                  <div className="space-y-2">
                    {todayTasks.slice(0, 5).map(t => (
                      <div key={t.id} className="flex items-center gap-2.5 rounded-xl border border-current/10 px-3 py-2">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={`Complete ${t.title}`}
                          className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-[#45695a]"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium">{t.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? PRIORITY_BADGE[t.priority].dark : PRIORITY_BADGE[t.priority].light
                          }`}
                        >
                          {PRIORITY_BADGE[t.priority].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg">{t('todaysSchedule')}</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setScheduleSubTab('calendar');
                      setTab('calendar');
                    }}
                    className="text-xs font-semibold text-[#45695a] underline underline-offset-2"
                  >
                    {t('calendar')}
                  </button>
                </div>
                {todayEvents.length === 0 ? (
                  <p className={`py-4 text-xs ${subText}`}>{t('noEventsToday')}</p>
                ) : (
                  <div className="space-y-2">
                    {todayEvents.map(ev => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{ev.title}</p>
                          <p className={`text-[11px] ${subText}`}>
                            {ev.startTime}–{ev.endTime}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? CATEGORY_BADGE[ev.category].dark : CATEGORY_BADGE[ev.category].light
                          }`}
                        >
                          {CATEGORY_BADGE[ev.category].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'calendar' && (
          <SpatialRoomShell
            breadcrumbs={['Home', 'Calendar']}
            title="Calendar & Schedule"
            subtitle="Unified Calendar, Tasks & Reminders"
            onBack={() => stepBackUi(() => setTab('today'))}
            contentClassName="mx-auto flex w-full max-w-5xl flex-col gap-4 px-3.5 py-4 sm:px-6 sm:py-5"
          >
            {/* Three clean schedule tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {([
                ['calendar', 'Calendar', CalendarIcon, todayEvents.length],
                ['tasks', 'Tasks', CheckSquare, activeTasks.length],
                ['reminders', 'Reminders', Bell, upcomingReminders.length],
              ] as const).map(([subId, label, Icon, count]) => (
                <button
                  key={subId}
                  type="button"
                  data-testid={`schedule-tab-${subId}`}
                  onClick={() => setScheduleSubTab(subId)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    scheduleSubTab === subId ? 'bg-[#45695a] text-white shadow-sm' : `border ${cardCls}`
                  }`}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                  {count > 0 && !quietFocus && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        scheduleSubTab === subId ? 'bg-white/20 text-white' : 'bg-[#45695a]/15 text-[#45695a]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {scheduleSubTab === 'tasks' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(['active', 'high', 'all', 'done'] as const).map(f => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTaskFilter(f)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                          taskFilter === f ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                        }`}
                      >
                        {f === 'high' ? 'High Priority' : f}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      ref={taskImportRef}
                      type="file"
                      accept=".ics,.csv,.txt,.json,text/csv,text/calendar,text/plain,application/json"
                      className="hidden"
                      onChange={e => void handleTasksImportFile(e.target.files)}
                    />
                    <button
                      type="button"
                      onClick={() => taskImportRef.current?.click()}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                    >
                      <Upload size={14} /> {t('importFile')}
                    </button>
                    <button
                      type="button"
                      data-testid="button-new-task"
                      onClick={() => setTaskModal({ title: '', notes: '', dueDate: today, dueTime: '', priority: 'medium' })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Plus size={15} /> {t('newTask')}
                    </button>
                  </div>
                </div>

                {visibleTasks.length === 0 ? (
                  <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                    <CheckSquare size={26} className="mx-auto opacity-50" />
                    <p className="mt-2 font-display text-xl">No tasks here</p>
                    <p className={`mt-1 text-xs ${subText}`}>Tap &ldquo;New Task&rdquo; to add a to-do or study goal.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleTasks.map(t => (
                      <div key={t.id} className={`flex items-start gap-3 rounded-2xl border p-3.5 ${cardCls}`}>
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={t.completed ? 'Mark incomplete' : 'Mark complete'}
                          className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                            t.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                          }`}
                        >
                          {t.completed && <Check size={13} />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`text-sm font-semibold ${t.completed ? 'line-through opacity-55' : ''}`}>
                              {t.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isDark ? PRIORITY_BADGE[t.priority].dark : PRIORITY_BADGE[t.priority].light
                              }`}
                            >
                              {PRIORITY_BADGE[t.priority].label}
                            </span>
                          </div>
                          {t.notes && <p className={`mt-1 text-xs ${subText}`}>{t.notes}</p>}
                          <div className={`mt-1.5 flex flex-wrap items-center gap-3 text-[11px] ${subText}`}>
                            {t.dueDate && (
                              <span className="inline-flex items-center gap-1">
                                <CalendarIcon size={11} />
                                {formatShortDate(t.dueDate)}
                                {t.dueTime ? ` · ${t.dueTime}` : ''}
                              </span>
                            )}
                            {t.bookId && bookTitleMap.get(t.bookId) && (
                              <Link href={`/read/${t.bookId}`} className="inline-flex items-center gap-1 text-[#45695a] underline">
                                <BookOpen size={11} />
                                {bookTitleMap.get(t.bookId)}
                              </Link>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          {t.dueDate && (
                            <button
                              type="button"
                              title="Add to Phone Calendar / Alarm (.ics)"
                              aria-label="Add to Phone Calendar / Alarm (.ics)"
                              onClick={() => {
                                downloadIcsCalendarEvent(
                                  {
                                    title: t.title,
                                    description: t.notes || 'Pocket PDA Task',
                                    date: t.dueDate,
                                    timeHHMM: t.dueTime || '09:00',
                                    durationMinutes: 30,
                                    alarmMinutesBefore: 15,
                                  },
                                  `task-${t.dueDate}.ics`
                                );
                                setToast('Downloaded .ics alarm for your phone calendar.');
                              }}
                              className="rounded-full p-2 opacity-70 hover:bg-black/5 hover:opacity-100"
                            >
                              <CalendarPlus size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label="Remind me"
                            onClick={() => {
                              setRemModal({
                                title: t.title,
                                body: t.notes || 'Task reminder',
                                date: t.dueDate || today,
                                time: t.dueTime || '09:00',
                                repeat: 'none',
                                kind: 'task',
                              });
                            }}
                            className="rounded-full p-2 opacity-70 hover:bg-black/5 hover:opacity-100"
                          >
                            <Bell size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Edit task"
                            onClick={() => setTaskModal(t)}
                            className="rounded-full p-2 opacity-70 hover:bg-black/5 hover:opacity-100"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete task"
                            onClick={() => deleteTask(t.id)}
                            className="rounded-full p-2 text-[#b24b3a] opacity-75 hover:bg-black/5 hover:opacity-100"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {scheduleSubTab === 'calendar' && (() => {
              const monthMarkers = getMonthDayMarkers(store, calMonth.year, calMonth.month);
              const unifiedItems = projectUnifiedDayItems(store, selectedDate);
              const unscheduledTasks = getUnscheduledTasks(store);
              return (
                <div className="space-y-4">
                  <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
                    <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                      <div className="mb-3 flex items-center justify-between">
                        <button
                          type="button"
                          aria-label="Previous month"
                          onClick={() =>
                            setCalMonth(m => (m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 }))
                          }
                          className="rounded-full p-2 hover:bg-black/5"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <h2 className="font-display text-lg">
                          {new Date(calMonth.year, calMonth.month, 1).toLocaleDateString(undefined, {
                            month: 'long',
                            year: 'numeric',
                          })}
                        </h2>
                        <button
                          type="button"
                          aria-label="Next month"
                          onClick={() =>
                            setCalMonth(m => (m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 }))
                          }
                          className="rounded-full p-2 hover:bg-black/5"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>
                      <div className={`mb-2 grid grid-cols-7 text-center text-[10px] font-bold uppercase ${subText}`}>
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                          <span key={d}>{d}</span>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {calendarCells.map((cell, idx) => {
                          if (!cell.iso || !cell.day) return <div key={`empty-${idx}`} className="h-11" />;
                          const iso = cell.iso;
                          const markers = monthMarkers.get(iso);
                          const hasEvent = Boolean(markers?.events);
                          const hasTask = Boolean(markers?.tasks);
                          const hasReminder = Boolean(markers?.reminders);
                          const isSelected = selectedDate === iso;
                          const isToday = iso === today;
                          return (
                            <button
                              key={iso}
                              type="button"
                              onClick={() => setSelectedDate(iso)}
                              className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                                isSelected
                                  ? 'bg-[#45695a] text-white'
                                  : isToday
                                    ? 'border border-[#45695a] text-[#45695a]'
                                    : 'hover:bg-black/5'
                              }`}
                            >
                              <span>{cell.day}</span>
                              {(hasEvent || hasTask || hasReminder) && (
                                <span className="mt-0.5 flex gap-0.5">
                                  {hasEvent && <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-white' : 'bg-[#45695a]'}`} />}
                                  {hasTask && <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-[#fef08a]' : 'bg-[#d97706]'}`} />}
                                  {hasReminder && <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-[#fecaca]' : 'bg-[#a66854]'}`} />}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h2 className="font-display text-lg">{formatShortDate(selectedDate)}</h2>
                          <p className={`text-[11px] ${subText}`}>
                            {dayEvents.length} event{dayEvents.length === 1 ? '' : 's'} · {dayTasks.length} task
                            {dayTasks.length === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            ref={calImportRef}
                            type="file"
                            accept=".ics,.json,.txt,text/calendar,application/json,text/plain"
                            className="hidden"
                            onChange={e => void handleCalendarImportFile(e.target.files)}
                          />
                          {isAndroid && (
                            <button
                              type="button"
                              disabled={importingCal}
                              onClick={() => void importPhoneCalendar()}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${cardCls}`}
                            >
                              <Upload size={12} /> {importingCal ? '…' : 'Device'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => calImportRef.current?.click()}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${cardCls}`}
                          >
                            <Upload size={12} /> .ics
                          </button>
                          <button
                            type="button"
                            onClick={() => setTaskModal({ title: '', notes: '', dueDate: selectedDate, dueTime: '', priority: 'medium' })}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${cardCls}`}
                          >
                            <Plus size={12} /> Task
                          </button>
                          <button
                            type="button"
                            data-testid="button-new-event"
                            onClick={() => {
                              setEventWithReminder(true);
                              setEventModal({
                                title: '',
                                date: selectedDate,
                                startTime: '09:00',
                                endTime: '10:00',
                                category: 'study',
                                location: '',
                                notes: '',
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            <Plus size={13} /> {t('newEvent')}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {unifiedItems.map(item => {
                          if (item.layer === 'schedule' && item.eventRef) {
                            const ev = item.eventRef;
                            return (
                              <div key={item.key} className="rounded-xl border border-current/10 p-3 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <span
                                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                        isDark ? CATEGORY_BADGE[ev.category].dark : CATEGORY_BADGE[ev.category].light
                                      }`}
                                    >
                                      {CATEGORY_BADGE[ev.category].label}
                                    </span>
                                    <p className="mt-1 text-sm font-semibold">{ev.title}</p>
                                    <p className={`mt-0.5 flex items-center gap-1 ${subText}`}>
                                      <Clock size={11} /> {ev.startTime} – {ev.endTime}
                                    </p>
                                    {ev.location && (
                                      <p className={`mt-0.5 flex items-center gap-1 ${subText}`}>
                                        <MapPin size={11} /> {ev.location}
                                      </p>
                                    )}
                                    {ev.notes && <p className="mt-1 opacity-80">{ev.notes}</p>}
                                  </div>
                                  <div className="flex gap-1">
                                    <button type="button" onClick={() => setEventModal(ev)} className="rounded-full p-1.5 hover:bg-black/5">
                                      <Pencil size={13} />
                                    </button>
                                    <button type="button" onClick={() => deleteEvent(ev.id)} className="rounded-full p-1.5 text-[#b24b3a] hover:bg-black/5">
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          if (item.layer === 'task' && item.taskRef) {
                            const tItem = item.taskRef;
                            return (
                              <div key={item.key} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                                <div className="flex min-w-0 items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleTask(tItem.id)}
                                    className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                                      tItem.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                                    }`}
                                  >
                                    {tItem.completed && <Check size={11} />}
                                  </button>
                                  <div className="min-w-0">
                                    <p className={`truncate font-semibold ${tItem.completed ? 'line-through opacity-55' : ''}`}>
                                      {tItem.title}
                                    </p>
                                    <p className={`text-[10px] ${subText}`}>Task · {item.timeLabel}</p>
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                    isDark ? PRIORITY_BADGE[tItem.priority].dark : PRIORITY_BADGE[tItem.priority].light
                                  }`}
                                >
                                  {PRIORITY_BADGE[tItem.priority].label}
                                </span>
                              </div>
                            );
                          }
                          if (item.layer === 'reminder' && item.reminderRef) {
                            const rem = item.reminderRef;
                            return (
                              <div key={item.key} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                                <button type="button" onClick={() => setDetailReminder(rem)} className="min-w-0 flex-1 text-left">
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded-full bg-[#a66854]/15 px-2 py-0.5 text-[10px] font-bold text-[#a66854]">
                                      {item.isPrayer ? 'Prayer Alert' : 'Reminder'}
                                    </span>
                                    <span className="truncate font-semibold">{rem.title}</span>
                                  </div>
                                  <p className={`mt-0.5 text-[10px] ${subText}`}>{item.timeLabel}{item.subtitle ? ` · ${item.subtitle}` : ''}</p>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleReminder(rem.id)}
                                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                                    rem.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-65'
                                  }`}
                                >
                                  {rem.enabled ? 'On' : 'Off'}
                                </button>
                              </div>
                            );
                          }
                          return null;
                        })}

                        {unifiedItems.length === 0 && (
                          <p className={`py-8 text-center text-xs ${subText}`}>Nothing scheduled on this day yet.</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Anytime / Unscheduled Tasks Strip */}
                  <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                    <button
                      type="button"
                      data-testid="toggle-anytime-tasks"
                      onClick={() => setAnytimeTasksOpen(v => !v)}
                      className="flex w-full items-center justify-between gap-2 text-left"
                    >
                      <div>
                        <span className="text-xs font-bold">Anytime / Unscheduled Tasks ({unscheduledTasks.length})</span>
                        <span className={`ml-2 text-[11px] ${subText}`}>Tasks without a fixed calendar date</span>
                      </div>
                      <ChevronDown size={16} className={`transition-transform ${anytimeTasksOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {anytimeTasksOpen && (
                      <div className="mt-3 space-y-2 border-t border-current/10 pt-3">
                        {unscheduledTasks.length === 0 ? (
                          <p className={`text-xs ${subText}`}>No undated tasks right now.</p>
                        ) : (
                          unscheduledTasks.map(tItem => (
                            <div key={tItem.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                              <div className="flex min-w-0 items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleTask(tItem.id)}
                                  className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                                    tItem.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                                  }`}
                                >
                                  {tItem.completed && <Check size={11} />}
                                </button>
                                <span className={`truncate font-medium ${tItem.completed ? 'line-through opacity-55' : ''}`}>
                                  {tItem.title}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                <button type="button" onClick={() => setTaskModal(tItem)} className="rounded-full p-1 opacity-70 hover:opacity-100">
                                  <Pencil size={12} />
                                </button>
                                <button type="button" onClick={() => deleteTask(tItem.id)} className="rounded-full p-1 text-[#b24b3a] opacity-75 hover:opacity-100">
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {scheduleSubTab === 'reminders' && (
              <div className="space-y-4">
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${cardCls}`}>
                  <div>
                    <p className="text-sm font-semibold">
                      {isAndroid ? 'Pixel Native Alarms Active' : 'Browser & In-App Reminders'}
                    </p>
                    <p className={`text-xs ${subText}`}>
                      {isAndroid
                        ? 'Scheduled reminders trigger real Android notifications on your Pixel even when the app is closed.'
                        : 'Enable browser notifications for background alerts while Pocket PDA is open.'}
                    </p>
                  </div>
                  {isAndroid ? (
                    <button
                      type="button"
                      onClick={() => void requestNotifications()}
                      className="rounded-full border border-current/20 px-3.5 py-2 text-xs font-semibold"
                    >
                      Check Notification Permission
                    </button>
                  ) : (
                    notifPerm !== 'granted' && (
                      <button
                        type="button"
                        onClick={() => void requestNotifications()}
                        className="rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                      >
                        Enable Notifications
                      </button>
                    )
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => addPresetReminder('daily-reading')}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${cardCls}`}
                    >
                      <BookOpen size={14} /> + Daily Reading (8 PM)
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetReminder('gentle-nudge')}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${cardCls}`}
                    >
                      <Bell size={14} /> + 15m Gentle Nudge
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetReminder('focus-break')}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${cardCls}`}
                    >
                      <Clock size={14} /> + 25m Focus Timer
                    </button>
                    <button
                      type="button"
                      onClick={() => addPresetReminder('hydrate-break')}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${cardCls}`}
                    >
                      <Clock size={14} /> + 45m Break Nudge
                    </button>
                  </div>
                  <button
                    type="button"
                    data-testid="button-new-reminder"
                    onClick={() => {
                      const def = formatDateTimeLocal(Date.now() + 60 * 60 * 1000);
                      setRemModal({
                        title: '',
                        body: '',
                        date: def.date,
                        time: def.time,
                        repeat: 'none',
                        kind: 'custom',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Plus size={15} /> {t('newReminder')}
                  </button>
                </div>

                <div className={`rounded-2xl border p-4 ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                        5-Minute-Prior Daily Prayer Reminders · AlAdhan + Offline Solar
                      </p>
                      <h2 className="font-display text-lg">Fajr, Dhuhr, Asr, Maghrib &amp; Isha Windows</h2>
                      {prayerLocLabel && <p className={`text-[11px] ${subText}`}>Source: {prayerLocLabel}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={locBusy}
                        onClick={() => void calculatePrayersFromLocation()}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                      >
                        <LocateFixed size={12} /> {locBusy ? 'Loading…' : 'GPS / AlAdhan'}
                      </button>
                      <button
                        type="button"
                        data-testid="button-enable-prayer-reminders"
                        onClick={() => enableAllPrayerReminders()}
                        className="rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Enable All 5 (5m Prior)
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={prayerCityInput}
                      onChange={e => setPrayerCityInput(e.target.value)}
                      placeholder="City, Country (e.g. Riverside, US)…"
                      className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      disabled={locBusy}
                      onClick={() => void fetchPrayersByCity()}
                      className="shrink-0 rounded-xl border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
                    >
                      Fetch AlAdhan City Times
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {PRAYER_TEMPLATES.map(tpl => (
                      <label key={tpl.key} className="block rounded-xl border border-current/15 p-2 text-xs">
                        <span className="block font-semibold">{tpl.name}</span>
                        <span className={`block text-[10px] ${subText}`}>{tpl.translation}</span>
                        <input
                          type="time"
                          value={prayerTimes[tpl.key]}
                          onChange={e => updateSinglePrayerTime(tpl.key, e.target.value)}
                          className={`mt-1 w-full min-w-0 rounded-lg border px-2 py-1 text-xs outline-none ${inputCls}`}
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {store.reminders.length === 0 ? (
                  <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                    <Bell size={26} className="mx-auto opacity-50" />
                    <p className="mt-2 font-display text-xl">No reminders scheduled</p>
                    <p className={`mt-1 text-xs ${subText}`}>Add a daily reading alarm, 5-min-prior prayer reminder, or custom reminder above.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {store.reminders
                      .slice()
                      .sort((a, b) => a.triggerAt - b.triggerAt)
                      .map(r => (
                        <div key={r.id} className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 ${cardCls}`}>
                          <button
                            type="button"
                            onClick={() => setDetailReminder(r)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`text-sm font-semibold ${!r.enabled ? 'opacity-50' : ''}`}>{r.title}</span>
                              {r.repeat !== 'none' && (
                                <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                                  {r.repeat}
                                </span>
                              )}
                            </div>
                            {r.prayerMeta ? (
                              <div className="mt-1.5 space-y-1 text-xs">
                                <p>
                                  <span className="font-semibold">1) Title:</span> {r.title}
                                </p>
                                <p>
                                  <span className="font-semibold">2) Meaning:</span> {r.prayerMeta.translation}
                                </p>
                                <p className={subText}>
                                  <span className="font-semibold">3) Window ({r.prayerMeta.prayerTime}):</span> {r.prayerMeta.windowMeaning}
                                </p>
                                <p className="italic leading-relaxed">
                                  <span className="font-semibold not-italic">4) Prayer in Christ:</span> {r.prayerMeta.christPrayer}
                                </p>
                              </div>
                            ) : (
                              r.body && <p className={`mt-0.5 whitespace-pre-wrap text-xs ${subText}`}>{r.body}</p>
                            )}
                            <p className={`mt-1.5 text-[11px] ${subText}`}>
                              Next alert:{' '}
                              {new Date(r.triggerAt).toLocaleString(undefined, {
                                month: 'short',
                                day: 'numeric',
                                hour: 'numeric',
                                minute: '2-digit',
                              })}
                              {!r.enabled ? ' · Paused / completed' : ''}
                            </p>
                          </button>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              title="Add to Phone Calendar / Alarm (.ics)"
                              aria-label="Add to Phone Calendar / Alarm (.ics)"
                              onClick={() => {
                                const dt = new Date(r.triggerAt);
                                downloadIcsCalendarEvent(
                                  {
                                    title: r.title,
                                    description: r.prayerMeta
                                      ? `${r.prayerMeta.translation} — ${r.prayerMeta.christPrayer}`
                                      : r.body || 'Pocket PDA Reminder',
                                    date: toLocalDateIso(dt),
                                    timeHHMM: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
                                    durationMinutes: 15,
                                    alarmMinutesBefore: 5,
                                    repeatDaily: r.repeat === 'daily',
                                  },
                                  `reminder-${r.id.slice(0, 8)}.ics`
                                );
                                setToast('Downloaded .ics calendar alarm.');
                              }}
                              className="rounded-full border border-current/20 px-2 py-1 text-[10px] font-semibold hover:bg-black/5"
                            >
                              .ics
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleReminder(r.id)}
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                r.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-70'
                              }`}
                            >
                              {r.enabled ? 'On' : 'Off'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteReminder(r.id)}
                              className="rounded-full p-2 text-[#b24b3a] hover:bg-black/5"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </SpatialRoomShell>
        )}

        {tab === 'notes' && (
          <SpatialRoomShell
            breadcrumbs={['Home', 'Notes & Journal']}
            title="Notes & Journal"
            subtitle="InkPad · Lecture Audio Sync · Templates · Flashcards"
            onBack={() => stepBackUi(() => setTab('today'))}
          >
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <label className="relative min-w-0 flex-1 basis-full sm:basis-auto sm:max-w-xs">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="search"
                    value={noteQuery}
                    onChange={e => setNoteQuery(e.target.value)}
                    placeholder={t('searchNotes')}
                    className={`w-full rounded-full border py-2 pl-9 pr-4 text-xs outline-none ${inputCls}`}
                  />
                </label>
                {(['all', 'note', 'journal'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNoteFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                      noteFilter === f ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                    }`}
                  >
                    {f === 'journal' ? t('dailyJournal') : f === 'note' ? t('notes') : f}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDictWord('')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                >
                  <BookMarked size={14} /> {t('dictionary')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowInkPad(true);
                    setNoteModal({ title: `${t('dailyJournal')} · ${formatShortDate(today)}`, body: '', kind: 'journal', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                >
                  <FileText size={14} /> {t('dailyJournal')}
                </button>
                <button
                  type="button"
                  data-testid="button-new-note"
                  onClick={() => {
                    setShowInkPad(true);
                    setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={15} /> {t('quickNote')}
                </button>
              </div>
            </div>

            {visibleNotes.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <NotebookPen size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No notes yet</p>
                <p className={`mt-1 text-xs ${subText}`}>Write with a stylus or finger, attach photos, or start today&apos;s journal entry.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleNotes.map(n => (
                  <article key={n.id} className={`flex min-w-0 flex-col justify-between rounded-2xl border p-4 ${cardCls}`}>
                    <div>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                            {n.kind === 'journal' ? `Journal · ${formatShortDate(n.date)}` : 'Note'}
                          </span>
                          {n.inkImage && (
                            <span className="rounded-full bg-[#8c6d46]/15 px-2 py-0.5 text-[10px] font-semibold text-[#8c6d46]">
                              {n.displayMode === 'ink' ? 'Ink only' : 'Ink'}
                            </span>
                          )}
                          {n.audioDataUrl && (
                            <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-semibold text-[#45695a]">
                              Audio{n.inkTimestamps?.length ? ` · ${n.inkTimestamps.length} sync` : ''}
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            aria-label="Share note"
                            onClick={() =>
                              setSharePayload({
                                title: n.title || 'Pocket PDA Note',
                                text: `${n.title}\n\n${n.body || ''}`.trim(),
                                filename: `${(n.title || 'note').replace(/[^a-z0-9-_ ]/gi, '').trim() || 'note'}.txt`,
                                mimeType: 'text/plain;charset=utf-8',
                              })
                            }
                            className="rounded-full p-1 opacity-70 hover:opacity-100"
                          >
                            <Share2 size={13} />
                          </button>
                          <button
                            type="button"
                            aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                            onClick={() => togglePinNote(n.id)}
                            className={`rounded-full p-1 ${n.pinned ? 'text-[#45695a]' : 'opacity-50 hover:opacity-100'}`}
                          >
                            <Pin size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowInkPad(Boolean(n.inkStrokes?.length || n.inkImage));
                              setNoteModal(n);
                            }}
                            className="rounded-full p-1 opacity-70 hover:opacity-100"
                          >
                            <Pencil size={13} />
                          </button>
                          <button type="button" onClick={() => deleteNote(n.id)} className="rounded-full p-1 text-[#b24b3a] opacity-75 hover:opacity-100">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-sm font-semibold">{n.title}</h3>
                      {n.inkImage && n.displayMode !== 'text' && (
                        <img
                          src={n.inkImage}
                          alt="Handwritten note"
                          className="mt-2 max-h-36 w-full rounded-xl border border-current/10 bg-[#fffdf8] object-contain"
                        />
                      )}
                      {n.photoAttachment && (
                        <NotePhotoPreview
                          src={n.photoAttachment}
                          alt="Attached photo"
                          className="mt-2 max-h-36 w-full rounded-xl border border-current/10 object-cover"
                        />
                      )}
                      {n.body && n.displayMode !== 'ink' && (
                        <div className={`mt-1.5 whitespace-pre-wrap text-xs leading-relaxed ${subText}`}>
                          {parseTextWithCitations(n.body).map((seg, idx) => {
                            if (seg.type === 'citation' && seg.page && seg.bookTitle) {
                              const matchBook =
                                (n.bookId ? books.find(b => b.id === n.bookId) : undefined) ||
                                books.find(b => b.title.toLowerCase() === seg.bookTitle!.toLowerCase()) ||
                                books.find(b => b.title.toLowerCase().includes(seg.bookTitle!.toLowerCase()));
                              if (matchBook) {
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => {
                                      try {
                                        sessionStorage.setItem(
                                          'pocket-jump-page',
                                          JSON.stringify({ id: matchBook.id, page: seg.page! })
                                        );
                                      } catch {}
                                      setLocation(`/read/${matchBook.id}`);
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
                        </div>
                      )}
                      {(n.locationTag || (n.bookId && bookTitleMap.get(n.bookId))) && (
                        <div className={`mt-2 flex flex-wrap gap-2 text-[10px] ${subText}`}>
                          {n.locationTag && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2 py-0.5">
                              <MapPin size={10} /> {n.locationTag.label} ({n.locationTag.accuracy})
                            </span>
                          )}
                          {n.bookId && bookTitleMap.get(n.bookId) && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2 py-0.5">
                              <BookOpen size={10} /> {bookTitleMap.get(n.bookId)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <p className={`mt-3 text-[10px] ${subText}`}>
                      Updated {new Date(n.updatedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
          </SpatialRoomShell>
        )}

        {tab === 'contacts' && (
          <SpatialRoomShell
            breadcrumbs={['Home', 'Contacts']}
            title="Contacts"
            subtitle="Study partners, professors & personal directory"
            onBack={() => stepBackUi(() => setTab('today'))}
          >
          <div className="space-y-4">
            <div className="space-y-2.5">
              <label className="relative block w-full">
                <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="search"
                  value={contactQuery}
                  onChange={e => setContactQuery(e.target.value)}
                  placeholder={t('searchContacts')}
                  className={`w-full rounded-full border py-2.5 pl-9 pr-4 text-xs outline-none ${inputCls}`}
                />
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={importingContacts}
                  onClick={() => void importPhoneContacts()}
                  className={`inline-flex min-w-0 items-center justify-center gap-1.5 rounded-full border px-2.5 py-2 text-[11px] font-semibold disabled:opacity-50 sm:text-xs ${cardCls}`}
                >
                  <Users size={14} className="shrink-0" />
                  <span className="truncate">{importingContacts ? 'Importing…' : t('importFromPhone')}</span>
                </button>
                <button
                  type="button"
                  data-testid="button-new-contact"
                  onClick={() => setContactModal({ name: '', phone: '', email: '', org: '', roleTag: 'Study Partner', notes: '', favorite: false })}
                  className="inline-flex min-w-0 items-center justify-center gap-1.5 rounded-full bg-[#45695a] px-2.5 py-2 text-[11px] font-semibold text-white sm:text-xs"
                >
                  <UserPlus size={14} className="shrink-0" />
                  <span className="truncate">{t('addContact')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFavoritesOnly(f => !f)}
                  className={`inline-flex min-w-0 items-center justify-center gap-1 rounded-full px-2.5 py-2 text-[11px] font-semibold sm:text-xs ${
                    favoritesOnly ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                  }`}
                >
                  <Star size={13} className="shrink-0" />
                  <span className="truncate">Favorites</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {contactRoles.map(role => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    roleFilter === role ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>

            {visibleContacts.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <Users size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No contacts saved</p>
                <p className={`mt-1 text-xs ${subText}`}>Keep study partners, professors, and personal contacts handy.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleContacts.map(c => (
                  <article key={c.id} className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-semibold">{c.name}</h3>
                          {c.roleTag && (
                            <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#45695a]">
                              {c.roleTag}
                            </span>
                          )}
                        </div>
                        {c.org && <p className={`truncate text-xs ${subText}`}>{c.org}</p>}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateStore(s => ({
                              ...s,
                              contacts: s.contacts.map(x => (x.id === c.id ? { ...x, favorite: !x.favorite } : x)),
                            }))
                          }
                          className={`rounded-full p-1 ${c.favorite ? 'text-[#d97706]' : 'opacity-45 hover:opacity-100'}`}
                        >
                          <Star size={14} fill={c.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <button type="button" onClick={() => setContactModal(c)} className="rounded-full p-1 opacity-70 hover:opacity-100">
                          <Pencil size={14} />
                        </button>
                        <button type="button" onClick={() => deleteContact(c.id)} className="rounded-full p-1 text-[#b24b3a] opacity-75 hover:opacity-100">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs">
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="flex items-center gap-2 text-[#45695a] no-underline hover:underline">
                          <Phone size={13} /> {c.phone}
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-[#45695a] no-underline hover:underline">
                          <Mail size={13} /> {c.email}
                        </a>
                      )}
                      {c.notes && <p className={`pt-1 ${subText}`}>{c.notes}</p>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
          </SpatialRoomShell>
        )}
      </section>

      {/* Task Modal */}
      {taskModal && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setTaskModal(null)}>
          <form onSubmit={saveTaskModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{taskModal.id ? 'Edit Task' : 'New Task'}</h2>
              <button type="button" onClick={() => setTaskModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Task title"
                value={taskModal.title || ''}
                onChange={e => setTaskModal({ ...taskModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={taskModal.dueDate || ''}
                  onChange={e => setTaskModal({ ...taskModal, dueDate: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={taskModal.dueTime || ''}
                  onChange={e => setTaskModal({ ...taskModal, dueTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as TaskPriority[]).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTaskModal({ ...taskModal, priority: p })}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      (taskModal.priority || 'medium') === p ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {books.length > 0 && (
                <select
                  value={taskModal.bookId || ''}
                  onChange={e => setTaskModal({ ...taskModal, bookId: e.target.value || undefined })}
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="">Link to a book (optional)</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id}>{b.title}</option>
                  ))}
                </select>
              )}
              <textarea
                rows={2}
                placeholder="Notes (optional)"
                value={taskModal.notes || ''}
                onChange={e => setTaskModal({ ...taskModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setTaskModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Task</button>
            </div>
          </form>
        </div>
      )}

      {/* Event Modal */}
      {eventModal && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setEventModal(null)}>
          <form onSubmit={saveEventModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{eventModal.id ? 'Edit Event' : 'New Event'}</h2>
              <button type="button" onClick={() => setEventModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Event title"
                value={eventModal.title || ''}
                onChange={e => setEventModal({ ...eventModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="date"
                value={eventModal.date || selectedDate}
                onChange={e => setEventModal({ ...eventModal, date: e.target.value })}
                className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={eventModal.startTime || '09:00'}
                  onChange={e => setEventModal({ ...eventModal, startTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={eventModal.endTime || '10:00'}
                  onChange={e => setEventModal({ ...eventModal, endTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['reading', 'study', 'personal', 'work'] as EventCategory[]).map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEventModal({ ...eventModal, category: c })}
                    className={`rounded-xl border py-1.5 text-[11px] font-semibold capitalize ${
                      (eventModal.category || 'study') === c ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Location (optional)"
                value={eventModal.location || ''}
                onChange={e => setEventModal({ ...eventModal, location: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={locBusy}
                  onClick={() => void handleTagLocation('event', 'coarse')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                >
                  <LocateFixed size={11} /> Approx Location
                </button>
                <button
                  type="button"
                  disabled={locBusy}
                  onClick={() => void handleTagLocation('event', 'precise')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                >
                  <MapPin size={11} /> Precise GPS
                </button>
                {eventModal.locationTag && (
                  <span className="text-[10px] opacity-70">({eventModal.locationTag.accuracy})</span>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="Notes (optional)"
                value={eventModal.notes || ''}
                onChange={e => setEventModal({ ...eventModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              {!eventModal.id && (
                <label className="flex items-center gap-2 pt-1">
                  <input type="checkbox" checked={eventWithReminder} onChange={e => setEventWithReminder(e.target.checked)} />
                  <span>Also create a reminder notification at start time</span>
                </label>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEventModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Event</button>
            </div>
          </form>
        </div>
      )}

      {/* Note Editor Room */}
      {noteModal && (
        <SpatialRoomShell
          zIndexClass="z-50"
          backLabel="Notes"
          breadcrumbs={['Home', 'Notes & Journal', noteModal.kind === 'journal' ? 'Daily Journal' : 'Quick Note']}
          title={noteModal.kind === 'journal' ? 'Daily Journal' : 'Quick Note'}
          onBack={() => stepBackUi(() => setNoteModal(null))}
          contentClassName="mx-auto w-full max-w-3xl px-3.5 py-4 sm:px-6 sm:py-5"
        >
          <form onSubmit={saveNoteModal} className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${cardCls}`}>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                {(['note', 'journal'] as const).map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setNoteModal({ ...noteModal, kind: k })}
                    className={`rounded-xl border py-1.5 text-xs font-semibold capitalize ${
                      (noteModal.kind || 'note') === k ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {k === 'journal' ? 'Daily Journal' : 'Quick Note'}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border border-current/12 p-2">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-65">One-Tap Note Templates</p>
                <div className="flex flex-wrap gap-1">
                  {([
                    ['Blank', '', ''],
                    [
                      'Sermon / Devotional',
                      'Devotional: ',
                      'Core Scripture:\n\nPlain-Language Truth:\n\nEveryday Analogy:\n\nReal-Life Application:\n\nDirect-to-God Closing Prayer:\nHeavenly Father, anchor my steps today in Jesus Christ...',
                    ],
                    [
                      'Lesson Plan',
                      'Lesson: ',
                      'Main Idea (Plain Words):\n\nSimple-to-Complex Steps:\n1. \n2. \n3. \n\nEveryday Example:\n\nCheck for Understanding:',
                    ],
                    [
                      'Philosophical Volley',
                      'Volley: ',
                      'Central Claim:\n\nStrongest Counter-Angle:\n\nEveryday Picture:\n\nAt What Cost? (Peace Studies):',
                    ],
                    [
                      'Cornell Note',
                      'Cornell Study: ',
                      'CUES / KEY QUESTIONS:\n- \n\nNOTES & EVIDENCE:\n- \n\nBOTTOM-LINE SUMMARY:\n',
                    ],
                  ] as const).map(([label, titlePrefix, bodyTpl]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() =>
                        setNoteModal(prev =>
                          prev
                            ? {
                                ...prev,
                                title: label === 'Blank' ? '' : prev.title?.trim() ? prev.title : titlePrefix,
                                body: bodyTpl,
                              }
                            : prev
                        )
                      }
                      className="rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                placeholder="Title"
                value={noteModal.title || ''}
                onChange={e => setNoteModal({ ...noteModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowInkPad(s => !s)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold ${
                    showInkPad ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'
                  }`}
                >
                  <Pencil size={12} /> {showInkPad ? 'Hide Ink Pad' : 'Open Handwriting Pad'}
                </button>
                <div className="flex flex-wrap gap-1">
                  {([
                    ['both', 'Ink + Text'],
                    ['ink', 'Keep as Written'],
                    ['text', 'Text Only'],
                  ] as const).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setNoteModal({ ...noteModal, displayMode: m })}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        (noteModal.displayMode || 'both') === m ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <AudioRecorderBar
                audioDataUrl={noteModal.audioDataUrl}
                inkTimestamps={noteModal.inkTimestamps}
                isDark={isDark}
                onAudioChange={nextAudio =>
                  setNoteModal(prev => (prev ? { ...prev, audioDataUrl: nextAudio } : prev))
                }
                onRecordingTick={(active, elapsedMs) => {
                  audioRecStateRef.current = { active, elapsedMs };
                }}
              />

              {showInkPad && (
                <InkPad
                  strokes={noteModal.inkStrokes || []}
                  isDark={isDark}
                  onChange={(nextStrokes: InkStroke[], pngDataUrl: string) =>
                    setNoteModal(prev => {
                      if (!prev) return prev;
                      const prevCount = prev.inkStrokes?.length || 0;
                      let timestamps = prev.inkTimestamps || [];
                      if (audioRecStateRef.current.active && nextStrokes.length > prevCount) {
                        timestamps = [...timestamps, audioRecStateRef.current.elapsedMs];
                      } else if (nextStrokes.length === 0) {
                        timestamps = [];
                      }
                      return {
                        ...prev,
                        inkStrokes: nextStrokes,
                        inkImage: pngDataUrl || undefined,
                        inkTimestamps: timestamps,
                      };
                    })
                  }
                  onRecognizedText={recognized =>
                    setNoteModal(prev => {
                      if (!prev) return prev;
                      const merged = prev.body?.trim() ? `${prev.body.trim()}\n${recognized}` : recognized;
                      return {
                        ...prev,
                        body: merged,
                        originalText: prev.originalText ?? merged,
                        displayMode: prev.displayMode === 'ink' ? 'both' : prev.displayMode || 'both',
                      };
                    })
                  }
                />
              )}

              <textarea
                rows={4}
                placeholder="Type or edit converted text here…"
                value={noteModal.body || ''}
                onChange={e => setNoteModal({ ...noteModal, body: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-xs leading-relaxed outline-none ${inputCls}`}
              />

              <div className="space-y-1.5 rounded-xl border border-current/15 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">One-Tap Formatting</span>
                  {noteModal.originalText && noteModal.originalText !== noteModal.body && (
                    <button
                      type="button"
                      onClick={() => setNoteModal({ ...noteModal, body: noteModal.originalText })}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#45695a] underline"
                    >
                      <RotateCcw size={11} /> Restore Original
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ['summary', 'Clean Summary'],
                    ['bullets', 'Bullet Points'],
                    ['questions', 'Study Questions'],
                    ['checklist', 'To-Do Checklist'],
                  ] as Array<[NoteFormatMode, string]>).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={noteFormatBusy}
                      onClick={() => void applyNoteFormatting(mode)}
                      className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                    >
                      {label}
                    </button>
                  ))}
                  {noteModal.body && /\[\s*\]/.test(noteModal.body) && (
                    <button
                      type="button"
                      onClick={sendChecklistToTasks}
                      className="rounded-full bg-[#45695a]/15 px-2.5 py-1 text-[11px] font-semibold text-[#45695a]"
                    >
                      + Send to Tasks
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const srcText = (noteModal.body || noteModal.title || '').trim();
                      if (!srcText) return;
                      const drafts = buildOfflineFlashcardCandidates(
                        srcText,
                        noteModal.title || 'Notes Deck',
                        noteModal.bookId,
                        undefined,
                        undefined,
                        5
                      );
                      setNoteCardDrafts(drafts);
                    }}
                    className="rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#36594d] dark:text-[#b7d6c6]"
                  >
                    Build Flashcards / Study Sheet
                  </button>
                </div>
                {noteCardDrafts.length > 0 && (
                  <div className="mt-2 space-y-1.5 rounded-xl border border-[#45695a]/25 bg-white/60 p-2 dark:bg-black/20">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                      Flashcards Preview ({noteCardDrafts.filter(c => c.selected).length}/{noteCardDrafts.length} selected)
                    </p>
                    {noteCardDrafts.map(c => (
                      <label key={c.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-current/10 p-1.5 text-[11px]">
                        <input
                          type="checkbox"
                          checked={c.selected}
                          onChange={() =>
                            setNoteCardDrafts(prev =>
                              prev.map(item => (item.id === c.id ? { ...item, selected: !item.selected } : item))
                            )
                          }
                          className="mt-0.5 accent-[#45695a]"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">{c.front}</p>
                          <p className="text-[10px] opacity-75">{c.back}</p>
                        </div>
                      </label>
                    ))}
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const created = materializeSelectedFlashcards(noteCardDrafts);
                          if (created.length === 0) return;
                          saveFlashcards([...created, ...loadFlashcards()]);
                          setNoteCardDrafts([]);
                          setToast(`Saved ${created.length} flashcard(s) to Academic Studio.`);
                        }}
                        className="rounded-full bg-[#45695a] px-3 py-1 text-[10px] font-semibold text-white"
                      >
                        Save Selected Flashcards
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const sheet = summarizeOfflineText(
                            noteModal.body || '',
                            noteModal.title || 'Study Sheet',
                            undefined,
                            4
                          ).replace(/\*\*/g, '');
                          const cardsTxt = noteCardDrafts
                            .filter(c => c.selected)
                            .map((c, i) => `${i + 1}. Q: ${c.front}\n   A: ${c.back}`)
                            .join('\n');
                          setNoteModal(prev =>
                            prev
                              ? {
                                  ...prev,
                                  originalText: prev.originalText ?? prev.body,
                                  body: `${prev.body ? `${prev.body}\n\n` : ''}${sheet}${cardsTxt ? `\n\nPractice Recall:\n${cardsTxt}` : ''}`,
                                }
                              : prev
                          );
                          setNoteCardDrafts([]);
                          setToast('Added structured Study Sheet to note.');
                        }}
                        className="rounded-full border border-current/20 px-3 py-1 text-[10px] font-semibold"
                      >
                        Insert Study Sheet
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Learning Hub Subject Tags Bridge */}
              <div className="rounded-xl border border-current/15 p-2.5">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Link to Learning Hub Subject Room
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {SUBJECT_CENTERS.map(center => {
                    const tags = Array.isArray(noteModal.tags) ? noteModal.tags : [];
                    const activeTag = tags.includes(center.tagSlug);
                    return (
                      <button
                        key={center.id}
                        type="button"
                        onClick={() =>
                          setNoteModal(prev => {
                            if (!prev) return prev;
                            const curr = Array.isArray(prev.tags) ? prev.tags : [];
                            const nextTags = curr.includes(center.tagSlug)
                              ? curr.filter(x => x !== center.tagSlug)
                              : [...curr, center.tagSlug];
                            return { ...prev, tags: nextTags };
                          })
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          activeTag ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                        }`}
                      >
                        #{center.shortTitle}
                      </button>
                    );
                  })}
                </div>
              </div>

              <input ref={photoGalleryRef} type="file" accept="image/*" className="hidden" onChange={e => handleWebPhotoFile(e.target.files)} />
              <input ref={photoCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleWebPhotoFile(e.target.files)} />

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleAttachPhoto('gallery')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                >
                  <ImageIcon size={12} /> Attach Photo
                </button>
                <button
                  type="button"
                  onClick={() => void handleAttachPhoto('camera')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                >
                  <Camera size={12} /> Take Photo
                </button>
                <button
                  type="button"
                  disabled={locBusy}
                  onClick={() => void handleTagLocation('note', 'coarse')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                >
                  <LocateFixed size={12} /> Approx Location
                </button>
                <button
                  type="button"
                  disabled={locBusy}
                  onClick={() => void handleTagLocation('note', 'precise')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                >
                  <MapPin size={12} /> Precise GPS
                </button>
                <button
                  type="button"
                  onClick={() => setDictWord('')}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                >
                  <BookMarked size={12} /> Dictionary
                </button>
              </div>

              {noteModal.photoAttachment && (
                <div className="relative">
                  <NotePhotoPreview src={noteModal.photoAttachment} alt="Attachment preview" className="max-h-36 w-full rounded-xl border border-current/15 object-cover" />
                  <button
                    type="button"
                    onClick={() => setNoteModal({ ...noteModal, photoAttachment: undefined })}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {noteModal.locationTag && (
                <div className="flex items-center justify-between rounded-xl border border-current/15 px-3 py-1.5 text-[11px]">
                  <span className="flex items-center gap-1 truncate">
                    <MapPin size={12} /> {noteModal.locationTag.label} ({noteModal.locationTag.accuracy})
                  </span>
                  <button type="button" onClick={() => setNoteModal({ ...noteModal, locationTag: undefined })}>
                    <X size={13} />
                  </button>
                </div>
              )}

              {books.length > 0 && (
                <select
                  value={noteModal.bookId || ''}
                  onChange={e => setNoteModal({ ...noteModal, bookId: e.target.value || undefined })}
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="">Link to a book (optional)</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => stepBackUi(() => setNoteModal(null))} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </SpatialRoomShell>
      )}

      {/* Reminder Modal */}
      {remModal && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setRemModal(null)}>
          <form onSubmit={saveReminderModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">Schedule Reminder</h2>
              <button type="button" onClick={() => setRemModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Reminder title"
                value={remModal.title}
                onChange={e => setRemModal({ ...remModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="text"
                placeholder="Message / details (optional)"
                value={remModal.body}
                onChange={e => setRemModal({ ...remModal, body: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={remModal.date}
                  onChange={e => setRemModal({ ...remModal, date: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={remModal.time}
                  onChange={e => setRemModal({ ...remModal, time: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['none', 'daily', 'weekly'] as ReminderRepeat[]).map(rep => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => setRemModal({ ...remModal, repeat: rep })}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      remModal.repeat === rep ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {rep === 'none' ? 'Once' : rep}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRemModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Reminder</button>
            </div>
          </form>
        </div>
      )}

      {/* Contact Modal */}
      {contactModal && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setContactModal(null)}>
          <form onSubmit={saveContactModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{contactModal.id ? 'Edit Contact' : 'New Contact'}</h2>
              <button type="button" onClick={() => setContactModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Full name"
                value={contactModal.name || ''}
                onChange={e => setContactModal({ ...contactModal, name: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="tel"
                placeholder="Phone number"
                value={contactModal.phone || ''}
                onChange={e => setContactModal({ ...contactModal, phone: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <input
                type="email"
                placeholder="Email address"
                value={contactModal.email || ''}
                onChange={e => setContactModal({ ...contactModal, email: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <input
                type="text"
                placeholder="Organization / Institution"
                value={contactModal.org || ''}
                onChange={e => setContactModal({ ...contactModal, org: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div>
                <p className="mb-1 text-[11px] font-semibold opacity-70">Role Tag</p>
                <div className="flex flex-wrap gap-1.5">
                  {CONTACT_ROLES.map(role => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setContactModal({ ...contactModal, roleTag: contactModal.roleTag === role ? '' : role })}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        contactModal.roleTag === role ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Notes"
                value={contactModal.notes || ''}
                onChange={e => setContactModal({ ...contactModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setContactModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Contact</button>
            </div>
          </form>
        </div>
      )}

      {/* Study Session Modal */}
      {sessionModal && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setSessionModal(null)}>
          <form onSubmit={saveStudySessionModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">Log Study Session</h2>
              <button type="button" onClick={() => setSessionModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              {books.length > 0 && (
                <select
                  value={sessionModal.bookId || ''}
                  onChange={e => {
                    const b = books.find(x => x.id === e.target.value);
                    setSessionModal({ ...sessionModal, bookId: e.target.value || undefined, bookTitle: b?.title || sessionModal.bookTitle });
                  }}
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="">General Study (no book)</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id}>{b.title}</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                placeholder="Topic or book title"
                value={sessionModal.bookTitle || ''}
                onChange={e => setSessionModal({ ...sessionModal, bookTitle: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block opacity-75">Minutes</span>
                  <input
                    type="number"
                    min={1}
                    value={sessionModal.minutes ?? 25}
                    onChange={e => setSessionModal({ ...sessionModal, minutes: Number(e.target.value) })}
                    className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block opacity-75">Pages read</span>
                  <input
                    type="number"
                    min={0}
                    value={sessionModal.pagesRead ?? 0}
                    onChange={e => setSessionModal({ ...sessionModal, pagesRead: Number(e.target.value) })}
                    className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                  />
                </label>
              </div>
              <textarea
                rows={2}
                placeholder="Session notes / key takeaway (optional)"
                value={sessionModal.notes || ''}
                onChange={e => setSessionModal({ ...sessionModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setSessionModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Session</button>
            </div>
          </form>
        </div>
      )}

      {showGlobalSearch && (
        <SpatialRoomShell
          breadcrumbs={['Home', 'Global Search']}
          title="Search All 19 Modules"
          subtitle="Instant offline search across notes, PDFs, Bible, lexicon, flashcards & tasks"
          onBack={() => stepBackUi(() => setShowGlobalSearch(false))}
        >
          <div className={`rounded-2xl border p-3 shadow-sm ${cardCls}`}>
            <div className="flex items-center gap-2">
              <Search size={16} className="ml-1 shrink-0 opacity-60" />
              <input
                ref={globalSearchInputRef}
                type="text"
                autoFocus
                data-testid="input-global-pda-search"
                value={homeSearch}
                onChange={e => setHomeSearch(e.target.value)}
                placeholder="Search All 19 Modules (Ctrl+K)…"
                className="min-w-0 flex-1 bg-transparent py-1.5 text-sm outline-none placeholder:text-current/55"
              />
              {homeSearch && (
                <button
                  type="button"
                  aria-label="Clear global search"
                  onClick={() => {
                    setHomeSearch('');
                    setHomeSearchHits([]);
                  }}
                  className="rounded-full p-1 hover:bg-black/5"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            {homeSearchHits.length > 0 && (
              <div className="mt-3 space-y-1.5 border-t border-current/10 pt-3">
                {(() => {
                  const countsByBadge = new Map<string, number>();
                  const capped = showAllSearchHits
                    ? homeSearchHits
                    : homeSearchHits.filter(hit => {
                        const cnt = countsByBadge.get(hit.badge) || 0;
                        if (cnt >= 3) return false;
                        countsByBadge.set(hit.badge, cnt + 1);
                        return true;
                      });
                  return (
                    <>
                      {capped.map(hit => {
                        const jumpToHit = (target: GlobalSearchJumpTarget) => {
                          setShowGlobalSearch(false);
                          setHomeSearch('');
                          setHomeSearchHits([]);
                          setShowAllSearchHits(false);
                          if (target.type === 'tab') {
                            if (target.tab === 'tasks' || target.tab === 'reminders') {
                              setScheduleSubTab(target.tab);
                              setTab('calendar');
                            } else {
                              if (target.tab === 'calendar') setScheduleSubTab('calendar');
                              setTab(target.tab);
                            }
                          } else if (target.type === 'read') {
                            try {
                              sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: target.bookId, page: target.page }));
                            } catch {}
                            setLocation(`/read/${target.bookId}`);
                          } else if (target.type === 'modal') {
                            if (target.modal === 'bible') setShowBible(true);
                            else if (target.modal === 'dictionary') setDictWord('');
                            else if (target.modal === 'learning') setShowLearningHub(true);
                            else if (target.modal === 'academic') setShowAcademicStudio(true);
                            else if (target.modal === 'office') setShowOfficeSuite(true);
                            else if (target.modal === 'wednesday') { setWednesdayTab('companion'); setShowStudyHelper(true); }
                            else if (target.modal === 'memory') { setWednesdayTab('memory'); setShowStudyHelper(true); }
                            else if (target.modal === 'calculator') setShowCalculator(true);
                            else if (target.modal === 'weather') setShowWeather(true);
                            else if (target.modal === 'system-check') setShowSystemCheck(true);
                            else if (target.modal === 'settings') setShowSettings(true);
                          }
                        };
                        return (
                          <button
                            key={hit.id}
                            type="button"
                            onClick={() => jumpToHit(hit.target)}
                            className="flex w-full items-start justify-between gap-2 rounded-xl border border-current/12 px-3 py-2 text-left text-xs hover:border-[#45695a] hover:bg-[#45695a]/[0.05]"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="shrink-0 rounded-full bg-[#45695a]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#45695a]">
                                  {hit.badge}
                                </span>
                                <span className="truncate font-semibold">{hit.title}</span>
                              </div>
                              {hit.snippet && <p className={`mt-0.5 truncate text-[11px] ${subText}`}>{hit.snippet}</p>}
                            </div>
                          </button>
                        );
                      })}
                      {homeSearchHits.length > capped.length && (
                        <button
                          type="button"
                          onClick={() => setShowAllSearchHits(true)}
                          className="w-full rounded-xl border border-current/15 py-1.5 text-center text-[11px] font-semibold text-[#45695a] hover:bg-[#45695a]/10"
                        >
                          Show all ({homeSearchHits.length}) results
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
            {homeSearch.trim().length >= 2 && homeSearchHits.length === 0 && (
              <p className={`mt-3 border-t border-current/10 pt-3 text-xs ${subText}`}>
                No local matches for &ldquo;{homeSearch.trim()}&rdquo; yet.
              </p>
            )}
          </div>
        </SpatialRoomShell>
      )}

      {showWeather && <WeatherRoom onBack={() => stepBackUi(() => setShowWeather(false))} />}

      {showStudyHelper && (
        <StudyHelperModal
          store={store}
          books={books}
          initialTab={wednesdayTab}
          initialPrompt={wednesdayPrompt}
          activeGame={activeParlorGame}
          onSelectGame={setActiveParlorGame}
          gameClosetOpen={gameClosetOpen}
          onToggleGameCloset={setGameClosetOpen}
          onClose={() => stepBackUi(() => {
            setGameClosetOpen(false);
            setActiveParlorGame('launcher');
            setShowStudyHelper(false);
            setWednesdayPrompt('');
          })}
          onSaveAsNote={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: Array.from(
                new Set([
                  'study-helper',
                  'wednesday',
                  ...(getActiveDeskSnapshot().activeSubject?.id ? [getActiveDeskSnapshot().activeSubject!.id] : []),
                ])
              ),
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast('Saved Wednesday response to Notes.');
          }}
        />
      )}

      {dictWord !== null && (
        <DictionaryModal
          initialWord={dictWord || undefined}
          initialLang={lang}
          onClose={() => stepBackUi(() => setDictWord(null))}
          onSaveToNotes={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: ['vocabulary'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Study Notes.`);
          }}
          onInsertIntoCurrentNote={
            noteModal
              ? text => {
                  setNoteModal(prev =>
                    prev
                      ? {
                          ...prev,
                          body: prev.body?.trim() ? `${prev.body.trim()}\n\n${text}` : text,
                          displayMode: prev.displayMode === 'ink' ? 'both' : prev.displayMode || 'both',
                        }
                      : prev
                  );
                }
              : undefined
          }
          onCreateTask={(word, summary) => {
            const item: PdaTask = {
              id: crypto.randomUUID(),
              title: `Study word: ${word}`,
              notes: summary,
              dueDate: today,
              dueTime: '',
              priority: 'low',
              completed: false,
              createdAt: Date.now(),
            };
            updateStore(s => ({ ...s, tasks: [item, ...s.tasks] }));
            setToast(`Added task for "${word}".`);
          }}
        />
      )}

      {showBible && (
        <BibleModal
          onClose={() => stepBackUi(() => setShowBible(false))}
          onProgressChange={() => setBibleProgressTick(k => k + 1)}
          onSaveToNotes={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'journal',
              date: today,
              pinned: false,
              tags: ['bible', 'religion'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
        />
      )}

      {showLearningHub && (
        <LearningHubModal
          initialSubject={learningSubject}
          initialView={learningView}
          books={books}
          notes={store.notes}
          onClose={() => stepBackUi(() => setShowLearningHub(false))}
          onShare={payload => setSharePayload(payload)}
          onSaveToNotes={(title, body, tags) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags,
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
          onAskWednesday={prompt => {
            setWednesdayTab('companion');
            setWednesdayPrompt(prompt);
            setShowStudyHelper(true);
          }}
          onOpenAcademicStudio={() => {
            setAcademicTab('flashcards');
            setShowAcademicStudio(true);
          }}
        />
      )}

      {showAcademicStudio && (
        <AcademicStudioModal
          initialTab={academicTab}
          books={books}
          events={store.events}
          onClose={() => stepBackUi(() => setShowAcademicStudio(false))}
          onImportEventsAndTasks={(newEvents, newTasks) => {
            updateStore(s => ({
              ...s,
              events: [...newEvents, ...s.events],
              tasks: [...newTasks, ...s.tasks],
            }));
          }}
          onSaveGuideNote={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: ['class-pack'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
        />
      )}

      {showOfficeSuite && (
        <UniversalSuiteModal
          initialTab={officeTab}
          incomingVaultFile={incomingVaultFile}
          onClose={() => stepBackUi(() => {
            setShowOfficeSuite(false);
            setIncomingVaultFile(null);
          })}
          onSaveToNotes={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: ['files'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
          onShare={payload => setSharePayload(payload)}
          onImportPdf={file => {
            void readPdf(file)
              .then(async parsed => {
                const bookObj: Book = {
                  id: crypto.randomUUID(),
                  ...parsed,
                  genre: 'Imported',
                  tags: ['imported'],
                  pdf: file,
                  currentPage: 1,
                  addedAt: Date.now(),
                  lastReadAt: null,
                };
                await saveBook(bookObj);
                setBooks(await getBooks());
                setToast(`Added "${parsed.title}" to Pocket Library.`);
              })
              .catch(() => {});
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          books={books}
          onClose={() => stepBackUi(() => setShowSettings(false))}
          onOpenMemoryBank={() => {
            setWednesdayTab('memory');
            setShowStudyHelper(true);
          }}
          onOpenUsageInsights={() => setShowUsage(true)}
          onOpenSystemCheck={() => setShowSystemCheck(true)}
          onEnablePrayers={() => enableAllPrayerReminders()}
          onSnapshotRestored={msg => {
            setStore(loadPdaStore());
            setDisplayPrefs(loadDisplayPrefs());
            setToast(msg);
          }}
          onDisplayPrefsChange={next => setDisplayPrefs(next)}
        />
      )}

      {showSystemCheck && (
        <SystemCheckModal
          store={store}
          books={books}
          onOpenSettings={() => setShowSettings(true)}
          onSaveToNotes={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: ['system-check'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
          onOpenFeature={featureId => {
            if (featureId === 'bible-tracker') setShowBible(true);
            else if (featureId === 'prayer-reminders') { setScheduleSubTab('reminders'); setTab('calendar'); }
            else if (featureId === 'core-pda-data') { setScheduleSubTab('calendar'); setTab('calendar'); }
            else if (featureId === 'inkpad-audio-sync' || featureId === 'inkpad-mlkit' || featureId === 'audio-ink-sync') {
              setTab('notes');
              setShowInkPad(true);
              setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
            } else if (
              featureId === 'library-reader' ||
              featureId === 'reader-tts' ||
              featureId === 'scanned-ocr' ||
              featureId === 'accessibility-bilingual'
            ) {
              if (books[0]) setLocation(`/read/${books[0].id}`);
              else setLocation('/library');
            } else if (featureId === 'flashcards-sm2') {
              setAcademicTab('flashcards');
              setShowAcademicStudio(true);
            } else if (featureId === 'syllabus-planner') {
              setAcademicTab('syllabus');
              setShowAcademicStudio(true);
            } else if (featureId === 'citations-class-pack' || featureId === 'citations-exam-pace' || featureId === 'professor-class-pack') {
              setAcademicTab('citations');
              setShowAcademicStudio(true);
            } else if (featureId === 'learning-hub') {
              setLearningView('guide');
              setShowLearningHub(true);
            } else if (featureId === 'source-notebook-forge') {
              setLearningView('notebook');
              setShowLearningHub(true);
            } else if (featureId === 'wednesday-ai') {
              setWednesdayTab('companion');
              setShowStudyHelper(true);
            } else if (featureId === 'dictionary-multilang') {
              setDictWord('');
            } else if (featureId === 'office-vault') {
              setOfficeTab('vault');
              setShowOfficeSuite(true);
            } else if (featureId === 'calculator') {
              setShowCalculator(true);
            } else if (featureId === 'weather-radar') {
              setShowWeather(true);
            } else if (featureId === 'qr-share-backup') {
              setShowSettings(true);
            }
          }}
          onClose={() => stepBackUi(() => setShowSystemCheck(false))}
        />
      )}

      {showCalculator && (
        <CalculatorModal
          onClose={() => stepBackUi(() => setShowCalculator(false))}
          onPostToNotes={(title, body) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'note',
              date: today,
              pinned: false,
              tags: ['calculator', 'math'],
              createdAt: now,
              updatedAt: now,
            };
            updateStore(s => ({ ...s, notes: [item, ...s.notes] }));
            setToast(`Saved "${title}" to Notes.`);
          }}
          onAskWednesday={prompt => {
            setWednesdayTab('companion');
            setWednesdayPrompt(prompt);
            setShowStudyHelper(true);
          }}
        />
      )}

      {showUsage && (
        <UsageInsightsModal
          onClose={() => stepBackUi(() => setShowUsage(false))}
          onShareSummary={(title, text) =>
            setSharePayload({
              title,
              text,
              filename: `pocket-pda-usage-${today}.txt`,
              mimeType: 'text/plain;charset=utf-8',
            })
          }
        />
      )}

      {sharePayload && (
        <ShareSheetModal
          payload={sharePayload}
          onClose={() => setSharePayload(null)}
        />
      )}

      {detailReminder && (
        <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setDetailReminder(null)}>
          <div onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  {detailReminder.prayerMeta ? 'Prayer Reminder · 5 Min Prior' : 'Reminder Details'}
                </p>
                <h2 className="font-display text-xl">{detailReminder.title}</h2>
              </div>
              <button type="button" onClick={() => setDetailReminder(null)}><X size={17} /></button>
            </div>
            {detailReminder.prayerMeta ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-current/15 p-3">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>1. Reminder Title</p>
                  <p className="mt-0.5 text-sm font-semibold">{detailReminder.title}</p>
                </div>
                <div className="rounded-xl border border-current/15 p-3">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>2. English Meaning</p>
                  <p className="mt-0.5 text-sm font-medium">{detailReminder.prayerMeta.translation}</p>
                </div>
                <div className="rounded-xl border border-current/15 p-3">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    3. Daily Cycle Window ({detailReminder.prayerMeta.prayerTime})
                  </p>
                  <p className="mt-0.5 leading-relaxed">{detailReminder.prayerMeta.windowMeaning}</p>
                </div>
                <div className="rounded-xl border border-[#45695a]/35 bg-[#45695a]/10 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                    4. Prayer Anchored in Jesus Christ
                  </p>
                  <p className="mt-1 italic leading-relaxed">{detailReminder.prayerMeta.christPrayer}</p>
                </div>
              </div>
            ) : (
              <p className="whitespace-pre-wrap text-xs leading-relaxed">{detailReminder.body || 'No additional details.'}</p>
            )}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const dt = new Date(detailReminder.triggerAt);
                  downloadIcsCalendarEvent(
                    {
                      title: detailReminder.title,
                      description: detailReminder.prayerMeta
                        ? `${detailReminder.prayerMeta.translation} — ${detailReminder.prayerMeta.christPrayer}`
                        : detailReminder.body || 'Pocket PDA Reminder',
                      date: toLocalDateIso(dt),
                      timeHHMM: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
                      durationMinutes: 15,
                      alarmMinutesBefore: 5,
                      repeatDaily: detailReminder.repeat === 'daily',
                    },
                    `reminder-${detailReminder.id.slice(0, 8)}.ics`
                  );
                  setToast('Downloaded .ics alarm for your Phone Calendar.');
                }}
                className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3.5 py-2 text-xs font-semibold hover:bg-black/5"
              >
                <CalendarPlus size={13} /> Add to Phone Calendar / Alarm (.ics)
              </button>
              <button type="button" onClick={() => setDetailReminder(null)} className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showBackup && (
        <BackupModal
          books={books}
          onClose={() => stepBackUi(() => setShowBackup(false))}
          onSuccess={msg => {
            setStore(loadPdaStore());
            setToast(msg);
          }}
          onShareSnapshot={(filename, content) =>
            setSharePayload({
              title: 'Pocket PDA Full Snapshot',
              text: content,
              filename,
              mimeType: 'application/json',
            })
          }
        />
      )}

      {toast && (
        <div
          role="status"
          onClick={() => setToast('')}
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full bg-[#36594d] px-4 py-2 text-xs font-semibold text-white shadow-xl"
        >
          <span className="truncate">{toast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={e => {
              e.stopPropagation();
              setToast('');
            }}
            className="shrink-0 rounded-full p-0.5 hover:bg-white/15"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </main>
  );
}
