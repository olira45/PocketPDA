export type PalmDifficulty = 'easy' | 'medium' | 'hard';

export interface PalmSketch {
  id: string;
  title: string;
  dataUrl: string;
  updatedAt: number;
}

export interface PalmCalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string; // HH:MM
  endTime?: string; // HH:MM
  notes?: string;
}

export interface PalmDataV2 {
  version: 3;
  events: PalmCalendarEvent[];
  tasks: Array<{ id: string; title: string; completed: boolean; createdAt: number }>;
  memos: Array<{ id: string; title: string; body: string; updatedAt: number }>;
  contacts: Array<{ id: string; name: string; phone?: string; email?: string; notes?: string }>;
  sketches: PalmSketch[];
  bookmarks: Array<{ id: string; title: string; url: string }>;
  history: string[];
  bestTimes: Record<PalmDifficulty, number | null>;
  arcadeHighScores: Record<string, number>;
  settings: {
    theme: 'webos' | 'classic' | 'slate';
    language: 'en' | 'es' | 'fr';
    viewMode: 'docked' | 'expanded';
    soundEnabled: boolean;
    startScreen: 'cards' | 'launcher';
    launchAnimation: boolean;
    wallpaperDataUrl: string | null;
  };
  devotional: {
    readIds: string[];
    favoriteIds: string[];
    notes: Record<string, string>;
    showDeuterocanon: boolean;
    showTraditionNotes: boolean;
  };
}

export const PALM_DATA_STORAGE_KEY = 'palm_data_v2';

export function createEmptyPalmData(): PalmDataV2 {
  return {
    version: 3,
    events: [],
    tasks: [],
    memos: [],
    contacts: [],
    sketches: [],
    bookmarks: [],
    history: [],
    bestTimes: { easy: null, medium: null, hard: null },
    arcadeHighScores: {},
    settings: {
      theme: 'webos',
      language: 'en',
      viewMode: 'docked',
      soundEnabled: true,
      startScreen: 'cards',
      launchAnimation: true,
      wallpaperDataUrl: null,
    },
    devotional: {
      readIds: [],
      favoriteIds: [],
      notes: {},
      showDeuterocanon: true,
      showTraditionNotes: true,
    },
  };
}

export function loadPalmData(): PalmDataV2 {
  const base = createEmptyPalmData();
  if (typeof localStorage === 'undefined') return base;
  try {
    const raw = localStorage.getItem(PALM_DATA_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PalmDataV2> | null;
    if (!parsed || typeof parsed !== 'object') return base;
    const bt = (parsed.bestTimes ?? {}) as Partial<Record<PalmDifficulty, unknown>>;
    const scores =
      parsed.arcadeHighScores && typeof parsed.arcadeHighScores === 'object' && !Array.isArray(parsed.arcadeHighScores)
        ? Object.fromEntries(
            Object.entries(parsed.arcadeHighScores).filter(
              (entry): entry is [string, number] => typeof entry[1] === 'number' && Number.isFinite(entry[1])
            )
          )
        : {};

    return {
      ...base,
      events: Array.isArray(parsed.events) ? parsed.events : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      memos: Array.isArray(parsed.memos) ? parsed.memos : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      sketches: Array.isArray(parsed.sketches) ? parsed.sketches : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      history: Array.isArray(parsed.history) ? parsed.history.filter((x): x is string => typeof x === 'string') : [],
      bestTimes: {
        easy: typeof bt.easy === 'number' && Number.isFinite(bt.easy) ? bt.easy : null,
        medium: typeof bt.medium === 'number' && Number.isFinite(bt.medium) ? bt.medium : null,
        hard: typeof bt.hard === 'number' && Number.isFinite(bt.hard) ? bt.hard : null,
      },
      arcadeHighScores: scores,
      settings: {
        ...base.settings,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
      devotional: {
        ...base.devotional,
        ...(parsed.devotional && typeof parsed.devotional === 'object' ? parsed.devotional : {}),
      },
    };
  } catch {
    return base;
  }
}

export function savePalmData(data: PalmDataV2): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PALM_DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function updateBestTime(difficulty: PalmDifficulty, seconds: number): PalmDataV2 {
  const current = loadPalmData();
  const prev = current.bestTimes[difficulty];
  if (prev === null || seconds < prev) {
    current.bestTimes[difficulty] = Math.max(1, Math.floor(seconds));
    savePalmData(current);
  }
  return current;
}

export function savePalmSketch(sketch: PalmSketch): PalmDataV2 {
  const current = loadPalmData();
  const idx = current.sketches.findIndex((s) => s.id === sketch.id);
  if (idx >= 0) {
    current.sketches[idx] = sketch;
  } else {
    current.sketches.unshift(sketch);
  }
  current.sketches = current.sketches.slice(0, 20);
  savePalmData(current);
  return current;
}

export function updatePalmEvents(events: PalmCalendarEvent[]): PalmDataV2 {
  const current = loadPalmData();
  current.events = events;
  savePalmData(current);
  return current;
}

export function updatePalmTasks(tasks: PalmDataV2['tasks']): PalmDataV2 {
  const current = loadPalmData();
  current.tasks = tasks;
  savePalmData(current);
  return current;
}

export function updatePalmMemos(memos: PalmDataV2['memos']): PalmDataV2 {
  const current = loadPalmData();
  current.memos = memos;
  savePalmData(current);
  return current;
}

export function updatePalmContacts(contacts: PalmDataV2['contacts']): PalmDataV2 {
  const current = loadPalmData();
  current.contacts = contacts;
  savePalmData(current);
  return current;
}

export function updatePalmDevotional(devotional: PalmDataV2['devotional']): PalmDataV2 {
  const current = loadPalmData();
  current.devotional = devotional;
  savePalmData(current);
  return current;
}

export function updatePalmSettings(patch: Partial<PalmDataV2['settings']>): PalmDataV2 {
  const current = loadPalmData();
  current.settings = { ...current.settings, ...patch };
  savePalmData(current);
  return current;
}

export function exportPalmCalendarIcs(events: PalmCalendarEvent[]): string {
  const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mark 8 PalmPDA//PixiPalm//EN',
    'CALSCALE:GREGORIAN',
  ];
  for (const ev of events) {
    const compactDate = ev.date.replace(/-/g, '');
    const start = ev.startTime ? `${compactDate}T${ev.startTime.replace(':', '')}00` : compactDate;
    const end = ev.endTime ? `${compactDate}T${ev.endTime.replace(':', '')}00` : compactDate;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${esc(ev.id)}@palmpda.local`);
    lines.push(ev.startTime ? `DTSTART:${start}` : `DTSTART;VALUE=DATE:${start}`);
    lines.push(ev.endTime ? `DTEND:${end}` : `DTEND;VALUE=DATE:${end}`);
    lines.push(`SUMMARY:${esc(ev.title)}`);
    if (ev.notes) lines.push(`DESCRIPTION:${esc(ev.notes)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
