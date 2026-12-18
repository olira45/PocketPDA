import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLocation, useSearch } from 'wouter';
import {
  BellRing,
  BookMarked,
  BookOpen,
  Calculator,
  CalendarPlus,
  Camera,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  FileText,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layers,
  LocateFixed,
  Lock,
  Mail,
  MapPin,
  Mic,
  Navigation,
  NotebookPen,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Square,
  Star,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import AcademicStudioModal, { type AcademicTab } from '../components/AcademicStudioModal';
import { NotesMajorMinorScanner } from '../components/NotesMajorMinorScanner';
import { SundaySabbathBanner } from '../components/SundaySabbathBanner';
import { ModularEmptyFrameWidget } from '../components/ModularEmptyFrameWidget';
import { FloatingMiniWidget } from '../components/FloatingMiniWidget';
import { HouseWelcomeBanner, setHouseWelcomeDismissed } from '../components/HouseWelcomeBanner';
import { loadFrameState, loadMiniWidgetPopped, pushFrameToAndroidWidget, syncPdaHudWidget } from '../lib/modular-frame';
import AudioRecorderBar from '../components/AudioRecorderBar';
import BackupModal from '../components/BackupModal';
import BibleModal from '../components/BibleModal';
import CalculatorModal from '../components/CalculatorModal';
import { CalendarRoom } from '../components/CalendarRoom';
import { HorizonRoutePicker } from '../components/HorizonRoutePicker';
import { AlexandriaStudioModal } from '../components/AlexandriaStudioModal';
import { CarDeskA2UIBanner } from '../components/CarDeskA2UIBanner';
import FeedbackModal from '../components/FeedbackModal';
import FieldManualModal from '../components/FieldManualModal';
import { ExportBridgeButton } from '../components/ExportBridgeButton';
import { buildNotesExportPayload } from '../lib/export-bridge';
import DictionaryModal from '../components/DictionaryModal';
import InkPad from '../components/InkPad';
import LearningHubModal from '../components/LearningHubModal';
import { PhotoScanSheet } from '../components/PhotoScanSheet';
import SettingsModal from '../components/SettingsModal';
import ShareSheetModal, { type SharePayload } from '../components/ShareSheetModal';
import StillnessStudioModal, { type StillnessDoor } from '../components/StillnessStudioModal';
import StudyHelperModal from '../components/StudyHelperModal';
import { SpatialRoomShell } from '../components/SpatialRoomShell';
import { OfflineWorkbench } from '../components/multimodal/OfflineWorkbench';
import { OfflineAudiobookReader } from '../components/multimodal/OfflineAudiobookReader';
import { OfflineIndicator } from '../components/multimodal/PWAControls';
import Library from './Library';
import SystemCheckModal from '../components/SystemCheckModal';
import UniversalSuiteModal from '../components/UniversalSuiteModal';
import UsageInsightsModal from '../components/UsageInsightsModal';
import WeatherRoom, { CompactWeatherBubble } from '../components/WeatherRoom';
import type { ParlorGameId } from '../components/WednesdayParlor';
import {
  SIX_CLEAR_DOORS,
  WebOsShell,
  WEBOS_APP_CATALOG,
  type UnifiedRoomId,
  type WebOsCard,
} from '../components/WebOsShell';
import { UnifiedGpsMap } from '../components/UnifiedGpsMap';
import { SiliconHardwareLab, type SiliconLabTab } from '../components/SiliconHardwareLab';
import NewHopeLearningHub from '../components/NewHopeLearningHub';
import { evaluateUpcomingEventDeparture } from '../lib/location-alerts';
import { loadSavedWeatherLocation } from '../lib/weather-service';
import { TouchstoneExhibitionView } from '../components/TouchstoneExhibitionView';
import { switchTinpetModality } from '../lib/tinpet-runtime';
import { useDisplayProfile } from '../lib/display-engine';
import { loadPDASnapshot, savePDASnapshot } from '../meridian/lib/db';
import type { PDADataSnapshot } from '../meridian/types/pda';
import { VaultModule } from '../meridian/modules/VaultModule';
import { LedgerModule } from '../meridian/modules/LedgerModule';
import { TasksModule as HabitsTasksModule } from '../meridian/modules/TasksModule';
import { SketchpadModule } from '../meridian/modules/SketchpadModule';
import { ScannerModule } from '../meridian/modules/ScannerModule';
import { VoiceMemosModule } from '../meridian/modules/VoiceMemosModule';
import { FilesModule } from '../meridian/modules/FilesModule';
import { ToolboxModule } from '../meridian/modules/ToolboxModule';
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
import { restoreFullSnapshot, saveDailyRecoveryPointIfNeeded } from '../lib/cloud-sync';
import { importCarryAnywhereSyncCode } from '../lib/desk-sync';
import { exportForgeDocument } from '../lib/document-forge';
import { buildDocumentOfflineHtml, downloadOfflineHtmlFile } from '../lib/offline-html-export';
import { saveVaultFile, type VaultFile } from '../lib/files-vault';
import { runGlobalOfflineSearch, type GlobalSearchHit, type GlobalSearchJumpTarget } from '../lib/global-search';
import { APP_LANG_LABELS, useI18n } from '../lib/i18n';
import { downloadIcsCalendarEvent, importCalendarFromText, importTasksFromText } from '../lib/importers';
import { SUBJECT_CENTERS, type SubjectId , extractSubjectTagsFromText} from '../lib/learning-hub';
import type { Book } from '../lib/library-db';
import { getBooks, saveBook, seedPreloadedBooksIfNeeded } from '../lib/library-db';
import {
  cancelTaskNativeAlarm,
  syncTaskNativeAlarm,
  applyHorizonCaptureToStore,
  buildTodayBriefing,
  type HorizonRouteRequest,
  buildTomorrowReminderFromTask,
  formatReminderTimeLabel,
} from '../lib/schedule-unified';
import {
  APP_VERSION,
  advanceReminderTime,
  base64ToBytes,
  callAndroidAsync,
  cancelNativeReminder,
  computeAlarmRequestCode,
  dismissNativeNotification,
  isDueWindowDismissed,
  isRunningInAndroidApp,
  loadDisplayPrefs,
  loadPdaStore,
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
  getEducationStageMeta,
  loadEducationStage,
  saveEducationStage,
  type EducationStage,
} from '../lib/pda-db';
import { saveNoteMediaBlob, useResolvedMediaUrl } from '../lib/media-vault';
import { readPdf } from '../lib/pdf-tools';
import { loadIndexedBookPagesAsync, parseTextWithCitations } from '../lib/source-notebook';
import { formatNoteWithHelper, type NoteFormatMode } from '../lib/study-helper';
import { getDeviceViewportClass, subscribeNfcTransform } from '../lib/platform-bridge';
import { useTheme } from '../lib/theme';
import { recordFeatureSeconds, type TrackedFeature } from '../lib/usage-tracker';
import { speakUtterance } from '../lib/voice-service';
import {
  getActiveDeskSnapshot,
  setActiveDeskSnapshot,
  type WednesdayActionType,
} from '../lib/wednesday';
import {
  loadLiveSyncKey,
  subscribeLiveSyncStatus,
  type LiveSyncStatus,
} from '../lib/live-sync';
import {
  evaluateSabbathState,
  getMondayPreviewIso,
  toggleSabbathManual,
  type SabbathState,
} from '../lib/sabbath';
import { loadQuietFocusMode } from '../lib/wednesday-memory';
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

export default function Pda({ initialRoom }: { initialRoom?: UnifiedRoomId } = {}) {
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
  const displayProfile = useDisplayProfile();
  const [meridianSnap, setMeridianSnap] = useState<PDADataSnapshot | null>(null);
  const [activeUtilityRoom, setActiveUtilityRoom] = useState<UnifiedRoomId | null>(() => {
    if (initialRoom === 'library') return 'library';
    if (typeof window === 'undefined') return null;
    const p = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
    if (p[0] === 'library') return 'library';
    const sp = new URLSearchParams(window.location.search);
    const qView = (sp.get('view') || sp.get('room') || sp.get('tab') || '').toLowerCase();
    const candidate = (p[0] === 'meridian' ? (p[1] || qView || 'vault') : qView || null) as UnifiedRoomId | null;
    const valid = new Set<string>(['library', 'audiobooks', 'vault', 'ledger', 'habits', 'sketch', 'scanner', 'voice', 'files', 'maps', 'toolbox', 'hardware', 'pedagogy']);
    return candidate && valid.has(candidate) ? candidate : null;
  });
  const [hardwareInitialTab, setHardwareInitialTab] = useState<SiliconLabTab>('sensors');
  const [exhibitionPreviewOpen, setExhibitionPreviewOpen] = useState(false);
  const [openCards, setOpenCards] = useState<WebOsCard[]>([]);
  const [splitCardId, setSplitCardId] = useState<UnifiedRoomId | null>(null);
  const [pocketFoldersExpanded, setPocketFoldersExpanded] = useState(true);

  useEffect(() => {
    if (initialRoom === 'library') {
      setActiveUtilityRoom('library');
      return;
    }
    const sp = new URLSearchParams(search);
    const qView = (sp.get('view') || sp.get('room') || '').toLowerCase() as UnifiedRoomId;
    const valid = new Set<string>(['library', 'audiobooks', 'vault', 'ledger', 'habits', 'sketch', 'scanner', 'voice', 'files', 'maps', 'toolbox', 'hardware', 'pedagogy']);
    if (qView && valid.has(qView)) {
      setActiveUtilityRoom(qView);
    }
  }, [initialRoom, search]);

  useEffect(() => {
    void loadPDASnapshot().then(setMeridianSnap).catch(() => {});
  }, []);

  const updateMeridianSnap = (updater: (prev: PDADataSnapshot) => PDADataSnapshot) => {
    setMeridianSnap((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void savePDASnapshot(next);
      return next;
    });
  };
  const [store, setStore] = useState<PdaStore>(loadPdaStore);
  const [books, setBooks] = useState<Book[]>([]);
  const [displayPrefs, setDisplayPrefs] = useState<DisplayPrefs>(loadDisplayPrefs);
  const [educationStage, setEducationStage] = useState<EducationStage>(loadEducationStage);
  useEffect(() => { const fn=(e:Event)=>{const v=(e as CustomEvent<EducationStage>).detail;if(v)setEducationStage(v);}; window.addEventListener('pocket-education-stage-changed',fn); return ()=>window.removeEventListener('pocket-education-stage-changed',fn); }, []);
  const [showBackup, setShowBackup] = useState(false);
  const [showBible, setShowBible] = useState(false);
  const [bibleProgressTick, setBibleProgressTick] = useState(0);
  const [showVerseThread, setShowVerseThread] = useState(false);
  const [showStudyHelper, setShowStudyHelper] = useState(false);
  const [wednesdayTab, setWednesdayTab] = useState<'companion' | 'memory' | 'controls' | 'games'>('companion');
  const [wednesdayPrompt, setWednesdayPrompt] = useState('');
  const [showLearningHub, setShowLearningHub] = useState(false);
  const [showAlexandriaStudio, setShowAlexandriaStudio] = useState(false);
  const [carDeskModalityActive, setCarDeskModalityActive] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.getAttribute('data-tinpet-modality') === 'CAR_DESK';
  });
  useEffect(() => {
    const syncModality = () => {
      setCarDeskModalityActive(document.documentElement.getAttribute('data-tinpet-modality') === 'CAR_DESK');
    };
    window.addEventListener('tinpet-modality-change', syncModality);
    return () => window.removeEventListener('tinpet-modality-change', syncModality);
  }, []);
  const [learningSubject, setLearningSubject] = useState<SubjectId | undefined>(undefined);
  const [learningView, setLearningView] = useState<'guide' | 'notebook'>('guide');
  const [showAcademicStudio, setShowAcademicStudio] = useState(false);
  const [academicTab, setAcademicTab] = useState<AcademicTab>('flashcards');
  const [showOfficeSuite, setShowOfficeSuite] = useState(false);
  const [officeTab, setOfficeTab] = useState<'sheets' | 'slides' | 'zip' | 'vault'>('sheets');
  const [incomingVaultFile, setIncomingVaultFile] = useState<VaultFile | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showFieldManual, setShowFieldManual] = useState(false);
    const [miniWidgetPopped, setMiniWidgetPopped] = useState<boolean>(loadMiniWidgetPopped);
  const [showSystemCheck, setShowSystemCheck] = useState(false);
  const [showUsage, setShowUsage] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showStillnessStudio, setShowStillnessStudio] = useState(false);
  const [stillnessDoor, setStillnessDoor] = useState<StillnessDoor>('meditate');
  const [stillnessContext, setStillnessContext] = useState<string | undefined>(undefined);
  useEffect(() => {
    const onOpenStillness = (e: Event) => {
      const d = (e as CustomEvent<{ door?: StillnessDoor; contextTitle?: string }>).detail || {};
      setStillnessDoor(d.door || 'meditate');
      setStillnessContext(d.contextTitle);
      setShowStillnessStudio(true);
    };
    window.addEventListener('pocket-open-stillness', onOpenStillness);
    return () => window.removeEventListener('pocket-open-stillness', onOpenStillness);
  }, []);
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
  const [showStudyTimer, setShowStudyTimer] = useState(false);
  const [timerBookId, setTimerBookId] = useState('');
  const [timerStartMs, setTimerStartMs] = useState<number | null>(null);
  const [timerElapsedSec, setTimerElapsedSec] = useState(0);
  const [sessionModal, setSessionModal] = useState<Partial<PdaStudySession> | null>(null);

  // Task state
  const [taskFilter, setTaskFilter] = useState<'active' | 'all' | 'done' | 'high'>('active');
  const [taskModal, setTaskModal] = useState<Partial<PdaTask> | null>(null);
  const [todayExpanded, setTodayExpanded] = useState(false);
  const [showHouseWelcome, setShowHouseWelcome] = useState(false);
  const [wotdRouteOpen, setWotdRouteOpen] = useState(false);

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
  const [noteFilter, setNoteFilter] = useState<'all' | 'note' | 'journal' | 'major' | 'minor'>('all');
  const [notesMode, setNotesMode] = useState<'entries' | 'scan' | 'draw' | 'voice'>('entries');
  const [mmVaultCount, setMmVaultCount] = useState<number>(0);
  const [mmExternalQuery, setMmExternalQuery] = useState<{ query: string; nonce: number } | null>(null);
  const [mmBookRequest, setMmBookRequest] = useState<{ bookId: string; nonce: number } | null>(null);
  const mmStudioRef = useRef<HTMLDivElement | null>(null);
  const [noteQuery, setNoteQuery] = useState('');
  const [noteModal, setNoteModal] = useState<Partial<PdaNote> | null>(null);
  const [noteCardDrafts, setNoteCardDrafts] = useState<OfflineFlashcardCandidate[]>([]);
  const [homeSearch, setHomeSearch] = useState('');
  const [homeSearchHits, setHomeSearchHits] = useState<GlobalSearchHit[]>([]);
  const [showAllSearchHits, setShowAllSearchHits] = useState(false);
  const searchSeqRef = useRef(0);
  const [quietFocus, setQuietFocus] = useState<boolean>(loadQuietFocusMode);
  const [sabbathState, setSabbathState] = useState<SabbathState>(() => evaluateSabbathState());
  const globalSearchInputRef = useRef<HTMLInputElement>(null);
  const [noteFormatBusy, setNoteFormatBusy] = useState(false);
  const [showInkPad, setShowInkPad] = useState(false);
  const [showAudioBar, setShowAudioBar] = useState(false);
  const [showMoreNoteTools, setShowMoreNoteTools] = useState(false);
  const [showNoteTemplates, setShowNoteTemplates] = useState(false);
  const [showNotesTip, setShowNotesTip] = useState(false);
  const [showNotePhotoScan, setShowNotePhotoScan] = useState(false);
  const [showMajorMinorScanner, setShowMajorMinorScanner] = useState(false);
  const [liveSyncStatus, setLiveSyncStatus] = useState<LiveSyncStatus>(() => ({
    linked: Boolean(loadLiveSyncKey()),
    state: loadLiveSyncKey() ? 'connecting' : 'unlinked',
    lastSyncedAt: null,
    lastError: '',
    deviceId: '',
  }));
  const noteBodyRef = useRef<HTMLTextAreaElement>(null);
  const audioRecStateRef = useRef<{ active: boolean; elapsedMs: number }>({ active: false, elapsedMs: 0 });
  useEffect(() => { if (!noteModal) audioRecStateRef.current = { active: false, elapsedMs: 0 }; }, [noteModal]);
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
    if (params.get('mini') === '1') {
      setMiniWidgetPopped(true);
    }
    const act = params.get('action');
    if (act === 'wednesday') setShowStudyHelper(true);
    else if (act === 'bible') setShowBible(true);
    else if (act === 'stillness') setShowStillnessStudio(true);
    else if (act === 'kid-mode') {
      saveEducationStage('kids');
    } else if (act === 'meridian') {
      setActiveUtilityRoom('vault');
    } else if (act === 'meridian-vault') {
      setActiveUtilityRoom('vault');
    } else if (act === 'meridian-ledger') {
      setActiveUtilityRoom('ledger');
    } else if (act === 'meridian-maps') {
      setActiveUtilityRoom('maps');
    } else if (act === 'meridian-toolbox') {
      setActiveUtilityRoom('toolbox');
    } else if (act === 'meridian-scanner') {
      setActiveUtilityRoom('scanner');
    } else if (act === 'tasks') {
      setScheduleSubTab('tasks');
      setTab('calendar');
    } else if (act === 'parlor-arcade') {
      setActiveParlorGame('arcade');
      setWednesdayTab('games');
      setShowStudyHelper(true);
    } else if (act === 'car-desk') {
      document.documentElement.setAttribute('data-tinpet-modality', 'CAR_DESK');
      window.dispatchEvent(new CustomEvent('tinpet-modality-change', { detail: 'CAR_DESK' }));
      setShowStudyHelper(true);
    }
    else if (act === 'scan-note') {
      setTab('notes');
      setShowInkPad(false);
      setShowAudioBar(false);
      setShowMoreNoteTools(false);
      setShowNoteTemplates(false);
      setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
      setShowNotePhotoScan(true);
    } else if (act === 'quick-note') {
      setTab('notes');
      setShowInkPad(false);
      setShowAudioBar(false);
      setShowMoreNoteTools(false);
      setShowNoteTemplates(false);
      setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
    }
  }, [initialTab, initialScheduleSubTab, search]);

  useEffect(() => {
    const refreshSabbath = () => {
      setQuietFocus(loadQuietFocusMode());
      setSabbathState(evaluateSabbathState());
    };
    window.addEventListener('pocket-quiet-focus-changed', refreshSabbath);
    window.addEventListener('pocket-sabbath-changed', refreshSabbath);
    const tickId = window.setInterval(refreshSabbath, 60000);
    return () => {
      window.removeEventListener('pocket-quiet-focus-changed', refreshSabbath);
      window.removeEventListener('pocket-sabbath-changed', refreshSabbath);
      window.clearInterval(tickId);
    };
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
      showAlexandriaStudio ||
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
    if (showAlexandriaStudio) { setShowAlexandriaStudio(false); return; }
    if (showAcademicStudio) { setShowAcademicStudio(false); return; }
    if (showOfficeSuite) { setShowOfficeSuite(false); setIncomingVaultFile(null); return; }
    if (showSettings) { setShowSettings(false); return; }
    if (showSystemCheck) { setShowSystemCheck(false); return; }
    if (showUsage) { setShowUsage(false); return; }
    if (showBackup) { setShowBackup(false); return; }
    if (dictWord !== null) { setDictWord(null); return; }
    if (activeUtilityRoom) { setActiveUtilityRoom(null); return; }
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
    void seedPreloadedBooksIfNeeded().then(() => getBooks())
      .then(list => {
        setBooks(list);
        void saveDailyRecoveryPointIfNeeded(list);
        list.forEach(b => {
          void loadIndexedBookPagesAsync(b.id);
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => subscribeLiveSyncStatus(setLiveSyncStatus), []);

  const displayStore = store;

  useEffect(() => {
    const syncWidget = () => {
      const nextOpen = displayStore.tasks.find(t => !t.completed)?.title;
      pushFrameToAndroidWidget(loadFrameState(), { nextTaskTitle: nextOpen });
    };
    syncWidget();
    window.addEventListener('pocket-frame-changed', syncWidget);
    window.addEventListener('pocket-live-sync-applied', syncWidget);
    return () => {
      window.removeEventListener('pocket-frame-changed', syncWidget);
      window.removeEventListener('pocket-live-sync-applied', syncWidget);
    };
  }, [displayStore.tasks]);

  // Live Encrypted Cloud Sync refresh: update UI immediately when another device pushes
  useEffect(() => {
    const onLiveSynced = () => {
      setStore(loadPdaStore());
      setDisplayPrefs(loadDisplayPrefs());
      void getBooks().then(setBooks).catch(() => {});
    };
    window.addEventListener('pocket-live-sync-applied', onLiveSynced);
    return () => window.removeEventListener('pocket-live-sync-applied', onLiveSynced);
  }, []);

  // Global Drag-and-Drop Switch Dock: drop .json snapshot or PPDA3 sync code file anywhere
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      const name = file.name.toLowerCase();
      if (!name.endsWith('.json') && !name.endsWith('.txt') && !name.endsWith('.pocketpda')) return;
      e.preventDefault();
      void file.text().then(async raw => {
        const trimmed = raw.trim();
        let msg = '';
        if (trimmed.startsWith('PPDA3')) {
          msg = await importCarryAnywhereSyncCode(trimmed, books);
        } else if (trimmed.startsWith('{') && (trimmed.includes('"pda"') || trimmed.includes('"books"'))) {
          msg = await restoreFullSnapshot(trimmed, books);
        }
        if (msg) {
          setStore(loadPdaStore());
          setDisplayPrefs(loadDisplayPrefs());
          setBooks(await getBooks().catch(() => books));
          setToast(`Switch Dock: ${msg}`);
        }
      }).catch(() => {});
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [books]);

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
      if (action.type === 'open-stillness') {
        setStillnessDoor(action.door || 'meditate');
        setStillnessContext(action.contextTitle);
        setShowStillnessStudio(true);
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
      if (action.type === 'open-alexandria') {
        setShowAlexandriaStudio(true);
        return;
      }
      if (action.type === 'open-math-coach') {
        setWednesdayTab('companion');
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
          launchUnifiedRoom('library');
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

  const activeTasks = useMemo(() => displayStore.tasks.filter(t => !t.completed), [displayStore.tasks]);
  const todayTasks = useMemo(
    () => activeTasks.filter(t => !t.dueDate || t.dueDate <= today),
    [activeTasks, today]
  );
  const todayEvents = useMemo(
    () => displayStore.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [displayStore.events, today]
  );
  const upcomingReminders = useMemo(
    () => displayStore.reminders.filter(r => r.enabled).sort((a, b) => a.triggerAt - b.triggerAt),
    [displayStore.reminders]
  );

  const todayBriefing = useMemo(
    () => buildTodayBriefing(displayStore, today),
    [displayStore, today]
  );

  const departureAlert = useMemo(() => {
    const prayerLoc = loadPrayerLocation();
    const weatherLoc = loadSavedWeatherLocation();
    const coords =
      prayerLoc && typeof prayerLoc.lat === 'number' && typeof prayerLoc.lng === 'number'
        ? { lat: prayerLoc.lat, lng: prayerLoc.lng, city: prayerLoc.city }
        : weatherLoc
          ? { lat: weatherLoc.lat, lng: weatherLoc.lon, city: weatherLoc.name }
          : null;
    return evaluateUpcomingEventDeparture(displayStore.events, coords);
  }, [displayStore.events]);

  function routeHorizonAction(req: HorizonRouteRequest) {
    if (!req.title.trim()) return;
    let feedback = '';
    let remToSync: PdaReminder | undefined;
    let taskToSync: PdaTask | undefined;
    updateStore(st => {
      const res = applyHorizonCaptureToStore(st, req, today);
      feedback = res.summary;
      remToSync = res.createdReminder;
      taskToSync = res.createdTask;
      return res.nextStore;
    });
    if (remToSync) syncNativeReminder(remToSync);
    if (taskToSync) syncTaskNativeAlarm(taskToSync);
    if (feedback) setToast(feedback);
  }

  function rollTaskToTomorrow(task: PdaTask) {
    const reminder = buildTomorrowReminderFromTask(task, today);
    cancelTaskNativeAlarm(task.id, task.alarmRequestCode);
    updateStore(s => ({
      ...s,
      tasks: s.tasks.filter(t => t.id !== task.id),
      reminders: [reminder, ...s.reminders],
    }));
    syncNativeReminder(reminder);
    setToast(`Rolled "${task.title}" to Tomorrow's Reminders (${formatReminderTimeLabel(reminder)}).`);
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

  function saveTaskRecord(taskData: Partial<PdaTask>) {
    const title = (taskData.title || '').trim();
    if (!title) return;
    const taskId = taskData.id || crypto.randomUUID();
    const item: PdaTask = {
      id: taskId,
      title,
      notes: (taskData.notes || '').trim(),
      dueDate: taskData.dueDate || '',
      dueTime: taskData.dueTime || '',
      priority: taskData.priority || 'medium',
      completed: Boolean(taskData.completed),
      bookId: taskData.bookId || undefined,
      layer: 'task',
      alarmRequestCode: taskData.alarmRequestCode ?? computeAlarmRequestCode(`task-${taskId}`),
      createdAt: taskData.createdAt || Date.now(),
      completedAt: taskData.completedAt ?? null,
    };
    updateStore(s => ({
      ...s,
      tasks: taskData.id ? s.tasks.map(t => (t.id === item.id ? item : t)) : [item, ...s.tasks],
    }));
    syncTaskNativeAlarm(item);
    setToast('Task saved.');
  }

  function saveTaskModal(e: FormEvent) {
    e.preventDefault();
    if (!taskModal) return;
    saveTaskRecord(taskModal);
    setTaskModal(null);
  }

  function deleteTask(id: string) {
    const existing = store.tasks.find(t => t.id === id);
    cancelTaskNativeAlarm(id, existing?.alarmRequestCode);
    updateStore(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }));
    setToast('Task deleted.');
  }

  function saveEventRecord(eventData: Partial<PdaEvent>, withReminder: boolean) {
    const title = (eventData.title || '').trim();
    if (!title) return;
    const eventId = eventData.id || crypto.randomUUID();
    const item: PdaEvent = {
      id: eventId,
      title,
      date: eventData.date || selectedDate,
      startTime: eventData.startTime || '09:00',
      endTime: eventData.endTime || '10:00',
      category: eventData.category || 'study',
      location: (eventData.location || '').trim(),
      notes: (eventData.notes || '').trim(),
      layer: 'schedule',
      dueTime: eventData.startTime || '09:00',
      alarmRequestCode: eventData.alarmRequestCode ?? computeAlarmRequestCode(`evt-${eventId}`),
      createdAt: eventData.createdAt || Date.now(),
    };
    let linkedRem: PdaReminder | null = null;
    const triggerAt = parseDateTimeToMs(item.date, item.startTime);
    const existingLinkedRem = store.reminders.find(r => r.id === `evt-${item.id}`);
    if ((withReminder || existingLinkedRem) && triggerAt > Date.now()) {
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
      events: eventData.id ? s.events.map(ev => (ev.id === item.id ? item : ev)) : [...s.events, item],
      reminders: linkedRem
        ? existingLinkedRem
          ? s.reminders.map(r => (r.id === linkedRem!.id ? linkedRem! : r))
          : [linkedRem, ...s.reminders]
        : s.reminders,
    }));
    if (linkedRem) syncNativeReminder(linkedRem);
    setToast(linkedRem ? 'Event & alarm saved.' : 'Event saved.');
  }

  function saveEventModal(e: FormEvent) {
    e.preventDefault();
    if (!eventModal) return;
    saveEventRecord(eventModal, eventWithReminder);
    setEventModal(null);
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
      tags: Array.from(new Set([...(Array.isArray(noteModal.tags) ? noteModal.tags.map(t => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean) : []), ...extractSubjectTagsFromText(`${title}\n${body}`)])),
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
    audioRecStateRef.current = { active: false, elapsedMs: 0 };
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
      const res = await formatNoteWithHelper(sourceText, mode, {
        localOnly: true,
        apiKey: '',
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
      setToast('Formatted locally (original preserved).');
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

  function saveReminderRecord(remData: {
    id?: string;
    title: string;
    body: string;
    date: string;
    time: string;
    repeat: ReminderRepeat;
    kind: ReminderKind;
  }) {
    const title = remData.title.trim();
    if (!title) return;
    void ensureAndroidNotifOptIn();
    let triggerAt = parseDateTimeToMs(remData.date || today, remData.time || '20:00');
    if (triggerAt <= Date.now() && remData.repeat !== 'none') {
      const step = remData.repeat === 'daily' ? 86400000 : 7 * 86400000;
      while (triggerAt <= Date.now()) triggerAt += step;
    }
    const remId = remData.id || crypto.randomUUID();
    const item: PdaReminder = {
      id: remId,
      title,
      body: remData.body.trim(),
      triggerAt,
      repeat: remData.repeat,
      enabled: true,
      kind: remData.kind,
      layer: 'reminder',
      dueTime: remData.time || '20:00',
      alarmRequestCode: computeAlarmRequestCode(remId),
      createdAt: Date.now(),
    };
    updateStore(s => ({
      ...s,
      reminders: remData.id ? s.reminders.map(r => (r.id === item.id ? item : r)) : [item, ...s.reminders],
    }));
    syncNativeReminder(item);
    setToast('Reminder scheduled.');
  }

  function saveReminderModal(e: FormEvent) {
    e.preventDefault();
    if (!remModal) return;
    saveReminderRecord(remModal);
    setRemModal(null);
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
    return displayStore.notes
      .filter(n => {
        if (noteFilter === 'major' || noteFilter === 'minor') {
          if (!Array.isArray(n.tags) || !n.tags.includes(noteFilter)) return false;
        } else if (noteFilter !== 'all' && n.kind !== noteFilter) return false;
        if (!q) return true;
        return [n.title, n.body, ...n.tags].some(v => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [displayStore.notes, noteFilter, noteQuery]);

  const contactRoles = useMemo(() => {
    const set = new Set<string>(CONTACT_ROLES);
    displayStore.contacts.forEach(c => {
      if (c.roleTag) set.add(c.roleTag);
    });
    return ['All', ...Array.from(set)];
  }, [displayStore.contacts]);

  const visibleContacts = useMemo(() => {
    const q = contactQuery.trim().toLowerCase();
    return displayStore.contacts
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
  }, [displayStore.contacts, contactQuery, favoritesOnly, roleFilter]);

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
    return getDailyVerse(today, lang);
  }, [today, bibleProgressTick, lang]);
  const recentVerseThread = useMemo(() => {
    void bibleProgressTick;
    return getRecentDailyVerses(4, today, lang);
  }, [today, bibleProgressTick, lang]);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      try {
        const pendingTasks = store.tasks.filter(task => !task.completed);
        const todayEvents = store.events
          .filter(ev => ev.date === today)
          .sort((a, b) => (a.startTime || '23:59').localeCompare(b.startTime || '23:59'));
        const nextEv = todayEvents[0];
        const nextEventStr = nextEv
          ? `${nextEv.startTime ? `${nextEv.startTime} ` : ''}${nextEv.title}`
          : 'No scheduled blocks today';
        const todayLine =
          pendingTasks.length > 0
            ? `${pendingTasks.length} due · ${pendingTasks[0].title}`
            : nextEv
              ? `Next: ${nextEventStr}`
              : `${store.notes.length} notes · All tasks clear`;

        let ledgerLine = 'One House: Vault · Maps · Calc';
        try {
          const rawFallback = localStorage.getItem('meridian_pda_fallback_v1');
          if (rawFallback) {
            const parsed = JSON.parse(rawFallback) as { finance?: Array<{ amount?: number; type?: string }> };
            const txs = Array.isArray(parsed.finance) ? parsed.finance : [];
            if (txs.length > 0) {
              const net = txs.reduce((acc, tx) => {
                const amt = Number(tx.amount) || 0;
                return tx.type === 'income' ? acc + amt : acc - amt;
              }, 0);
              ledgerLine = `Ledger: ${txs.length} entries (${net >= 0 ? '+' : '-'}$${Math.abs(net).toFixed(2)})`;
            }
          }
        } catch {}

        const stageLabel = getEducationStageMeta(educationStage).shortLabel;
        const bookCount = books.length > 0 ? books.length : 40;
        const badge =
          educationStage === 'kids'
            ? `Kid Mode · ${pendingTasks.length} due`
            : `${pendingTasks.length} due · ${bookCount} books`;

        syncPdaHudWidget({
          version: APP_VERSION,
          title: `Pocket PDA · v${APP_VERSION}`,
          badge,
          body: todayLine,
          todayLine,
          nextEvent: nextEventStr,
          taskCount: pendingTasks.length,
          bookCount,
          verseRef: dailyVerse.reference,
          verseText: dailyVerse.text,
          ledgerLine,
          activeStage: stageLabel,
        });
      } catch {}
    }, 280);
    return () => window.clearTimeout(timerId);
  }, [store.tasks, store.events, store.notes.length, books.length, dailyVerse.reference, dailyVerse.text, educationStage, today]);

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

  const [viewportClass, setViewportClass] = useState(() => getDeviceViewportClass());
  useEffect(() => {
    const onResize = () => setViewportClass(getDeviceViewportClass());
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const containerWidth =
    displayPrefs.wideLayout
      ? viewportClass === 'wide-desktop'
        ? 'max-w-7xl'
        : 'max-w-6xl'
      : 'max-w-4xl';

  const currentActiveRoomId: UnifiedRoomId = showBible
    ? 'bible'
    : showWeather
      ? 'weather'
      : showLearningHub
        ? 'learning'
        : showAlexandriaStudio
          ? 'alexandria'
          : showAcademicStudio
            ? 'academic'
            : showOfficeSuite
              ? 'office'
              : showStillnessStudio
                ? 'stillness'
                : showCalculator
                  ? 'calculator'
                  : dictWord !== null
                    ? 'dictionary'
                    : showStudyHelper
                      ? wednesdayTab === 'games'
                        ? 'games'
                        : 'wednesday'
                      : activeUtilityRoom
                        ? activeUtilityRoom
                        : tab === 'calendar'
                          ? 'schedule'
                          : tab === 'notes'
                            ? 'notes'
                            : tab === 'contacts'
                              ? 'contacts'
                              : 'home';

  const registerOpenCard = (id: UnifiedRoomId) => {
    if (id === 'home' || id === 'settings') return;
    const meta = WEBOS_APP_CATALOG.find((a) => a.id === id);
    if (!meta) return;
    setOpenCards((prev) => {
      if (prev.some((c) => c.id === id)) return prev;
      return [{ id, title: meta.label, subtitle: meta.sub, accent: meta.accent }, ...prev].slice(0, 12);
    });
  };

  const closeAllOverlaysForRoomSwitch = () => {
    setShowBible(false);
    setShowWeather(false);
    setShowLearningHub(false);
    setShowAlexandriaStudio(false);
    setShowAcademicStudio(false);
    setShowOfficeSuite(false);
    setShowStillnessStudio(false);
    setShowCalculator(false);
    setShowStudyHelper(false);
    setShowSettings(false);
    setShowSystemCheck(false);
    setShowBackup(false);
    setShowFieldManual(false);
    setShowGlobalSearch(false);
    setDictWord(null);
    setActiveUtilityRoom(null);
  };

  const launchUnifiedRoom = (id: UnifiedRoomId) => {
    if (id === 'settings') {
      setShowSettings(true);
      return;
    }
    closeAllOverlaysForRoomSwitch();
    registerOpenCard(id);
    if (id === 'library') {
      setTab('today');
      setActiveUtilityRoom('library');
      return;
    }
    if (id === 'home') {
      setTab('today');
      if (typeof window !== 'undefined' && (window.location.pathname === '/library' || window.location.search.includes('view='))) {
        setLocation('/');
      }
    } else if (id === 'schedule') {
      setScheduleSubTab('calendar');
      setTab('calendar');
    } else if (id === 'notes') {
      setTab('notes');
    } else if (id === 'contacts') {
      setTab('contacts');
    } else if (id === 'bible') {
      setShowBible(true);
    } else if (id === 'dictionary') {
      setDictWord('');
    } else if (id === 'learning') {
      setLearningView('guide');
      setShowLearningHub(true);
    } else if (id === 'alexandria') {
      setShowAlexandriaStudio(true);
    } else if (id === 'academic') {
      setAcademicTab('flashcards');
      setShowAcademicStudio(true);
    } else if (id === 'office') {
      setOfficeTab('sheets');
      setShowOfficeSuite(true);
    } else if (id === 'stillness') {
      setStillnessDoor('meditate');
      setShowStillnessStudio(true);
    } else if (id === 'calculator') {
      setShowCalculator(true);
    } else if (id === 'weather') {
      setShowWeather(true);
    } else if (id === 'games') {
      setWednesdayTab('games');
      setShowStudyHelper(true);
    } else if (id === 'wednesday') {
      setWednesdayTab('companion');
      setShowStudyHelper(true);
    } else {
      setTab('today');
      setActiveUtilityRoom(id);
    }
  };

  const dismissOpenCard = (id: UnifiedRoomId) => {
    setOpenCards((prev) => prev.filter((c) => c.id !== id));
    if (splitCardId === id) setSplitCardId(null);
    if (currentActiveRoomId === id) {
      closeAllOverlaysForRoomSwitch();
      setTab('today');
    }
  };

  const renderUtilityRoomBody = (roomId: UnifiedRoomId): React.ReactNode => {
    if (roomId === 'library') {
      return (
        <Library
          embeddedInShell={true}
          onBackToToday={() => stepBackUi(() => setActiveUtilityRoom(null))}
        />
      );
    }
    if (roomId === 'audiobooks') {
      return (
        <div className="rounded-2xl border border-current/15 bg-slate-50 p-3 text-slate-900 sm:p-4 min-w-0">
          <OfflineAudiobookReader
            vaultBookCount={mmVaultCount || books.length}
            selectedBookRequest={mmBookRequest}
            onBookCaptured={setMmVaultCount}
          />
        </div>
      );
    }
    if (roomId === 'maps') {
      return <UnifiedGpsMap />;
    }
    if (roomId === 'hardware') {
      return (
        <SiliconHardwareLab
          initialTab={hardwareInitialTab}
          onPreviewExhibition={() => setExhibitionPreviewOpen(true)}
          onTriggerTransform={(target) => handleNfcTransformTarget(target)}
          books={books}
          onNotify={(msg) => setToast(msg)}
        />
      );
    }
    if (roomId === 'pedagogy') {
      return (
        <NewHopeLearningHub
          embeddedInShell={true}
          educationStage={educationStage}
          onOpenVerse={() => setShowBible(true)}
          onNotify={(msg) => setToast(msg)}
          onBack={() => setActiveUtilityRoom(null)}
        />
      );
    }
    if (!meridianSnap) {
      return (
        <div className={`rounded-2xl border p-8 text-center text-xs ${cardCls}`}>
          Loading local vault snapshot…
        </div>
      );
    }
    if (roomId === 'vault') {
      return (
        <VaultModule
          vaultBundle={meridianSnap.vaultBundle}
          onSaveVaultBundle={(bundle) =>
            updateMeridianSnap((s) => ({ ...s, vaultBundle: bundle }))
          }
        />
      );
    }
    if (roomId === 'ledger') {
      return (
        <LedgerModule
          expenses={meridianSnap.expenses}
          currencySymbol={meridianSnap.preferences.currencySymbol}
          monthlyBudget={meridianSnap.preferences.monthlyBudget}
          onSaveExpense={(ex) =>
            updateMeridianSnap((s) => ({
              ...s,
              expenses: [ex, ...s.expenses.filter((x) => x.id !== ex.id)],
            }))
          }
          onDeleteExpense={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              expenses: s.expenses.filter((x) => x.id !== id),
            }))
          }
        />
      );
    }
    if (roomId === 'habits') {
      return (
        <HabitsTasksModule
          tasks={meridianSnap.tasks}
          habits={meridianSnap.habits}
          onSaveTask={(tk) =>
            updateMeridianSnap((s) => ({
              ...s,
              tasks: [tk, ...s.tasks.filter((x) => x.id !== tk.id)],
            }))
          }
          onDeleteTask={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              tasks: s.tasks.filter((x) => x.id !== id),
            }))
          }
          onSaveHabit={(hb) =>
            updateMeridianSnap((s) => ({
              ...s,
              habits: [hb, ...s.habits.filter((x) => x.id !== hb.id)],
            }))
          }
          onDeleteHabit={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              habits: s.habits.filter((x) => x.id !== id),
            }))
          }
        />
      );
    }
    if (roomId === 'sketch') {
      return (
        <SketchpadModule
          sketches={meridianSnap.sketches}
          onSaveSketch={(sk) =>
            updateMeridianSnap((s) => ({
              ...s,
              sketches: [sk, ...s.sketches.filter((x) => x.id !== sk.id)],
            }))
          }
          onDeleteSketch={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              sketches: s.sketches.filter((x) => x.id !== id),
            }))
          }
        />
      );
    }
    if (roomId === 'scanner') {
      return (
        <ScannerModule
          folders={meridianSnap.folders}
          files={meridianSnap.files}
          resolution={meridianSnap.preferences.captureResolution ?? '1080p'}
          refreshRateTarget={meridianSnap.preferences.refreshRateTarget ?? 90}
          soundEnabled={meridianSnap.preferences.soundEnabled ?? true}
          onChangeResolution={(res) =>
            updateMeridianSnap((s) => ({
              ...s,
              preferences: { ...s.preferences, captureResolution: res },
            }))
          }
          onChangeRefreshRate={(hz) =>
            updateMeridianSnap((s) => ({
              ...s,
              preferences: { ...s.preferences, refreshRateTarget: hz },
            }))
          }
          onSaveFolder={(fld) =>
            updateMeridianSnap((s) => ({
              ...s,
              folders: [fld, ...s.folders.filter((x) => x.id !== fld.id)],
            }))
          }
          onSaveFile={(fil) =>
            updateMeridianSnap((s) => ({
              ...s,
              files: [fil, ...s.files.filter((x) => x.id !== fil.id)],
            }))
          }
          onSaveNote={(nt) =>
            updateMeridianSnap((s) => ({
              ...s,
              notes: [nt, ...s.notes.filter((x) => x.id !== nt.id)],
            }))
          }
          onNavigate={(mod) => {
            if (mod === 'files' || mod === 'notes' || mod === 'scanner') {
              launchUnifiedRoom(mod);
            }
          }}
        />
      );
    }
    if (roomId === 'voice') {
      return (
        <VoiceMemosModule
          memos={meridianSnap.voiceMemos}
          onSaveMemo={(m) =>
            updateMeridianSnap((s) => ({
              ...s,
              voiceMemos: [m, ...s.voiceMemos.filter((x) => x.id !== m.id)],
            }))
          }
          onDeleteMemo={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              voiceMemos: s.voiceMemos.filter((x) => x.id !== id),
            }))
          }
          autoRecordTrigger={null}
        />
      );
    }
    if (roomId === 'files') {
      return (
        <FilesModule
          folders={meridianSnap.folders}
          files={meridianSnap.files}
          onSaveFolder={(fld) =>
            updateMeridianSnap((s) => ({
              ...s,
              folders: [fld, ...s.folders.filter((x) => x.id !== fld.id)],
            }))
          }
          onDeleteFolder={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              folders: s.folders.filter((x) => x.id !== id),
            }))
          }
          onSaveFile={(fil) =>
            updateMeridianSnap((s) => ({
              ...s,
              files: [fil, ...s.files.filter((x) => x.id !== fil.id)],
            }))
          }
          onDeleteFile={(id) =>
            updateMeridianSnap((s) => ({
              ...s,
              files: s.files.filter((x) => x.id !== id),
            }))
          }
          onSaveToNotes={(title, content) => {
            const now = Date.now();
            updateStore((s) => ({
              ...s,
              notes: [
                {
                  id: crypto.randomUUID(),
                  title,
                  body: content,
                  kind: 'note',
                  date: today,
                  pinned: false,
                  tags: ['files'],
                  createdAt: now,
                  updatedAt: now,
                },
                ...s.notes,
              ],
            }));
            setToast(`Saved "${title}" to Notes.`);
          }}
        />
      );
    }
    if (roomId === 'toolbox') {
      return <ToolboxModule commandTrigger={null} />;
    }
    return null;
  };

  const handleNfcTransformTarget = (rawTarget: string) => {
    const target = rawTarget.trim().toLowerCase();
    if (!target) return;
    if (target === 'car') {
      void switchTinpetModality('CAR_DESK');
      return;
    }
    if (target === 'study' || target === 'library') {
      launchUnifiedRoom('library');
      return;
    }
    if (target === 'bible') {
      launchUnifiedRoom('bible');
      return;
    }
    if (target === 'wednesday') {
      launchUnifiedRoom('wednesday');
      return;
    }
    if (target === 'sensors' || target === 'hardware') {
      setHardwareInitialTab('sensors');
      launchUnifiedRoom('hardware');
      return;
    }
    if (target === 'obd' || target === 'midi' || target === 'nfc' || target === 'usb' || target === 'acoustic') {
      setHardwareInitialTab(target);
      launchUnifiedRoom('hardware');
      return;
    }
    if (target === 'vault') {
      launchUnifiedRoom('vault');
      return;
    }
    if (target === 'pedagogy') {
      launchUnifiedRoom('pedagogy');
      return;
    }
    if (target === 'kid') {
      setEducationStage('kids');
      saveEducationStage('kids');
      setToast('Switched to Kid Mode (Pre-K · JK · SK).');
      return;
    }
    if (target === 'exhibition') {
      setExhibitionPreviewOpen(true);
    }
  };

  const nfcTransformRef = useRef(handleNfcTransformTarget);
  nfcTransformRef.current = handleNfcTransformTarget;

  useEffect(() => {
    const sp = new URLSearchParams(search);
    const t = sp.get('transform');
    if (t) nfcTransformRef.current(t);
    const viewParam = (sp.get('view') || sp.get('room') || sp.get('tab') || '').toLowerCase();
    if (viewParam === 'hardware') {
      setHardwareInitialTab('sensors');
      setActiveUtilityRoom('hardware');
    } else if (viewParam === 'pedagogy') {
      setActiveUtilityRoom('pedagogy');
    }
  }, [search]);

  useEffect(() => {
    const unsubNfc = subscribeNfcTransform((ev) => {
      if (ev.target) nfcTransformRef.current(ev.target);
    });
    const onCustomRoute = (e: Event) => {
      const target = (e as CustomEvent<string>).detail;
      if (typeof target === 'string' && target) nfcTransformRef.current(target);
    };
    window.addEventListener('pocket-nfc-transform-route', onCustomRoute);
    return () => {
      unsubNfc();
      window.removeEventListener('pocket-nfc-transform-route', onCustomRoute);
    };
  }, []);

  const splitSecondaryElement = splitCardId ? (
    <div className="space-y-3">
      {['library', 'vault', 'ledger', 'habits', 'sketch', 'scanner', 'voice', 'files', 'maps', 'toolbox', 'hardware', 'pedagogy'].includes(splitCardId) ? (
        renderUtilityRoomBody(splitCardId)
      ) : (
        <div className="rounded-2xl border border-white/15 bg-[#0c1a24] p-4 text-xs text-slate-200">
          <p className="font-bold text-emerald-300">
            {WEBOS_APP_CATALOG.find((a) => a.id === splitCardId)?.label || splitCardId}
          </p>
          <p className="mt-1 text-slate-400">
            {WEBOS_APP_CATALOG.find((a) => a.id === splitCardId)?.sub}
          </p>
          <button
            type="button"
            onClick={() => launchUnifiedRoom(splitCardId)}
            className="mt-3 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
          >
            Focus Full-Screen
          </button>
        </div>
      )}
    </div>
  ) : undefined;

  const activeDoorChipId =
    currentActiveRoomId === 'notes'
      ? notesMode === 'scan'
        ? 'notes-scan'
        : notesMode === 'draw'
          ? 'notes-draw'
          : notesMode === 'voice'
            ? 'notes-voice'
            : 'notes-entries'
      : currentActiveRoomId === 'games'
        ? activeParlorGame === 'chess' || activeParlorGame === 'battleship'
          ? 'games-chess'
          : activeParlorGame === 'words' || activeParlorGame === 'poetry'
            ? 'games-words'
            : activeParlorGame === 'memory' || activeParlorGame === 'palm'
              ? 'games-memory'
              : activeParlorGame === 'arcade'
                ? 'games-arcade'
                : 'games-classics'
        : currentActiveRoomId === 'wednesday'
          ? wednesdayTab === 'memory'
            ? 'wednesday-memory'
            : wednesdayTab === 'controls'
              ? 'wednesday-controls'
              : 'wednesday-companion'
          : currentActiveRoomId;

  const handleSelectDoorChip = (chipId: string, roomId: UnifiedRoomId) => {
    if (roomId === 'notes') {
      setNoteModal(null);
      launchUnifiedRoom('notes');
      if (chipId === 'notes-scan') setNotesMode('scan');
      else if (chipId === 'notes-draw') setNotesMode('draw');
      else if (chipId === 'notes-voice') setNotesMode('voice');
      else setNotesMode('entries');
      return;
    }
    if (roomId === 'games') {
      closeAllOverlaysForRoomSwitch();
      registerOpenCard('games');
      if (chipId === 'games-chess') setActiveParlorGame('chess');
      else if (chipId === 'games-words') setActiveParlorGame('words');
      else if (chipId === 'games-memory') setActiveParlorGame('memory');
      else if (chipId === 'games-arcade') setActiveParlorGame('arcade');
      else setActiveParlorGame('classics');
      setWednesdayTab('games');
      setShowStudyHelper(true);
      return;
    }
    if (roomId === 'wednesday') {
      closeAllOverlaysForRoomSwitch();
      registerOpenCard('wednesday');
      if (chipId === 'wednesday-memory') setWednesdayTab('memory');
      else if (chipId === 'wednesday-controls') setWednesdayTab('controls');
      else setWednesdayTab('companion');
      setShowStudyHelper(true);
      return;
    }
    launchUnifiedRoom(roomId);
  };

  return (
    <WebOsShell
      activeRoom={currentActiveRoomId}
      activeDoorChipId={activeDoorChipId}
      openCards={openCards}
      splitCardId={splitCardId}
      isTabletSplitEligible={displayProfile.formFactor === 'TABLET' || displayProfile.formFactor === 'DESKTOP_WEB'}
      themeMode={themeMode}
      isDark={isDark}
      lang={lang}
      educationStage={educationStage}
      sabbathState={sabbathState}
      quietFocus={quietFocus}
      liveSyncStatus={liveSyncStatus}
      justTypeQuery={homeSearch}
      justTypeHits={homeSearchHits}
      onJustTypeChange={setHomeSearch}
      onSelectSearchHit={(hit) => {
        const target = hit.target;
        setHomeSearch('');
        setHomeSearchHits([]);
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
          if (target.modal === 'bible') launchUnifiedRoom('bible');
          else if (target.modal === 'dictionary') launchUnifiedRoom('dictionary');
          else if (target.modal === 'learning') launchUnifiedRoom('learning');
          else if (target.modal === 'academic') launchUnifiedRoom('academic');
          else if (target.modal === 'office') launchUnifiedRoom('office');
          else if (target.modal === 'wednesday') launchUnifiedRoom('wednesday');
          else if (target.modal === 'memory') { setWednesdayTab('memory'); setShowStudyHelper(true); }
          else if (target.modal === 'calculator') launchUnifiedRoom('calculator');
          else if (target.modal === 'weather') launchUnifiedRoom('weather');
          else if (target.modal === 'system-check') setShowSystemCheck(true);
          else if (target.modal === 'settings') setShowSettings(true);
        }
      }}
      onLaunchRoom={launchUnifiedRoom}
      onSelectDoorChip={handleSelectDoorChip}
      onDismissCard={dismissOpenCard}
      onToggleSplitCard={setSplitCardId}
      onNavigateBack={() => stepBackUi()}
      onSummonWednesday={() => {
        setWednesdayTab('companion');
        setShowStudyHelper(true);
      }}
      onCycleTheme={() => {
        const next = themeMode === 'auto' ? 'light' : themeMode === 'light' ? 'dark' : 'auto';
        setThemeMode(next);
        setToast(`Theme: ${next === 'auto' ? 'Automatic Day/Night' : next === 'dark' ? 'Dark' : 'Light'}`);
      }}
      onChangeLang={(nextLang) => setLang(nextLang)}
      onChangeEducationStage={(nextStage) => {
        setEducationStage(nextStage);
        saveEducationStage(nextStage);
        setToast(`Study level: ${getEducationStageMeta(nextStage).label}`);
      }}
      onToggleSabbath={() => {
        const nextState = toggleSabbathManual(!sabbathState.sabbathActive);
        setQuietFocus(nextState.manualQuiet);
        setSabbathState(nextState);
      }}
      onToggleQuiet={() => {
        const nextState = toggleSabbathManual(!quietFocus);
        setQuietFocus(nextState.manualQuiet);
        setSabbathState(nextState);
      }}
      onOpenSettings={() => setShowSettings(true)}
      onOpenBackup={() => setShowBackup(true)}
      onOpenSystemCheck={() => setShowSystemCheck(true)}
      onOpenFieldManual={() => setShowFieldManual(true)}
      splitSecondaryView={splitSecondaryElement}
    >
      <main className="w-full overflow-x-clip">
        <div className="app-grain" aria-hidden="true" />

      {carDeskModalityActive && (
        <div className={`relative z-20 mx-auto mt-3 ${containerWidth} px-3.5 sm:px-8`}>
          <CarDeskA2UIBanner />
        </div>
      )}

      {dueAlert && (
        <div className={`relative z-20 mx-auto mt-4 ${containerWidth} px-3.5 sm:px-8`}>
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#8da078] bg-[#45695a] p-4 text-white shadow-lg">
            <div className="flex min-w-0 items-start gap-3">
              <BellRing size={20} className="mt-0.5 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{t('reminderDueLabel')}</p>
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

      <section
        className={
          activeUtilityRoom && activeUtilityRoom !== 'library'
            ? 'relative z-10 min-h-full w-full'
            : `relative ${tab === 'today' ? 'z-10' : 'z-40'} mx-auto min-w-0 overflow-x-clip ${
                tab === 'today' && !activeUtilityRoom
                  ? `mt-3 pb-10 ${containerWidth} pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:mt-4 sm:px-8`
                  : 'w-full'
              }`
        }
      >
        {activeUtilityRoom === 'library' && (
          <Library
            embeddedInShell={true}
            onBackToToday={() => stepBackUi(() => setActiveUtilityRoom(null))}
          />
        )}

        {activeUtilityRoom && activeUtilityRoom !== 'library' && (
          <SpatialRoomShell
            breadcrumbs={
              activeUtilityRoom === 'audiobooks'
                ? ['Home', t('doorReadListen'), 'Audiobooks']
                : ['Home', WEBOS_APP_CATALOG.find((a) => a.id === activeUtilityRoom)?.label || 'Pocket PDA']
            }
            title={
              activeUtilityRoom === 'audiobooks'
                ? 'Audiobooks'
                : WEBOS_APP_CATALOG.find((a) => a.id === activeUtilityRoom)?.label || 'Pocket PDA'
            }
            subtitle={
              activeUtilityRoom === 'audiobooks'
                ? 'Offline Books & Calm Read-Along Voice'
                : WEBOS_APP_CATALOG.find((a) => a.id === activeUtilityRoom)?.sub
            }
            onBack={() => stepBackUi(() => setActiveUtilityRoom(null))}
          >
            {renderUtilityRoomBody(activeUtilityRoom)}
          </SpatialRoomShell>
        )}

        {tab === 'today' && !activeUtilityRoom && (
          <div className="space-y-3.5 pb-6">
            {/* 1. Pocket Folders — 6 Folder Doors with 1-Tap Visible Apps */}
            <div data-testid="living-room-pocket-folders" className="space-y-2">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-1.5">
                  <FolderOpen size={13} className="text-[#45695a] dark:text-[#8fd0b0]" />
                  <span className={`text-[11px] font-extrabold uppercase tracking-wider ${subText}`}>
                    Pocket Folders · 6 Doors
                  </span>
                </div>
                <button
                  type="button"
                  data-testid="toggle-pocket-folders"
                  onClick={() => setPocketFoldersExpanded((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold transition ${cardCls}`}
                >
                  <span>{pocketFoldersExpanded ? 'Compact View' : 'Show All Apps'}</span>
                  {pocketFoldersExpanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                </button>
              </div>

              <div
                data-testid="living-room-six-doors"
                className={
                  pocketFoldersExpanded
                    ? 'grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3'
                    : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6'
                }
              >
                {SIX_CLEAR_DOORS.map((door) => (
                  <div
                    key={door.id}
                    className={`rounded-2xl border p-2.5 shadow-sm transition ${cardCls}`}
                  >
                    <button
                      type="button"
                      data-testid={`home-door-${door.id}`}
                      onClick={() => launchUnifiedRoom(door.roomId)}
                      className="flex w-full items-center gap-2 text-left"
                    >
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-xl text-white shadow-sm ${door.accent}`}>
                        <door.Icon size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-extrabold leading-tight">{t(door.titleKey)}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold opacity-65 ${isDark ? 'bg-white/10' : 'bg-black/5'}`}>
                        {door.subRooms.length}
                      </span>
                    </button>

                    {pocketFoldersExpanded && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {door.subRooms.map((chip) => {
                          const appMeta = WEBOS_APP_CATALOG.find((a) => a.id === chip.roomId);
                          const MiniIcon = appMeta?.Icon ?? door.Icon;
                          return (
                            <button
                              key={chip.chipId}
                              type="button"
                              data-testid={`home-folder-app-${chip.chipId}`}
                              onClick={() => handleSelectDoorChip(chip.chipId, chip.roomId)}
                              className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-bold transition ${
                                isDark
                                  ? 'border-white/12 bg-white/5 text-slate-200 hover:border-emerald-400/50 hover:bg-emerald-500/20'
                                  : 'border-[#dcd7c5] bg-[#f8f6ef] text-[#223831] hover:border-[#45695a] hover:bg-[#e8eee9]'
                              }`}
                            >
                              <MiniIcon size={10} className="shrink-0 text-[#45695a] dark:text-[#8fd0b0]" />
                              <span>{chip.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Departure Alert Banner (ONLY renders when evaluateUpcomingEventDeparture flags leaveSoon === true) */}
            {departureAlert?.leaveSoon && (
              <div
                role="status"
                data-testid="departure-alert-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/45 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-100 shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-600 text-white">
                    <Navigation size={15} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      {departureAlert.badgeLabel} · ~{departureAlert.driveMinutes} min drive
                    </p>
                    <p className="truncate font-semibold">{departureAlert.summary}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => launchUnifiedRoom('schedule')}
                  className="shrink-0 rounded-full bg-amber-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                >
                  {t('calendar')}
                </button>
              </div>
            )}

            {showHouseWelcome && (
              <HouseWelcomeBanner
                isDark={isDark}
                onDismiss={() => {
                  setHouseWelcomeDismissed(true);
                  setShowHouseWelcome(false);
                }}
                onJumpToday={() => setTab('today')}
                onOpenLibrary={() => launchUnifiedRoom('library')}
                onOpenBible={() => setShowBible(true)}
                onOpenWednesday={() => {
                  setWednesdayTab('companion');
                  setShowStudyHelper(true);
                }}
              />
            )}

            {/* 4. Compact Weather Bubble */}
            <CompactWeatherBubble isDark={isDark} onOpenWeather={() => setShowWeather(true)} />
            <SundaySabbathBanner
              quietFocus={quietFocus}
              sabbathState={sabbathState}
              onToggleQuietFocus={next => {
                const nextState = toggleSabbathManual(next);
                setQuietFocus(nextState.manualQuiet);
                setSabbathState(nextState);
              }}
              onOpenBible={() => setShowBible(true)}
              onOpenStillness={() => setShowStillnessStudio(true)}
              onOpenNotes={() => setTab('notes')}
              onOpenMondayCalendar={() => {
                setSelectedDate(getMondayPreviewIso(today));
                setScheduleSubTab('calendar');
                setTab('calendar');
              }}
            />

            {/* Unified Today Card — Calendar Events, Matured Reminders & Same-Day Tasks */}
            <div data-testid="card-unified-today" className={`w-full min-w-0 overflow-hidden rounded-2xl border shadow-sm ${cardCls}`}>
              {todayBriefing.totalCount === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3.5 py-2.5">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#45695a]" />
                    <span className="text-xs font-semibold">{t('today')}</span>
                    <span className={`text-xs ${subText}`}>· {t('allCaughtUp')}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleSubTab('calendar');
                        setTab('calendar');
                      }}
                      className="text-[#45695a] dark:text-[#8fd0b0] hover:underline"
                    >
                      {t('calendar')}
                    </button>
                    <span className={`opacity-35 ${subText}`}>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setScheduleSubTab('tasks');
                        setTab('calendar');
                      }}
                      className="text-[#45695a] dark:text-[#8fd0b0] hover:underline"
                    >
                      {t('manage')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <h2 className="font-display text-base leading-none">{t('today')}</h2>
                      <span className={`truncate text-[11px] ${subText}`}>
                        {[
                          todayBriefing.pairedEvents.length > 0 ? `${todayBriefing.pairedEvents.length} ${todayBriefing.pairedEvents.length === 1 ? 'event' : 'events'}` : '',
                          todayBriefing.maturedReminders.length > 0 ? `${todayBriefing.maturedReminders.length} ${todayBriefing.maturedReminders.length === 1 ? 'reminder' : 'reminders'}` : '',
                          todayTasks.length > 0 ? `${todayTasks.length} ${todayTasks.length === 1 ? 'task' : 'tasks'}` : '',
                        ].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleSubTab('calendar');
                          setTab('calendar');
                        }}
                        className="text-[#45695a] dark:text-[#8fd0b0] hover:underline"
                      >
                        {t('calendar')}
                      </button>
                      <span className={`opacity-35 ${subText}`}>·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleSubTab('tasks');
                          setTab('calendar');
                        }}
                        className="text-[#45695a] dark:text-[#8fd0b0] hover:underline"
                      >
                        {t('manage')}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {(todayExpanded ? todayBriefing.pairedEvents : todayBriefing.pairedEvents.slice(0, 4)).map(pe => (
                      <div
                        key={pe.event.id}
                        className="rounded-xl border border-current/10 px-2.5 py-2"
                        style={{ borderLeftWidth: '3px', borderLeftColor: pe.colorHex }}
                      >
                        <div className="flex items-center gap-2">
                          {pe.foldedTask && (
                            <button
                              type="button"
                              onClick={() => toggleTask(pe.foldedTask!.id)}
                              aria-label={`Complete ${pe.foldedTask.title}`}
                              className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#45695a] text-[#45695a] hover:bg-[#45695a]/15"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold leading-snug">{pe.event.title}</p>
                            <p className={`truncate text-[10px] ${subText}`}>
                              {pe.event.startTime}{pe.event.endTime ? `–${pe.event.endTime}` : ''}
                              {pe.event.location ? ` · ${pe.event.location}` : ''}
                            </p>
                          </div>
                          {pe.foldedTask ? (
                            <button
                              type="button"
                              onClick={() => rollTaskToTomorrow(pe.foldedTask!)}
                              title="Roll task to Tomorrow's Reminders"
                              className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-semibold opacity-80 hover:opacity-100"
                            >
                              Tomorrow <ChevronRight size={10} />
                            </button>
                          ) : (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isDark ? CATEGORY_BADGE[pe.event.category].dark : CATEGORY_BADGE[pe.event.category].light
                              }`}
                            >
                              {CATEGORY_BADGE[pe.event.category].label}
                            </span>
                          )}
                        </div>

                        {pe.linkedTasks.length > 0 && (
                          <div className="mt-1.5 space-y-1 border-t border-current/10 pt-1.5 pl-2">
                            {pe.linkedTasks.map(lt => (
                              <div key={lt.id} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleTask(lt.id)}
                                  aria-label={`Complete ${lt.title}`}
                                  className="grid h-4 w-4 shrink-0 place-items-center rounded-full border border-[#b45309] hover:bg-[#b45309]/15"
                                />
                                <span className="min-w-0 flex-1 truncate text-[11px] font-medium">{lt.title}</span>
                                <button
                                  type="button"
                                  onClick={() => rollTaskToTomorrow(lt)}
                                  title="Roll to Tomorrow's Reminders"
                                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-current/15 px-1.5 py-0.5 text-[10px] font-semibold opacity-75 hover:opacity-100"
                                >
                                  Tomorrow <ChevronRight size={10} />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}

                    {(todayExpanded ? todayBriefing.maturedReminders : todayBriefing.maturedReminders.slice(0, 3)).map(rem => (
                      <div
                        key={rem.id}
                        className="flex items-center gap-2 rounded-xl border border-current/10 px-2.5 py-2"
                        style={{ borderLeftWidth: '3px', borderLeftColor: '#9f4e3f' }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleReminder(rem.id)}
                          aria-label={`Done with reminder ${rem.title}`}
                          className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#9f4e3f] hover:bg-[#9f4e3f]/15"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium leading-snug">{rem.title}</p>
                          <p className={`truncate text-[10px] ${subText}`}>
                            Reminder · {formatReminderTimeLabel(rem)}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#9f4e3f]/15 px-2 py-0.5 text-[10px] font-semibold text-[#9f4e3f] dark:text-[#f0b4a8]">
                          Due
                        </span>
                      </div>
                    ))}

                    {(todayExpanded ? todayBriefing.standaloneTasks : todayBriefing.standaloneTasks.slice(0, 4)).map(task => (
                      <div
                        key={task.id}
                        className="flex items-center gap-2 rounded-xl border border-current/10 px-2.5 py-2"
                        style={{ borderLeftWidth: '3px', borderLeftColor: '#b45309' }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          aria-label={`Complete ${task.title}`}
                          className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-[#b45309] hover:bg-[#b45309]/15"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium leading-snug">{task.title}</p>
                          {task.dueTime && (
                            <p className={`text-[10px] ${subText}`}>{task.dueTime}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => rollTaskToTomorrow(task)}
                          title="Roll to Tomorrow (Reminder)"
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-semibold opacity-80 hover:opacity-100"
                        >
                          Tomorrow <ChevronRight size={10} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {(todayBriefing.pairedEvents.length > 4 ||
                    todayBriefing.maturedReminders.length > 3 ||
                    todayBriefing.standaloneTasks.length > 4) && (
                    <button
                      type="button"
                      onClick={() => setTodayExpanded(v => !v)}
                      className="mt-2 text-[11px] font-semibold text-[#45695a] dark:text-[#8fd0b0] hover:underline"
                    >
                      {todayExpanded ? 'Show less' : `Show all (${todayBriefing.totalCount})`}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Full-Width Holy Bible Tile — Kept High Directly Below Today */}
            <div className={`w-full min-w-0 overflow-hidden rounded-2xl border p-4 shadow-sm ${cardCls}`}>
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
                      {t('openBibleBtn')}
                    </button>
                  </div>

                  <div className="paper-grain-surface mt-3 rounded-xl border border-current/12 bg-black/[0.025] p-3">
                    <p className="font-display text-sm leading-relaxed">&ldquo;{dailyVerse.text}&rdquo;</p>
                    <p className={`mt-1 text-xs ${subText}`}>{dailyVerse.reflection}</p>
                    <p className={`mt-1 text-[11px] font-medium ${subText}`}>{dailyVerse.arcConnection}</p>
                    <div className={`mt-2 rounded-lg border p-2 ${isDark ? 'border-white/15 bg-[#14201a] text-[#e6e4d8]' : 'border-[#45695a]/25 bg-white/80 text-[#263e37]'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-[#9ad4b5]' : 'text-[#2f5d4b]'}`}>
                          {t('prayerOfTheDayDirect')}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            speakUtterance({
                              text: dailyVerse.prayerOfTheDay,
                              lang,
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
                        <Plus size={11} /> {t('saveVerseBtn')}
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

            {/* 7. Word of the Day */}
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
                  onClick={() => setWotdRouteOpen(v => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold"
                >
                  <CheckSquare size={12} /> {t('createStudyTask')} {wotdRouteOpen ? '▴' : '▾'}
                </button>
              </div>
              {wotdRouteOpen && (
                <div className="mt-2.5 border-t border-current/10 pt-2.5">
                  <HorizonRoutePicker
                    todayIso={today}
                    compact
                    isDark={isDark}
                    onSelect={(horizon, dateIso) => {
                      routeHorizonAction({
                        horizon,
                        title: `${t('practice')}: ${wordOfDay.word}`,
                        notes: wordOfDay.meanings[0]?.definitions[0]?.definition || '',
                        dateIso,
                        category: 'study',
                      });
                      setWotdRouteOpen(false);
                    }}
                  />
                </div>
              )}
            </div>

            {/* 8. Simplified Study Companion */}
            <div className={`rounded-2xl border p-4 ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>{t('studyCompanion')}</p>
                  <h2 className="font-display text-lg">{t('doorAskWednesday')}</h2>
                  <p className={`text-xs ${subText}`}>{t('wednesdayGentleIntro')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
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
                    <Sparkles size={14} /> {t('doorAskWednesday')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowStudyTimer(v => !v)}
                    className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-2 text-[11px] font-semibold opacity-80 hover:opacity-100"
                  >
                    <Clock size={12} /> {timerStartMs !== null ? formatElapsed(timerElapsedSec) : showStudyTimer ? 'Hide Timer' : 'Study Timer'}
                  </button>
                </div>
              </div>

              {showStudyTimer && (
                <div className="mt-3 space-y-2.5 border-t border-current/10 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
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
                    <div className="space-y-1.5">
                      <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                        {todayStudyMinutes} min · {store.sessions.length} session{store.sessions.length === 1 ? '' : 's'}
                      </p>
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
              )}
            </div>


            <ModularEmptyFrameWidget
              nextTaskTitle={todayTasks.find(tsk => !tsk.completed)?.title}
              onCompleteNextTask={() => {
                const nextT = todayTasks.find(tsk => !tsk.completed);
                if (nextT) toggleTask(nextT.id);
              }}
              onOpenTasks={() => {
                setScheduleSubTab('tasks');
                setTab('calendar');
              }}
              onOpenBible={() => setShowBible(true)}
              onOpenPalmFolio={() => {
                setActiveParlorGame('palm'); setWednesdayTab('games');
                setShowStudyHelper(true);
              }}
              onSaveScratchAsNote={(text: string) => {
                setTab('notes');
                setNoteModal({
                  title: 'Quick Desk Note',
                  body: text,
                  kind: 'note',
                  date: today,
                  pinned: false,
                  displayMode: 'both',
                  inkStrokes: [],
                });
              }}
            />
          </div>
        )}

        {tab === 'calendar' && (
          <CalendarRoom
            store={displayStore}
            todayIso={today}
            selectedDate={selectedDate}
            initialSubTab={scheduleSubTab}
            onSelectDate={setSelectedDate}
            onBack={() => stepBackUi(() => setTab('today'))}
            onSaveEvent={(ev, withRem) => saveEventRecord(ev, withRem)}
            onDeleteEvent={deleteEvent}
            onSaveTask={saveTaskRecord}
            onToggleTask={toggleTask}
            onDeleteTask={deleteTask}
            onSaveReminder={saveReminderRecord}
            onToggleReminder={toggleReminder}
            onDeleteReminder={deleteReminder}
            onAddPresetReminder={addPresetReminder}
            onEnablePrayers={() => enableAllPrayerReminders()}
            onSyncPrayerGps={() => void calculatePrayersFromLocation()}
            prayerLocLabel={prayerLocLabel}
            locBusy={locBusy}
            isAndroid={isAndroid}
            importingCal={importingCal}
            onImportPhoneCal={() => void importPhoneCalendar()}
            onImportCalFile={files => void handleCalendarImportFile(files)}
            onImportTasksFile={files => void handleTasksImportFile(files)}
            onDownloadIcs={item => {
              if (item.eventRef) {
                const ev = item.eventRef;
                downloadIcsCalendarEvent(
                  { title: ev.title, description: ev.notes || ev.location || 'Pocket PDA Event', date: ev.date, timeHHMM: ev.startTime || '09:00', durationMinutes: 60, alarmMinutesBefore: 15 },
                  `event-${ev.date}.ics`
                );
              } else if (item.taskRef) {
                const tk = item.taskRef;
                downloadIcsCalendarEvent(
                  { title: tk.title, description: tk.notes || 'Pocket PDA Task', date: tk.dueDate || today, timeHHMM: tk.dueTime || '09:00', durationMinutes: 30, alarmMinutesBefore: 15 },
                  `task-${tk.dueDate || today}.ics`
                );
              } else if (item.reminderRef) {
                const r = item.reminderRef;
                const dt = new Date(r.triggerAt);
                downloadIcsCalendarEvent(
                  {
                    title: r.title,
                    description: r.prayerMeta ? `${r.prayerMeta.translation} — ${r.prayerMeta.christPrayer}` : r.body || 'Pocket PDA Reminder',
                    date: toLocalDateIso(dt),
                    timeHHMM: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
                    durationMinutes: 15,
                    alarmMinutesBefore: 5,
                    repeatDaily: r.repeat === 'daily',
                  },
                  `reminder-${r.id.slice(0, 8)}.ics`
                );
              }
              setToast('Downloaded .ics calendar alarm.');
            }}
          />
        )}

        {tab === 'notes' && (
          <SpatialRoomShell
            breadcrumbs={['Home', t('doorNotesScan')]}
            title={t('doorNotesScan')}
            subtitle="Notes · Camera & Scan · Draw · Voice"
            onBack={() => stepBackUi(() => setTab('today'))}
          >
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-current/15 p-2 min-w-0">
              <button
                type="button"
                onClick={() => setNotesMode('entries')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${notesMode === 'entries' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-85 hover:opacity-100'}`}
              >
                <NotebookPen size={13} className="shrink-0" /> <span>{t('notes')}</span>
              </button>
              <button
                type="button"
                data-testid="notes-pill-scan"
                onClick={() => setNotesMode('scan')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${notesMode === 'scan' ? 'bg-[#8c6d46] text-white' : 'border border-current/20 opacity-85 hover:opacity-100'}`}
              >
                <Camera size={13} className="shrink-0" /> <span>+ Camera &amp; Scan</span>
              </button>
              <button
                type="button"
                data-testid="notes-pill-draw"
                onClick={() => setNotesMode('draw')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${notesMode === 'draw' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-85 hover:opacity-100'}`}
              >
                <Pencil size={13} className="shrink-0" /> <span>Draw</span>
              </button>
              <button
                type="button"
                data-testid="notes-pill-voice"
                onClick={() => setNotesMode('voice')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${notesMode === 'voice' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-85 hover:opacity-100'}`}
              >
                <Mic size={13} className="shrink-0" /> <span>Voice</span>
              </button>
              <button
                type="button"
                aria-label="Toggle Notes & Scan tips"
                aria-expanded={showNotesTip}
                onClick={() => setShowNotesTip(v => !v)}
                className={`ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition ${showNotesTip ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20 opacity-75 hover:opacity-100'}`}
              >
                ?
              </button>
            </div>
            {showNotesTip && (
              <p className={`rounded-xl border px-3 py-1.5 text-[11px] ${cardCls} ${subText}`}>
                Notes saves typed entries &amp; journals, Camera &amp; Scan reads pages offline, Draw opens the 4-paper inkpad, and Voice records local memos.
              </p>
            )}

            {notesMode !== 'entries' ? (
              <div ref={mmStudioRef} className="space-y-4 rounded-2xl border border-current/15 bg-slate-50 p-3 text-slate-900 sm:p-4 min-w-0">
                {notesMode === 'scan' && (
                  <OfflineWorkbench
                    vaultBookCount={mmVaultCount || books.length}
                    selectedExternalQuery={mmExternalQuery}
                  />
                )}
                {notesMode === 'draw' && (
                  meridianSnap ? (
                    <SketchpadModule
                      sketches={meridianSnap.sketches}
                      onSaveSketch={(sk) =>
                        updateMeridianSnap((s) => ({
                          ...s,
                          sketches: [sk, ...s.sketches.filter((x) => x.id !== sk.id)],
                        }))
                      }
                      onDeleteSketch={(id) =>
                        updateMeridianSnap((s) => ({
                          ...s,
                          sketches: s.sketches.filter((x) => x.id !== id),
                        }))
                      }
                    />
                  ) : (
                    <p className="py-6 text-center text-xs text-slate-500">Loading 4-Paper Inkpad…</p>
                  )
                )}
                {notesMode === 'voice' && (
                  meridianSnap ? (
                    <VoiceMemosModule
                      memos={meridianSnap.voiceMemos}
                      onSaveMemo={(m) =>
                        updateMeridianSnap((s) => ({
                          ...s,
                          voiceMemos: [m, ...s.voiceMemos.filter((x) => x.id !== m.id)],
                        }))
                      }
                      onDeleteMemo={(id) =>
                        updateMeridianSnap((s) => ({
                          ...s,
                          voiceMemos: s.voiceMemos.filter((x) => x.id !== id),
                        }))
                      }
                      autoRecordTrigger={null}
                    />
                  ) : (
                    <p className="py-6 text-center text-xs text-slate-500">Loading Voice Memos…</p>
                  )
                )}
              </div>
            ) : (
            <>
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
                {(['all', 'note', 'journal', 'major', 'minor'] as const).map(f => (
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
                <ExportBridgeButton
                  onSelectFormat={format =>
                    setSharePayload(buildNotesExportPayload(visibleNotes, format, today))
                  }
                />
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
                    setShowInkPad(false);
                    setShowAudioBar(false);
                    setShowMoreNoteTools(false);
                    setShowNoteTemplates(false);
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
                    setShowInkPad(false);
                    setShowAudioBar(false);
                    setShowMoreNoteTools(false);
                    setShowNoteTemplates(false);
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
                <p className={`mt-1 text-xs ${subText}`}>Tap Quick Note, Scan, Draw, or Voice above.</p>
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
                              setShowAudioBar(Boolean(n.audioDataUrl));
                              setShowMoreNoteTools(false);
                              setShowNoteTemplates(false);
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
              </div>            )}
            </>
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
                  <span className="truncate">{importingContacts ? 'Importing…' : 'Import'}</span>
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

      {/* Note Editor Room (Unified HOME > NOTES & SCAN breadcrumb, zero duplicated outer tabs) */}
      {noteModal && (
        <SpatialRoomShell
          zIndexClass="z-50"
          backLabel={t('doorNotesScan')}
          breadcrumbs={['Home', t('doorNotesScan')]}
          title={noteModal.kind === 'journal' ? t('dailyJournal') : t('quickNote')}
          onBack={() => stepBackUi(() => setNoteModal(null))}
          contentClassName="mx-auto w-full max-w-3xl px-3.5 py-4 sm:px-6 sm:py-5"
        >
          <form onSubmit={saveNoteModal} className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${cardCls}`}>
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#45695a]/15 px-2.5 py-1 text-[11px] font-bold text-[#45695a] dark:text-[#b7d6c6]">
                  {noteModal.kind === 'journal' ? t('dailyJournal') : t('quickNote')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNoteTemplates(v => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold ${
                    showNoteTemplates ? 'border-[#45695a] bg-[#45695a]/10 text-[#45695a] dark:text-[#b7d6c6]' : 'border-current/15 opacity-80'
                  }`}
                >
                  Templates <ChevronDown size={12} className={showNoteTemplates ? 'rotate-180 transition' : 'transition'} />
                </button>
              </div>

              {showNoteTemplates && (
                <div className="rounded-xl border border-current/12 p-2">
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
                        onClick={() => {
                          setNoteModal(prev =>
                            prev
                              ? {
                                  ...prev,
                                  title: label === 'Blank' ? '' : prev.title?.trim() ? prev.title : titlePrefix,
                                  body: bodyTpl,
                                }
                              : prev
                          );
                          setShowNoteTemplates(false);
                        }}
                        className="rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <input
                type="text"
                placeholder="Note Title"
                value={noteModal.title || ''}
                onChange={e => setNoteModal({ ...noteModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none ${inputCls}`}
              />

              {/* Clean 4-Button Capture Bar right below Note Title */}
              <div data-testid="quick-note-capture-bar" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    if (showInkPad && !(noteModal.inkStrokes?.length || noteModal.inkImage)) {
                      setShowInkPad(false);
                    }
                    window.requestAnimationFrame(() => noteBodyRef.current?.focus());
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                    !showInkPad && !showAudioBar
                      ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm'
                      : 'border-current/20 hover:bg-black/5'
                  }`}
                >
                  <FileText size={13} /> Type
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotePhotoScan(true)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                    noteModal.photoAttachment
                      ? 'border-[#45695a] bg-[#45695a]/15 text-[#2d4d40] dark:text-[#b7d6c6]'
                      : 'border-[#45695a]/45 bg-[#45695a]/10 text-[#36594d] hover:bg-[#45695a]/20 dark:text-[#b7d6c6]'
                  }`}
                >
                  <Camera size={13} /> Snap &amp; Scan Notes
                </button>
                <button
                  type="button"
                  onClick={() => setShowAudioBar(v => !v)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                    showAudioBar || noteModal.audioDataUrl
                      ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm'
                      : 'border-current/20 hover:bg-black/5'
                  }`}
                >
                  <Mic size={13} /> Record Lecture
                </button>
                <button
                  type="button"
                  onClick={() => setShowInkPad(s => !s)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition ${
                    showInkPad
                      ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm'
                      : 'border-current/20 hover:bg-black/5'
                  }`}
                >
                  <Pencil size={13} /> Draw / Ink
                </button>
              </div>

              {(showAudioBar || Boolean(noteModal.audioDataUrl)) && (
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
              )}

              {showInkPad && (
                <div className="space-y-2 rounded-xl border border-current/15 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">Handwriting Pad</span>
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
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            (noteModal.displayMode || 'both') === m ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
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
                </div>
              )}

              <textarea
                ref={noteBodyRef}
                rows={6}
                placeholder="Type your note or tap Snap & Scan Notes above…"
                value={noteModal.body || ''}
                onChange={e => setNoteModal({ ...noteModal, body: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-xs leading-relaxed outline-none ${inputCls}`}
              />

              {noteModal.photoAttachment && (
                <div className="relative">
                  <NotePhotoPreview src={noteModal.photoAttachment} alt="Attached note photo" className="max-h-40 w-full rounded-xl border border-current/15 object-cover" />
                  <button
                    type="button"
                    aria-label="Remove attached photo"
                    onClick={() => setNoteModal({ ...noteModal, photoAttachment: undefined })}
                    className="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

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
                  <button
                    type="button"
                    onClick={() => setShowMajorMinorScanner(v => !v)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      showMajorMinorScanner
                        ? 'border-[#b88635] bg-[#b88635] text-white'
                        : 'border-[#b88635]/50 bg-[#b88635]/10 text-[#8a5f1d] dark:text-amber-300'
                    }`}
                  >
                    Major / Minor Scanner
                  </button>
                </div>
                {showMajorMinorScanner && (
                  <NotesMajorMinorScanner
                    title={noteModal.title || ''}
                    body={noteModal.body || ''}
                    tags={Array.isArray(noteModal.tags) ? noteModal.tags : []}
                    onToggleTag={tag =>
                      setNoteModal(prev => {
                        if (!prev) return prev;
                        const cur = Array.isArray(prev.tags) ? prev.tags : [];
                        const next = cur.includes(tag) ? cur.filter(x => x !== tag) : [...cur, tag];
                        return { ...prev, tags: next };
                      })
                    }
                    onApplyOutline={outlinedText =>
                      setNoteModal(prev => (prev ? { ...prev, body: outlinedText } : prev))
                    }
                    onCreateMajorFlashcards={majorText => {
                      const drafts = buildOfflineFlashcardCandidates(
                        majorText,
                        noteModal.title || 'Major Pillars',
                        noteModal.bookId,
                        undefined,
                        undefined,
                        6
                      );
                      setNoteCardDrafts(drafts);
                    }}
                    onClose={() => setShowMajorMinorScanner(false)}
                  />
                )}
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

              <input ref={photoGalleryRef} type="file" accept="image/*" className="hidden" onChange={e => handleWebPhotoFile(e.target.files)} />
              <input ref={photoCameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => handleWebPhotoFile(e.target.files)} />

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

              {/* Collapsed More Tools drawer for rare extras */}
              <div className="rounded-xl border border-current/15">
                <button
                  type="button"
                  data-testid="quick-note-more-tools-toggle"
                  onClick={() => setShowMoreNoteTools(v => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-bold opacity-85 hover:opacity-100"
                >
                  <span>
                    More Tools
                    {(noteModal.tags?.length || noteModal.locationTag || noteModal.bookId)
                      ? ` · ${[
                          noteModal.tags?.length ? `${noteModal.tags.length} tag(s)` : '',
                          noteModal.locationTag ? 'Location' : '',
                          noteModal.bookId ? 'Book' : '',
                        ]
                          .filter(Boolean)
                          .join(', ')}`
                      : ' (Location, Dictionary, Book, Export .HTML/.PDF/.DOCX, Tags)'}
                  </span>
                  <ChevronDown size={14} className={showMoreNoteTools ? 'rotate-180 transition' : 'transition'} />
                </button>

                {showMoreNoteTools && (
                  <div className="space-y-2.5 border-t border-current/10 p-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleAttachPhoto('gallery')}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <ImageIcon size={12} /> {t('attachPhotoBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAttachPhoto('camera')}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Camera size={12} /> {t('takePhotoBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={locBusy}
                        onClick={() => void handleTagLocation('note', 'coarse')}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                      >
                        <LocateFixed size={12} /> {t('approxLocationBtn')}
                      </button>
                      <button
                        type="button"
                        disabled={locBusy}
                        onClick={() => void handleTagLocation('note', 'precise')}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50"
                      >
                        <MapPin size={12} /> {t('preciseGpsBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDictWord('')}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <BookMarked size={12} /> {t('dictionary')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const html = buildDocumentOfflineHtml({
                            eyebrow: `Pocket PDA · ${noteModal.kind === 'journal' ? t('dailyJournal') : t('quickNote')}`,
                            title: noteModal.title || 'Untitled Note',
                            subtitle: noteModal.date || today,
                            badgeText: Array.isArray(noteModal.tags) && noteModal.tags.length ? noteModal.tags.map(x => '#' + x).join(' ') : undefined,
                            sections: [{ heading: noteModal.title || 'Notes', body: noteModal.body || '(Empty)' }],
                          });
                          downloadOfflineHtmlFile('pocket-pda-note.html', html);
                          setToast('Exported note as standalone .html');
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Download size={12} /> {t('exportHtmlBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const doc = {
                            title: noteModal.title || 'Untitled Note',
                            subtitle: `${noteModal.kind === 'journal' ? t('dailyJournal') : t('quickNote')} · ${noteModal.date || today}`,
                            summary: (noteModal.body || '(Empty)').slice(0, 260),
                            sections: [{ heading: noteModal.title || 'Notes', bullets: (noteModal.body || '(Empty)').split(/\r?\n/).filter(Boolean) }],
                            sources: Array.isArray(noteModal.tags) ? noteModal.tags.map(x => '#' + x) : [],
                          };
                          void exportForgeDocument('pdf', 'pocket-pda-note', doc).then(() => setToast('Exported note as .PDF'));
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Download size={12} /> .PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const doc = {
                            title: noteModal.title || 'Untitled Note',
                            subtitle: `${noteModal.kind === 'journal' ? t('dailyJournal') : t('quickNote')} · ${noteModal.date || today}`,
                            summary: (noteModal.body || '(Empty)').slice(0, 260),
                            sections: [{ heading: noteModal.title || 'Notes', bullets: (noteModal.body || '(Empty)').split(/\r?\n/).filter(Boolean) }],
                            sources: Array.isArray(noteModal.tags) ? noteModal.tags.map(x => '#' + x) : [],
                          };
                          void exportForgeDocument('docx', 'pocket-pda-note', doc).then(() => setToast('Exported note as .DOCX'));
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Download size={12} /> .DOCX
                      </button>
                    </div>

                    <div className="rounded-xl border border-current/15 p-2">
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
                )}
              </div>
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
          educationStage={educationStage}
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
          onReflectInNotes={(title, body, tags) => {
            setShowBible(false);
            setTab('notes');
            setNoteModal({ title, body, kind: 'journal', date: today, pinned: false, tags, displayMode: 'both', inkStrokes: [] });
          }}
          educationStage={educationStage}
          reminders={store.reminders}
          onToggleReminder={toggleReminder}
          onEnablePrayers={() => enableAllPrayerReminders()}
          onSyncPrayerGps={() => void calculatePrayersFromLocation()}
          prayerLocLabel={prayerLocLabel}
          locBusy={locBusy}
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
          educationStage={educationStage}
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
          onOpenBible={() => setShowBible(true)}
          onOpenStillness={() => setShowStillnessStudio(true)}
          onOpenNotes={() => setTab('notes')}
          onOpenAcademicStudio={() => {
            setAcademicTab('flashcards');
            setShowAcademicStudio(true);
          }}
        />
      )}

      {showAlexandriaStudio && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6">
          <AlexandriaStudioModal
            onClose={() => stepBackUi(() => setShowAlexandriaStudio(false))}
            onLaunchTool={(tool) => {
              setShowAlexandriaStudio(false);
              if (tool === 'dictionary') setDictWord('');
              else if (tool === 'bible') setShowBible(true);
              else if (tool === 'learning') {
                setLearningView('guide');
                setShowLearningHub(true);
              } else if (tool === 'office') {
                setOfficeTab('vault');
                setShowOfficeSuite(true);
              }
            }}
          />
        </div>
      )}

      {showAcademicStudio && (
        <AcademicStudioModal
          initialTab={academicTab}
          educationStage={educationStage}
          books={books}
          events={store.events}
          onRouteHorizon={routeHorizonAction}
          onOpenBible={() => setShowBible(true)}
          onOpenStillness={() => setShowStillnessStudio(true)}
          onOpenNotes={() => setTab('notes')}
          onShare={payload => setSharePayload(payload)}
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
          onOpenFeedback={() => setShowFeedback(true)}
          onOpenFieldManual={() => setShowFieldManual(true)}
          onShare={payload => setSharePayload(payload)}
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
              else launchUnifiedRoom('library');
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
            } else if (featureId === 'wednesday-assistant') {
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

      {showStillnessStudio && (
        <StillnessStudioModal
          initialDoor={stillnessDoor}
          initialContextTitle={stillnessContext}
          onClose={() => stepBackUi(() => setShowStillnessStudio(false))}
          onRouteHorizon={routeHorizonAction}
          onCreateTask={(title, notes = '') => {
            const created: PdaTask = {
              id: crypto.randomUUID(),
              title,
              notes,
              dueDate: today,
              dueTime: '',
              priority: 'medium',
              completed: false,
              createdAt: Date.now(),
            };
            updateStore(st => ({ ...st, tasks: [created, ...st.tasks] }));
            setToast(`Added task: ${title}`);
          }}
          onSaveJournalNote={(title, body, tags = ['stillness', 'psychology']) => {
            const now = Date.now();
            const item: PdaNote = {
              id: crypto.randomUUID(),
              title,
              body,
              kind: 'journal',
              date: today,
              pinned: false,
              tags,
              createdAt: now,
              updatedAt: now,
            };
            updateStore(st => ({ ...st, notes: [item, ...st.notes] }));
            setToast(`Saved "${title}" to Notes & Journal.`);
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

      {miniWidgetPopped && !noteModal && (
        <FloatingMiniWidget
          nextTaskTitle={todayTasks.find(tsk => !tsk.completed)?.title}
          onSnapScan={() => {
            setTab('notes');
            setShowInkPad(false);
            setShowAudioBar(false);
            setShowMoreNoteTools(false);
            setShowNoteTemplates(false);
            setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
            setShowNotePhotoScan(true);
          }}
          onQuickNote={() => {
            setTab('notes');
            setShowInkPad(false);
            setShowAudioBar(false);
            setShowMoreNoteTools(false);
            setShowNoteTemplates(false);
            setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false, displayMode: 'both', inkStrokes: [] });
          }}
          onOpenWednesday={() => {
            setWednesdayTab('companion');
            setShowStudyHelper(true);
          }}
          onOpenBible={() => setShowBible(true)}
        />
      )}

      {showFieldManual && (
        <FieldManualModal onClose={() => setShowFieldManual(false)} />
      )}

      {showFeedback && (
        <FeedbackModal
          currentRoom={
            showAcademicStudio
              ? 'Academic Studio'
              : showLearningHub
                ? 'Learning Hub'
                : showBible
                  ? 'Holy Bible'
                  : showStillnessStudio
                    ? 'Stillness Studio'
                    : `Home · ${tab}`
          }
          onClose={() => setShowFeedback(false)}
          onShare={payload => setSharePayload(payload)}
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

      {showNotePhotoScan && noteModal && (
        <PhotoScanSheet
          title={t('scanPhoto')}
          focus="study-notes"
          onClose={() => setShowNotePhotoScan(false)}
          onApplyExtracted={(extractedText, photoDataUrl) => {
            if (photoDataUrl) {
              void saveNoteMediaBlob('photo', photoDataUrl)
                .catch(() => photoDataUrl)
                .then(mediaRef => {
                  setNoteModal(prev =>
                    prev
                      ? {
                          ...prev,
                          photoAttachment: mediaRef,
                          body: extractedText ? `${prev.body ? `${prev.body}\n\n` : ''}${extractedText}` : prev.body,
                          displayMode: prev.displayMode === 'ink' ? 'both' : prev.displayMode || 'both',
                        }
                      : prev
                  );
                });
            } else if (extractedText) {
              setNoteModal(prev => (prev ? { ...prev, body: `${prev.body ? `${prev.body}\n\n` : ''}${extractedText}` } : prev));
            }
            setToast('Photo scan added to note.');
          }}
        />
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
      {exhibitionPreviewOpen && (
        <TouchstoneExhibitionView onExit={() => setExhibitionPreviewOpen(false)} />
      )}
      <OfflineIndicator />
    </main>
    </WebOsShell>
  );
}
