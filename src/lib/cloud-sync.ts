import { CAPABILITY_RECEIPT_STORAGE_KEY, persistCapabilityReceiptToDb, type WednesdayCapabilityReceipt } from './wednesday-capability-receipt';
import {
  loadExamGoals,
  loadFlashcards,
  saveExamGoals,
  saveFlashcards,
  type ExamGoal,
  type Flashcard,
} from './academic-db';
import {
  loadBibleProgress,
  loadLiturgyPrefs,
  loadPrayerLocation,
  saveBibleProgress,
  saveLiturgyPrefs,
  savePrayerLocation,
  type BibleThreadProgress,
  type LiturgyPrefs,
  type SavedPrayerLocation,
} from './bible-prayer';
import { loadSubjectBookMap, saveSubjectBookMap, type SubjectId } from './learning-hub';
import type { Book } from './library-db';
import { getBooks, saveBook } from './library-db';
import {
  exportDownloadFile,
  loadDisplayPrefs,
  loadPdaStore,
  loadStudyPrefs,
  saveDisplayPrefs,
  savePdaStore,
  saveStudyPrefs,
  syncAllNativeReminders,
  toLocalDateIso,
  type DisplayPrefs,
  type PdaStore,
  type StudyHelperPrefs,
} from './pda-db';
import { loadUsageStore, saveUsageStore, type UsageStore } from './usage-tracker';
import {
  CURRENT_SCHEMA_VERSION,
  migrateSnapshotForward,
} from './storage-migrations';
import {
  loadWednesdayMemory,
  loadWednesdayPrefs,
  saveWednesdayMemory,
  saveWednesdayPrefs,
  type MemoryEntry,
  type WednesdayPrefs,
} from './wednesday-memory';

export interface CloudSyncConfig {
  googleClientId: string;
  googleAccessToken: string;
  onedriveClientId: string;
  onedriveAccessToken: string;
  lastCloudSyncAt?: number;
  lastProvider?: string;
}

export interface FullPocketSnapshot {
  version: 2 | 3;
  schemaVersion?: number;
  exportedAt: string;
  readerPrefs?: string | null;
  books: Array<{
    title: string;
    author: string;
    genre: string;
    tags: string[];
    totalPages: number;
    currentPage: number;
    addedAt: number;
    lastReadAt: number | null;
    notesRaw?: string | null;
  }>;
  pda: PdaStore;
  wednesdayMemory: MemoryEntry[];
  wednesdayPrefs: WednesdayPrefs;
  studyPrefs: StudyHelperPrefs;
  displayPrefs: DisplayPrefs;
  usage?: UsageStore;
  flashcards?: Flashcard[];
  examGoals?: ExamGoal[];
  subjectBookMap?: Record<string, SubjectId>;
  bibleProgress?: BibleThreadProgress;
  prayerLocation?: SavedPrayerLocation | null;
  liturgyPrefs?: LiturgyPrefs;
  extraLocalState?: Record<string, string>;
  capabilityReceipt?: WednesdayCapabilityReceipt;
}

const CLOUD_CONFIG_KEY = 'pocket-library-cloud-sync-v1';

export function loadCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      return {
        googleClientId: '',
        googleAccessToken: '',
        onedriveClientId: '',
        onedriveAccessToken: '',
        ...(JSON.parse(raw) as Partial<CloudSyncConfig>),
      };
    }
  } catch {}
  return {
    googleClientId: '',
    googleAccessToken: '',
    onedriveClientId: '',
    onedriveAccessToken: '',
  };
}

export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
  } catch {}
}

const EXTRA_RECOVERY_KEYS = [
  'pocket-library-calc-history-v1',
  'pocket-library-calc-mem-v1',
  'pocket-library-chess-v1',
  'pocket-library-words-game-v1',
  'pocket-library-poetry-game-v1',
  'pocket-library-hermetic-game-v1',
  'pocket-library-quiet-focus-v1',
  'pocket-library-parked-thoughts-v1',
  'pocket-library-stillness-log-v1',
  'pocket-library-habits-v1',
  CAPABILITY_RECEIPT_STORAGE_KEY,
  'pocket-pda-arcade-scores-v612',
  'pocket-pda-cyber-sentinel-forensics-v612',
];

function collectExtraLocalState(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of EXTRA_RECOVERY_KEYS) {
    try {
      const val = localStorage.getItem(k);
      if (val && val.length < 200_000) out[k] = val;
    } catch {}
  }
  return out;
}

