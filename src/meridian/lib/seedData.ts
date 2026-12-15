import type {
  CalendarEvent,
  ContactItem,
  ExpenseItem,
  FileFolder,
  HabitItem,
  NoteItem,
  PDADataSnapshot,
  StoredFileItem,
  TaskItem,
  UserPreferences,
} from '../types/pda';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
}

export interface DailyReflection {
  text: string;
  source: string;
}

export const OFFLINE_REFLECTIONS: DailyReflection[] = [
  {
    text: 'Commit to the Lord whatever you do, and he will establish your plans.',
    source: 'Proverbs 16:3',
  },
  {
    text: 'If any of you lacks wisdom, you should ask God, who gives generously to all without finding fault, and it will be given to you.',
    source: 'James 1:5',
  },
  {
    text: 'Be strong and courageous. Do not be afraid; do not be discouraged, for the Lord your God will be with you wherever you go.',
    source: 'Joshua 1:9',
  },
  {
    text: 'And the peace of God, which transcends all understanding, will guard your hearts and your minds in Christ Jesus.',
    source: 'Philippians 4:7',
  },
  {
    text: 'Teach us to number our days, that we may gain a heart of wisdom.',
    source: 'Psalm 90:12',
  },
  {
    text: 'Whatever you do, work at it with all your heart, as working for the Lord, not for human masters.',
    source: 'Colossians 3:23',
  },
  {
    text: 'The plans of the diligent lead to profit as surely as haste leads to poverty.',
    source: 'Proverbs 21:5',
  },
  {
    text: 'Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight.',
    source: 'Proverbs 3:5–6',
  },
  {
    text: 'For God has not given us a spirit of fear, but of power and of love and of a sound mind.',
    source: '2 Timothy 1:7',
  },
  {
    text: 'Good design is as little design as possible: less, but better—because it concentrates on the essential aspects.',
    source: 'Dieter Rams',
  },
];

export function getDailyReflection(date = new Date()): DailyReflection {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000,
  );
  return OFFLINE_REFLECTIONS[dayOfYear % OFFLINE_REFLECTIONS.length];
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  ownerName: 'Personal Workspace',
  theme: 'dark',
  accentColor: 'cobalt',
  soundEnabled: true,
  wallpaperEnabled: true,
  voiceRepliesEnabled: true,
  deviceMode: 'web',
  autoTunePerformance: true,
  captureResolution: '1080p',
  refreshRateTarget: 90,
  monthlyBudget: 2500,
  currencySymbol: '$',
  dailyFocus: 'Steward today with clarity, focus, and purpose.',
  reflectionNote: '',
  lastBackupAt: null,
};

export const STARTER_SEED_PREFIX = 'seed-';

export function isStarterSeedId(id: string): boolean {
  return id.startsWith(STARTER_SEED_PREFIX);
}

export function clearStarterRhythmFromSnapshot(snapshot: PDADataSnapshot): PDADataSnapshot {
  return {
    ...snapshot,
    events: snapshot.events.filter((e) => !isStarterSeedId(e.id)),
    tasks: snapshot.tasks.filter((t) => !isStarterSeedId(t.id)),
    habits: snapshot.habits.filter((h) => !isStarterSeedId(h.id)),
    notes: snapshot.notes.filter((n) => !isStarterSeedId(n.id)),
  };
}

