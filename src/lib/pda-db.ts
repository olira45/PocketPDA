import { persistCapabilityReceiptToDb, type WednesdayCapabilityReceipt } from './wednesday-capability-receipt';
import {
  cancelPlatformAlarm,
  dismissPlatformNotification,
  isAndroidAppRuntime,
  savePlatformBinaryFile,
  savePlatformTextFile,
  syncPlatformAlarm,
} from './platform-bridge';
export type TaskPriority = 'low' | 'medium' | 'high';
export type EventCategory = 'reading' | 'study' | 'personal' | 'work';
export type ReminderRepeat = 'none' | 'daily' | 'weekly';
export type ReminderKind = 'reading' | 'task' | 'event' | 'custom' | 'prayer';
export type EducationStage =
  | 'kids'
  | 'elem_lower'
  | 'elementary'
  | 'middle_school'
  | 'high_school'
  | 'undergraduate';

export interface EducationStageMeta {
  id: EducationStage;
  label: string;
  shortLabel: string;
  description: string;
  jargonMaxLetters: number;
}

export const EDUCATION_STAGES: ReadonlyArray<EducationStageMeta> = [
  {
    id: 'kids',
    label: 'Kid Mode (Pre-K · JK · SK)',
    shortLabel: 'Pre-K · JK · SK',
    description: 'Ages 3–6 · Strictly Early Childhood & Kindergarten (Junior K & Senior K) sanctuary.',
    jargonMaxLetters: 6,
  },
  {
    id: 'elem_lower',
    label: 'Lower Elementary (1–2)',
    shortLabel: 'Grades 1–2',
    description: 'Ages 6–8 · Early readers, phonics fluency, number sense, Bible stories & counting board games.',
    jargonMaxLetters: 7,
  },
  {
    id: 'elementary',
    label: 'Upper Elementary (3–5)',
    shortLabel: 'Grades 3–5',
    description: 'Ages 8–11 · STEM Symmetry & Mirror puzzles + "Did It Stick?" Retention Checks, fractions/multiplication & strategy games.',
    jargonMaxLetters: 7,
  },
  {
    id: 'middle_school',
    label: 'Middle School (6–8)',
    shortLabel: 'Grades 6–8',
    description: 'Ages 11–14 · Pre-Teaching confidence warm-ups, Pre-Algebra/Algebra orthopraxy, RTI scaffolding, Diverse Spines reading & deep strategy.',
    jargonMaxLetters: 8,
  },
  {
    id: 'high_school',
    label: 'High School (9–12)',
    shortLabel: 'Grades 9–12',
    description: 'Ages 14–18 · 20 Pillars, SM-2 syllabus studio, Socratic primary-source reasoning.',
    jargonMaxLetters: 9,
  },
  {
    id: 'undergraduate',
    label: 'College, Mentor & Adult',
    shortLabel: 'College / Mentor',
    description: 'Full unrestricted Desk + New Hope Teacher/Mentor Classroom Toolkit.',
    jargonMaxLetters: 11,
  },
];

export interface PrayerReminderMeta {
  key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  translation: string;
  windowMeaning: string;
  christPrayer: string;
  prayerTime: string;
}

export interface InkPoint {
  x: number;
  y: number;
  t: number;
}

export interface InkStroke {
  color: string;
  width: number;
  points: InkPoint[];
}

export interface LocationTag {
  label: string;
  lat: number;
  lng: number;
  accuracy: 'precise' | 'coarse';
}

export interface PdaTask {
  id: string;
  title: string;
  notes: string;
  dueDate: string;
  dueTime: string;
  priority: TaskPriority;
  completed: boolean;
  bookId?: string;
  layer?: 'schedule' | 'task' | 'reminder';
  alarmRequestCode?: number;
  createdAt: number;
  updatedAt?: number;
  completedAt?: number | null;
}

export interface PdaEvent {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: EventCategory;
  location: string;
  locationTag?: LocationTag;
  notes: string;
  layer?: 'schedule' | 'task' | 'reminder';
  dueTime?: string;
  alarmRequestCode?: number;
  createdAt: number;
  updatedAt?: number;
}