export async function buildFullSnapshot(booksOverride?: Book[]): Promise<FullPocketSnapshot> {
  const shelf = booksOverride ?? (await getBooks());
  return {
    version: 3,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    readerPrefs: localStorage.getItem('pocket-library-reader-prefs'),
    books: shelf.map(b => ({
      title: b.title,
      author: b.author,
      genre: b.genre,
      tags: b.tags,
      totalPages: b.totalPages,
      currentPage: b.currentPage,
      addedAt: b.addedAt,
      lastReadAt: b.lastReadAt,
      notesRaw: localStorage.getItem(`pocket-library-notes-${b.id}`),
    })),
    pda: loadPdaStore(),
    wednesdayMemory: loadWednesdayMemory(),
    wednesdayPrefs: loadWednesdayPrefs(),
    studyPrefs: loadStudyPrefs(),
    displayPrefs: loadDisplayPrefs(),
    usage: loadUsageStore(),
    flashcards: loadFlashcards(),
    examGoals: loadExamGoals(),
    subjectBookMap: loadSubjectBookMap(),
    bibleProgress: loadBibleProgress(),
    prayerLocation: loadPrayerLocation(),
    liturgyPrefs: loadLiturgyPrefs(),
    extraLocalState: collectExtraLocalState(),
    capabilityReceipt: persistCapabilityReceiptToDb(),
  };
}

export async function restoreFullSnapshot(rawJson: string, booksOverride?: Book[]): Promise<string> {
  const rawParsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!Array.isArray(rawParsed.books) && !rawParsed.pda && !Array.isArray(rawParsed.wednesdayMemory)) {
    throw new Error('Invalid Pocket PDA snapshot file.');
  }
  const parsed = migrateSnapshotForward<Partial<FullPocketSnapshot>>(rawParsed);

  if (parsed.readerPrefs) {
    try {
      localStorage.setItem('pocket-library-reader-prefs', parsed.readerPrefs);
    } catch {}
  }

  let pdaRestored = false;
  if (parsed.pda) {
    const restoredPda: PdaStore = {
      tasks: Array.isArray(parsed.pda.tasks) ? parsed.pda.tasks : [],
      events: Array.isArray(parsed.pda.events) ? parsed.pda.events : [],
      notes: Array.isArray(parsed.pda.notes) ? parsed.pda.notes : [],
      reminders: Array.isArray(parsed.pda.reminders) ? parsed.pda.reminders : [],
      contacts: Array.isArray(parsed.pda.contacts) ? parsed.pda.contacts : [],
      sessions: Array.isArray(parsed.pda.sessions) ? parsed.pda.sessions : [],
    };
    savePdaStore(restoredPda);
    syncAllNativeReminders(restoredPda.reminders);
    pdaRestored = true;
  }

  if (Array.isArray(parsed.wednesdayMemory) && parsed.wednesdayMemory.length > 0) {
    saveWednesdayMemory(parsed.wednesdayMemory);
  }
  if (parsed.wednesdayPrefs) saveWednesdayPrefs(parsed.wednesdayPrefs);
  if (parsed.studyPrefs) saveStudyPrefs(parsed.studyPrefs);
  if (parsed.displayPrefs) saveDisplayPrefs(parsed.displayPrefs);
  if (parsed.usage) saveUsageStore(parsed.usage);
  if (Array.isArray(parsed.flashcards)) saveFlashcards(parsed.flashcards);
  if (Array.isArray(parsed.examGoals)) saveExamGoals(parsed.examGoals);
  if (parsed.subjectBookMap && typeof parsed.subjectBookMap === 'object') {
    saveSubjectBookMap(parsed.subjectBookMap);
  }
  if (parsed.bibleProgress) saveBibleProgress(parsed.bibleProgress);
  if (parsed.prayerLocation) savePrayerLocation(parsed.prayerLocation);
  if (parsed.liturgyPrefs) saveLiturgyPrefs(parsed.liturgyPrefs);
  if (parsed.extraLocalState && typeof parsed.extraLocalState === 'object') {
    for (const [k, v] of Object.entries(parsed.extraLocalState)) {
      if (typeof v === 'string' && EXTRA_RECOVERY_KEYS.includes(k)) {
        try {
          localStorage.setItem(k, v);
        } catch {}
      }
    }
  }

  let restoredBooks = 0;
  let bookmarkedCount = 0;
  if (Array.isArray(parsed.books)) {
    try {
      const cleanMarks = parsed.books
        .filter(item => item?.title)
        .map(item => ({
          title: item.title,
          author: item.author || '',
          genre: item.genre || '',
          totalPages: item.totalPages || 1,
          currentPage: item.currentPage || 1,
          lastReadAt: item.lastReadAt ?? null,
          notesRaw: item.notesRaw ?? null,
        }));
      if (cleanMarks.length > 0) {
        localStorage.setItem('pocket-library-shelf-bookmarks-v1', JSON.stringify(cleanMarks.slice(0, 500)));
        bookmarkedCount = cleanMarks.length;
      }
    } catch {}
    const shelf = booksOverride ?? (await getBooks());
    const byKey = new Map<string, FullPocketSnapshot['books'][number]>();
    const byTitle = new Map<string, FullPocketSnapshot['books'][number]>();
    for (const item of parsed.books) {
      if (!item?.title) continue;
      byKey.set(`${item.title.toLowerCase()}::${item.totalPages}`, item);
      byTitle.set(item.title.toLowerCase(), item);
    }
    for (const b of shelf) {
      const match = byKey.get(`${b.title.toLowerCase()}::${b.totalPages}`) || byTitle.get(b.title.toLowerCase());
      if (!match) continue;
      await saveBook({
        ...b,
        author: match.author || b.author,
        genre: match.genre || b.genre,
        tags: Array.isArray(match.tags) && match.tags.length > 0 ? match.tags : b.tags,
        currentPage: Math.min(b.totalPages, Math.max(1, match.currentPage || b.currentPage)),
        lastReadAt: match.lastReadAt ?? b.lastReadAt,
      });
      if (match.notesRaw) {
        try {
          localStorage.setItem(`pocket-library-notes-${b.id}`, match.notesRaw);
        } catch {}
      }
      restoredBooks++;
    }
  }

  const parts: string[] = [];
  if (pdaRestored) parts.push('PDA data');
  if (Array.isArray(parsed.flashcards)) parts.push(`${parsed.flashcards.length} flashcard(s)`);
  if (Array.isArray(parsed.examGoals)) parts.push(`${parsed.examGoals.length} exam goal(s)`);
  if (parsed.subjectBookMap) parts.push('Learning Hub assignments');
  if (parsed.bibleProgress) parts.push('Bible progress');
  if (Array.isArray(parsed.wednesdayMemory)) parts.push('Wednesday Memory Bank');
  if (restoredBooks > 0) parts.push(`${restoredBooks} book${restoredBooks === 1 ? '' : 's'}`);
  else if (bookmarkedCount > 0) parts.push(`${bookmarkedCount} book bookmark(s)`);
  return parts.length > 0 ? `Restored ${parts.join(' + ')}.` : 'Snapshot imported.';
}