export function createSeedSnapshot(): PDADataSnapshot {
  const now = Date.now();
  const today = formatDateISO(new Date());
  const tomorrow = offsetDateISO(1);

  const events: CalendarEvent[] = [
    {
      id: 'seed-ortho-evt-1',
      title: 'Morning Prayer & Stillness',
      date: today,
      startTime: '07:30',
      endTime: '07:45',
      location: 'Quiet Corner',
      category: 'Personal',
      notes: 'Orthopraxy Starter Rhythm (1-tap clearable).',
      createdAt: now - 3600000,
    },
    {
      id: 'seed-ortho-evt-2',
      title: '15-Min Daily Reading',
      date: today,
      startTime: '12:30',
      endTime: '12:45',
      location: 'Offline Vault',
      category: 'Milestone',
      notes: 'Orthopraxy Starter Rhythm — read 15 minutes from any book.',
      createdAt: now - 2400000,
    },
    {
      id: 'seed-ortho-evt-3',
      title: 'Weekly Study Review',
      date: tomorrow,
      startTime: '09:00',
      endTime: '09:30',
      location: 'Desk',
      category: 'Milestone',
      notes: 'Orthopraxy Starter Rhythm — review notes and flashcards.',
      createdAt: now - 1200000,
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: 'seed-ortho-tsk-1',
      title: 'Morning Prayer & Stillness',
      notes: 'Orthopraxy Starter Rhythm — begin the day unhurried.',
      dueDate: today,
      priority: 'medium',
      project: 'Starter Rhythm',
      completed: false,
      subtasks: [],
      createdAt: now - 3600000,
    },
    {
      id: 'seed-ortho-tsk-2',
      title: '15-Min Daily Reading',
      notes: 'Orthopraxy Starter Rhythm — open any book in your Offline Vault.',
      dueDate: today,
      priority: 'medium',
      project: 'Starter Rhythm',
      completed: false,
      subtasks: [],
      createdAt: now - 2400000,
    },
    {
      id: 'seed-ortho-tsk-3',
      title: 'Weekly Study Review',
      notes: 'Orthopraxy Starter Rhythm — consolidate notes, highlights, and flashcards.',
      dueDate: tomorrow,
      priority: 'low',
      project: 'Starter Rhythm',
      completed: false,
      subtasks: [],
      createdAt: now - 1200000,
    },
  ];

  const habits: HabitItem[] = [
    {
      id: 'seed-ortho-hab-1',
      name: 'Morning Prayer & Stillness',
      cadence: 'Daily · 10 min',
      completedDates: [],
      createdAt: now - 3600000,
    },
    {
      id: 'seed-ortho-hab-2',
      name: '15-Min Daily Reading',
      cadence: 'Daily · 15 min',
      completedDates: [],
      createdAt: now - 2400000,
    },
    {
      id: 'seed-ortho-hab-3',
      name: 'Weekly Study Review',
      cadence: 'Weekly · 30 min',
      completedDates: [],
      createdAt: now - 1200000,
    },
  ];

  const notes: NoteItem[] = [
    {
      id: 'seed-ortho-note-1',
      title: 'Orthopraxy Starter Rhythm',
      content: `# Orthopraxy Starter Rhythm

Your Pocket PDA starts clean and 100% offline:
- **Morning Prayer & Stillness**
- **15-Min Daily Reading**
- **Weekly Study Review**

Contacts and the Expense Ledger start empty so only your real entries live here.`,
      folder: 'Reference',
      tags: ['starter', 'offline'],
      pinned: true,
      updatedAt: now - 600000,
      createdAt: now - 3600000,
    },
  ];

  const contacts: ContactItem[] = [];
  const expenses: ExpenseItem[] = [];

  const folders: FileFolder[] = [
    {id: 'fld-docs', name: 'Documents', parentId: null, createdAt: now - 100000000},
    {id: 'fld-personal', name: 'Personal Archive', parentId: null, createdAt: now - 80000000},
    {id: 'fld-guides', name: 'Manuals & Guides', parentId: 'fld-docs', createdAt: now - 70000000},
  ];

  const welcomeText =
    'Meridian PDA Offline File Cabinet\n\nStore documents, checklists, PDFs, and photos directly inside local IndexedDB storage.\nYour built-in offline Assistant can search, list, create, move, and open any file or folder here completely offline.';

  const toTextDataUrl = (txt: string) =>
    `data:text/plain;charset=utf-8,${encodeURIComponent(txt)}`;

  const files: StoredFileItem[] = [
    {
      id: 'fil-1',
      name: 'offline-file-guide.txt',
      folderId: 'fld-guides',
      mimeType: 'text/plain',
      sizeBytes: welcomeText.length,
      dataUrl: toTextDataUrl(welcomeText),
      textPreview: welcomeText,
      notes: 'Quick orientation for the local file cabinet.',
      createdAt: now - 60000000,
      updatedAt: now - 60000000,
    },
  ];

  return {
    version: 1,
    exportedAt: now,
    events,
    tasks,
    habits,
    notes,
    folders,
    files,
    sketches: [],
    contacts,
    voiceMemos: [],
    expenses,
    vaultBundle: null,
    preferences: {...DEFAULT_PREFERENCES},
  };
}