export interface PdaNote {
  id: string;
  title: string;
  body: string;
  kind: 'note' | 'journal';
  date: string;
  pinned: boolean;
  tags: string[];
  inkStrokes?: InkStroke[];
  inkImage?: string;
  displayMode?: 'both' | 'ink' | 'text';
  originalText?: string;
  photoAttachment?: string;
  audioDataUrl?: string;
  inkTimestamps?: number[];
  locationTag?: LocationTag;
  bookId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface PdaReminder {
  id: string;
  title: string;
  body: string;
  triggerAt: number;
  repeat: ReminderRepeat;
  enabled: boolean;
  kind: ReminderKind;
  prayerMeta?: PrayerReminderMeta;
  lastFiredAt?: number | null;
  dismissedTriggerAt?: number | null;
  layer?: 'schedule' | 'task' | 'reminder';
  dueTime?: string;
  alarmRequestCode?: number;
  createdAt: number;
  updatedAt?: number;
}

export interface PdaContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  org: string;
  roleTag?: string;
  notes: string;
  favorite: boolean;
  createdAt: number;
  updatedAt?: number;
}

export interface PdaStudySession {
  id: string;
  bookId?: string;
  bookTitle: string;
  minutes: number;
  pagesRead: number;
  notes: string;
  date: string;
  createdAt: number;
  updatedAt?: number;
}

export interface PdaStore {
  tasks: PdaTask[];
  events: PdaEvent[];
  notes: PdaNote[];
  reminders: PdaReminder[];
  contacts: PdaContact[];
  sessions: PdaStudySession[];
  capabilityReceipt?: WednesdayCapabilityReceipt;
}

export interface StudyContextScopes {
  books: boolean;
  tasks: boolean;
  events: boolean;
  notes: boolean;
  reminders: boolean;
  contacts: boolean;
  sessions: boolean;
}

export interface StudyHelperPrefs {
  localOnly: boolean;
  scopes: StudyContextScopes;
}

export interface AndroidBridgeApi {
  isAndroidApp?: () => boolean;
  isTvDevice?: () => boolean;
  setTheme?: (isDark: boolean) => void;
  scheduleReminder?: (id: string, title: string, body: string, triggerAtMs: number, repeat: string) => void;
  cancelReminder?: (id: string) => void;
  scheduleNativeAlert?: (requestCode: number, id: string, title: string, body: string, triggerAtMillis: number, isDaily: boolean) => void;
  cancelNativeAlert?: (requestCode: number) => void;
  dismissNotification?: (id: string, triggerAtMs: number) => void;
  saveExportFile?: (filename: string, mimeType: string, content: string) => void;
  saveBinaryFile?: (filename: string, mimeType: string, base64: string) => void;
  shareFileOrText?: (title: string, text: string, filename: string, mimeType: string, base64Content: string) => boolean;
  openExternalFile?: (filename: string, mimeType: string, base64Content: string) => boolean;
  recognizeInk?: (reqId: string, strokesJson: string) => void;
  recognizePageImage?: (reqId: string, base64Jpeg: string) => void;
  isPageOcrAvailable?: () => boolean;
  requestContactsImport?: (reqId: string) => void;
  requestCalendarImport?: (reqId: string) => void;
  pickOrCapturePhoto?: (reqId: string, source: 'camera' | 'gallery') => void;
  requestCurrentLocation?: (reqId: string, mode: 'coarse' | 'precise') => void;
  hasNotificationPermission?: () => boolean;
  requestNotificationPermission?: (reqId: string) => void;
  isTtsAvailable?: () => boolean;
  speakText?: (utteranceId: string, text: string, bcp47Lang: string, rate: number, pitch?: number, preferMale?: boolean) => boolean;
  stopSpeaking?: () => void;
  isSpeechRecognitionAvailable?: () => boolean;
  startVoiceListen?: (reqId: string, bcp47Lang: string) => void;
  stopVoiceListen?: () => void;
  consumePendingIncomingFile?: () => string;
  getAppVersion?: () => string;
  confirmBootOk?: () => void;
  getOtaStatusJson?: () => string;
  checkAndApplyOtaUpdate?: (reqId: string, remoteBaseUrl: string) => void;
  reloadLiveApp?: () => void;
  updateHomeWidget?: (jsonPayload: string) => void;
  setLockScreenUtilityBar?: (enabled: boolean, jsonPayload: string) => void;
  getHardwareCapabilitiesJson?: () => string;
  startNativeSensors?: () => void;
  stopNativeSensors?: () => void;
  getBiometricVaultStatusJson?: () => string;
  enrollBiometricVaultKey?: (reqId: string, passphrase: string) => void;
  unlockBiometricVaultKey?: (reqId: string) => void;
  clearBiometricVaultKey?: () => void;
  armNfcWrite?: (reqId: string, uriPayload: string) => void;
  cancelNfcWrite?: () => void;
  getUsbOtgDevicesJson?: () => string;
  pickUsbOtgArkFolder?: (reqId: string) => void;
  writeUsbOtgArkFile?: (reqId: string, filename: string, mimeType: string, content: string) => void;
  openExhibitionDreamSettings?: () => void;
  openNfcSettings?: () => void;
}