export async function uploadSnapshotToGoogleDrive(token: string, snapshot: FullPocketSnapshot): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a Google Drive OAuth access token or use System File/Drive Picker.');
  const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  const boundary = 'pocket_pda_boundary_7421';
  const meta = JSON.stringify({ name: filename, mimeType: 'application/json' });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(snapshot, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) {
    throw new Error(`Google Drive returned status ${res.status}. If your school blocks third-party OAuth, use Save to Drive / File Picker instead.`);
  }
  recordExternalBackupNow();
  const data = (await res.json()) as { id?: string; name?: string };
  return `Uploaded ${data.name || filename} to Google Drive.`;
}

export async function uploadSnapshotToOneDrive(token: string, snapshot: FullPocketSnapshot): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a OneDrive Graph access token or use System File/OneDrive Picker.');
  const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/root:/PocketPDA/${encodeURIComponent(filename)}:/content`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot, null, 2),
    }
  );
  if (!res.ok) {
    throw new Error(`OneDrive returned status ${res.status}. If your school policy restricts OAuth tokens, use Save to OneDrive / File Picker instead.`);
  }
  recordExternalBackupNow();
  return `Uploaded ${filename} to OneDrive (/PocketPDA/${filename}).`;
}

export async function downloadLatestFromOneDrive(token: string): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a OneDrive Graph access token first.');
  const listRes = await fetch(
    'https://graph.microsoft.com/v1.0/me/drive/root:/PocketPDA:/children?$orderby=lastModifiedDateTime%20desc',
    { headers: { Authorization: `Bearer ${cleanToken}` } }
  );
  if (!listRes.ok) throw new Error(`OneDrive folder lookup failed (${listRes.status}).`);
  const listData = (await listRes.json()) as { value?: Array<{ id: string; name: string }> };
  const file = listData.value?.find(f => f.name.endsWith('.json'));
  if (!file) throw new Error('No .json snapshot found in OneDrive /PocketPDA.');
  const fileRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${file.id}/content`, {
    headers: { Authorization: `Bearer ${cleanToken}` },
  });
  if (!fileRes.ok) throw new Error(`Could not download ${file.name}.`);
  return await fileRes.text();
}

