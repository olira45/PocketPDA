export type TaskPriority = 'low' | 'medium' | 'high';
export type EventCategory = 'reading' | 'study' | 'personal' | 'work';
export type ReminderRepeat = 'none' | 'daily' | 'weekly';
export type ReminderKind = 'reading' | 'task' | 'event' | 'custom';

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
  createdAt: number;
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
  createdAt: number;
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
  lastFiredAt?: number | null;
  createdAt: number;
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
}

export interface PdaStore {
  tasks: PdaTask[];
  events: PdaEvent[];
  notes: PdaNote[];
  reminders: PdaReminder[];
  contacts: PdaContact[];
  sessions: PdaStudySession[];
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
  setTheme?: (isDark: boolean) => void;
  scheduleReminder?: (id: string, title: string, body: string, triggerAtMs: number, repeat: string) => void;
  cancelReminder?: (id: string) => void;
  saveExportFile?: (filename: string, mimeType: string, content: string) => void;
  recognizeInk?: (reqId: string, strokesJson: string) => void;
  requestContactsImport?: (reqId: string) => void;
  pickOrCapturePhoto?: (reqId: string, source: 'camera' | 'gallery') => void;
  requestCurrentLocation?: (reqId: string, mode: 'coarse' | 'precise') => void;
  requestNotificationPermission?: (reqId: string) => void;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeApi;
    __pocketAndroidResolve?: (reqId: string, payloadJson: string) => void;
  }
}

export const PDA_STORAGE_KEY = 'pocket-library-pda-v1';
export const STUDY_PREFS_KEY = 'pocket-library-study-prefs-v1';
export const GEMINI_KEY_STORAGE = 'pocket-library-gemini-key';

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

export function loadPdaStore(): PdaStore {
  try {
    const raw = localStorage.getItem(PDA_STORAGE_KEY);
    if (!raw) return EMPTY_PDA_STORE;
    const parsed = JSON.parse(raw) as Partial<PdaStore>;
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return EMPTY_PDA_STORE;
  }
}

export function savePdaStore(store: PdaStore): void {
  try {
    localStorage.setItem(PDA_STORAGE_KEY, JSON.stringify(store));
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

export function loadGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    localStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
  } catch {}
}

export function isRunningInAndroidApp(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isAndroidApp?.());
  } catch {
    return false;
  }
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

export function callAndroidAsync<T extends Record<string, unknown>>(
  invoke: (reqId: string) => void,
  timeoutMs = 45000
): Promise<T> {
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

export function syncNativeReminder(reminder: PdaReminder): void {
  try {
    if (!window.AndroidBridge) return;
    if (reminder.enabled) {
      window.AndroidBridge.scheduleReminder?.(
        reminder.id,
        reminder.title,
        reminder.body || 'Pocket PDA Reminder',
        reminder.triggerAt,
        reminder.repeat
      );
    } else {
      window.AndroidBridge.cancelReminder?.(reminder.id);
    }
  } catch {}
}

export function cancelNativeReminder(id: string): void {
  try {
    window.AndroidBridge?.cancelReminder?.(id);
  } catch {}
}

export function syncAllNativeReminders(reminders: PdaReminder[]): void {
  for (const rem of reminders) syncNativeReminder(rem);
}

export function exportDownloadFile(filename: string, mimeType: string, content: string): void {
  if (window.AndroidBridge?.saveExportFile) {
    window.AndroidBridge.saveExportFile(filename, mimeType, content);
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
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