export interface IncomingDeviceFile {
  name: string;
  mimeType: string;
  base64: string;
  textPreview?: string;
}

export interface DisplayPrefs {
  compactLandscape: boolean;
  wideLayout: boolean;
  largeText: boolean;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeApi;
    __pocketAndroidResolve?: (reqId: string, payloadJson: string) => void;
    __pocketTtsEvent?: (utteranceId: string, status: 'start' | 'done' | 'error') => void;
    __pocketIncomingFile?: (payloadJson: string) => void;
    __pocketSensorFrame?: (payloadJson: string | Record<string, unknown>) => void;
    __pocketNfcTransform?: (payloadJson: string | Record<string, unknown>) => void;
    ExhibitionBridge?: {
      isAndroidApp?: () => boolean;
      exitExhibition?: () => void;
      openMainPocketPda?: () => void;
    };
  }
}

export const PDA_STORAGE_KEY = 'pocket-library-pda-v1';
export const STUDY_PREFS_KEY = 'pocket-library-study-prefs-v1';
export const EDUCATION_STAGE_KEY = 'pocket-library-education-stage-v1';
export const DISPLAY_PREFS_KEY = 'pocket-library-display-prefs-v1';
export const LOCK_SCREEN_BAR_KEY = 'pocket-library-lock-bar-v1';
export const APP_RELEASE_LABEL = 'Pocket PDA — Mark VII.3.3: Clean Closets';
export const APP_VERSION = '7.3.3';

export const DEFAULT_STUDY_PREFS: StudyHelperPrefs = {
  localOnly: false,
  scopes: {
    books: true,
    tasks: true,
    events: true,
    notes: true,
    reminders: true,
    contacts: true,
    sessions: true,
  },
};

export const EMPTY_PDA_STORE: PdaStore = {
  tasks: [],
  events: [],
  notes: [],
  reminders: [],
  contacts: [],
  sessions: [],
};

export function toLocalDateIso(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const MERIDIAN_SEED_MIGRATED_KEY = 'pocket-pda-meridian-seed-migrated-v1';

export function loadPdaStore(): PdaStore {
  const capabilityReceipt = persistCapabilityReceiptToDb();
  try {
    const raw = localStorage.getItem(PDA_STORAGE_KEY);
    if (!raw) return { ...EMPTY_PDA_STORE, capabilityReceipt };
    const parsed = JSON.parse(raw) as Partial<PdaStore>;
    const rawNotes = Array.isArray(parsed.notes) ? parsed.notes : [];
    const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];

    let notes = rawNotes;
    let tasks = rawTasks;
    const migratedBefore = localStorage.getItem(MERIDIAN_SEED_MIGRATED_KEY) === '1';
    if (!migratedBefore) {
      let changed = false;
      notes = rawNotes.map(note => {
        const titleTrimmed = (note.title || '').trim();
        const isUntouchedLegacySeed =
          /^Welcome to Meridian PDA/i.test(titleTrimmed) &&
          (note.id.startsWith('not-') || note.id.startsWith('seed-') || /run Meridian standalone/i.test(note.body || '') || /Meridian is designed as/i.test(note.body || ''));
        if (!isUntouchedLegacySeed) return note;
        changed = true;
        const cleanedBody = (note.body || '')
          .replace(/Welcome to Meridian PDA[^.\n]*/gi, 'Welcome to Pocket PDA')
          .replace(/run Meridian standalone/gi, 'run Pocket PDA standalone')
          .replace(/Meridian is designed as/gi, 'Pocket PDA is designed as')
          .replace(/Meridian PDA/gi, 'Pocket PDA')
          .replace(/\bMeridian OS\b/gi, 'Pocket PDA OS');
        return {
          ...note,
          title: 'Welcome to Pocket PDA — Offline Edition',
          body: cleanedBody,
          updatedAt: Date.now(),
        };
      });

      tasks = rawTasks.map(task => {
        if ((task.title || '').trim() === 'Install Meridian PDA to Home Screen') {
          changed = true;
          return { ...task, title: 'Install Pocket PDA to Home Screen' };
        }
        return task;
      });

      if (changed) {
        try {
          localStorage.setItem(
            PDA_STORAGE_KEY,
            JSON.stringify({ ...parsed, tasks, notes })
          );
        } catch {}
      }
      try {
        localStorage.setItem(MERIDIAN_SEED_MIGRATED_KEY, '1');
      } catch {}
    }

    return {
      tasks,
      events: Array.isArray(parsed.events) ? parsed.events : [],
      notes,
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      capabilityReceipt,
    };
  } catch {
    return { ...EMPTY_PDA_STORE, capabilityReceipt };
  }
}

