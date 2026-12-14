import type {
  AccentColor,
  CalendarEvent,
  ContactItem,
  ExpenseItem,
  FileFolder,
  HabitItem,
  NavModule,
  NoteItem,
  PDADataSnapshot,
  StoredFileItem,
  TaskItem,
  TaskPriority,
  ThemePreference,
  UserPreferences,
} from '../types/pda';
import {
  estimateSnapshotBytes,
  exportContactsToVCard,
  exportEventsToICS,
  exportExpensesToCSV,
  formatBytes,
  triggerFileDownload,
} from './db';
import {formatDateISO, getDailyReflection, offsetDateISO} from './seedData';
import {buildSpokenWeatherBriefing, loadCachedWeather} from './weatherEngine';

export interface AssistantActionLink {
  label: string;
  subtitle?: string;
  module: NavModule;
  itemId?: string;
  folderId?: string | null;
}

export interface AssistantReply {
  id: string;
  timestamp: number;
  title: string;
  body: string;
  spokenText?: string;
  suppressSpeech?: boolean;
  lines?: string[];
  links?: AssistantActionLink[];
  suggestions?: string[];
}

export interface AssistantMutations {
  onNavigate: (module: NavModule, opts?: {itemId?: string; folderId?: string | null}) => void;
  onGoHome: () => void;
  onGoBack: () => void;
  onReadScreen: () => {started: boolean; title: string; chunkCount: number};
  onPauseReading: () => void;
  onResumeReading: () => void;
  onStopReading: () => void;
  onStartVoiceMemo: (title?: string) => void;
  onStartTimer: (seconds: number) => void;
  onStartStopwatch: () => void;
  onSaveEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (id: string) => void;
  onSaveTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onSaveHabit: (habit: HabitItem) => void;
  onDeleteHabit: (id: string) => void;
  onToggleHabitToday: (id: string) => void;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onSaveFolder: (folder: FileFolder) => void;
  onDeleteFolder: (id: string) => void;
  onSaveFile: (file: StoredFileItem) => void;
  onDeleteFile: (id: string) => void;
  onSaveContact: (contact: ContactItem) => void;
  onDeleteContact: (id: string) => void;
  onDeleteMemo: (id: string) => void;
  onSaveExpense: (expense: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onSetTheme: (theme: ThemePreference) => void;
  onRecordBackupTime: (ts: number) => void;
}

/**
 * Normalizes natural spoken commands like:
 * "Hey Steward, can you please make a task buy groceries tomorrow?"
 * -> "make a task buy groceries tomorrow"
 */
function stripSpokenLeadIns(raw: string): string {
  let s = raw.trim().replace(/[?!.]+$/g, '').trim();
  const leadPatterns = [
    /^(?:hey|hi|hello|ok|okay|yo)\s+(?:steward|assistant|meridian)[\s,.:-]*/i,
    /^(?:steward|assistant|meridian)[\s,.:-]+/i,
    /^(?:hey|hi|hello)[\s,]+/i,
    /^(?:please|plz)[\s,]+/i,
    /^(?:can you|could you|would you|will you)\s+(?:please\s+)?/i,
    /^(?:i want you to|i need you to|i'd like you to|i would like you to)\s+/i,
    /^(?:go ahead and|help me)\s+/i,
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const pat of leadPatterns) {
      const next = s.replace(pat, '').trim();
      if (next !== s && next.length > 0) {
        s = next;
        changed = true;
      }
    }
  }
  return s.replace(/\s+(?:please|for me|right now|now)$/i, '').trim();
}

function parseDateWord(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('tomorrow')) return offsetDateISO(1);
  if (lower.includes('yesterday')) return offsetDateISO(-1);
  const inDaysMatch = lower.match(/\bin\s+(\d+)\s+days?\b/);
  if (inDaysMatch) return offsetDateISO(parseInt(inDaysMatch[1], 10));
  const isoMatch = input.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  return formatDateISO(new Date());
}

function parseTimeWord(input: string): {start: string; end: string} {
  const m12 = input.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i);
  if (m12) {
    let hr = parseInt(m12[1], 10);
    const min = parseInt(m12[2] || '0', 10);
    const ampm = m12[3].replace(/\./g, '').toLowerCase();
    if (ampm === 'pm' && hr < 12) hr += 12;
    if (ampm === 'am' && hr === 12) hr = 0;
    const endHr = (hr + 1) % 24;
    return {
      start: `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      end: `${String(endHr).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
    };
  }
  const m24 = input.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (m24) {
    const hr = parseInt(m24[1], 10);
    const min = parseInt(m24[2], 10);
    const endHr = (hr + 1) % 24;
    return {
      start: `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      end: `${String(endHr).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
    };
  }
  return {start: '09:00', end: '10:00'};
}

function normalizeSpokenMath(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bplus\b/g, '+')
    .replace(/\bminus\b/g, '-')
    .replace(/\b(?:times|multiplied by|x)\b/g, '*')
    .replace(/\b(?:divided by|over)\b/g, '/')
    .replace(/\bto the power of\b/g, '^')
    .replace(/\bsquared\b/g, '^2');
}

function safeSimpleCalc(raw: string): number | null {
  const normalized = normalizeSpokenMath(raw);
  const cleaned = normalized.replace(/[^0-9.+\-*/()^\s]/g, '').trim();
  if (!cleaned || !/[0-9]/.test(cleaned)) return null;

  const tokens: string[] = [];
  let i = 0;
  const s = cleaned.replace(/\s+/g, '');
  while (i < s.length) {
    if (/[0-9.]/.test(s[i])) {
      let num = '';
      while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
      tokens.push(num);
    } else {
      tokens.push(s[i++]);
    }
  }
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = take();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };
  const parseTerm = (): number => {
    let left = parsePow();
    while (peek() === '*' || peek() === '/') {
      const op = take();
      const right = parsePow();
      if (op === '/' && right === 0) throw new Error('div0');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };
  const parsePow = (): number => {
    const base = parseAtom();
    if (peek() === '^') {
      take();
      return Math.pow(base, parsePow());
    }
    return base;
  };
  const parseAtom = (): number => {
    if (peek() === '-') {
      take();
      return -parseAtom();
    }
    if (peek() === '(') {
      take();
      const val = parseExpr();
      if (take() !== ')') throw new Error('paren');
      return val;
    }
    const n = Number(take());
    if (Number.isNaN(n)) throw new Error('nan');
    return n;
  };
  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

function getFolderPath(folderId: string | null, folders: FileFolder[]): string {
  if (!folderId) return 'All Files';
  const map = new Map(folders.map((f) => [f.id, f]));
  const parts: string[] = [];
  let cur: string | null = folderId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const f = map.get(cur);
    if (!f) break;
    parts.unshift(f.name);
    cur = f.parentId;
  }
  return parts.length ? `All Files / ${parts.join(' / ')}` : 'All Files';
}

function buildUniversalSearch(query: string, data: PDADataSnapshot): AssistantActionLink[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const links: AssistantActionLink[] = [];
  const hit = (...fields: string[]) =>
    fields.some((f) => f && f.toLowerCase().includes(q));

  data.folders.forEach((f) => {
    if (hit(f.name)) {
      links.push({
        label: `Folder: ${f.name}`,
        subtitle: getFolderPath(f.id, data.folders),
        module: 'files',
        folderId: f.id,
      });
    }
  });

  data.files.forEach((f) => {
    if (hit(f.name, f.textPreview, f.notes, f.mimeType)) {
      links.push({
        label: `File: ${f.name}`,
        subtitle: `${getFolderPath(f.folderId, data.folders)} · ${formatBytes(f.sizeBytes)}`,
        module: 'files',
        itemId: f.id,
        folderId: f.folderId,
      });
    }
  });

  data.notes.forEach((n) => {
    if (hit(n.title, n.content, n.folder, n.tags.join(' '))) {
      links.push({
        label: `Note: ${n.title || 'Untitled'}`,
        subtitle: `${n.folder}${n.tags.length ? ` · ${n.tags.join(', ')}` : ''}`,
        module: 'notes',
        itemId: n.id,
      });
    }
  });

  data.events.forEach((e) => {
    if (hit(e.title, e.location, e.notes, e.category, e.date)) {
      links.push({
        label: `Event: ${e.title}`,
        subtitle: `${e.date} · ${e.startTime}–${e.endTime}`,
        module: 'calendar',
        itemId: e.id,
      });
    }
  });

  data.tasks.forEach((t) => {
    if (hit(t.title, t.notes, t.project, t.priority)) {
      links.push({
        label: `Task: ${t.title}`,
        subtitle: `${t.project} · ${t.completed ? 'Done' : t.dueDate || 'Open'}`,
        module: 'tasks',
        itemId: t.id,
      });
    }
  });

  data.contacts.forEach((c) => {
    const full = `${c.firstName} ${c.lastName}`.trim();
    if (hit(full, c.company, c.role, c.phone, c.email, c.group, c.notes)) {
      links.push({
        label: `Contact: ${full}`,
        subtitle: [c.company || c.role, c.phone || c.email].filter(Boolean).join(' · '),
        module: 'contacts',
        itemId: c.id,
      });
    }
  });

  data.expenses.forEach((e) => {
    if (hit(e.title, e.category, e.method, e.note, e.date)) {
      links.push({
        label: `Ledger: ${e.title}`,
        subtitle: `${e.date} · ${e.type === 'income' ? '+' : '-'}${data.preferences.currencySymbol}${e.amount.toFixed(2)}`,
        module: 'ledger',
        itemId: e.id,
      });
    }
  });

  data.sketches.forEach((s) => {
    if (hit(s.title, s.paperStyle)) {
      links.push({
        label: `Sketch: ${s.title}`,
        subtitle: `${s.paperStyle} pad`,
        module: 'sketch',
        itemId: s.id,
      });
    }
  });

  data.voiceMemos.forEach((v) => {
    if (hit(v.title, v.notes)) {
      links.push({
        label: `Voice Memo: ${v.title}`,
        subtitle: `${Math.floor(v.durationSec / 60)}m ${v.durationSec % 60}s`,
        module: 'voice',
        itemId: v.id,
      });
    }
  });

  return links;
}

