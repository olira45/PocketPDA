export type TaskPriority = 'low' | 'medium' | 'high';
export type EventCategory = 'reading' | 'study' | 'personal' | 'work';
export type ReminderRepeat = 'none' | 'daily' | 'weekly';
export type ReminderKind = 'reading' | 'task' | 'event' | 'custom';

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
  notes: string;
  favorite: boolean;
  createdAt: number;
}

export interface PdaStore {
  tasks: PdaTask[];
  events: PdaEvent[];
  notes: PdaNote[];
  reminders: PdaReminder[];
  contacts: PdaContact[];
}

export interface AndroidBridgeApi {
  isAndroidApp?: () => boolean;
  setTheme?: (isDark: boolean) => void;
  scheduleReminder?: (id: string, title: string, body: string, triggerAtMs: number, repeat: string) => void;
  cancelReminder?: (id: string) => void;
  saveExportFile?: (filename: string, mimeType: string, content: string) => void;
}

declare global {
  interface Window {
    AndroidBridge?: AndroidBridgeApi;
  }
}

export const PDA_STORAGE_KEY = 'pocket-library-pda-v1';

export const EMPTY_PDA_STORE: PdaStore = {
  tasks: [],
  events: [],
  notes: [],
  reminders: [],
  contacts: [],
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

export function isRunningInAndroidApp(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isAndroidApp?.());
  } catch {
    return false;
  }
}

export function syncNativeReminder(reminder: PdaReminder): void {
  try {
    if (!window.AndroidBridge) return;
    if (reminder.enabled) {
      window.AndroidBridge.scheduleReminder?.(
        reminder.id,
        reminder.title,
        reminder.body || 'Pocket Library PDA Reminder',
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