export const PDA_TOMBSTONES_KEY = 'pocket-library-sync-tombstones-v1';

export type SyncTombstoneMap = Record<string, Record<string, number>>;

export function loadSyncTombstones(): SyncTombstoneMap {
  try {
    const raw = localStorage.getItem(PDA_TOMBSTONES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SyncTombstoneMap) : {};
  } catch {
    return {};
  }
}

export function saveSyncTombstones(map: SyncTombstoneMap): void {
  try {
    localStorage.setItem(PDA_TOMBSTONES_KEY, JSON.stringify(map));
  } catch {}
}

function stampCollectionChanges<T extends { id: string; createdAt?: number; updatedAt?: number }>(
  prevItems: T[],
  nextItems: T[],
  now: number,
  bucketName: string,
  tombstones: SyncTombstoneMap
): { stamped: T[]; changed: boolean } {
  const prevMap = new Map(prevItems.map(i => [i.id, i]));
  const nextIds = new Set(nextItems.map(i => i.id));
  let changed = prevItems.length !== nextItems.length;

  const bucket = { ...(tombstones[bucketName] || {}) };
  for (const prev of prevItems) {
    if (!nextIds.has(prev.id)) {
      bucket[prev.id] = now;
      changed = true;
    }
  }
  tombstones[bucketName] = bucket;

  const stamped = nextItems.map(item => {
    const prev = prevMap.get(item.id);
    if (!prev) {
      changed = true;
      return { ...item, updatedAt: item.updatedAt || item.createdAt || now };
    }
    const prevWithoutTs = { ...prev, updatedAt: undefined };
    const nextWithoutTs = { ...item, updatedAt: undefined };
    if (JSON.stringify(prevWithoutTs) !== JSON.stringify(nextWithoutTs)) {
      changed = true;
      return { ...item, updatedAt: now };
    }
    return item.updatedAt ? item : { ...item, updatedAt: prev.updatedAt || item.createdAt || now };
  });

  return { stamped, changed };
}

export function savePdaStore(store: PdaStore, opts?: { fromRemoteSync?: boolean }): void {
  try {
    if (opts?.fromRemoteSync) {
      localStorage.setItem(PDA_STORAGE_KEY, JSON.stringify(store));
      return;
    }
    const prev = loadPdaStore();
    const now = Date.now();
    const tombstones = loadSyncTombstones();
    const dirtySlots: string[] = [];

    const tasksR = stampCollectionChanges(prev.tasks, store.tasks, now, 'pda-tasks', tombstones);
    if (tasksR.changed) dirtySlots.push('pda-tasks');
    const eventsR = stampCollectionChanges(prev.events, store.events, now, 'pda-events', tombstones);
    if (eventsR.changed) dirtySlots.push('pda-events');
    const notesR = stampCollectionChanges(prev.notes, store.notes, now, 'pda-notes', tombstones);
    if (notesR.changed) dirtySlots.push('pda-notes');
    const remR = stampCollectionChanges(prev.reminders, store.reminders, now, 'pda-reminders', tombstones);
    if (remR.changed) dirtySlots.push('pda-reminders');
    const contactsR = stampCollectionChanges(prev.contacts, store.contacts, now, 'pda-contacts', tombstones);
    if (contactsR.changed) dirtySlots.push('pda-contacts');
    const sessR = stampCollectionChanges(prev.sessions, store.sessions, now, 'pda-sessions', tombstones);
    if (sessR.changed) dirtySlots.push('pda-sessions');

    const stampedStore: PdaStore = {
      tasks: tasksR.stamped,
      events: eventsR.stamped,
      notes: notesR.stamped,
      reminders: remR.stamped,
      contacts: contactsR.stamped,
      sessions: sessR.stamped,
    };

    localStorage.setItem(PDA_STORAGE_KEY, JSON.stringify(stampedStore));
    if (dirtySlots.length > 0) {
      saveSyncTombstones(tombstones);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: dirtySlots } }));
      }
    }
  } catch {}
}