export async function downloadLatestFromGoogleDrive(token: string): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a Google Drive access token first.');
  const q = encodeURIComponent("name contains 'pocket-pda-snapshot' and mimeType='application/json' and trashed=false");
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${cleanToken}` } }
  );
  if (!listRes.ok) throw new Error(`Google Drive lookup failed (${listRes.status}).`);
  const listData = (await listRes.json()) as { files?: Array<{ id: string; name: string }> };
  const file = listData.files?.[0];
  if (!file) throw new Error('No pocket-pda-snapshot JSON found in Google Drive.');
  const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: { Authorization: `Bearer ${cleanToken}` },
  });
  if (!fileRes.ok) throw new Error(`Could not download ${file.name}.`);
  return await fileRes.text();
}

export function exportSnapshotLocally(snapshot: FullPocketSnapshot): void {
  recordExternalBackupNow();
  exportDownloadFile(
    `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json',
    JSON.stringify(snapshot, null, 2)
  );
}

export async function exportSnapshotWithNativePicker(snapshot: FullPocketSnapshot): Promise<string> {
  const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  const json = JSON.stringify(snapshot, null, 2);
  const w = typeof window !== 'undefined' ? (window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<{
      createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
    }>;
  }) : undefined;

  if (w?.showSaveFilePicker) {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'Pocket PDA Snapshot JSON', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(json);
      await writable.close();
      recordExternalBackupNow();
      return `Saved ${filename} directly to your chosen Drive / OneDrive / iCloud folder.`;
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'Save cancelled.';
    }
  }

  if (typeof navigator !== 'undefined' && 'share' in navigator && typeof File !== 'undefined') {
    try {
      const file = new File([json], filename, { type: 'application/json' });
      const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
      if (!nav.canShare || nav.canShare({ files: [file] })) {
        await navigator.share({ title: 'Pocket PDA Full Snapshot', files: [file] });
        recordExternalBackupNow();
        return `Shared ${filename} via native Drive / OneDrive / iCloud sheet.`;
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return 'Share cancelled.';
    }
  }

  exportSnapshotLocally(snapshot);
  return `Downloaded ${filename} (save it into Google Drive, OneDrive, or iCloud Drive).`;
}

// =========================================================================
// Rolling 3-Day Automatic Local Recovery Points + External Backup Age
// =========================================================================

const RECOVERY_DB_NAME = 'pocket-recovery-snapshots-v1';
const RECOVERY_STORE = 'daily';
const LAST_EXTERNAL_BACKUP_KEY = 'pocket-library-last-external-backup-v1';

export interface RecoveryPointEntry {
  dateIso: string;
  savedAt: number;
  summary: string;
  snapshotJson: string;
}

const memoryRecoveryFallback = new Map<string, RecoveryPointEntry>();

export function recordExternalBackupNow(ts = Date.now()): void {
  try {
    localStorage.setItem(LAST_EXTERNAL_BACKUP_KEY, String(ts));
  } catch {}
}

