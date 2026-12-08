import { getCanonTotalVerses, loadBibleProgress } from './bible-prayer';
import { loadCloudSyncConfig } from './cloud-sync';
import { loadExamGoals, loadFlashcards } from './academic-db';
import type { Book } from './library-db';
import {
  APP_RELEASE_LABEL,
  APP_VERSION,
  isRunningInAndroidApp,
  loadGeminiApiKey,
  loadStudyPrefs,
  type PdaStore,
} from './pda-db';
import { hasNativeAndroidTts, hasSpeechEngine, hasSpeechRecognition, hasSpeechSynthesisSupport } from './voice-service';
import { loadWednesdayMemory } from './wednesday-memory';

export type DiagnosticStatus = 'ready' | 'available' | 'needs-setup';

export interface FeatureDiagnosticItem {
  id: string;
  category: 'Core PDA' | 'Reading & Study' | 'Voice & AI' | 'Files & Sharing' | 'Native & Sync';
  name: string;
  summary: string;
  autoStatus: DiagnosticStatus;
  statusReason: string;
  tested: boolean;
  testedAt?: number;
}

export interface DeviceCapabilitiesReport {
  checkedAt: number;
  releaseLabel: string;
  appVersion: string;
  runtimeMode: 'Android APK (Native Bridge)' | 'Web / PWA Browser';
  online: boolean;
  notificationStatus: 'granted' | 'denied' | 'default' | 'unsupported';
  ttsStatus: 'android-native' | 'web-speech' | 'unavailable';
  sttStatus: 'android-native' | 'web-speech' | 'unavailable';
  handwritingOcr: boolean;
  pageOcrStatus: 'android-mlkit' | 'gemini-vision' | 'unavailable';
  indexedDbAvailable: boolean;
  localStorageAvailable: boolean;
  storageEstimateMb?: { usedMb: number; quotaMb: number };
  geminiConfigured: boolean;
  localOnlyMode: boolean;
  cloudSyncConfigured: { google: boolean; onedrive: boolean };
  counts: {
    books: number;
    tasks: number;
    activeTasks: number;
    events: number;
    notes: number;
    reminders: number;
    activeReminders: number;
    prayerReminders: number;
    contacts: number;
    sessions: number;
    flashcards: number;
    dueFlashcards: number;
    examGoals: number;
    memoryEntries: number;
    bibleVersesCompleted: number;
    bibleCanonTotal: number;
    vaultFiles?: number;
  };
}

export interface LearnerAudienceSection {
  id: 'k12' | 'college' | 'trade';
  title: string;
  subtitle: string;
  highlights: string[];
}

