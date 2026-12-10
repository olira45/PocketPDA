import { loadQuietFocusMode, saveQuietFocusMode } from './wednesday-memory';

export type SabbathWindowId = '8-8' | '9-9' | '10-10' | 'off';

export interface SabbathWindowOption {
  id: SabbathWindowId;
  startHour: number;
  endHour: number;
  label: { en: string; es: string; fr: string };
}

export const SABBATH_WINDOWS: Record<SabbathWindowId, SabbathWindowOption> = {
  '8-8': {
    id: '8-8',
    startHour: 8,
    endHour: 20,
    label: { en: '8:00 AM–8:00 PM', es: '8:00 AM–8:00 PM', fr: '8h00–20h00' },
  },
  '9-9': {
    id: '9-9',
    startHour: 9,
    endHour: 21,
    label: { en: '9:00 AM–9:00 PM', es: '9:00 AM–9:00 PM', fr: '9h00–21h00' },
  },
  '10-10': {
    id: '10-10',
    startHour: 10,
    endHour: 22,
    label: { en: '10:00 AM–10:00 PM', es: '10:00 AM–10:00 PM', fr: '10h00–22h00' },
  },
  off: {
    id: 'off',
    startHour: -1,
    endHour: -1,
    label: { en: 'Manual Only', es: 'Solo Manual', fr: 'Manuel' },
  },
};

export const SABBATH_WINDOW_ORDER: ReadonlyArray<SabbathWindowId> = ['8-8', '9-9', '10-10', 'off'];
const SABBATH_PREFS_KEY = 'pocket-sabbath-prefs-v1';

export interface SabbathPrefs {
  windowId: SabbathWindowId;
  overrideDateIso: string | null;
}

export const DEFAULT_SABBATH_PREFS: SabbathPrefs = {
  windowId: '9-9',
  overrideDateIso: null,
};

export function localIsoFromDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalIsoDate(dateIso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateIso || '').trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function addDaysToIso(dateIso: string, deltaDays: number): string {
  const d = parseLocalIsoDate(dateIso);
  if (!d) return dateIso;
  d.setDate(d.getDate() + deltaDays);
  return localIsoFromDate(d);
}

export function getMondayPreviewIso(baseIso = localIsoFromDate()): string {
  const d = parseLocalIsoDate(baseIso) || new Date();
  const dow = d.getDay();
  if (dow === 1) return localIsoFromDate(d);
  const delta = dow === 0 ? 1 : 8 - dow;
  return addDaysToIso(localIsoFromDate(d), delta);
}

export function shiftDateOffSunday(
  dateIso: string,
  title = '',
  strategy: 'auto' | 'saturday-before' | 'monday-after' = 'auto'
): { date: string; shiftedFromSunday: boolean; direction: 'saturday' | 'monday' | null } {
  const d = parseLocalIsoDate(dateIso);
  if (!d || d.getDay() !== 0) {
    return { date: dateIso, shiftedFromSunday: false, direction: null };
  }
  const isDeadline = /\b(due|submit|deadline|paper|essay|project|problem set|homework|assignment|quiz|exam|midterm|final)\b/i.test(title);
  const goSaturday = strategy === 'saturday-before' || (strategy === 'auto' && isDeadline);
  return {
    date: addDaysToIso(dateIso, goSaturday ? -1 : 1),
    shiftedFromSunday: true,
    direction: goSaturday ? 'saturday' : 'monday',
  };
}

export function loadSabbathPrefs(): SabbathPrefs {
  try {
    const raw = localStorage.getItem(SABBATH_PREFS_KEY);
    if (!raw) return { ...DEFAULT_SABBATH_PREFS };
    const parsed = JSON.parse(raw) as Partial<SabbathPrefs>;
    const windowId: SabbathWindowId =
      parsed.windowId && parsed.windowId in SABBATH_WINDOWS ? parsed.windowId : '9-9';
    return {
      windowId,
      overrideDateIso: typeof parsed.overrideDateIso === 'string' ? parsed.overrideDateIso : null,
    };
  } catch {
    return { ...DEFAULT_SABBATH_PREFS };
  }
}

export function saveSabbathPrefs(prefs: SabbathPrefs): void {
  try {
    localStorage.setItem(SABBATH_PREFS_KEY, JSON.stringify(prefs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-sabbath-changed', { detail: prefs }));
    }
  } catch {}
}

export interface SabbathState {
  sabbathActive: boolean;
  manualQuiet: boolean;
  inScheduledWindow: boolean;
  overriddenToday: boolean;
  isSunday: boolean;
  windowId: SabbathWindowId;
  todayIso: string;
}

export function evaluateSabbathState(
  now = new Date(),
  manualQuiet = loadQuietFocusMode(),
  prefs = loadSabbathPrefs()
): SabbathState {
  const todayIso = localIsoFromDate(now);
  const isSunday = now.getDay() === 0;
  const hour = now.getHours();
  const win = SABBATH_WINDOWS[prefs.windowId] || SABBATH_WINDOWS['9-9'];
  const inScheduledWindow =
    isSunday && win.startHour >= 0 && hour >= win.startHour && hour < win.endHour;
  const overriddenToday = prefs.overrideDateIso === todayIso;
  const sabbathActive = (manualQuiet || inScheduledWindow) && !overriddenToday;

  return {
    sabbathActive,
    manualQuiet,
    inScheduledWindow,
    overriddenToday,
    isSunday,
    windowId: win.id,
    todayIso,
  };
}

export function toggleSabbathManual(next: boolean, now = new Date()): SabbathState {
  const prefs = loadSabbathPrefs();
  const todayIso = localIsoFromDate(now);
  if (next) {
    if (prefs.overrideDateIso) {
      saveSabbathPrefs({ ...prefs, overrideDateIso: null });
    }
    saveQuietFocusMode(true);
  } else {
    const win = SABBATH_WINDOWS[prefs.windowId] || SABBATH_WINDOWS['9-9'];
    const inScheduledWindow =
      now.getDay() === 0 && win.startHour >= 0 && now.getHours() >= win.startHour && now.getHours() < win.endHour;
    saveQuietFocusMode(false);
    if (inScheduledWindow) {
      saveSabbathPrefs({ ...prefs, overrideDateIso: todayIso });
    }
  }
  return evaluateSabbathState(now);
}

export function grantSabbathEmergencyOverride(now = new Date()): SabbathState {
  const prefs = loadSabbathPrefs();
  const todayIso = localIsoFromDate(now);
  saveQuietFocusMode(false);
  saveSabbathPrefs({ ...prefs, overrideDateIso: todayIso });
  return evaluateSabbathState(now);
}

export function clearSabbathEmergencyOverride(now = new Date()): SabbathState {
  const prefs = loadSabbathPrefs();
  saveSabbathPrefs({ ...prefs, overrideDateIso: null });
  return evaluateSabbathState(now);
}