export function getLastExternalBackupAt(): number | null {
  try {
    const raw = localStorage.getItem(LAST_EXTERNAL_BACKUP_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function getDaysSinceLastExternalBackup(now = Date.now()): number | null {
  const ts = getLastExternalBackupAt();
  if (!ts) return null;
  return Math.max(0, Math.floor((now - ts) / 86_400_000));
}

export function getLastExternalBackupLabel(now = Date.now()): string {
  const days = getDaysSinceLastExternalBackup(now);
  if (days === null) return 'Last external file backup: Not yet exported';
  if (days === 0) return 'Last external file backup: Today';
  return `Last external file backup: ${days} day${days === 1 ? '' : 's'} ago`;
}

function openRecoveryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(RECOVERY_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(RECOVERY_STORE)) {
          req.result.createObjectStore(RECOVERY_STORE, { keyPath: 'dateIso' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const STAGING_RECOVERY_KEY = '__staging__';
const MAX_RECOVERY_BYTES = 2 * 1024 * 1024;

function buildLeanRecoverySnapshot(full: FullPocketSnapshot): FullPocketSnapshot {
  // Keep ONLY mutable user-authored state (< 2 MB): omit large inline base64 audio/image blobs & static PDF binaries
  const leanNotes = full.pda.notes.map(n => ({
    ...n,
    audioDataUrl:
      n.audioDataUrl && n.audioDataUrl.startsWith('data:') && n.audioDataUrl.length > 2048
        ? undefined
        : n.audioDataUrl,
    photoAttachment:
      n.photoAttachment && n.photoAttachment.startsWith('data:') && n.photoAttachment.length > 4096
        ? undefined
        : n.photoAttachment,
    inkImage:
      n.inkImage && n.inkImage.startsWith('data:') && n.inkImage.length > 16384
        ? undefined
        : n.inkImage,
  }));
  return {
    ...full,
    pda: {
      ...full.pda,
      notes: leanNotes,
    },
  };
}

export async function listRecoveryPoints(): Promise<RecoveryPointEntry[]> {
  const db = await openRecoveryDb();
  if (!db) {
    return Array.from(memoryRecoveryFallback.values())
      .filter(r => r.dateIso !== STAGING_RECOVERY_KEY)
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
  }
  return new Promise(resolve => {
    try {
      const tx = db.transaction(RECOVERY_STORE, 'readonly');
      const req = tx.objectStore(RECOVERY_STORE).getAll();
      req.onsuccess = () => {
        const list = ((req.result as RecoveryPointEntry[]) || [])
          .filter(r => r.dateIso !== STAGING_RECOVERY_KEY)
          .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveDailyRecoveryPointIfNeeded(
  booksOverride?: Book[],
  dateIso = toLocalDateIso(),
  force = false
): Promise<RecoveryPointEntry | null> {
  const existing = await listRecoveryPoints();
  if (!force && existing.some(r => r.dateIso === dateIso)) {
    return existing.find(r => r.dateIso === dateIso) || null;
  }

  const fullSnap = await buildFullSnapshot(booksOverride);
  const leanSnap = buildLeanRecoverySnapshot(fullSnap);
  let snapshotJson = JSON.stringify(leanSnap);
  if (snapshotJson.length > MAX_RECOVERY_BYTES) {
    // Further trim optional large stroke arrays if over 2 MB budget while keeping all text, cards & schedules
    snapshotJson = JSON.stringify({
      ...leanSnap,
      pda: {
        ...leanSnap.pda,
        notes: leanSnap.pda.notes.map(n => ({ ...n, inkStrokes: undefined })),
      },
    });
  }
  // Integrity check before writing commit slot
  const verified = JSON.parse(snapshotJson) as Partial<FullPocketSnapshot>;
  if (!verified.pda) return null;

  const entry: RecoveryPointEntry = {
    dateIso,
    savedAt: Date.now(),
    summary: `${leanSnap.pda.notes.length} notes · ${leanSnap.pda.tasks.length} tasks · ${leanSnap.flashcards?.length || 0} cards · ${leanSnap.books.length} books`,
    snapshotJson,
  };

  const db = await openRecoveryDb();
  if (!db) {
    memoryRecoveryFallback.set(dateIso, entry);
    const sorted = Array.from(memoryRecoveryFallback.keys()).sort((a, b) => b.localeCompare(a));
    for (const oldKey of sorted.slice(3)) memoryRecoveryFallback.delete(oldKey);
    return entry;
  }

  // Atomic staging write -> verify -> commit & prune oldest slot
  await new Promise<void>(resolve => {
    try {
      const stageTx = db.transaction(RECOVERY_STORE, 'readwrite');
      stageTx.objectStore(RECOVERY_STORE).put({ ...entry, dateIso: STAGING_RECOVERY_KEY });
      stageTx.oncomplete = () => resolve();
      stageTx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });

  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(RECOVERY_STORE, 'readwrite');
      const store = tx.objectStore(RECOVERY_STORE);
      store.put(entry);
      store.delete(STAGING_RECOVERY_KEY);
      const keepDates = Array.from(new Set([dateIso, ...existing.map(r => r.dateIso)]))
        .sort((a, b) => b.localeCompare(a))
        .slice(3);
      for (const item of existing) {
        if (!keepDates.includes(item.dateIso)) {
          store.delete(item.dateIso);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  return entry;
}

export async function restoreRecoveryPoint(dateIso: string, booksOverride?: Book[]): Promise<string> {
  const list = await listRecoveryPoints();
  const target = list.find(r => r.dateIso === dateIso);
  if (!target) throw new Error(`No local recovery point found for ${dateIso}.`);
  return restoreFullSnapshot(target.snapshotJson, booksOverride);
}