export const LEARNER_POSITIONING: LearnerAudienceSection[] = [
  {
    id: 'k12',
    title: 'K-12 Students',
    subtitle: 'Accessible reading, structured homework habits & multilingual fluency',
    highlights: [
      'OpenDyslexic typography, adjustable margins/paper surfaces, and a movable Focus Reading Ruler cut visual crowding.',
      'Native Android / browser Read-Along with 0.7x–1.5x speeds and auto page turn reads chapters aloud while highlighting sentences.',
      'Six Subject Centers (Math, English, History, Science, Philosophy, Religion) link free OpenStax, CK-12, and LibreTexts texts.',
      'EN / ES / FR Universal Dictionary & Thesaurus supports ESL/bilingual families with Word of the Day and spoken pronunciation.',
      'Daily verse tracker, gentle priority tasks, stylus InkPad notes, grounded Source Notebook briefs, and exam pace counters build steady 1% daily habits.',
    ],
  },
  {
    id: 'college',
    title: 'College Students & Professors',
    subtitle: 'Full seminar workflow: syllabi, citations, scanned packets & lecture packaging',
    highlights: [
      'Syllabus-to-Semester Auto-Planner parses PDF/CSV/ICS syllabi into Calendar deadlines and prioritized Tasks offline or via Gemini.',
      'SM-2 Spaced-Repetition Flashcards + Wednesday Voice Quiz turn highlights and vocabulary into scheduled active recall.',
      'Citation & Bibliography Studio formats MLA, APA, Chicago, and BibTeX with publisher, edition, year, ISBN/DOI, and page numbers.',
      'On-Device ML Kit Page OCR + Bilingual Side-by-Side Reader unlock scanned course packets and parallel language texts.',
      'Professor Mode packages .pptx slides, .xlsx gradebooks/rubrics, .ics schedules, and study guides into .pocketpack.zip; Source Notebook & Document Forge generate cited .pptx/.docx/.pdf briefs from pinned PDFs.',
    ],
  },
  {
    id: 'trade',
    title: 'Trade & Apprenticeship Learners',
    subtitle: 'Offline-first jobsite manuals, checklists, voice notes & credential schedules',
    highlights: [
      'Works completely offline on Android and Chromebooks using local IndexedDB & localStorage with zero mandatory cloud accounts.',
      'Field Notes pair stylus/touch diagrams on the InkPad with Lecture Audio Recording and clickable stroke timestamps.',
      'PDF Page Zoom + On-Device OCR extract specs from scanned schematics, safety manuals, and code handbooks.',
      'Offline QR Code sharing sends work instructions, inspection notes, or schedules device-to-device without cellular service.',
      'Sheets, Slides & ZIP File Suite edits CSV/XLSX logs offline, while Document Forge exports shop checklists and cited briefs as .pptx, .docx, or .pdf.',
    ],
  },
];

const TESTED_STORAGE_KEY = 'pocket-library-system-check-tested-v1';