export function loadStudyPrefs(): StudyHelperPrefs {
  try {
    const raw = localStorage.getItem(STUDY_PREFS_KEY);
    if (!raw) return DEFAULT_STUDY_PREFS;
    const parsed = JSON.parse(raw) as Partial<StudyHelperPrefs>;
    return {
      localOnly: Boolean(parsed.localOnly),
      scopes: { ...DEFAULT_STUDY_PREFS.scopes, ...(parsed.scopes ?? {}) },
    };
  } catch {
    return DEFAULT_STUDY_PREFS;
  }
}

export function saveStudyPrefs(prefs: StudyHelperPrefs): void {
  try {
    localStorage.setItem(STUDY_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function loadEducationStage(): EducationStage {
  try {
    const raw = localStorage.getItem(EDUCATION_STAGE_KEY);
    if (
      raw === 'kids' ||
      raw === 'elem_lower' ||
      raw === 'elementary' ||
      raw === 'middle_school' ||
      raw === 'high_school' ||
      raw === 'undergraduate'
    ) {
      return raw;
    }
    if (raw === 'middle') return 'middle_school';
    if (raw === 'high') return 'high_school';
    if (raw === 'college' || raw === 'post_graduate') return 'undergraduate';
  } catch {}
  return 'undergraduate';
}

export function saveEducationStage(stage: EducationStage): void {
  try {
    localStorage.setItem(EDUCATION_STAGE_KEY, stage);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-education-stage-changed', { detail: stage }));
    }
  } catch {}
}

export function getEducationStageMeta(stage: EducationStage): EducationStageMeta {
  return EDUCATION_STAGES.find(s => s.id === stage) ?? EDUCATION_STAGES[5];
}

export function loadLockScreenBarEnabled(): boolean {
  try {
    const raw = localStorage.getItem(LOCK_SCREEN_BAR_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveLockScreenBarEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(LOCK_SCREEN_BAR_KEY, enabled ? 'true' : 'false');
  } catch {}
}

export function isRunningOnTv(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.AndroidBridge?.isTvDevice?.()) return true;
    if (new URLSearchParams(window.location.search).get('tv') === '1') return true;
  } catch {}
  if (typeof navigator !== 'undefined' && /Android.*(TV|BRAVIA|SHIELD|ADT-|AFT)/i.test(navigator.userAgent)) {
    return true;
  }
  return false;
}

export function isKioskMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('kiosk') === '1';
  } catch {
    return false;
  }
}

export function isRunningInAndroidApp(): boolean {
  return isAndroidAppRuntime();
}

const pendingAndroidCallbacks = new Map<string, (payload: Record<string, unknown>) => void>();

if (typeof window !== 'undefined') {
  window.__pocketAndroidResolve = (reqId: string, payloadJson: string) => {
    const handler = pendingAndroidCallbacks.get(reqId);
    if (!handler) return;
    pendingAndroidCallbacks.delete(reqId);
    try {
      handler(JSON.parse(payloadJson) as Record<string, unknown>);
    } catch {
      handler({ ok: false, error: 'Could not read response from device.' });
    }
  };
}

function ensureAndroidResolverAttached(): void {
  if (typeof window !== 'undefined' && typeof window.__pocketAndroidResolve !== 'function') {
    window.__pocketAndroidResolve = (reqId: string, payloadJson: string) => {
      const handler = pendingAndroidCallbacks.get(reqId);
      if (!handler) return;
      pendingAndroidCallbacks.delete(reqId);
      try {
        handler(JSON.parse(payloadJson) as Record<string, unknown>);
      } catch {
        handler({ ok: false, error: 'Could not read response from device.' });
      }
    };
  }
}

