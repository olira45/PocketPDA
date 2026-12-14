import type {
  CalendarEvent,
  ContactItem,
  EncryptedVaultBundle,
  ExpenseItem,
  FileFolder,
  HabitItem,
  NoteItem,
  PDADataSnapshot,
  SketchItem,
  StoredFileItem,
  TaskItem,
  UserPreferences,
  VoiceMemoItem,
} from '../types/pda';

export function clearKnownCloudDocs(): void {}

export async function ensureCloudWorkspace(_uid: string, _prefs: UserPreferences): Promise<boolean> {
  return false;
}

export async function uploadLocalSnapshotToCloud(_uid: string, _snapshot: PDADataSnapshot): Promise<void> {}

export async function deleteCloudSubdoc(_uid: string, _collection: string, _id: string): Promise<void> {}

export async function syncPreferencesToCloud(_uid: string, _prefs: UserPreferences): Promise<void> {}
export async function syncEventToCloud(_uid: string, _item: CalendarEvent): Promise<void> {}
export async function syncTaskToCloud(_uid: string, _item: TaskItem): Promise<void> {}
export async function syncHabitToCloud(_uid: string, _item: HabitItem): Promise<void> {}
export async function syncNoteToCloud(_uid: string, _item: NoteItem): Promise<void> {}
export async function syncFolderToCloud(_uid: string, _item: FileFolder): Promise<void> {}
export async function syncFileToCloud(_uid: string, _item: StoredFileItem): Promise<void> {}
export async function syncContactToCloud(_uid: string, _item: ContactItem): Promise<void> {}
export async function syncExpenseToCloud(_uid: string, _item: ExpenseItem): Promise<void> {}
export async function syncSketchToCloud(_uid: string, _item: SketchItem): Promise<void> {}
export async function syncVoiceMemoToCloud(_uid: string, _item: VoiceMemoItem): Promise<void> {}
export async function syncVaultToCloud(_uid: string, _bundle: EncryptedVaultBundle): Promise<void> {}

export function subscribeToLiveCloudSync(
  _uid: string,
  _handlers: {
    onPreferences?: (prefs: UserPreferences) => void;
    onWorkspacePrefs?: (prefs: Partial<UserPreferences>) => void;
    onEvents?: (items: CalendarEvent[]) => void;
    onTasks?: (items: TaskItem[]) => void;
    onHabits?: (items: HabitItem[]) => void;
    onNotes?: (items: NoteItem[]) => void;
    onFolders?: (items: FileFolder[]) => void;
    onFiles?: (items: StoredFileItem[]) => void;
    onContacts?: (items: ContactItem[]) => void;
    onExpenses?: (items: ExpenseItem[]) => void;
    onSketches?: (items: SketchItem[]) => void;
    onVoiceMemos?: (items: VoiceMemoItem[]) => void;
    onVault?: (bundle: EncryptedVaultBundle | null) => void;
    onSyncPulse?: () => void;
  },
): () => void {
  return () => {};
}
