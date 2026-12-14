export type NavModule =
  | 'today'
  | 'assistant'
  | 'maps'
  | 'weather'
  | 'calendar'
  | 'tasks'
  | 'notes'
  | 'files'
  | 'scanner'
  | 'sketch'
  | 'contacts'
  | 'voice'
  | 'ledger'
  | 'toolbox'
  | 'vault'
  | 'settings';

export type EventCategory = 'Work' | 'Personal' | 'Family' | 'Health' | 'Milestone';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  location: string;
  category: EventCategory;
  notes: string;
  allDay?: boolean;
  createdAt: number;
}

export type TaskPriority = 'high' | 'medium' | 'low';

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  notes: string;
  dueDate: string; // YYYY-MM-DD or ''
  priority: TaskPriority;
  project: string;
  completed: boolean;
  subtasks: SubTask[];
  createdAt: number;
}

export interface HabitItem {
  id: string;
  name: string;
  cadence: string;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  updatedAt: number;
  createdAt: number;
}

export type PaperStyle = 'blank' | 'lined' | 'dots' | 'grid';

export interface SketchItem {
  id: string;
  title: string;
  dataUrl: string; // PNG data URL
  paperStyle: PaperStyle;
  updatedAt: number;
  createdAt: number;
}

export type ContactGroup = 'Family' | 'Work' | 'Friends' | 'Services';

export interface ContactItem {
  id: string;
  firstName: string;
  lastName: string;
  company: string;
  role: string;
  phone: string;
  email: string;
  address: string;
  birthday: string;
  group: ContactGroup;
  favorite: boolean;
  notes: string;
  createdAt: number;
}

export interface VoiceMemoItem {
  id: string;
  title: string;
  durationSec: number;
  mimeType: string;
  audioDataUrl: string;
  notes: string;
  createdAt: number;
}

export type LedgerType = 'expense' | 'income';

export interface ExpenseItem {
  id: string;
  title: string;
  amount: number;
  type: LedgerType;
  category: string;
  date: string; // YYYY-MM-DD
  method: string;
  note: string;
  createdAt: number;
}

export type VaultCategory = 'Login' | 'PIN & Card' | 'Recovery Key' | 'Wi-Fi' | 'Secure Note';

export interface VaultEntry {
  id: string;
  title: string;
  category: VaultCategory;
  username: string;
  secret: string;
  url: string;
  notes: string;
  updatedAt: number;
}

export interface EncryptedVaultBundle {
  salt: string; // base64
  iv: string; // base64
  ciphertext: string; // base64
  updatedAt: number;
}

export type ThemePreference = 'light' | 'dark' | 'system';

export type AccentColor = 'cobalt' | 'teal' | 'emerald' | 'crimson' | 'amber' | 'violet';

export type DeviceMode = 'phone' | 'tablet' | 'web' | 'car';

export type CaptureResolution = '480p' | '720p' | '1080p';

export type RefreshRateTarget = 60 | 90 | 120;

export interface UserPreferences {
  ownerName: string;
  theme: ThemePreference;
  accentColor: AccentColor;
  soundEnabled: boolean;
  wallpaperEnabled: boolean;
  voiceRepliesEnabled: boolean;
  deviceMode: DeviceMode;
  autoTunePerformance?: boolean;
  captureResolution?: CaptureResolution;
  refreshRateTarget?: RefreshRateTarget;
  monthlyBudget: number;
  currencySymbol: string;
  dailyFocus: string;
  reflectionNote: string;
  lastBackupAt: number | null;
}

export interface FileFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: number;
}

export interface StoredFileItem {
  id: string;
  name: string;
  folderId: string | null;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  textPreview: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface PDADataSnapshot {
  version: number;
  exportedAt: number;
  events: CalendarEvent[];
  tasks: TaskItem[];
  habits: HabitItem[];
  notes: NoteItem[];
  folders: FileFolder[];
  files: StoredFileItem[];
  sketches: SketchItem[];
  contacts: ContactItem[];
  voiceMemos: VoiceMemoItem[];
  expenses: ExpenseItem[];
  vaultBundle: EncryptedVaultBundle | null;
  preferences: UserPreferences;
}
