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

export function createSeedSnapshot(): PDADataSnapshot {
  const now = Date.now();
  const today = formatDateISO(new Date());
  const tomorrow = offsetDateISO(1);
  const inTwoDays = offsetDateISO(2);
  const yesterday = offsetDateISO(-1);
  const twoDaysAgo = offsetDateISO(-2);

  const events: CalendarEvent[] = [
    {
      id: 'evt-1',
      title: 'Morning Review & Daily Planning',
      date: today,
      startTime: '08:30',
      endTime: '09:00',
      location: 'Desk',
      category: 'Personal',
      notes: 'Review priority tasks, calendar blocks, and monthly budget.',
      createdAt: now - 86400000,
    },
    {
      id: 'evt-2',
      title: 'Project Architecture Review',
      date: today,
      startTime: '11:00',
      endTime: '12:00',
      location: 'Conference Room B',
      category: 'Work',
      notes: 'Walk through offline sync milestones and export checklists.',
      createdAt: now - 72000000,
    },
    {
      id: 'evt-3',
      title: 'Family Dinner',
      date: today,
      startTime: '18:30',
      endTime: '20:00',
      location: 'Home',
      category: 'Family',
      notes: 'Pick up fresh sourdough bread on the way home.',
      createdAt: now - 36000000,
    },
    {
      id: 'evt-4',
      title: 'Annual Health Checkup',
      date: tomorrow,
      startTime: '09:30',
      endTime: '10:30',
      location: 'Westside Clinic',
      category: 'Health',
      notes: 'Bring insurance card and updated medication list.',
      createdAt: now - 24000000,
    },
    {
      id: 'evt-5',
      title: 'Local Backup & Monthly Ledger Audit',
      date: inTwoDays,
      startTime: '16:00',
      endTime: '16:45',
      location: 'Personal Office',
      category: 'Milestone',
      notes: 'Export .meridian.json backup to external USB drive.',
      createdAt: now - 12000000,
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: 'tsk-1',
      title: 'Set up Master Passphrase in Secure Vault',
      notes: 'Lock down PINs, recovery codes, and Wi-Fi credentials with AES-256.',
      dueDate: today,
      priority: 'high',
      project: 'Security',
      completed: false,
      subtasks: [
        {id: 'st-1', title: 'Choose a memorable passphrase', completed: false},
        {id: 'st-2', title: 'Store router admin & backup codes', completed: false},
      ],
      createdAt: now - 50000000,
    },
    {
      id: 'tsk-2',
      title: 'Export first local HotSync backup file',
      notes: 'Save a copy of your offline database from Sync & Settings.',
      dueDate: today,
      priority: 'medium',
      project: 'Personal',
      completed: false,
      subtasks: [],
      createdAt: now - 40000000,
    },
    {
      id: 'tsk-3',
      title: 'Import phone contacts via vCard (.vcf)',
      notes: 'Keep emergency numbers and family contacts accessible completely offline.',
      dueDate: tomorrow,
      priority: 'medium',
      project: 'Personal',
      completed: false,
      subtasks: [],
      createdAt: now - 30000000,
    },
    {
      id: 'tsk-4',
      title: 'Organize Q4 receipts in Expense Ledger',
      notes: 'Log groceries, fuel, and utility bills for monthly tracking.',
      dueDate: inTwoDays,
      priority: 'low',
      project: 'Finance',
      completed: false,
      subtasks: [],
      createdAt: now - 20000000,
    },
    {
      id: 'tsk-5',
      title: 'Install Meridian PDA to Home Screen',
      notes: 'Runs standalone with full offline caching even in Airplane Mode.',
      dueDate: today,
      priority: 'low',
      project: 'Personal',
      completed: true,
      subtasks: [],
      createdAt: now - 10000000,
    },
  ];

  const habits: HabitItem[] = [
    {
      id: 'hab-1',
      name: 'Morning Prayer & Reading',
      cadence: 'Daily · 15 min',
      completedDates: [twoDaysAgo, yesterday, today],
      createdAt: now - 90000000,
    },
    {
      id: 'hab-2',
      name: 'Walk or Strength Training',
      cadence: 'Daily · 30 min',
      completedDates: [twoDaysAgo, yesterday],
      createdAt: now - 80000000,
    },
    {
      id: 'hab-3',
      name: 'Hydration (8 Glasses)',
      cadence: 'Daily',
      completedDates: [yesterday, today],
      createdAt: now - 70000000,
    },
    {
      id: 'hab-4',
      name: 'Evening Gratitude Journal',
      cadence: 'Nightly',
      completedDates: [twoDaysAgo, yesterday],
      createdAt: now - 60000000,
    },
  ];

  const notes: NoteItem[] = [
    {
      id: 'note-1',
      title: 'Welcome to Meridian PDA (2026 Offline Edition)',
      content: `# Welcome to Meridian PDA

Meridian is designed as a **100% offline Personal Digital Assistant**—built in the spirit of classic handheld organizers like the Pocket PC, PalmPilot, and Psion, re-engineered for 2026.

## Core Principles
- **Zero Cloud Dependency:** Every note, contact, event, sketch, voice memo, and expense stays locally on your device inside IndexedDB.
- **Encrypted Vault:** Protect sensitive credentials with client-side **AES-256-GCM** encryption via the Web Crypto API.
- **Portable Local HotSync:** Export your entire PDA to a single \`.meridian.json\` archive anytime, or export standard \`.ics\`, \`.vcf\`, \`.md\`, and \`.csv\` files.

## Quick Keyboard Shortcuts
- Press \`Ctrl + K\` (or \`⌘ + K\`) anywhere to open **Instant Offline Spotlight Search**.
- Tap **Install App** in Sync & Settings to run Meridian standalone even with Wi-Fi and cellular turned off.`,
      folder: 'Reference',
      tags: ['guide', 'offline'],
      pinned: true,
      updatedAt: now - 600000,
      createdAt: now - 100000000,
    },
    {
      id: 'note-2',
      title: 'Emergency & Travel Checklist',
      content: `# Offline Travel & Readiness List

- [x] Passport & government ID photocopies stored safely
- [x] Emergency contacts saved in Address Book
- [ ] Offline maps & itinerary details noted
- [ ] Backup battery pack & USB-C cable
- [ ] Cash reserve & medical prescriptions`,
      folder: 'Personal',
      tags: ['checklist', 'travel'],
      pinned: false,
      updatedAt: now - 45000000,
      createdAt: now - 90000000,
    },
    {
      id: 'note-3',
      title: 'Reading & Study Notes',
      content: `# Notes on Wisdom & Discipline

> "Stewardship is ordering what has been entrusted to us—time, craft, finances, and relationships—with patience and fidelity."

### Key Takeaways
1. Focus on **three essential outcomes** each morning before opening distractions.
2. Keep a dedicated space for handwritten diagrams in the **Stylus Sketchpad**.
3. Review the Expense Ledger weekly so small leaks never become large burdens.`,
      folder: 'Journal',
      tags: ['reflection', 'study'],
      pinned: false,
      updatedAt: now - 85000000,
      createdAt: now - 95000000,
    },
  ];

  const contacts: ContactItem[] = [
    {
      id: 'cnt-1',
      firstName: 'David',
      lastName: 'Morales',
      company: 'Cornerstone Mechanical',
      role: 'Lead Engineer',
      phone: '(555) 234-8810',
      email: 'david.morales@example.com',
      address: '412 Oakridge Ave, Suite 200',
      birthday: '1988-05-14',
      group: 'Work',
      favorite: true,
      notes: 'Reliable collaborator on hardware enclosures and field testing.',
      createdAt: now - 70000000,
    },
    {
      id: 'cnt-2',
      firstName: 'Hannah',
      lastName: 'Chen',
      company: 'Westside Family Medicine',
      role: 'Primary Care Physician',
      phone: '(555) 890-4412',
      email: 'office@westsideclinic.example.com',
      address: '1080 Cedar Blvd, Building C',
      birthday: '',
      group: 'Services',
      favorite: true,
      notes: 'Clinic hours Mon–Fri 8:00 AM – 5:00 PM. Lab results desk ext. 4.',
      createdAt: now - 60000000,
    },
    {
      id: 'cnt-3',
      firstName: 'Samuel',
      lastName: 'Reyes',
      company: 'Grace Community Fellowship',
      role: 'Small Group Coordinator',
      phone: '(555) 619-2034',
      email: 'sam.reyes@example.com',
      address: '78 Maple Terrace',
      birthday: '1991-11-02',
      group: 'Friends',
      favorite: false,
      notes: 'Wednesday evening study group host.',
      createdAt: now - 50000000,
    },
    {
      id: 'cnt-4',
      firstName: 'Elena',
      lastName: 'Rivas',
      company: '',
      role: 'Family',
      phone: '(555) 402-7761',
      email: 'elena.rivas@example.com',
      address: '215 Willow Creek Rd',
      birthday: '1985-08-22',
      group: 'Family',
      favorite: true,
      notes: 'Emergency contact #1.',
      createdAt: now - 40000000,
    },
  ];

  const expenses: ExpenseItem[] = [
    {
      id: 'exp-1',
      title: 'Monthly Salary Deposit',
      amount: 4200,
      type: 'income',
      category: 'Salary',
      date: offsetDateISO(-5),
      method: 'Direct Deposit',
      note: 'Primary monthly income',
      createdAt: now - 432000000,
    },
    {
      id: 'exp-2',
      title: 'Fresh Market Groceries',
      amount: 142.8,
      type: 'expense',
      category: 'Groceries',
      date: yesterday,
      method: 'Debit Card',
      note: 'Weekly produce, bread, and pantry staples',
      createdAt: now - 86400000,
    },
    {
      id: 'exp-3',
      title: 'Electric & Water Utility',
      amount: 168.5,
      type: 'expense',
      category: 'Utilities',
      date: offsetDateISO(-3),
      method: 'Bank Transfer',
      note: 'Monthly municipal bill',
      createdAt: now - 259200000,
    },
    {
      id: 'exp-4',
      title: 'Fuel Station Refill',
      amount: 54.25,
      type: 'expense',
      category: 'Transport',
      date: today,
      method: 'Card',
      note: 'Regular unleaded — full tank',
      createdAt: now - 14400000,
    },
    {
      id: 'exp-5',
      title: 'Hardware & Notebook Supplies',
      amount: 38.9,
      type: 'expense',
      category: 'Supplies',
      date: twoDaysAgo,
      method: 'Cash',
      note: 'USB backup drive and field notebooks',
      createdAt: now - 172800000,
    },
  ];

  const folders: FileFolder[] = [
    {id: 'fld-docs', name: 'Documents', parentId: null, createdAt: now - 100000000},
    {id: 'fld-receipts', name: 'Receipts', parentId: null, createdAt: now - 90000000},
    {id: 'fld-personal', name: 'Personal Archive', parentId: null, createdAt: now - 80000000},
    {id: 'fld-guides', name: 'Manuals & Guides', parentId: 'fld-docs', createdAt: now - 70000000},
  ];

  const welcomeText =
    'Meridian PDA Offline File Cabinet\n\nStore documents, receipts, checklists, PDFs, and photos directly inside local IndexedDB storage.\nYour built-in offline Assistant can search, list, create, move, and open any file or folder here without using AI or the internet.';
  const receiptText =
    'Hardware & Notebook Supplies\nDate: ' +
    twoDaysAgo +
    '\nItems:\n- 64GB USB-C Backup Drive: $24.50\n- Pocket Field Notebooks (3-pack): $14.40\nTotal: $38.90 (Cash)';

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
    {
      id: 'fil-2',
      name: 'usb-drive-receipt.txt',
      folderId: 'fld-receipts',
      mimeType: 'text/plain',
      sizeBytes: receiptText.length,
      dataUrl: toTextDataUrl(receiptText),
      textPreview: receiptText,
      notes: 'Receipt matching Ledger entry for supplies.',
      createdAt: now - 172800000,
      updatedAt: now - 172800000,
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