export function loadTestedFeatureMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(TESTED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveTestedFeatureMap(map: Record<string, number>): void {
  try {
    localStorage.setItem(TESTED_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function toggleFeatureTested(featureId: string): Record<string, number> {
  const current = loadTestedFeatureMap();
  const next = { ...current };
  if (next[featureId]) {
    delete next[featureId];
  } else {
    next[featureId] = Date.now();
  }
  saveTestedFeatureMap(next);
  return next;
}

export function clearTestedFeatureMap(): Record<string, number> {
  saveTestedFeatureMap({});
  return {};
}

export function detectNotificationStatus(): DeviceCapabilitiesReport['notificationStatus'] {
  try {
    if (isRunningInAndroidApp()) {
      if (typeof window.AndroidBridge?.hasNotificationPermission === 'function') {
        return window.AndroidBridge.hasNotificationPermission() ? 'granted' : 'default';
      }
      return typeof window.AndroidBridge?.scheduleReminder === 'function' ? 'default' : 'unsupported';
    }
  } catch {}
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  return 'default';
}

export function collectSystemCheckSnapshot(input: {
  store: PdaStore;
  books: Book[];
  vaultFilesCount?: number;
  storageEstimateMb?: { usedMb: number; quotaMb: number };
  online?: boolean;
  testedMap?: Record<string, number>;
}): { capabilities: DeviceCapabilitiesReport; features: FeatureDiagnosticItem[] } {
  const testedMap = input.testedMap ?? loadTestedFeatureMap();
  const android = isRunningInAndroidApp();
  const online =
    typeof input.online === 'boolean'
      ? input.online
      : typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true;
  const geminiKey = loadGeminiApiKey().trim();
  const studyPrefs = loadStudyPrefs();
  const cloudCfg = loadCloudSyncConfig();
  const bibleProgress = loadBibleProgress();
  const canonTotal = getCanonTotalVerses(bibleProgress);
  const flashcards = loadFlashcards();
  const examGoals = loadExamGoals();
  const memoryEntries = loadWednesdayMemory();

  const notificationStatus = detectNotificationStatus();
  const ttsStatus: DeviceCapabilitiesReport['ttsStatus'] = hasNativeAndroidTts()
    ? 'android-native'
    : hasSpeechSynthesisSupport()
      ? 'web-speech'
      : 'unavailable';

  let androidStt = false;
  let androidInk = false;
  let androidPageOcr = false;
  try {
    androidStt = Boolean(window.AndroidBridge?.isSpeechRecognitionAvailable?.());
    androidInk = Boolean(android && window.AndroidBridge?.recognizeInk);
    androidPageOcr = Boolean(window.AndroidBridge?.isPageOcrAvailable?.() || (android && window.AndroidBridge?.recognizePageImage));
  } catch {}

  const sttStatus: DeviceCapabilitiesReport['sttStatus'] = androidStt
    ? 'android-native'
    : hasSpeechRecognition()
      ? 'web-speech'
      : 'unavailable';

  const pageOcrStatus: DeviceCapabilitiesReport['pageOcrStatus'] = androidPageOcr
    ? 'android-mlkit'
    : geminiKey && !studyPrefs.localOnly && online
      ? 'gemini-vision'
      : 'unavailable';

  let localStorageAvailable = false;
  try {
    localStorageAvailable = typeof localStorage !== 'undefined';
  } catch {}

  const indexedDbAvailable = typeof indexedDB !== 'undefined';
  const activeTasks = input.store.tasks.filter(t => !t.completed).length;
  const activeReminders = input.store.reminders.filter(r => r.enabled).length;
  const prayerReminders = input.store.reminders.filter(r => Boolean(r.prayerMeta)).length;
  const now = Date.now();
  const dueFlashcards = flashcards.filter(c => c.dueAt <= now).length;

  const capabilities: DeviceCapabilitiesReport = {
    checkedAt: now,
    releaseLabel: APP_RELEASE_LABEL,
    appVersion: APP_VERSION,
    runtimeMode: android ? 'Android APK (Native Bridge)' : 'Web / PWA Browser',
    online,
    notificationStatus,
    ttsStatus,
    sttStatus,
    handwritingOcr: androidInk,
    pageOcrStatus,
    indexedDbAvailable,
    localStorageAvailable,
    storageEstimateMb: input.storageEstimateMb,
    geminiConfigured: Boolean(geminiKey),
    localOnlyMode: studyPrefs.localOnly,
    cloudSyncConfigured: {
      google: Boolean(cloudCfg.googleAccessToken?.trim()),
      onedrive: Boolean(cloudCfg.onedriveAccessToken?.trim()),
    },
    counts: {
      books: input.books.length,
      tasks: input.store.tasks.length,
      activeTasks,
      events: input.store.events.length,
      notes: input.store.notes.length,
      reminders: input.store.reminders.length,
      activeReminders,
      prayerReminders,
      contacts: input.store.contacts.length,
      sessions: input.store.sessions.length,
      flashcards: flashcards.length,
      dueFlashcards,
      examGoals: examGoals.length,
      memoryEntries: memoryEntries.length,
      bibleVersesCompleted: bibleProgress.completedVerses,
      bibleCanonTotal: canonTotal,
      vaultFiles: input.vaultFilesCount,
    },
  };

  const mk = (
    id: string,
    category: FeatureDiagnosticItem['category'],
    name: string,
    summary: string,
    autoStatus: DiagnosticStatus,
    statusReason: string
  ): FeatureDiagnosticItem => ({
    id,
    category,
    name,
    summary,
    autoStatus,
    statusReason,
    tested: Boolean(testedMap[id]),
    testedAt: testedMap[id],
  });

  const micAvailable = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  const features: FeatureDiagnosticItem[] = [
    mk(
      'core-pda-data',
      'Core PDA',
      'Unified Schedule (Calendar, Tasks & Reminders), Notes & Contacts',
      'Unified Calendar, Tasks & Reminders room with anytime task strip, Notes, Contacts, and native Android/ICS sync.',
      localStorageAvailable ? 'ready' : 'needs-setup',
      `${activeTasks} active task(s), ${input.store.events.length} event(s), ${input.store.notes.length} note(s), ${input.store.contacts.length} contact(s).`
    ),
    mk(
      'bible-tracker',
      'Reading & Study',
      'Full-Bible 31,102-Verse Tracker & Audio',
      'Sequential verse tracking across all 66 books (custom canons supported), daily thread, 1x/0.7x playback, and passage lookup.',
      'ready',
      `${bibleProgress.completedVerses.toLocaleString()} / ${canonTotal.toLocaleString()} verses completed.`
    ),
    mk(
      'prayer-reminders',
      'Core PDA',
      '4-Part Christ-Centered Prayer Reminders (5-Min Prior)',
      'Fajr, Dhuhr, Asr, Maghrib, and Isha reminders via AlAdhan API + offline solar fallback with 4-part prayer cards.',
      notificationStatus === 'granted' || prayerReminders > 0
        ? notificationStatus === 'granted'
          ? 'ready'
          : 'needs-setup'
        : 'available',
      `${prayerReminders}/5 prayer reminder(s) configured · Notifications: ${notificationStatus}.`
    ),
    mk(
      'library-reader',
      'Reading & Study',
      'Pocket Library & PDF Reader',
      'IndexedDB PDF shelf with warm paper surfaces, night mode, margin presets, highlights, bookmarks, and Read-Along auto page turn.',
      indexedDbAvailable ? 'ready' : 'needs-setup',
      `${input.books.length} PDF book(s) stored in IndexedDB.`
    ),
    mk(
      'reader-tts',
      'Voice & AI',
      'Reader Read-Along Speech & Auto Page Turn',
      'Uses native Android TextToSpeech inside the APK and falls back cleanly to browser SpeechSynthesis.',
      ttsStatus !== 'unavailable' ? 'ready' : 'needs-setup',
      ttsStatus === 'android-native'
        ? 'Android TextToSpeech bridge ready.'
        : ttsStatus === 'web-speech'
          ? 'Browser speechSynthesis available.'
          : 'No browser or native TTS engine detected.'
    ),
    mk(
      'scanned-ocr',
      'Reading & Study',
      'Scanned Page OCR (ML Kit / Gemini Vision)',
      'Extracts readable text from scanned PDF pages for Read-Along, highlights, search, and translation.',
      pageOcrStatus !== 'unavailable' ? 'ready' : 'needs-setup',
      pageOcrStatus === 'android-mlkit'
        ? 'On-device Android ML Kit Text Recognition ready offline.'
        : pageOcrStatus === 'gemini-vision'
          ? 'Online Gemini Vision OCR ready.'
          : 'Works offline in Android APK; web needs Gemini API key + internet.'
    ),
    mk(
      'accessibility-bilingual',
      'Reading & Study',
      'OpenDyslexic Font, Focus Ruler & Bilingual Split View',
      'Adjustable horizontal reading mask, dyslexia-friendly spacing, and side-by-side Original | Translation columns.',
      'ready',
      'Typography, Focus Ruler & side-by-side view ready in Reader Aa menu.'
    ),
    mk(
      'inkpad-audio-sync',
      'Core PDA',
      'Stylus InkPad, ML Kit Handwriting & Lecture Audio Sync',
      'Pressure-friendly canvas with ML Kit Digital Ink conversion and timestamped lecture audio playback (@MM:SS).',
      androidInk ? 'ready' : micAvailable ? 'available' : 'needs-setup',
      androidInk
        ? 'Canvas ink + Android ML Kit Digital Ink + lecture audio sync ready.'
        : micAvailable
          ? 'Ink canvas + microphone MediaRecorder ready (ML Kit OCR runs inside Android APK).'
          : 'Ink canvas saves strokes locally (microphone unavailable in this context).'
    ),
    mk(
      'flashcards-sm2',
      'Reading & Study',
      'Academic Studio: SM-2 Flashcards & Voice Quiz',
      'Active recall queue (Again/Hard/Good/Easy), CSV import/export, highlights-to-cards, and Wednesday Voice Quiz.',
      'ready',
      `${flashcards.length} flashcard(s) saved (${dueFlashcards} due now).`
    ),
    mk(
      'syllabus-planner',
      'Reading & Study',
      'Academic Studio: Syllabus-to-Semester Auto-Planner',
      'Extracts assignments and exams from uploaded .pdf, .txt, .csv, or .ics syllabi straight into Tasks & Calendar.',
      'ready',
      geminiKey && !studyPrefs.localOnly && online
        ? 'Offline parser + online Gemini extraction both ready.'
        : 'Offline regex syllabus extractor ready.'
    ),
    mk(
      'citations-class-pack',
      'Reading & Study',
      'Citations Studio, Exam Pace & Professor Class Packager',
      'MLA/APA/Chicago/BibTeX citations, dynamic pages/day exam pace trackers, and .pocketpack.zip course bundler.',
      'ready',
      `${examGoals.length} active exam pace tracker(s) saved · offline ZIP/PPTX/XLSX/ICS packager ready.`
    ),
    mk(
      'learning-hub',
      'Reading & Study',
      'Learning Hub (6 Subject Centers + OER Links)',
      'Math, English, History, Science, Philosophy & Religion study centers linked with OpenStax, CK-12 & LibreTexts.',
      'ready',
      'Offline study guides + instant Wednesday drills ready.'
    ),
    mk(
      'source-notebook-forge',
      'Reading & Study',
      'Source Notebook & 3-Format Document Forge (.pptx/.docx/.pdf)',
      'Scoped Mini-RAG passage retrieval with clickable [Book, p. X] citations and genuine .pptx, OpenXML .docx & multi-page .pdf exports.',
      'ready',
      'Grounded passage retrieval + offline PPTX/DOCX/PDF exporters ready.'
    ),
    mk(
      'wednesday-ai',
      'Voice & AI',
      'Wednesday AI Companion & Memory Bank',
      'Local command router, scripture & A Living Faith memory context, voice I/O, and optional Gemini AI mode.',
      studyPrefs.localOnly ? 'ready' : geminiKey && online ? 'ready' : 'needs-setup',
      studyPrefs.localOnly
        ? `Local-Only mode active · ${memoryEntries.length} Memory Bank entry(s) ready.`
        : geminiKey && online
          ? `Gemini AI + ${memoryEntries.length} Memory Bank entry(s) ready.`
          : `Offline command mode ready (${memoryEntries.length} memories); set Gemini key & connect online for full AI.`
    ),
    mk(
      'dictionary-multilang',
      'Reading & Study',
      'Universal EN / ES / FR Dictionary, Thesaurus & Word of the Day',
      'Native-language definitions, synonyms, Word of the Day, and accent-matched speech synthesis.',
      'ready',
      online ? 'Offline banks + live FreeDictionary/Gemini lookup ready.' : 'Offline vocabulary & spoken pronunciation ready.'
    ),
    mk(
      'office-vault',
      'Files & Sharing',
      'Sheets, Slides, ZIP & Universal File Vault',
      'View, edit, and create CSV/XLSX spreadsheets, PPTX outlines, and ZIP archives with Android/PWA share-in support.',
      indexedDbAvailable ? 'ready' : 'needs-setup',
      typeof input.vaultFilesCount === 'number'
        ? `${input.vaultFilesCount} file(s) stored in File Vault.`
        : 'IndexedDB File Vault available.'
    ),
    mk(
      'qr-share-backup',
      'Files & Sharing',
      'Offline QR Share Sheet, Backups & Cloud Hooks',
      'Scannable QR SVGs for notes/links, full JSON device snapshots, and optional Google Drive / OneDrive OAuth upload.',
      cloudCfg.googleAccessToken || cloudCfg.onedriveAccessToken ? 'ready' : 'available',
      'Offline QR generator & JSON backup ready; Drive/OneDrive token hooks optional.'
    ),
    mk(
      'calculator',
      'Reading & Study',
      '6-Mode Offline Calculator (Standard, Sci, Graph, Eng, Business, Prog)',
      'Exact decimal arithmetic, multi-curve canvas grapher, complex/matrix/vector engineering solvers, TVM finance, and HEX/BIN programmer tools.',
      'ready',
      '6 offline calculation engines + PDA Note & Wednesday bridges ready.'
    ),
    mk(
      'weather-radar',
      'Native & Sync',
      '10-Day Weather, Pollen, AQI & HTTPS NEXRAD Radar Room',
      'Keyless Open-Meteo 10-day forecast, EPA AQI, regional pollen index, NWS active alerts, and pure-TS slippy NEXRAD radar loop.',
      studyPrefs.localOnly ? 'available' : online ? 'ready' : 'available',
      studyPrefs.localOnly
        ? 'Strict Local-Only Mode active (uses cached IndexedDB forecast only).'
        : online
          ? 'Open-Meteo, NWS alerts, and HTTPS IEM NEXRAD radar tiles ready.'
          : 'Offline — shows cached IndexedDB forecast & alerts when available.'
    ),
  ];

  return { capabilities, features };
}

export function formatSystemCheckReport(
  cap: DeviceCapabilitiesReport,
  features: FeatureDiagnosticItem[]
): string {
  const testedCount = features.filter(f => f.tested).length;
  const readyCount = features.filter(f => f.autoStatus === 'ready').length;
  const needsCount = features.filter(f => f.autoStatus === 'needs-setup').length;

  const lines: string[] = [
    `${cap.releaseLabel} (v${cap.appVersion}) — System Check Report`,
    `Checked: ${new Date(cap.checkedAt).toLocaleString()}`,
    `Runtime: ${cap.runtimeMode}`,
    `Network: ${cap.online ? 'Online' : 'Offline'}`,
    `Notifications: ${cap.notificationStatus}`,
    `Speech Output (TTS): ${cap.ttsStatus} · Speech Input (STT): ${cap.sttStatus}`,
    `Handwriting Ink ML Kit: ${cap.handwritingOcr ? 'Ready' : 'Web fallback'} · Page OCR: ${cap.pageOcrStatus}`,
    `Storage: localStorage=${cap.localStorageAvailable ? 'OK' : 'No'}, IndexedDB=${cap.indexedDbAvailable ? 'OK' : 'No'}${
      cap.storageEstimateMb ? ` (${cap.storageEstimateMb.usedMb} MB / ${cap.storageEstimateMb.quotaMb} MB)` : ''
    }`,
    '',
    'LIVE DATA COUNTS',
    `- Library Books: ${cap.counts.books}`,
    `- Memory Bank Entries: ${cap.counts.memoryEntries}`,
    `- Reminders: ${cap.counts.activeReminders} active / ${cap.counts.reminders} total (${cap.counts.prayerReminders}/5 prayer)`,
    `- Tasks: ${cap.counts.activeTasks} open / ${cap.counts.tasks} total`,
    `- Calendar Events: ${cap.counts.events}`,
    `- Notes & Journal: ${cap.counts.notes}`,
    `- Flashcards: ${cap.counts.flashcards} (${cap.counts.dueFlashcards} due) · Exam Goals: ${cap.counts.examGoals}`,
    `- Bible Progress: ${cap.counts.bibleVersesCompleted} / ${cap.counts.bibleCanonTotal} verses`,
    '',
    `FEATURE CHECKLIST (${readyCount} Ready, ${needsCount} Needs Setup, ${testedCount}/${features.length} Tested)`,
    ...features.map(f => {
      const qa = f.tested ? 'TESTED' : 'UNTESTED';
      const statusLabel =
        f.autoStatus === 'ready' ? 'READY' : f.autoStatus === 'available' ? 'AVAILABLE' : 'NEEDS SETUP';
      return `- [${qa} | ${statusLabel}] ${f.name} — ${f.statusReason}`;
    }),
    '',
    'AUDIENCE & EDUCATION FIT',
    ...LEARNER_POSITIONING.flatMap(sec => [`## ${sec.title} (${sec.subtitle})`, ...sec.highlights.map(h => `  * ${h}`)]),
  ];

  return lines.join('\n');
}