export function callAndroidAsync<T extends Record<string, unknown>>(
  invoke: (reqId: string) => void,
  timeoutMs = 45000
): Promise<T> {
  ensureAndroidResolverAttached();
  return new Promise((resolve, reject) => {
    const reqId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const timer = window.setTimeout(() => {
      pendingAndroidCallbacks.delete(reqId);
      reject(new Error('Device request timed out.'));
    }, timeoutMs);
    pendingAndroidCallbacks.set(reqId, payload => {
      window.clearTimeout(timer);
      resolve(payload as T);
    });
    try {
      invoke(reqId);
    } catch (err) {
      window.clearTimeout(timer);
      pendingAndroidCallbacks.delete(reqId);
      reject(err instanceof Error ? err : new Error('Device call failed.'));
    }
  });
}

export function computeAlarmRequestCode(id: string): number {
  if (!id) return 2000;
  if (id === 'prayer-fajr') return 1000;
  if (id === 'prayer-dhuhr') return 1001;
  if (id === 'prayer-asr') return 1002;
  if (id === 'prayer-maghrib') return 1003;
  if (id === 'prayer-isha') return 1004;
  if (id.startsWith('prayer-')) {
    let h = 0;
    for (let i = 0; i < id.length; i++) {
      h = (Math.imul(h, 31) + id.charCodeAt(i)) & 0x7fffffff;
    }
    return 1000 + (h % 100);
  }
  let hash = 216613626;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = hash & 0x7fffffff;
  return 2000 + (positive % 998000);
}

export function syncNativeReminder(reminder: PdaReminder): void {
  const requestCode = reminder.alarmRequestCode ?? computeAlarmRequestCode(reminder.id);
  syncPlatformAlarm(reminder, requestCode);
}

export function cancelNativeReminder(id: string, explicitRequestCode?: number): void {
  const requestCode = explicitRequestCode ?? computeAlarmRequestCode(id);
  cancelPlatformAlarm(id, requestCode);
}

export function dismissNativeNotification(id: string, triggerAtMs = 0): void {
  dismissPlatformNotification(id, triggerAtMs);
}

const DISMISSED_DUE_KEY = 'pocket-library-dismissed-due-v1';

export function loadDismissedDueWindows(): Record<string, number> {
  try {
    const raw = localStorage.getItem(DISMISSED_DUE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function isDueWindowDismissed(id: string, triggerAtMs: number): boolean {
  const map = loadDismissedDueWindows();
  return Boolean(map[`${id}::${triggerAtMs}`]);
}

export function markDueWindowDismissed(id: string, triggerAtMs: number): void {
  try {
    const map = loadDismissedDueWindows();
    map[`${id}::${triggerAtMs}`] = Date.now();
    const keys = Object.keys(map);
    if (keys.length > 100) {
      keys
        .sort((a, b) => map[a] - map[b])
        .slice(0, keys.length - 100)
        .forEach(k => delete map[k]);
    }
    localStorage.setItem(DISMISSED_DUE_KEY, JSON.stringify(map));
  } catch {}
}

export function syncAllNativeReminders(reminders: PdaReminder[]): void {
  for (const rem of reminders) syncNativeReminder(rem);
}

export function exportDownloadFile(filename: string, mimeType: string, content: string): void {
  savePlatformTextFile(filename, mimeType, content);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function exportBinaryFile(filename: string, mimeType: string, bytes: Uint8Array): void {
  savePlatformBinaryFile(filename, mimeType, bytesToBase64(bytes), bytes);
}

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = {
  compactLandscape: true,
  wideLayout: true,
  largeText: false,
};

export function loadDisplayPrefs(): DisplayPrefs {
  try {
    const raw = localStorage.getItem(DISPLAY_PREFS_KEY);
    if (!raw) return DEFAULT_DISPLAY_PREFS;
    return { ...DEFAULT_DISPLAY_PREFS, ...(JSON.parse(raw) as Partial<DisplayPrefs>) };
  } catch {
    return DEFAULT_DISPLAY_PREFS;
  }
}

export function saveDisplayPrefs(prefs: DisplayPrefs): void {
  try {
    localStorage.setItem(DISPLAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function advanceReminderTime(rem: PdaReminder, now = Date.now()): PdaReminder {
  if (!rem.enabled || rem.repeat === 'none') {
    return { ...rem, enabled: false, lastFiredAt: now };
  }
  const stepMs = rem.repeat === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  let next = rem.triggerAt + stepMs;
  while (next <= now) next += stepMs;
  return { ...rem, triggerAt: next, lastFiredAt: now };
}