export function runOfflineAssistantCommand(
  rawInput: string,
  data: PDADataSnapshot,
  mutations: AssistantMutations,
): AssistantReply {
  const input = stripSpokenLeadIns(rawInput);
  const lower = input.toLowerCase();
  const now = Date.now();
  const today = formatDateISO(new Date());
  const replyBase = {id: `ast-${now}-${Math.random().toString(36).slice(2, 6)}`, timestamp: now};

  // 0. Pure greeting
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|are you there)$/i.test(lower)) {
    return {
      ...replyBase,
      title: 'Steward is Ready',
      body: 'I am listening offline with full access to every app, file, and folder on your PDA. Tell me what you need.',
      spokenText: 'I am here and ready offline. Tell me what you would like to do.',
      suggestions: ['Brief me', 'Make a voice memo', 'Add task', 'Set a 5 minute timer'],
    };
  }

  // 1. Help / Command Directory
  if (/^(help|\?|commands|what can you do|guide)$/i.test(lower)) {
    return {
      ...replyBase,
      title: 'Steward Offline Voice & Command Directory',
      body: 'I am your 100% offline, non-AI assistant with voice hearing, speech, and full control over every app, file, and folder.',
      spokenText:
        'I can record voice memos, create and manage tasks, habits, notes, calendar events, contacts, expenses, files, folders, timers, math, backups, and OS settings, all completely offline.',
      lines: [
        'Screen Reading: "read the screen", "read this", "read this document", "pause reading", "resume reading", "stop reading"',
        'OS Display Modes: "phone mode", "tablet mode", "web mode", "car mode", "audi mode"',
        'Maps, GPS & Weather: "open maps", "start gps", "what is the weather", "check forecast"',
        'Voice Memos: "make a voice memo", "record a voice memo called meeting notes", "list voice memos"',
        'Tasks & Habits: "make a task buy groceries tomorrow", "remind me to call Mom", "complete task ...", "add habit read 20 minutes", "check off habit prayer"',
        'Notes & Reading: "make a note Trip Ideas: pack maps", "read note ...", "list notes", "delete note ..."',
        'Calendar: "schedule dentist tomorrow at 2pm", "what is on my calendar today", "delete event ..."',
        'Files & Folders: "list folders", "list files", "create folder Receipts", "create file plan.txt: call contractor", "read file ...", "move file ... to ..."',
        'People & Ledger: "add contact Mark Reed 555-0199", "what is Sarah\'s phone number", "I spent $18 on lunch", "budget summary", "set budget to 3000"',
        'Timers & Math: "set a timer for 10 minutes", "start stopwatch", "what time is it", "calculate 45 times 12", "convert 10 miles to km"',
        'Document Scanner: "open scanner", "scan class notes", "set 1080p", "set 90 hertz", "set max hertz"',
        'OS Controls: "go home", "dark mode", "accent color emerald", "wallpaper off", "read daily reflection", "export backup"',
      ],
      suggestions: ['Car mode', 'Open maps', 'What is the weather', 'Read the screen'],
    };
  }

  // 1b. Read Full Display / Current Screen Aloud
  if (
    /^(?:read(?:\s+out)?\s+(?:the\s+)?(?:screen|display|page|this|that|everything|what(?:'s| is)\s+(?:on\s+(?:the\s+)?)?(?:screen|display|shown)|this\s+document|this\s+file|this\s+note)|read\s+(?:it\s+)?(?:out\s+)?(?:to\s+me|aloud|for\s+me))$/i.test(
      lower,
    )
  ) {
    const res = mutations.onReadScreen();
    if (!res.started) {
      return {
        ...replyBase,
        title: 'Nothing Readable on Screen',
        body: 'Open a note, document, calendar, or dashboard and ask me again to read it aloud.',
        spokenText: 'There is no readable text on this screen right now.',
      };
    }
    return {
      ...replyBase,
      title: `Reading Display: ${res.title}`,
      body: `Reading the full visible display aloud offline (${res.chunkCount} spoken sections). Say "pause reading" or "stop reading" anytime.`,
      suppressSpeech: true,
    };
  }

  if (/^(?:pause\s+reading|pause\s+voice)$/i.test(lower)) {
    mutations.onPauseReading();
    return {
      ...replyBase,
      title: 'Reading Paused',
      body: 'Paused screen reading. Say "resume reading" to continue.',
      suppressSpeech: true,
    };
  }

  if (/^(?:resume\s+reading|continue\s+reading)$/i.test(lower)) {
    mutations.onResumeReading();
    return {
      ...replyBase,
      title: 'Resumed Reading',
      body: 'Continuing screen read-aloud.',
      suppressSpeech: true,
    };
  }

  if (/^(?:stop\s+reading|shut\s+up|hush)$/i.test(lower)) {
    mutations.onStopReading();
    return {
      ...replyBase,
      title: 'Stopped Reading',
      body: 'Stopped reading the screen aloud.',
      suppressSpeech: true,
    };
  }

  // 1b-2. Document Scanner & Resolution / Refresh Rate commands
  if (
    /^(?:(?:open|launch|start|use)\s+)?(?:the\s+)?(?:doc(?:ument)?\s+)?scanner$|^scan\s+(?:a\s+)?(?:note|notes|class\s+notes|document|page|picture|photo|handout)$|^take\s+a\s+picture\s+of\s+(?:the\s+)?notes$/i.test(
      lower,
    )
  ) {
    mutations.onNavigate('scanner');
    return {
      ...replyBase,
      title: 'Document Scanner Opened',
      body: 'Ready to scan notes into both a saved picture and editable Word (.docx) wording.',
      spokenText: 'Opening the document scanner.',
      links: [{label: 'Open Doc Scanner', module: 'scanner'}],
    };
  }

  const resMatch = lower.match(/^(?:set|switch(?:\s+to)?|use)\s+(480p|720p|1080p)(?:\s+(?:mode|resolution|quality))?$/i);
  if (resMatch) {
    const nextRes = resMatch[1].toLowerCase() as '480p' | '720p' | '1080p';
    mutations.onUpdatePreferences({captureResolution: nextRes});
    return {
      ...replyBase,
      title: `Resolution Set to ${nextRes}`,
      body: `Camera scanner and high-DPI stylus canvas are now configured for ${nextRes}.`,
      spokenText: `Resolution set to ${nextRes}.`,
    };
  }

  const hzMatch = lower.match(/^(?:set|switch(?:\s+to)?|use)\s+(60|90|120|max)\s*(?:hz|hertz|fps)$/i);
  if (hzMatch) {
    const rawVal = hzMatch[1].toLowerCase();
    const nextHz = rawVal === '60' ? 60 : rawVal === '90' ? 90 : 120;
    mutations.onUpdatePreferences({refreshRateTarget: nextHz});
    return {
      ...replyBase,
      title: `Frame Rate Set to ${nextHz === 120 ? 'Max (120+ Hz)' : `${nextHz} Hz`}`,
      body: `Camera capture and high-refresh stylus sampling are now targeting ${nextHz === 120 ? 'maximum native refresh rate (120+ FPS)' : `${nextHz} Hz`}.`,
      spokenText: `Refresh rate set to ${nextHz === 120 ? 'maximum hertz' : `${nextHz} hertz`}.`,
    };
  }

  // 1c. Phone Mode, Tablet Mode & Web Mode Switcher
  if (/^(?:(?:switch\s+to|use|enable|enter|open)\s+)?(phone|mobile|handheld)\s+mode$/i.test(lower)) {
    mutations.onUpdatePreferences({deviceMode: 'phone', autoTunePerformance: false});
    return {
      ...replyBase,
      title: 'Switched to Phone Mode',
      body: 'Activated the handheld Windows Phone Metro layout.',
      spokenText: 'Switched to Phone Mode.',
      suggestions: ['Tablet mode', 'Web mode', 'Go home'],
    };
  }

  if (/^(?:(?:switch\s+to|use|enable|enter|open)\s+)?(tablet|ipad)\s+mode$/i.test(lower)) {
    mutations.onUpdatePreferences({deviceMode: 'tablet', autoTunePerformance: false});
    return {
      ...replyBase,
      title: 'Switched to Tablet Mode',
      body: 'Activated the touch-first Live Tile tablet layout with side rail.',
      spokenText: 'Switched to Tablet Mode.',
      suggestions: ['Web mode', 'Phone mode', 'Go home'],
    };
  }

  if (/^(?:(?:switch\s+to|use|enable|enter|open)\s+)?(web|desktop|computer|pc|chromebook)\s+mode$/i.test(lower)) {
    mutations.onUpdatePreferences({deviceMode: 'web', autoTunePerformance: false});
    return {
      ...replyBase,
      title: 'Switched to Web Mode',
      body: 'Activated the full desktop computer website workspace.',
      spokenText: 'Switched to Web Mode.',
      suggestions: ['Car mode', 'Tablet mode', 'Phone mode'],
    };
  }

  if (
    /^(?:(?:switch\s+to|use|enable|enter|open|launch)\s+)?(?:(car|audi|drive|driving|dash|dashboard|cockpit)\s+(?:mode|display)|car\s+cockpit)$/i.test(
      lower,
    )
  ) {
    mutations.onUpdatePreferences({deviceMode: 'car', autoTunePerformance: false});
    mutations.onGoHome();
    return {
      ...replyBase,
      title: 'Switched to Audi Q5 Car Display Mode',
      body: 'Activated the high-contrast automotive landscape cockpit with driver-side dock, offline GPS, and hands-free Steward controls.',
      spokenText: 'Switched to Car Display Mode.',
      suggestions: ['Open maps', 'What is the weather', 'Make a voice memo'],
    };
  }

  // 1d. Maps, Offline GPS & Weather Voice Commands
  if (
    /^(?:(?:open|launch|show|start)\s+)?(?:the\s+)?(?:maps?|gps|navigation|satnav|directions?)$|^where\s+am\s+i$/i.test(
      lower,
    )
  ) {
    mutations.onNavigate('maps');
    return {
      ...replyBase,
      title: 'Maps & GPS Opened',
      body: 'Ready with online Google Maps routing and 100% offline car GPS telemetry.',
      spokenText: 'Opening Maps and GPS.',
      links: [{label: 'Open Maps & GPS', module: 'maps'}],
    };
  }

  if (
    /^(?:(?:what(?:'s| is)\s+(?:the\s+)?|check\s+(?:the\s+)?|read\s+(?:the\s+)?|open\s+(?:the\s+)?|show\s+(?:me\s+)?(?:the\s+)?)?(?:weather|forecast)(?:\s+(?:today|outside|right now|here))?)$/i.test(
      lower,
    )
  ) {
    mutations.onNavigate('weather');
    const cached = loadCachedWeather();
    if (cached) {
      const spoken = buildSpokenWeatherBriefing(cached);
      return {
        ...replyBase,
        title: `Weather · ${cached.locationLabel}`,
        body: spoken,
        spokenText: spoken,
        links: [{label: 'Open Weather Forecast', module: 'weather'}],
      };
    }
    return {
      ...replyBase,
      title: 'Weather Opened',
      body: 'Opened Weather. Tap Refresh Forecast when connected to cache current conditions and 7-day outlook for offline driving.',
      spokenText: 'Opening Weather.',
      links: [{label: 'Open Weather Forecast', module: 'weather'}],
    };
  }

  // 2. Time, Date & Daily Reflection Read-Aloud
  if (/^(?:what time is it|current time|tell me the time|what'?s the time)$/i.test(lower)) {
    const timeStr = new Date().toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
    return {
      ...replyBase,
      title: `Current Time · ${timeStr}`,
      body: `Local device clock reads ${timeStr}.`,
      spokenText: `It is ${timeStr}.`,
      links: [{label: 'Open World Clock', module: 'toolbox'}],
    };
  }

  if (/^(?:what(?:'s| is) (?:today'?s )?date|what day is (?:it|today))$/i.test(lower)) {
    const dateStr = new Date().toLocaleDateString([], {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    return {
      ...replyBase,
      title: dateStr,
      body: `ISO date: ${today}.`,
      spokenText: `Today is ${dateStr}.`,
      links: [{label: 'Open Calendar', module: 'calendar'}],
    };
  }

  if (/(?:daily reflection|scripture|quote of the day|read reflection|inspire me)/i.test(lower)) {
    const ref = getDailyReflection(new Date());
    return {
      ...replyBase,
      title: `Daily Reflection · ${ref.source}`,
      body: `“${ref.text}”`,
      spokenText: `From ${ref.source}. ${ref.text}`,
      links: [{label: 'Open Today Briefing', module: 'today'}],
    };
  }

  // 3. Record / Make Voice Memo (Direct Action!)
  const voiceMemoMatch = input.match(
    /^(?:make|create|record|start|new|take)\s+(?:a\s+)?(?:voice\s+memo|voice\s+note|audio\s+memo|audio\s+note|recording)(?:\s+(?:called|titled|named|about|for|:)\s+(.+))?$/i,
  );
  if (voiceMemoMatch) {
    const title = voiceMemoMatch[1]?.trim();
    mutations.onStartVoiceMemo(title);
    return {
      ...replyBase,
      title: title ? `Recording Voice Memo: ${title}` : 'Recording Voice Memo Now',
      body: 'Opened Voice Memos and started the offline microphone recorder. Tap Stop & Save when finished.',
      suppressSpeech: true,
      links: [{label: 'View Voice Memos', module: 'voice'}],
    };
  }

  if (/^(?:list|show|all|my)\s+(?:voice\s+memos|voice\s+notes|recordings)$/i.test(lower)) {
    return {
      ...replyBase,
      title: `Voice Memos (${data.voiceMemos.length})`,
      body:
        data.voiceMemos.length === 0
          ? 'You have no voice memos saved yet. Say "make a voice memo" to start recording.'
          : `You have ${data.voiceMemos.length} local voice memos.`,
      spokenText:
        data.voiceMemos.length === 0
          ? 'You have no voice memos saved yet.'
          : `You have ${data.voiceMemos.length} voice memos. The latest is ${data.voiceMemos[0].title}.`,
      links: data.voiceMemos.map((v) => ({
        label: v.title,
        subtitle: `${Math.floor(v.durationSec / 60)}m ${v.durationSec % 60}s`,
        module: 'voice' as const,
        itemId: v.id,
      })),
    };
  }

  const deleteMemoMatch = input.match(/^(?:delete|remove)\s+(?:voice\s+memo|recording)\s+(.+)$/i);
  if (deleteMemoMatch) {
    const q = deleteMemoMatch[1].trim().toLowerCase();
    const found = data.voiceMemos.find((v) => v.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Voice Memo Not Found',
        body: `Could not find a voice memo matching "${deleteMemoMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteMemo(found.id);
    return {
      ...replyBase,
      title: `Deleted Voice Memo: ${found.title}`,
      body: 'Removed from offline storage.',
      spokenText: `Deleted voice memo ${found.title}.`,
    };
  }

  // 4. Focus Timer & Stopwatch Direct Actions
  const timerMatch = input.match(
    /^(?:set|start|run|make|create)\s+(?:a\s+)?(?:(?:(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s))\s+)?(?:focus\s+|pomodoro\s+)?timer(?:\s+(?:for\s+)?(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s))?$/i,
  );
  if (timerMatch && (timerMatch[1] || timerMatch[3])) {
    const qty = parseInt(timerMatch[1] || timerMatch[3], 10);
    const unit = (timerMatch[2] || timerMatch[4] || 'minutes').toLowerCase();
    let seconds = qty * 60;
    let label = `${qty} minute${qty === 1 ? '' : 's'}`;
    if (unit.startsWith('h')) {
      seconds = qty * 3600;
      label = `${qty} hour${qty === 1 ? '' : 's'}`;
    } else if (unit.startsWith('s')) {
      seconds = qty;
      label = `${qty} second${qty === 1 ? '' : 's'}`;
    }
    mutations.onStartTimer(seconds);
    return {
      ...replyBase,
      title: `Timer Started · ${label}`,
      body: `Opened Toolbox and started a ${label} countdown timer.`,
      spokenText: `Starting a ${label} timer now.`,
      links: [{label: 'Open Timer', module: 'toolbox'}],
    };
  }

  if (/^(?:start|run|begin)\s+(?:the\s+)?stopwatch$/i.test(lower)) {
    mutations.onStartStopwatch();
    return {
      ...replyBase,
      title: 'Stopwatch Started',
      body: 'Opened Toolbox and started the precision stopwatch.',
      spokenText: 'Stopwatch started.',
      links: [{label: 'Open Stopwatch', module: 'toolbox'}],
    };
  }

  // 5. Full System Briefing / Status / Today Overview
  if (
    /^(brief( me)?|summary|status|overview|dashboard|what'?s on( today)?|my day|inventory|inspect all)$/i.test(
      lower,
    )
  ) {
    const todayEvents = data.events
      .filter((e) => e.date === today)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const openTasks = data.tasks.filter((t) => !t.completed);
    const highTasks = openTasks.filter((t) => t.priority === 'high');
    const habitsDone = data.habits.filter((h) => h.completedDates.includes(today)).length;
    const spent = data.expenses
      .filter((e) => e.type === 'expense')
      .reduce((acc, e) => acc + e.amount, 0);
    const income = data.expenses
      .filter((e) => e.type === 'income')
      .reduce((acc, e) => acc + e.amount, 0);

    return {
      ...replyBase,
      title: `Daily Briefing · ${today}`,
      body: `All local records indexed (${formatBytes(estimateSnapshotBytes(data))} in offline storage).`,
      spokenText: `Here is your briefing. You have ${todayEvents.length} events today${
        todayEvents[0] ? `, starting with ${todayEvents[0].title} at ${todayEvents[0].startTime}` : ''
      }. You have ${openTasks.length} open tasks, ${habitsDone} of ${data.habits.length} habits completed today, and ${data.files.length} files stored locally.`,
      lines: [
        `Schedule Today: ${todayEvents.length} events${todayEvents[0] ? ` (next: ${todayEvents[0].startTime} ${todayEvents[0].title})` : ''}`,
        `Tasks: ${openTasks.length} open (${highTasks.length} high priority) · Habits: ${habitsDone}/${data.habits.length} done today`,
        `Files & Folders: ${data.files.length} stored files across ${data.folders.length} folders · ${data.notes.length} notes · ${data.sketches.length} sketches · ${data.voiceMemos.length} voice memos`,
        `Directory & Vault: ${data.contacts.length} contacts · Secure Vault ${data.vaultBundle ? 'initialized & AES-256 locked' : 'not yet initialized'}`,
        `Ledger: +${data.preferences.currencySymbol}${income.toFixed(2)} income · -${data.preferences.currencySymbol}${spent.toFixed(2)} expenses · Net ${data.preferences.currencySymbol}${(income - spent).toFixed(2)}`,
      ],
      links: [
        {label: 'Open Today Dashboard', module: 'today'},
        {label: 'Browse File Cabinet', subtitle: `${data.files.length} files · ${data.folders.length} folders`, module: 'files'},
        {label: 'Review Tasks', subtitle: `${openTasks.length} open`, module: 'tasks'},
      ],
      suggestions: ['Make a voice memo', 'List tasks', 'List files', 'Budget summary'],
    };
  }

  // 6. OS Navigation, Theme, Accent Color, Wallpaper, Sound, Preferences
  if (/^(?:go home|start screen|home screen|go to start|open start|go to home)$/i.test(lower)) {
    mutations.onGoHome();
    return {
      ...replyBase,
      title: 'Returned to Start Screen',
      body: 'Navigated back to the Meridian OS Live Tile Start Screen.',
      spokenText: 'Going to the Start screen.',
    };
  }

  if (/^(?:go back|back|previous screen)$/i.test(lower)) {
    mutations.onGoBack();
    return {
      ...replyBase,
      title: 'Navigated Back',
      body: 'Returned to the previous screen.',
      spokenText: 'Going back.',
    };
  }

  if (/^(?:dark mode|switch to dark|enable dark|turn on dark mode|light mode|switch to light|enable light|turn on light mode)$/i.test(lower)) {
    const nextTheme: ThemePreference = lower.includes('dark') ? 'dark' : 'light';
    mutations.onSetTheme(nextTheme);
    return {
      ...replyBase,
      title: `Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} Mode`,
      body: `Updated device appearance locally to ${nextTheme} mode.`,
      spokenText: `Switched to ${nextTheme} mode.`,
      suggestions: ['Brief me', nextTheme === 'dark' ? 'Light mode' : 'Dark mode'],
    };
  }

  const accentMatch = lower.match(
    /(?:accent(?:\s+color)?|theme\s+color|tile\s+color|change\s+color|switch\s+color)\s*(?:to\s+)?(cobalt|blue|teal|cyan|emerald|green|crimson|red|rose|amber|orange|gold|violet|purple)/i,
  );
  if (accentMatch) {
    const word = accentMatch[1].toLowerCase();
    const map: Record<string, AccentColor> = {
      cobalt: 'cobalt', blue: 'cobalt',
      teal: 'teal', cyan: 'teal',
      emerald: 'emerald', green: 'emerald',
      crimson: 'crimson', red: 'crimson', rose: 'crimson',
      amber: 'amber', orange: 'amber', gold: 'amber',
      violet: 'violet', purple: 'violet',
    };
    const nextAccent = map[word] ?? 'cobalt';
    mutations.onUpdatePreferences({accentColor: nextAccent});
    return {
      ...replyBase,
      title: `OS Accent Set to ${nextAccent.charAt(0).toUpperCase() + nextAccent.slice(1)}`,
      body: `Updated the Start Screen and OS accent color to ${nextAccent}.`,
      spokenText: `Changed accent color to ${nextAccent}.`,
    };
  }

  if (/^(?:turn\s+)?wallpaper\s+(on|off)|^(show|hide|enable|disable)\s+wallpaper$/i.test(lower)) {
    const enabled = /(on|show|enable)/i.test(lower);
    mutations.onUpdatePreferences({wallpaperEnabled: enabled});
    return {
      ...replyBase,
      title: `Start Wallpaper ${enabled ? 'Enabled' : 'Hidden'}`,
      body: enabled
        ? 'Architectural Start Screen wallpaper is now visible behind your Live Tiles.'
        : 'Switched to solid Metro Live Tiles without wallpaper.',
      spokenText: enabled ? 'Start wallpaper turned on.' : 'Start wallpaper hidden.',
    };
  }

  if (/^(?:turn\s+)?sounds?\s+(on|off)|^(mute|unmute)\s+sounds?$/i.test(lower)) {
    const enabled = /(on|unmute)/i.test(lower);
    mutations.onUpdatePreferences({soundEnabled: enabled});
    return {
      ...replyBase,
      title: `Tactile OS Sounds ${enabled ? 'Enabled' : 'Muted'}`,
      body: enabled ? 'Tactile clicks and chimes are on.' : 'Tactile clicks and chimes are muted.',
      spokenText: enabled ? 'Tactile sounds enabled.' : 'Tactile sounds muted.',
    };
  }

  if (/^(?:mute\s+voice|stop\s+talking|turn\s+off\s+voice\s+replies|be\s+quiet)$/i.test(lower)) {
    mutations.onUpdatePreferences({voiceRepliesEnabled: false});
    return {
      ...replyBase,
      title: 'Voice Replies Muted',
      body: 'Steward will respond silently in text until you re-enable voice replies.',
      suppressSpeech: true,
    };
  }

  if (/^(?:unmute\s+voice|enable\s+voice\s+replies|turn\s+on\s+voice\s+replies|speak\s+to\s+me)$/i.test(lower)) {
    mutations.onUpdatePreferences({voiceRepliesEnabled: true});
    return {
      ...replyBase,
      title: 'Voice Replies Enabled',
      body: 'Steward will speak confirmations and answers aloud offline.',
      spokenText: 'Voice replies are now on.',
    };
  }

  const focusMatch = input.match(/^(?:set|update|change)\s+(?:my\s+)?daily\s+focus\s+(?:to\s+)?(.+)$/i);
  if (focusMatch) {
    const focus = focusMatch[1].trim();
    mutations.onUpdatePreferences({dailyFocus: focus});
    return {
      ...replyBase,
      title: 'Daily Focus Updated',
      body: `"${focus}"`,
      spokenText: `Updated your daily focus to ${focus}.`,
      links: [{label: 'Open Today Briefing', module: 'today'}],
    };
  }

  const ownerMatch = input.match(/^(?:set|change)\s+(?:my\s+)?(?:owner\s+)?name\s+(?:to\s+)?(.+)$/i);
  if (ownerMatch) {
    const ownerName = ownerMatch[1].trim();
    mutations.onUpdatePreferences({ownerName});
    return {
      ...replyBase,
      title: `Workspace Owner Set to ${ownerName}`,
      body: 'Updated workspace label locally.',
      spokenText: `Updated your workspace name to ${ownerName}.`,
    };
  }

  const budgetSetMatch = input.match(
    /^(?:set|change|update)\s+(?:my\s+)?(?:monthly\s+)?budget\s+(?:to\s+)?\$?(\d+(?:\.\d{1,2})?)$/i,
  );
  if (budgetSetMatch) {
    const monthlyBudget = parseFloat(budgetSetMatch[1]);
    mutations.onUpdatePreferences({monthlyBudget});
    return {
      ...replyBase,
      title: `Monthly Budget Set to ${data.preferences.currencySymbol}${monthlyBudget.toFixed(2)}`,
      body: 'Updated monthly budget target in Expense Ledger.',
      spokenText: `Monthly budget set to ${monthlyBudget} dollars.`,
      links: [{label: 'Open Expense Ledger', module: 'ledger'}],
    };
  }

  // 7. Exports & Local HotSync
  if (/^(export|download|back\s*up|backup)\s*(backup|all|hotsync|pda|database|my data)?$/i.test(lower) && /(backup|back up|hotsync|export all|download all|my data)/i.test(lower)) {
    const payload = {
      ...data,
      exportedAt: now,
      preferences: {...data.preferences, lastBackupAt: now},
    };
    triggerFileDownload(
      `meridian-pda-backup-${today}.meridian.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    mutations.onRecordBackupTime(now);
    return {
      ...replyBase,
      title: 'Local HotSync Backup Exported',
      body: `Downloaded meridian-pda-backup-${today}.meridian.json containing all local files, notes, events, tasks, and contacts.`,
      spokenText: 'Exported your full local backup file.',
      links: [{label: 'Open Sync & Settings', module: 'settings'}],
    };
  }

  if (/^(export|download)\s+(?:my\s+)?(calendar|events|ics)$/i.test(lower)) {
    triggerFileDownload(
      `meridian-calendar-${today}.ics`,
      exportEventsToICS(data.events),
      'text/calendar;charset=utf-8',
    );
    return {
      ...replyBase,
      title: 'Calendar Exported (.ics)',
      body: `Exported ${data.events.length} calendar events to meridian-calendar-${today}.ics.`,
      spokenText: `Exported ${data.events.length} calendar events.`,
    };
  }

  if (/^(export|download)\s+(?:my\s+)?(contacts|vcard|vcf)$/i.test(lower)) {
    triggerFileDownload(
      'meridian-contacts.vcf',
      exportContactsToVCard(data.contacts),
      'text/vcard;charset=utf-8',
    );
    return {
      ...replyBase,
      title: 'Contacts Exported (.vcf)',
      body: `Exported ${data.contacts.length} contacts to meridian-contacts.vcf.`,
      spokenText: `Exported ${data.contacts.length} contacts.`,
    };
  }

  if (/^(export|download)\s+(?:my\s+)?(ledger|expenses|csv|budget)$/i.test(lower)) {
    triggerFileDownload(
      `meridian-ledger-${today}.csv`,
      exportExpensesToCSV(data.expenses),
      'text/csv;charset=utf-8',
    );
    return {
      ...replyBase,
      title: 'Expense Ledger Exported (.csv)',
      body: `Exported ${data.expenses.length} ledger transactions to meridian-ledger-${today}.csv.`,
      spokenText: `Exported ${data.expenses.length} ledger entries.`,
    };
  }

  // 8. Stylus Pad / Sketch Commands
  if (/^(?:make|create|new|start|draw)\s+(?:a\s+)?(?:sketch|drawing|doodle)$/i.test(lower)) {
    mutations.onNavigate('sketch');
    return {
      ...replyBase,
      title: 'Opened Stylus Pad',
      body: 'Your pressure-sensitive offline canvas is ready to draw.',
      spokenText: 'Opening the Stylus Pad so you can draw.',
    };
  }

  if (/^(?:list|show|my)\s+sketches$/i.test(lower)) {
    return {
      ...replyBase,
      title: `Saved Sketches (${data.sketches.length})`,
      body: data.sketches.length ? 'Tap any sketch to open Stylus Pad.' : 'No sketches saved yet.',
      spokenText: `You have ${data.sketches.length} saved sketches.`,
      links: data.sketches.map((s) => ({
        label: s.title,
        subtitle: `${s.paperStyle} pad`,
        module: 'sketch' as const,
        itemId: s.id,
      })),
    };
  }

  // 9. Direct Navigation ("open [module / file / folder / note]")
  const openModMatch = lower.match(/^(?:open|go to|show me|launch|take me to)\s+(?:the\s+|my\s+)?(.+)$/i);
  if (openModMatch) {
    const target = openModMatch[1].trim();
    const moduleAliases: Array<{keys: string[]; mod: NavModule; name: string}> = [
      {keys: ['today', 'today briefing', 'dashboard'], mod: 'today', name: 'Today'},
      {keys: ['maps', 'map', 'gps', 'navigation', 'directions', 'radar'], mod: 'maps', name: 'Maps & GPS'},
      {keys: ['weather', 'forecast', 'temperature', 'rain'], mod: 'weather', name: 'Weather'},
      {keys: ['calendar', 'schedule', 'events', 'agenda'], mod: 'calendar', name: 'Calendar'},
      {keys: ['tasks', 'todos', 'to-do', 'to do', 'habits', 'tasks and habits'], mod: 'tasks', name: 'Tasks & Habits'},
      {keys: ['notes', 'notebooks'], mod: 'notes', name: 'Notes'},
      {keys: ['files', 'folders', 'file cabinet', 'file manager', 'explorer', 'documents', 'reader'], mod: 'files', name: 'Files & Universal Reader'},
      {keys: ['scanner', 'doc scanner', 'document scanner'], mod: 'scanner', name: 'Doc Scanner'},
      {keys: ['sketch', 'stylus', 'stylus pad', 'sketchpad', 'draw', 'pad'], mod: 'sketch', name: 'Stylus Pad'},
      {keys: ['contacts', 'address book', 'people', 'people hub'], mod: 'contacts', name: 'People Hub'},
      {keys: ['voice', 'voice memos', 'recorder', 'audio'], mod: 'voice', name: 'Voice Memos'},
      {keys: ['ledger', 'expenses', 'expense ledger', 'budget', 'finance'], mod: 'ledger', name: 'Expense Ledger'},
      {keys: ['toolbox', 'tools', 'calculator', 'converter', 'timer', 'stopwatch', 'clock'], mod: 'toolbox', name: 'Toolbox'},
      {keys: ['vault', 'passwords', 'safe', 'secure vault'], mod: 'vault', name: 'Secure Vault'},
      {keys: ['settings', 'sync', 'backup', 'hotsync', 'preferences'], mod: 'settings', name: 'Sync & Settings'},
    ];
    const matchedMod = moduleAliases.find((m) => m.keys.includes(target));
    if (matchedMod) {
      mutations.onNavigate(matchedMod.mod);
      return {
        ...replyBase,
        title: `Opened ${matchedMod.name}`,
        body: `Navigated directly to ${matchedMod.name}.`,
        spokenText: `Opening ${matchedMod.name}.`,
      };
    }

    const folderHit = data.folders.find((f) => f.name.toLowerCase().includes(target));
    if (folderHit) {
      mutations.onNavigate('files', {folderId: folderHit.id});
      return {
        ...replyBase,
        title: `Opened Folder: ${folderHit.name}`,
        body: `Path: ${getFolderPath(folderHit.id, data.folders)}`,
        spokenText: `Opening folder ${folderHit.name}.`,
      };
    }
    const fileHit = data.files.find((f) => f.name.toLowerCase().includes(target));
    if (fileHit) {
      mutations.onNavigate('files', {itemId: fileHit.id, folderId: fileHit.folderId});
      return {
        ...replyBase,
        title: `Opened File: ${fileHit.name}`,
        body: `Located in ${getFolderPath(fileHit.folderId, data.folders)} (${formatBytes(fileHit.sizeBytes)}).`,
        spokenText: `Opening file ${fileHit.name}.`,
      };
    }
    const noteHit = data.notes.find((n) => n.title.toLowerCase().includes(target));
    if (noteHit) {
      mutations.onNavigate('notes', {itemId: noteHit.id});
      return {
        ...replyBase,
        title: `Opened Note: ${noteHit.title}`,
        body: `Folder: ${noteHit.folder}`,
        spokenText: `Opening note ${noteHit.title}.`,
      };
    }
  }

  // 10. Files & Folders Full Access Commands
  if (/^(list|show|all|what are my)\s+folders$/i.test(lower)) {
    const links: AssistantActionLink[] = data.folders.map((f) => ({
      label: f.name,
      subtitle: `${getFolderPath(f.id, data.folders)} · ${data.files.filter((fl) => fl.folderId === f.id).length} files`,
      module: 'files',
      folderId: f.id,
    }));
    const noteFolders = Array.from(new Set(data.notes.map((n) => n.folder)));
    return {
      ...replyBase,
      title: `Folders Directory (${data.folders.length} File Folders)`,
      body: `Also tracking ${noteFolders.length} note notebooks (${noteFolders.join(', ')}).`,
      spokenText: `You have ${data.folders.length} folders: ${data.folders.map((f) => f.name).join(', ')}.`,
      links,
      suggestions: ['List files', 'Create folder Projects', 'Open files'],
    };
  }

  if (/^(list|show|all|what are my)\s+files(?:\s+in\s+(.+))?$/i.test(lower)) {
    const match = input.match(/^(?:list|show|all|what are my)\s+files(?:\s+in\s+(.+))?$/i);
    const folderQuery = match?.[1]?.trim().toLowerCase();
    let scopedFiles = data.files;
    let heading = `All Local Files (${data.files.length})`;

    if (folderQuery) {
      const targetFolder = data.folders.find((f) =>
        f.name.toLowerCase().includes(folderQuery),
      );
      if (!targetFolder) {
        return {
          ...replyBase,
          title: 'Folder Not Found',
          body: `No folder matched "${match?.[1]?.trim()}".`,
          spokenText: `I could not find a folder named ${match?.[1]?.trim()}.`,
          suggestions: ['List folders', `Create folder ${match?.[1]?.trim()}`],
        };
      }
      scopedFiles = data.files.filter((f) => f.folderId === targetFolder.id);
      heading = `Files in ${targetFolder.name} (${scopedFiles.length})`;
    }

    return {
      ...replyBase,
      title: heading,
      body:
        scopedFiles.length === 0
          ? 'No files stored here yet.'
          : 'Tap any file below to open it in the Universal Offline Reader.',
      spokenText:
        scopedFiles.length === 0
          ? 'There are no files stored there yet.'
          : `Found ${scopedFiles.length} files, including ${scopedFiles.slice(0, 4).map((f) => f.name).join(', ')}.`,
      links: scopedFiles.map((f) => ({
        label: f.name,
        subtitle: `${getFolderPath(f.folderId, data.folders)} · ${formatBytes(f.sizeBytes)}`,
        module: 'files',
        itemId: f.id,
        folderId: f.folderId,
      })),
      suggestions: ['List folders', 'Create folder Archive', 'Open files'],
    };
  }

  const readFileMatch = input.match(/^read\s+(?:the\s+)?(?:file|document)\s+(.+)$/i);
  if (readFileMatch) {
    const q = readFileMatch[1].trim().toLowerCase();
    const found = data.files.find((f) => f.name.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'File Not Found',
        body: `Could not find a file matching "${readFileMatch[1].trim()}".`,
        spokenText: `I could not find a file named ${readFileMatch[1].trim()}.`,
      };
    }
    const excerpt = (found.textPreview || found.notes || 'No readable text extracted yet.').slice(0, 360);
    return {
      ...replyBase,
      title: `Reading File: ${found.name}`,
      body: excerpt,
      spokenText: `Reading ${found.name}. ${excerpt}`,
      links: [{label: `Open ${found.name}`, module: 'files', itemId: found.id, folderId: found.folderId}],
    };
  }

  const createFolderMatch = input.match(
    /^(?:create|new|make|add)\s+(?:a\s+)?folder\s+(?:called\s+|named\s+)?(.+?)(?:\s+in\s+(.+))?$/i,
  );
  if (createFolderMatch) {
    const folderName = createFolderMatch[1].trim();
    const parentQuery = createFolderMatch[2]?.trim().toLowerCase();
    const parent = parentQuery
      ? data.folders.find((f) => f.name.toLowerCase().includes(parentQuery))
      : null;
    const newFld: FileFolder = {
      id: `fld-${now}`,
      name: folderName,
      parentId: parent?.id ?? null,
      createdAt: now,
    };
    mutations.onSaveFolder(newFld);
    return {
      ...replyBase,
      title: `Created Folder "${folderName}"`,
      body: parent ? `Placed inside ${parent.name}.` : 'Created at root of All Files.',
      spokenText: `Created folder ${folderName}.`,
      links: [{label: `Open ${folderName}`, module: 'files', folderId: newFld.id}],
    };
  }

  const deleteFolderMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?folder\s+(.+)$/i);
  if (deleteFolderMatch) {
    const q = deleteFolderMatch[1].trim().toLowerCase();
    const found = data.folders.find((f) => f.name.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Folder Not Found',
        body: `No folder matched "${deleteFolderMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteFolder(found.id);
    return {
      ...replyBase,
      title: `Deleted Folder "${found.name}"`,
      body: 'Folder removed and its files were preserved in its parent directory.',
      spokenText: `Deleted folder ${found.name}.`,
    };
  }

  const createFileMatch = input.match(
    /^(?:create|new|make|add)\s+(?:a\s+)?(?:file|doc|document)\s+(?:called\s+|named\s+)?([^\s:]+)(?:\s+in\s+([^:]+))?(?:(?::|\s+saying|\s+with)\s+([\s\S]+))?$/i,
  );
  if (createFileMatch) {
    let fileName = createFileMatch[1].trim();
    if (!fileName.includes('.')) fileName = `${fileName}.txt`;
    const folderQuery = createFileMatch[2]?.trim().toLowerCase();
    const bodyText = createFileMatch[3]?.trim() ?? '';
    const targetFolder = folderQuery
      ? data.folders.find((f) => f.name.toLowerCase().includes(folderQuery))
      : null;
    const newFile: StoredFileItem = {
      id: `fil-${now}`,
      name: fileName,
      folderId: targetFolder?.id ?? null,
      mimeType: fileName.endsWith('.md') ? 'text/markdown' : 'text/plain',
      sizeBytes: new Blob([bodyText]).size,
      dataUrl: `data:text/plain;charset=utf-8,${encodeURIComponent(bodyText)}`,
      textPreview: bodyText,
      notes: 'Created via Steward Assistant',
      createdAt: now,
      updatedAt: now,
    };
    mutations.onSaveFile(newFile);
    return {
      ...replyBase,
      title: `Created File "${fileName}"`,
      body: `Saved offline in ${targetFolder ? targetFolder.name : 'All Files'}.`,
      spokenText: `Created file ${fileName}.`,
      links: [
        {
          label: `Open ${fileName}`,
          subtitle: getFolderPath(newFile.folderId, data.folders),
          module: 'files',
          itemId: newFile.id,
          folderId: newFile.folderId,
        },
      ],
    };
  }

  const deleteFileMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?file\s+(.+)$/i);
  if (deleteFileMatch) {
    const q = deleteFileMatch[1].trim().toLowerCase();
    const found = data.files.find((f) => f.name.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'File Not Found',
        body: `Could not find a file matching "${deleteFileMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteFile(found.id);
    return {
      ...replyBase,
      title: `Deleted File "${found.name}"`,
      body: 'Removed from offline storage.',
      spokenText: `Deleted file ${found.name}.`,
    };
  }

  const moveFileMatch = input.match(/^move\s+(?:the\s+)?(?:file\s+)?(.+?)\s+to\s+(.+)$/i);
  if (moveFileMatch) {
    const fileQ = moveFileMatch[1].trim().toLowerCase();
    const destQ = moveFileMatch[2].trim().toLowerCase();
    const file = data.files.find((f) => f.name.toLowerCase().includes(fileQ));
    if (!file) {
      return {
        ...replyBase,
        title: 'File Not Found',
        body: `Could not locate a file matching "${moveFileMatch[1].trim()}".`,
        suggestions: ['List files'],
      };
    }
    const destFolder =
      destQ === 'root' || destQ === 'all files'
        ? null
        : data.folders.find((f) => f.name.toLowerCase().includes(destQ));
    if (destQ !== 'root' && destQ !== 'all files' && !destFolder) {
      return {
        ...replyBase,
        title: 'Destination Folder Not Found',
        body: `Could not find folder "${moveFileMatch[2].trim()}".`,
        suggestions: ['List folders', `Create folder ${moveFileMatch[2].trim()}`],
      };
    }
    mutations.onSaveFile({
      ...file,
      folderId: destFolder?.id ?? null,
      updatedAt: now,
    });
    return {
      ...replyBase,
      title: `Moved "${file.name}"`,
      body: `Relocated to ${destFolder ? destFolder.name : 'All Files (Root)'}.`,
      spokenText: `Moved ${file.name} to ${destFolder ? destFolder.name : 'All Files'}.`,
      links: [
        {
          label: `Open ${file.name}`,
          module: 'files',
          itemId: file.id,
          folderId: destFolder?.id ?? null,
        },
      ],
    };
  }

  // 11. Tasks & Habits (Create, List, Complete, Delete)
  if (/^(?:list|show|what are)\s+(?:my\s+)?(?:open\s+)?tasks$/i.test(lower)) {
    const open = data.tasks.filter((t) => !t.completed);
    return {
      ...replyBase,
      title: `Open Tasks (${open.length})`,
      body: open.length ? 'Here are your current open tasks.' : 'All tasks are completed!',
      spokenText:
        open.length === 0
          ? 'You have no open tasks.'
          : `You have ${open.length} open tasks. Top items: ${open.slice(0, 3).map((t) => t.title).join(', ')}.`,
      lines: open.slice(0, 8).map((t) => `[${t.priority.toUpperCase()}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`),
      links: [{label: 'Open Tasks & Habits', module: 'tasks'}],
    };
  }

  if (/^(?:list|show|what are)\s+(?:my\s+)?habits$/i.test(lower)) {
    const doneCount = data.habits.filter((h) => h.completedDates.includes(today)).length;
    return {
      ...replyBase,
      title: `Daily Habits (${doneCount}/${data.habits.length} Done Today)`,
      body: 'Say "check off habit [name]" to log a habit.',
      spokenText: `You have completed ${doneCount} of ${data.habits.length} habits today.`,
      lines: data.habits.map((h) => `${h.completedDates.includes(today) ? '[DONE]' : '[OPEN]'} ${h.name} (${h.cadence})`),
      links: [{label: 'Open Tasks & Habits', module: 'tasks'}],
    };
  }

  const addTaskMatch = input.match(
    /^(?:(?:add|create|new|make)\s+(?:a\s+)?(?:(high|medium|low)\s+priority\s+)?(?:task|to-?do|reminder)(?:\s+to|\s*:|\s+called|\s+named)?|remind\s+me\s+to|i\s+need\s+to|to-?do)\s+(.+)$/i,
  );
  if (addTaskMatch) {
    const prio = (addTaskMatch[1]?.toLowerCase() as TaskPriority) || 'medium';
    const rawTitle = addTaskMatch[2].trim();
    const dueDate = parseDateWord(rawTitle);
    const cleanedTitle = rawTitle
      .replace(/\b(today|tomorrow|yesterday)\b/gi, '')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/, '')
      .replace(/\s+/g, ' ')
      .trim();
    const task: TaskItem = {
      id: `tsk-${now}`,
      title: cleanedTitle || rawTitle,
      notes: 'Added via Steward Assistant',
      dueDate,
      priority: prio,
      project: 'Personal',
      completed: false,
      subtasks: [],
      createdAt: now,
    };
    mutations.onSaveTask(task);
    return {
      ...replyBase,
      title: `Task Added: ${task.title}`,
      body: `Due ${dueDate} · ${prio.charAt(0).toUpperCase() + prio.slice(1)} priority.`,
      spokenText: `Added task ${task.title}.`,
      links: [{label: 'View in Tasks', module: 'tasks', itemId: task.id}],
    };
  }

  const completeTaskMatch = input.match(
    /^(?:complete|finish|check off|done|mark\s+done)\s+(?:the\s+)?task\s+(.+)$/i,
  );
  if (completeTaskMatch) {
    const q = completeTaskMatch[1].trim().toLowerCase();
    const found = data.tasks.find((t) => !t.completed && t.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'No Matching Open Task',
        body: `Could not find an open task matching "${completeTaskMatch[1].trim()}".`,
        spokenText: `I could not find an open task matching ${completeTaskMatch[1].trim()}.`,
        links: [{label: 'Open Tasks', module: 'tasks'}],
      };
    }
    mutations.onSaveTask({...found, completed: true});
    return {
      ...replyBase,
      title: `Completed Task: ${found.title}`,
      body: 'Marked complete and saved locally.',
      spokenText: `Marked task ${found.title} as complete.`,
      links: [{label: 'Open Tasks', module: 'tasks'}],
    };
  }

  const deleteTaskMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?task\s+(.+)$/i);
  if (deleteTaskMatch) {
    const q = deleteTaskMatch[1].trim().toLowerCase();
    const found = data.tasks.find((t) => t.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Task Not Found',
        body: `No task matched "${deleteTaskMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteTask(found.id);
    return {
      ...replyBase,
      title: `Deleted Task: ${found.title}`,
      body: 'Removed from Tasks.',
      spokenText: `Deleted task ${found.title}.`,
    };
  }

  const addHabitMatch = input.match(/^(?:add|create|new|make)\s+(?:a\s+)?habit(?:\s+to|\s*:|\s+called)?\s+(.+)$/i);
  if (addHabitMatch) {
    const name = addHabitMatch[1].trim();
    const habit: HabitItem = {
      id: `hab-${now}`,
      name,
      cadence: 'Daily',
      completedDates: [],
      createdAt: now,
    };
    mutations.onSaveHabit(habit);
    return {
      ...replyBase,
      title: `Habit Created: ${name}`,
      body: 'Added to your daily habit tracker.',
      spokenText: `Added daily habit ${name}.`,
      links: [{label: 'Open Habits', module: 'tasks'}],
    };
  }

  const habitCheckMatch = input.match(/^(?:check off|complete|log|done)\s+(?:the\s+)?habit\s+(.+)$/i);
  if (habitCheckMatch) {
    const q = habitCheckMatch[1].trim().toLowerCase();
    const found = data.habits.find((h) => h.name.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Habit Not Found',
        body: `No habit matched "${habitCheckMatch[1].trim()}".`,
        lines: data.habits.map((h) => `• ${h.name} (${h.cadence})`),
      };
    }
    mutations.onToggleHabitToday(found.id);
    return {
      ...replyBase,
      title: `Updated Habit: ${found.name}`,
      body: `Toggled today's completion (${today}).`,
      spokenText: `Logged habit ${found.name} for today.`,
      links: [{label: 'Open Habits', module: 'tasks'}],
    };
  }

  const deleteHabitMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?habit\s+(.+)$/i);
  if (deleteHabitMatch) {
    const q = deleteHabitMatch[1].trim().toLowerCase();
    const found = data.habits.find((h) => h.name.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Habit Not Found',
        body: `No habit matched "${deleteHabitMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteHabit(found.id);
    return {
      ...replyBase,
      title: `Deleted Habit: ${found.name}`,
      body: 'Removed from Habits.',
      spokenText: `Deleted habit ${found.name}.`,
    };
  }

  // 12. Calendar Events (View Agenda, Schedule, Delete)
  if (/^(?:what'?s on my (?:calendar|schedule)|list events|show (?:my )?(?:calendar|schedule|events))(?:\s+(today|tomorrow))?$/i.test(lower)) {
    const targetDate = lower.includes('tomorrow') ? offsetDateISO(1) : today;
    const dayLabel = lower.includes('tomorrow') ? 'Tomorrow' : 'Today';
    const dayEvents = data.events
      .filter((e) => e.date === targetDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return {
      ...replyBase,
      title: `${dayLabel}'s Schedule (${dayEvents.length})`,
      body: dayEvents.length
        ? `Appointments for ${targetDate}:`
        : `Your schedule for ${dayLabel.toLowerCase()} is completely clear.`,
      spokenText:
        dayEvents.length === 0
          ? `You have no events scheduled for ${dayLabel.toLowerCase()}.`
          : `You have ${dayEvents.length} events ${dayLabel.toLowerCase()}: ${dayEvents
              .map((e) => `${e.title} at ${e.startTime}`)
              .join(', ')}.`,
      lines: dayEvents.map((e) => `${e.startTime}–${e.endTime} · ${e.title}${e.location ? ` (${e.location})` : ''}`),
      links: [{label: 'Open Calendar', module: 'calendar'}],
    };
  }

  const eventMatch = input.match(
    /^(?:schedule|book|(?:add|create|make|new)\s+(?:an?\s+)?(?:event|appointment|meeting))\s+(.+)$/i,
  );
  if (eventMatch) {
    const raw = eventMatch[1].trim();
    const date = parseDateWord(raw);
    const {start, end} = parseTimeWord(raw);
    const cleanedTitle = raw
      .replace(/\b(today|tomorrow|yesterday)\b/gi, '')
      .replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)?\b/gi, '')
      .replace(/\b\d{4}-\d{2}-\d{2}\b/, '')
      .replace(/\s+/g, ' ')
      .trim();
    const ev: CalendarEvent = {
      id: `evt-${now}`,
      title: cleanedTitle || raw,
      date,
      startTime: start,
      endTime: end,
      location: '',
      category: 'Personal',
      notes: 'Scheduled via Steward Assistant',
      createdAt: now,
    };
    mutations.onSaveEvent(ev);
    return {
      ...replyBase,
      title: `Scheduled: ${ev.title}`,
      body: `${ev.date} · ${ev.startTime}–${ev.endTime}`,
      spokenText: `Scheduled ${ev.title} for ${ev.date === today ? 'today' : ev.date} at ${ev.startTime}.`,
      links: [{label: 'Open Calendar', module: 'calendar', itemId: ev.id}],
    };
  }

  const deleteEventMatch = input.match(/^(?:delete|remove|cancel)\s+(?:the\s+)?(?:event|appointment|meeting)\s+(.+)$/i);
  if (deleteEventMatch) {
    const q = deleteEventMatch[1].trim().toLowerCase();
    const found = data.events.find((e) => e.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Event Not Found',
        body: `Could not find a calendar event matching "${deleteEventMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteEvent(found.id);
    return {
      ...replyBase,
      title: `Removed Event: ${found.title}`,
      body: 'Deleted from your offline calendar.',
      spokenText: `Canceled ${found.title}.`,
    };
  }

  // 13. Notes (Create, List, Read Aloud, Pin, Delete)
  if (/^(?:list|show|what are)\s+(?:my\s+)?notes$/i.test(lower)) {
    return {
      ...replyBase,
      title: `Notes (${data.notes.length})`,
      body: data.notes.length ? 'Tap any note to open it.' : 'No notes yet.',
      spokenText:
        data.notes.length === 0
          ? 'You have no notes yet.'
          : `You have ${data.notes.length} notes. Recent titles: ${data.notes.slice(0, 4).map((n) => n.title).join(', ')}.`,
      links: data.notes.slice(0, 10).map((n) => ({
        label: n.title || 'Untitled Note',
        subtitle: n.folder,
        module: 'notes' as const,
        itemId: n.id,
      })),
    };
  }

  const readNoteMatch = input.match(/^read\s+(?:my\s+|the\s+)?note\s+(.+)$/i);
  if (readNoteMatch) {
    const q = readNoteMatch[1].trim().toLowerCase();
    const found = data.notes.find((n) => n.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Note Not Found',
        body: `No note matched "${readNoteMatch[1].trim()}".`,
        spokenText: `I could not find a note called ${readNoteMatch[1].trim()}.`,
      };
    }
    const cleanBody = found.content.replace(/[#*_`>-]/g, ' ').replace(/\s+/g, ' ').trim();
    return {
      ...replyBase,
      title: `Note: ${found.title}`,
      body: cleanBody.slice(0, 450) || '(Empty note)',
      spokenText: `Reading note ${found.title}. ${cleanBody.slice(0, 400)}`,
      links: [{label: `Open ${found.title}`, module: 'notes', itemId: found.id}],
    };
  }

  const pinNoteMatch = input.match(/^(pin|unpin)\s+(?:the\s+)?note\s+(.+)$/i);
  if (pinNoteMatch) {
    const pin = pinNoteMatch[1].toLowerCase() === 'pin';
    const q = pinNoteMatch[2].trim().toLowerCase();
    const found = data.notes.find((n) => n.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Note Not Found',
        body: `No note matched "${pinNoteMatch[2].trim()}".`,
      };
    }
    mutations.onSaveNote({...found, pinned: pin, updatedAt: now});
    return {
      ...replyBase,
      title: `${pin ? 'Pinned' : 'Unpinned'} Note: ${found.title}`,
      body: 'Updated note locally.',
      spokenText: `${pin ? 'Pinned' : 'Unpinned'} note ${found.title}.`,
      links: [{label: `Open ${found.title}`, module: 'notes', itemId: found.id}],
    };
  }

  const deleteNoteMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?note\s+(.+)$/i);
  if (deleteNoteMatch) {
    const q = deleteNoteMatch[1].trim().toLowerCase();
    const found = data.notes.find((n) => n.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Note Not Found',
        body: `No note matched "${deleteNoteMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteNote(found.id);
    return {
      ...replyBase,
      title: `Deleted Note: ${found.title}`,
      body: 'Removed from Notes.',
      spokenText: `Deleted note ${found.title}.`,
    };
  }

  const noteMatch = input.match(
    /^(?:create|add|new|write|make|take)\s+(?:a\s+)?note(?:\s+in\s+([^:]+))?(?:\s+called|\s+titled|\s+about|\s*:|\s+)(.+)$/i,
  );
  if (noteMatch) {
    const folder = noteMatch[1]?.trim() || 'Personal';
    const rawRest = noteMatch[2].trim();
    const sayingMatch = rawRest.match(/^(.+?)\s+(?:saying|that says|with body)\s+([\s\S]+)$/i);
    let title: string;
    let content: string;
    if (sayingMatch) {
      title = sayingMatch[1].trim();
      content = sayingMatch[2].trim();
    } else {
      const colonIdx = rawRest.indexOf(':');
      title = colonIdx > 0 ? rawRest.slice(0, colonIdx).trim() : rawRest.slice(0, 60);
      content = colonIdx > 0 ? rawRest.slice(colonIdx + 1).trim() : rawRest;
    }
    const note: NoteItem = {
      id: `note-${now}`,
      title,
      content,
      folder,
      tags: ['steward'],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    mutations.onSaveNote(note);
    return {
      ...replyBase,
      title: `Saved Note: ${note.title}`,
      body: `Stored in folder "${folder}".`,
      spokenText: `Saved note ${note.title}.`,
      links: [{label: 'Open Note', module: 'notes', itemId: note.id}],
    };
  }

  // 14. Contacts / People Hub (Add, Lookup Phone/Email, List, Delete)
  if (/^(?:list|show|all)\s+(?:my\s+)?(?:contacts|people)$/i.test(lower)) {
    return {
      ...replyBase,
      title: `People Hub (${data.contacts.length} Contacts)`,
      body: 'Tap any contact to view full details.',
      spokenText: `You have ${data.contacts.length} contacts saved offline.`,
      links: data.contacts.slice(0, 10).map((c) => ({
        label: `${c.firstName} ${c.lastName}`.trim(),
        subtitle: [c.company || c.role, c.phone || c.email].filter(Boolean).join(' · '),
        module: 'contacts' as const,
        itemId: c.id,
      })),
    };
  }

  const lookupContactMatch = input.match(
    /^(?:what(?:'s| is)\s+(.+?)'?s?\s+(?:phone(?:\s+number)?|number|email)|(?:phone(?:\s+number)?|email)\s+(?:for|of)\s+(.+))$/i,
  );
  if (lookupContactMatch) {
    const q = (lookupContactMatch[1] || lookupContactMatch[2] || '').trim().toLowerCase();
    const found = data.contacts.find((c) =>
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(q),
    );
    if (!found) {
      return {
        ...replyBase,
        title: 'Contact Not Found',
        body: `No contact matched "${q}".`,
        spokenText: `I could not find a contact named ${q}.`,
      };
    }
    const fullName = `${found.firstName} ${found.lastName}`.trim();
    const info = [found.phone && `Phone: ${found.phone}`, found.email && `Email: ${found.email}`]
      .filter(Boolean)
      .join(' · ');
    return {
      ...replyBase,
      title: fullName,
      body: info || 'No phone or email stored for this contact.',
      spokenText: found.phone
        ? `${fullName}'s phone number is ${found.phone}.`
        : found.email
          ? `${fullName}'s email is ${found.email}.`
          : `${fullName} has no phone or email saved.`,
      links: [{label: `Open ${fullName}`, module: 'contacts', itemId: found.id}],
    };
  }

  const contactMatch = input.match(/^(?:add|create|new|make)\s+(?:a\s+)?contact\s+(.+)$/i);
  if (contactMatch) {
    const raw = contactMatch[1].trim();
    const emailMatch = raw.match(/\S+@\S+\.\S+/);
    const phoneMatch = raw.match(/(?:\+?\d[\d\s\-()]{6,}\d)/);
    const namePart = raw
      .replace(emailMatch?.[0] ?? '', '')
      .replace(phoneMatch?.[0] ?? '', '')
      .replace(/\s+/g, ' ')
      .trim();
    const pieces = namePart.split(' ');
    const contact: ContactItem = {
      id: `cnt-${now}`,
      firstName: pieces[0] || 'Contact',
      lastName: pieces.slice(1).join(' '),
      company: '',
      role: '',
      phone: phoneMatch?.[0]?.trim() ?? '',
      email: emailMatch?.[0]?.trim() ?? '',
      address: '',
      birthday: '',
      group: 'Friends',
      favorite: false,
      notes: 'Added via Steward Assistant',
      createdAt: now,
    };
    mutations.onSaveContact(contact);
    const fullName = `${contact.firstName} ${contact.lastName}`.trim();
    return {
      ...replyBase,
      title: `Added Contact: ${fullName}`,
      body: [contact.phone, contact.email].filter(Boolean).join(' · ') || 'Saved to People Hub.',
      spokenText: `Added ${fullName} to your contacts.`,
      links: [{label: 'Open People Hub', module: 'contacts', itemId: contact.id}],
    };
  }

  const deleteContactMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?contact\s+(.+)$/i);
  if (deleteContactMatch) {
    const q = deleteContactMatch[1].trim().toLowerCase();
    const found = data.contacts.find((c) =>
      `${c.firstName} ${c.lastName}`.toLowerCase().includes(q),
    );
    if (!found) {
      return {
        ...replyBase,
        title: 'Contact Not Found',
        body: `No contact matched "${deleteContactMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteContact(found.id);
    const fullName = `${found.firstName} ${found.lastName}`.trim();
    return {
      ...replyBase,
      title: `Deleted Contact: ${fullName}`,
      body: 'Removed from People Hub.',
      spokenText: `Deleted contact ${fullName}.`,
    };
  }

  // 15. Log Expense / Income & Budget Summary
  const ledgerMatch =
    input.match(
      /^(?:log|add|record|make)\s+(?:an?\s+)?(expense|income)\s+(?:of\s+)?\$?(\d+(?:\.\d{1,2})?)\s*(?:dollars?\s*)?(?:on\s+|for\s+)?(.*)$/i,
    ) ||
    input.match(
      /^(?:i\s+)?(spent|paid|earned|received)\s+\$?(\d+(?:\.\d{1,2})?)\s*(?:dollars?\s*)?(?:on\s+|for\s+|from\s+)?(.*)$/i,
    );
  if (ledgerMatch) {
    const verb = ledgerMatch[1].toLowerCase();
    const type: 'expense' | 'income' =
      verb === 'income' || verb === 'earned' || verb === 'received' ? 'income' : 'expense';
    const amount = parseFloat(ledgerMatch[2]);
    const desc = ledgerMatch[3].trim() || (type === 'expense' ? 'General Expense' : 'Income');
    const item: ExpenseItem = {
      id: `exp-${now}`,
      title: desc.charAt(0).toUpperCase() + desc.slice(1),
      amount,
      type,
      category: type === 'expense' ? 'Other' : 'Salary',
      date: today,
      method: 'Card',
      note: 'Logged via Steward Assistant',
      createdAt: now,
    };
    mutations.onSaveExpense(item);
    return {
      ...replyBase,
      title: `${type === 'expense' ? 'Expense' : 'Income'} Logged`,
      body: `${item.title} · ${type === 'income' ? '+' : '-'}${data.preferences.currencySymbol}${amount.toFixed(2)} on ${today}.`,
      spokenText: `Logged ${type} of ${amount.toFixed(2)} dollars for ${item.title}.`,
      links: [{label: 'Open Expense Ledger', module: 'ledger'}],
    };
  }

  const deleteExpenseMatch = input.match(/^(?:delete|remove)\s+(?:the\s+)?(?:expense|income|transaction)\s+(.+)$/i);
  if (deleteExpenseMatch) {
    const q = deleteExpenseMatch[1].trim().toLowerCase();
    const found = data.expenses.find((e) => e.title.toLowerCase().includes(q));
    if (!found) {
      return {
        ...replyBase,
        title: 'Ledger Entry Not Found',
        body: `No transaction matched "${deleteExpenseMatch[1].trim()}".`,
      };
    }
    mutations.onDeleteExpense(found.id);
    return {
      ...replyBase,
      title: `Deleted Ledger Entry: ${found.title}`,
      body: 'Removed from Expense Ledger.',
      spokenText: `Deleted ${found.title} from your ledger.`,
    };
  }

  if (/(budget summary|how much.*spent|ledger summary|finance summary|my balance|check.*budget)/i.test(lower)) {
    const spent = data.expenses
      .filter((e) => e.type === 'expense')
      .reduce((acc, e) => acc + e.amount, 0);
    const income = data.expenses
      .filter((e) => e.type === 'income')
      .reduce((acc, e) => acc + e.amount, 0);
    const remaining = data.preferences.monthlyBudget - spent;
    return {
      ...replyBase,
      title: 'Offline Financial Summary',
      body: `Calculated directly from ${data.expenses.length} local ledger entries.`,
      spokenText: `You have spent ${spent.toFixed(2)} dollars out of your ${data.preferences.monthlyBudget} dollar budget, leaving ${Math.max(0, remaining).toFixed(2)} dollars remaining. Your net balance is ${(income - spent).toFixed(2)} dollars.`,
      lines: [
        `Total Income: +${data.preferences.currencySymbol}${income.toFixed(2)}`,
        `Total Spent: -${data.preferences.currencySymbol}${spent.toFixed(2)}`,
        `Net Balance: ${data.preferences.currencySymbol}${(income - spent).toFixed(2)}`,
        `Monthly Budget (${data.preferences.currencySymbol}${data.preferences.monthlyBudget.toFixed(2)}): ${remaining >= 0 ? `${data.preferences.currencySymbol}${remaining.toFixed(2)} remaining` : `${data.preferences.currencySymbol}${Math.abs(remaining).toFixed(2)} over budget`}`,
      ],
      links: [{label: 'Open Expense Ledger', module: 'ledger'}],
    };
  }

  // 16. Instant Offline Math & Unit Conversion (supports spoken words!)
  const calcMatch = input.match(/^(?:calc|calculate|compute|math|what(?:'s| is)|=)\s+(.+)$/i);
  if (calcMatch && /(?:\d.*(?:\+|-|\*|\/|\^|plus|minus|times|divided|multiplied|over|squared))/i.test(calcMatch[1])) {
    const val = safeSimpleCalc(calcMatch[1]);
    if (val !== null) {
      const formatted = Number(val.toPrecision(12));
      return {
        ...replyBase,
        title: `Result: ${formatted}`,
        body: `${calcMatch[1].trim()} = ${formatted}`,
        spokenText: `The answer is ${formatted}.`,
        links: [{label: 'Open Scientific Calculator', module: 'toolbox'}],
      };
    }
  }

  const convertMatch = input.match(
    /^convert\s+(-?\d+(?:\.\d+)?)\s*([a-z]+)\s+(?:to|into|in)\s+([a-z]+)$/i,
  );
  if (convertMatch) {
    const n = parseFloat(convertMatch[1]);
    const from = convertMatch[2].toLowerCase();
    const to = convertMatch[3].toLowerCase();
    let res: number | null = null;
    if ((from === 'f' || from === 'fahrenheit') && (to === 'c' || to === 'celsius')) {
      res = ((n - 32) * 5) / 9;
    } else if ((from === 'c' || from === 'celsius') && (to === 'f' || to === 'fahrenheit')) {
      res = (n * 9) / 5 + 32;
    } else {
      const lengthMap: Record<string, number> = {
        m: 1, meter: 1, meters: 1, km: 1000, kilometer: 1000, kilometers: 1000,
        cm: 0.01, centimeter: 0.01, centimeters: 0.01,
        in: 0.0254, inch: 0.0254, inches: 0.0254,
        ft: 0.3048, foot: 0.3048, feet: 0.3048,
        yd: 0.9144, yard: 0.9144, yards: 0.9144,
        mi: 1609.344, mile: 1609.344, miles: 1609.344,
      };
      const weightMap: Record<string, number> = {
        kg: 1, kilogram: 1, kilograms: 1, g: 0.001, gram: 0.001, grams: 0.001,
        lb: 0.45359237, lbs: 0.45359237, pound: 0.45359237, pounds: 0.45359237,
        oz: 0.0283495231, ounce: 0.0283495231, ounces: 0.0283495231,
      };
      const volMap: Record<string, number> = {
        l: 1, liter: 1, liters: 1, ml: 0.001, gal: 3.785411784, gallon: 3.785411784, gallons: 3.785411784,
        cup: 0.2365882365, cups: 0.2365882365,
      };
      if (lengthMap[from] && lengthMap[to]) res = (n * lengthMap[from]) / lengthMap[to];
      else if (weightMap[from] && weightMap[to]) res = (n * weightMap[from]) / weightMap[to];
      else if (volMap[from] && volMap[to]) res = (n * volMap[from]) / volMap[to];
    }
    if (res !== null) {
      const formatted = Number(res.toPrecision(6));
      return {
        ...replyBase,
        title: `${n} ${from} = ${formatted} ${to}`,
        body: 'Converted offline using exact SI factors.',
        spokenText: `${n} ${from} equals ${formatted} ${to}.`,
        links: [{label: 'Open Unit Converter', module: 'toolbox'}],
      };
    }
  }

  // 17. Universal Search across ALL Files, Folders, Notes, Contacts, Tasks, Events, Ledger, Sketches, Voice
  const searchMatch = input.match(/^(?:find|search|locate|where is|lookup|look up)\s+(.+)$/i);
  const query = searchMatch ? searchMatch[1].trim() : input;
  const matches = buildUniversalSearch(query, data);

  if (matches.length > 0) {
    return {
      ...replyBase,
      title: `Found ${matches.length} Local ${matches.length === 1 ? 'Match' : 'Matches'} for "${query}"`,
      body: 'Searched across all files, folders, notes, contacts, events, tasks, sketches, voice memos, and ledger entries.',
      spokenText: `I found ${matches.length} local ${matches.length === 1 ? 'match' : 'matches'} for ${query}, including ${matches[0].label}.`,
      links: matches.slice(0, 14),
      suggestions: ['Brief me', 'List files', 'Make a voice memo', 'Help'],
    };
  }

  // Fallback: Clean deterministic guidance
  return {
    ...replyBase,
    title: `No Local Records Matched "${input}"`,
    body: 'I run strictly on deterministic offline commands and local indexing (no AI). Try speaking or typing a direct command:',
    spokenText: `I did not find anything matching ${input}. Try saying make a task, make a voice memo, make a note, or help.`,
    suggestions: [
      'Make a voice memo',
      'Add task Review checklist tomorrow',
      'Set a 5 minute timer',
      'Brief me',
      'Help',
    ],
  };
}
