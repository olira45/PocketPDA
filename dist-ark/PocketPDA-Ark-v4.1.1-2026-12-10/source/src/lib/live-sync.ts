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
import { loadShelfBookmarks, saveShelfBookmarks, type ShelfBookmark } from './desk-sync';
import { loadSavedAppLang, type AppLang } from './i18n';
import { loadSubjectBookMap, saveSubjectBookMap, type SubjectId } from './learning-hub';
import { getBooks, saveBook, type Book } from './library-db';
import {
  loadDisplayPrefs,
  loadPdaStore,
  loadStudyPrefs,
  loadSyncTombstones,
  saveDisplayPrefs,
  savePdaStore,
  saveStudyPrefs,
  saveSyncTombstones,
  syncAllNativeReminders,
  type DisplayPrefs,
  type PdaContact,
  type PdaEvent,
  type PdaNote,
  type PdaReminder,
  type PdaStudySession,
  type PdaTask,
  type StudyHelperPrefs,
} from './pda-db';
import {
  STILLNESS_LOG_KEY,
  loadHabitRewires,
  loadParkedThoughts,
  loadStillnessLog,
  saveHabitRewires,
  saveParkedThoughts,
  type HabitRewireItem,
  type ParkedThought,
  type StillnessSessionLog,
} from './psychology-core';
import { loadOtaOrigin } from './update-checker';
import {
  loadPalmFolioProgress,
  mergePalmFolioProgress,
  savePalmFolioProgress,
  type TrilogyProgress,
} from '../components/palmFolioData';
export { mergePalmFolioProgress };
import { loadFrameState, mergeFrameState, saveFrameState, type FrameState } from './modular-frame';
import {
  getDeskThreadState,
  initDeskThread,
  replaceDeskThreadState,
  type DeskThreadState,
  type DeskTurnMessage,
} from './wednesday-desk';
import {
  loadWednesdayMemory,
  loadWednesdayPrefs,
  saveWednesdayMemory,
  saveWednesdayPrefs,
  type MemoryEntry,
  type WednesdayPrefs,
} from './wednesday-memory';

export const LIVE_SYNC_KEY_STORAGE = 'pocket-library-live-sync-key-v1';
const DEVICE_ID_STORAGE = 'pocket-library-device-id-v1';
const SYNC_META_STORAGE = 'pocket-library-live-sync-meta-v1';

export type LiveSyncSlotId =
  | 'pda-tasks'
  | 'pda-events'
  | 'pda-reminders'
  | 'pda-notes'
  | 'pda-contacts'
  | 'pda-sessions'
  | 'wednesday-thread'
  | 'wednesday-memory'
  | 'stillness-state'
  | 'academic-state'
  | 'shelf-bookmarks'
  | 'prefs-spiritual'
  | 'palm-folio'
  | 'modular-frame';

export const ALL_LIVE_SYNC_SLOTS: ReadonlyArray<LiveSyncSlotId> = [
  'pda-tasks',
  'pda-events',
  'pda-reminders',
  'pda-notes',
  'pda-contacts',
  'pda-sessions',
  'wednesday-thread',
  'wednesday-memory',
  'stillness-state',
  'academic-state',
  'shelf-bookmarks',
  'prefs-spiritual',
  'palm-folio',
  'modular-frame',
];

export interface LiveSyncStatus {
  linked: boolean;
  state: 'unlinked' | 'connecting' | 'live' | 'syncing' | 'offline' | 'error';
  lastSyncedAt: number | null;
  lastError: string;
  deviceId: string;
}

interface SyncMetaRecord {
  lastPullServerNow: number;
  lastSyncedAt: number | null;
  slotUpdatedAt: Partial<Record<LiveSyncSlotId, number>>;
}

interface RemotePullItem {
  slot: string;
  ciphertext: string;
  updatedAt: number;
  deviceId: string;
}

interface SlotEnvelope<T> {
  v: 1;
  updatedAt: number;
  data: T;
  tombstones?: Record<string, number>;
}

const BASE32_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TOMBSTONE_TTL_MS = 45 * 24 * 60 * 60 * 1000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCryptoSubtle(): SubtleCrypto {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto AES-GCM is unavailable in this context.');
  }
  return c.subtle;
}

export function generateLiveSyncKey(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  let chars = '';
  for (let i = 0; i < bytes.length; i++) {
    chars += BASE32_ALPHABET[bytes[i] % BASE32_ALPHABET.length];
  }
  const groups = chars.match(/.{1,4}/g) || [chars];
  return `PPDA-${groups.join('-')}`;
}

export function normalizeLiveSyncKey(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = cleaned.startsWith('PPDA') ? cleaned.slice(4) : cleaned;
  if (body.length < 16) return '';
  const groups = body.match(/.{1,4}/g) || [body];
  return `PPDA-${groups.join('-')}`;
}

export function loadLiveSyncKey(): string {
  try {
    return normalizeLiveSyncKey(localStorage.getItem(LIVE_SYNC_KEY_STORAGE) || '');
  } catch {
    return '';
  }
}

export function saveLiveSyncKey(rawKey: string): string {
  const norm = normalizeLiveSyncKey(rawKey);
  if (!norm) throw new Error('Sync Key must be at least 16 characters (format: PPDA-XXXX-XXXX-…).');
  try {
    localStorage.setItem(LIVE_SYNC_KEY_STORAGE, norm);
  } catch {}
  return norm;
}

export function clearLiveSyncKey(): void {
  try {
    localStorage.removeItem(LIVE_SYNC_KEY_STORAGE);
    localStorage.removeItem(SYNC_META_STORAGE);
  } catch {}
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 16)
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(DEVICE_ID_STORAGE, id);
    return id;
  } catch {
    return 'dev-ephemeral';
  }
}

function loadSyncMeta(): SyncMetaRecord {
  try {
    const raw = localStorage.getItem(SYNC_META_STORAGE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SyncMetaRecord>;
      return {
        lastPullServerNow: Number(parsed.lastPullServerNow) || 0,
        lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
        slotUpdatedAt: parsed.slotUpdatedAt || {},
      };
    }
  } catch {}
  return { lastPullServerNow: 0, lastSyncedAt: null, slotUpdatedAt: {} };
}

function saveSyncMeta(meta: SyncMetaRecord): void {
  try {
    localStorage.setItem(SYNC_META_STORAGE, JSON.stringify(meta));
  } catch {}
}

/**
 * Derives a one-way Vault ID (sent to Cloudflare) and an AES-256-GCM key (never leaves device).
 */
export async function deriveSyncCrypto(rawKey: string): Promise<{ vaultId: string; aesKey: CryptoKey }> {
  const norm = normalizeLiveSyncKey(rawKey);
  if (!norm) throw new Error('Invalid Live Sync Key.');
  const subtle = getCryptoSubtle();
  const enc = new TextEncoder();

  const vaultHash = await subtle.digest('SHA-256', enc.encode(`pocket-pda-vault-v1:${norm}`));
  const vaultId = toHex(vaultHash).slice(0, 48);

  const keyMaterial = await subtle.digest('SHA-256', enc.encode(`pocket-pda-aes256-v1:${norm}`));
  const aesKey = await subtle.importKey('raw', keyMaterial, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

  return { vaultId, aesKey };
}

export async function encryptJsonPayload(data: unknown, aesKey: CryptoKey): Promise<string> {
  const subtle = getCryptoSubtle();
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const plainBytes = new TextEncoder().encode(JSON.stringify(data));
  const cipherBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plainBytes);
  return `v1.${bytesToBase64Url(iv)}.${bytesToBase64Url(new Uint8Array(cipherBuf))}`;
}

export async function decryptJsonPayload<T>(envelope: string, aesKey: CryptoKey): Promise<T> {
  const parts = envelope.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') {
    throw new Error('Malformed encrypted sync payload.');
  }
  const subtle = getCryptoSubtle();
  const iv = base64UrlToBytes(parts[1]);
  const cipher = base64UrlToBytes(parts[2]);
  const ivCopy = new Uint8Array(iv.byteLength);
  ivCopy.set(iv);
  const cipherCopy = new Uint8Array(cipher.byteLength);
  cipherCopy.set(cipher);
  const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv: ivCopy }, aesKey, cipherCopy);
  return JSON.parse(new TextDecoder().decode(plainBuf)) as T;
}

// ===========================================================================
// PURE ITEM-LEVEL MERGE ENGINE ("Sleeping Laptop Protection")
// ===========================================================================

export function mergeTimestampedItems<T extends { id: string; createdAt?: number; updatedAt?: number }>(
  localItems: T[],
  remoteItems: T[],
  localTombstones: Record<string, number> = {},
  remoteTombstones: Record<string, number> = {},
  now = Date.now()
): { items: T[]; tombstones: Record<string, number>; changedLocal: boolean } {
  const mergedTombstones: Record<string, number> = {};
  const allTombIds = new Set([...Object.keys(localTombstones), ...Object.keys(remoteTombstones)]);
  for (const id of allTombIds) {
    const ts = Math.max(localTombstones[id] || 0, remoteTombstones[id] || 0);
    if (ts > 0 && now - ts < TOMBSTONE_TTL_MS) {
      mergedTombstones[id] = ts;
    }
  }

  const localMap = new Map(localItems.map(i => [i.id, i]));
  const remoteMap = new Map(remoteItems.map(i => [i.id, i]));
  const allIds = new Set([...localMap.keys(), ...remoteMap.keys()]);
  const out: T[] = [];
  let changedLocal = false;

  const getTs = (item?: T) => (item ? Number(item.updatedAt ?? item.createdAt ?? 0) : -1);

  for (const id of allIds) {
    const loc = localMap.get(id);
    const rem = remoteMap.get(id);
    const locTs = getTs(loc);
    const remTs = getTs(rem);
    const delTs = mergedTombstones[id] || 0;
    const bestItemTs = Math.max(locTs, remTs);

    if (delTs > bestItemTs) {
      if (loc) changedLocal = true;
      continue;
    }

    if (rem && (!loc || remTs > locTs)) {
      out.push(rem);
      changedLocal = true;
    } else if (loc) {
      out.push(loc);
    }
  }

  out.sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0));
  return { items: out, tombstones: mergedTombstones, changedLocal };
}

export function mergeDeskThreads(local: DeskThreadState, remote: DeskThreadState): { merged: DeskThreadState; changedLocal: boolean } {
  const byId = new Map<string, DeskTurnMessage>();
  for (const m of local.messages) byId.set(m.id, m);
  let changedLocal = false;

  for (const rm of remote.messages) {
    const existing = byId.get(rm.id);
    if (!existing || rm.createdAt > existing.createdAt || (rm.undone && !existing.undone)) {
      byId.set(rm.id, rm);
      changedLocal = true;
    }
  }

  const mergedMessages = Array.from(byId.values())
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-40);

  const remoteIsNewer = (remote.updatedAt || 0) > (local.updatedAt || 0);
  const merged: DeskThreadState = {
    messages: mergedMessages,
    lastActiveTopic: remoteIsNewer ? remote.lastActiveTopic || local.lastActiveTopic : local.lastActiveTopic || remote.lastActiveTopic,
    lastReferencedSource: remoteIsNewer ? remote.lastReferencedSource || local.lastReferencedSource : local.lastReferencedSource || remote.lastReferencedSource,
    testMyGraspPending: remoteIsNewer ? remote.testMyGraspPending : local.testMyGraspPending,
    restReminderShown: local.restReminderShown || remote.restReminderShown,
    updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0),
  };

  return { merged, changedLocal };
}

export function mergeShelfBookmarkLists(local: ShelfBookmark[], remote: ShelfBookmark[]): { merged: ShelfBookmark[]; changedLocal: boolean } {
  const map = new Map<string, ShelfBookmark>();
  const keyOf = (b: ShelfBookmark) => b.title.trim().toLowerCase();
  for (const b of local) map.set(keyOf(b), b);
  let changedLocal = false;

  for (const rb of remote) {
    const k = keyOf(rb);
    const lb = map.get(k);
    if (!lb) {
      map.set(k, rb);
      changedLocal = true;
      continue;
    }
    const lRead = lb.lastReadAt || 0;
    const rRead = rb.lastReadAt || 0;
    if (rRead > lRead || (rRead === lRead && rb.currentPage > lb.currentPage)) {
      map.set(k, {
        ...lb,
        ...rb,
        notesRaw: rb.notesRaw || lb.notesRaw,
      });
      changedLocal = true;
    } else if (!lb.notesRaw && rb.notesRaw) {
      map.set(k, { ...lb, notesRaw: rb.notesRaw });
      changedLocal = true;
    }
  }

  const merged = Array.from(map.values()).sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0));
  return { merged, changedLocal };
}

export function mergeBibleProgressState(local: BibleThreadProgress, remote: BibleThreadProgress): { merged: BibleThreadProgress; changedLocal: boolean } {
  const remoteAhead = (remote.completedVerses || 0) > (local.completedVerses || 0);
  const remoteVerseAhead = (remote.currentVerse || 0) > (local.currentVerse || 0);
  const changedLocal = remoteAhead || remoteVerseAhead;
  const merged: BibleThreadProgress = {
    ...local,
    ...(remoteAhead || remoteVerseAhead ? remote : {}),
    completedVerses: Math.max(local.completedVerses || 0, remote.completedVerses || 0),
    currentVerse: Math.max(local.currentVerse || 1, remote.currentVerse || 1),
  };
  return { merged, changedLocal };
}

// ===========================================================================
// SLOT SERIALIZATION & APPLICATION (Smart Weight Split — Zero PDF Binaries!)
// ===========================================================================

interface StillnessSlotPayload {
  parkedThoughts: ParkedThought[];
  stillnessLog: StillnessSessionLog[];
  habits: HabitRewireItem[];
}

interface AcademicSlotPayload {
  flashcards: Flashcard[];
  examGoals: ExamGoal[];
  subjectBookMap: Record<string, SubjectId>;
}

interface PrefsSpiritualPayload {
  bibleProgress: BibleThreadProgress;
  liturgyPrefs: LiturgyPrefs;
  prayerLocation: SavedPrayerLocation | null;
  lang: AppLang;
  displayPrefs: DisplayPrefs;
  wednesdayPrefs: WednesdayPrefs;
  studyPrefs: StudyHelperPrefs;
}

async function collectCurrentShelfBookmarks(): Promise<ShelfBookmark[]> {
  const saved = loadShelfBookmarks();
  let books: Book[] = [];
  try {
    books = await getBooks();
  } catch {
    books = [];
  }
  const localFromBooks: ShelfBookmark[] = books.map(b => ({
    title: b.title,
    author: b.author,
    genre: b.genre,
    totalPages: b.totalPages,
    currentPage: b.currentPage,
    lastReadAt: b.lastReadAt,
    notesRaw: localStorage.getItem(`pocket-library-notes-${b.id}`),
  }));
  return mergeShelfBookmarkLists(saved, localFromBooks).merged;
}

async function buildSlotEnvelope(slot: LiveSyncSlotId): Promise<SlotEnvelope<unknown>> {
  const now = Date.now();
  const store = loadPdaStore();
  const tombstones = loadSyncTombstones();

  switch (slot) {
    case 'pda-tasks':
      return { v: 1, updatedAt: now, data: store.tasks, tombstones: tombstones['pda-tasks'] || {} };
    case 'pda-events':
      return { v: 1, updatedAt: now, data: store.events, tombstones: tombstones['pda-events'] || {} };
    case 'pda-reminders':
      return { v: 1, updatedAt: now, data: store.reminders, tombstones: tombstones['pda-reminders'] || {} };
    case 'pda-notes':
      return { v: 1, updatedAt: now, data: store.notes, tombstones: tombstones['pda-notes'] || {} };
    case 'pda-contacts':
      return { v: 1, updatedAt: now, data: store.contacts, tombstones: tombstones['pda-contacts'] || {} };
    case 'pda-sessions':
      return { v: 1, updatedAt: now, data: store.sessions, tombstones: tombstones['pda-sessions'] || {} };
    case 'wednesday-thread': {
      await initDeskThread();
      const th = getDeskThreadState();
      return { v: 1, updatedAt: th.updatedAt || now, data: th };
    }
    case 'wednesday-memory':
      return { v: 1, updatedAt: now, data: loadWednesdayMemory() };
    case 'stillness-state': {
      const payload: StillnessSlotPayload = {
        parkedThoughts: loadParkedThoughts(),
        stillnessLog: loadStillnessLog(),
        habits: loadHabitRewires(),
      };
      return { v: 1, updatedAt: now, data: payload };
    }
    case 'academic-state': {
      const payload: AcademicSlotPayload = {
        flashcards: loadFlashcards(),
        examGoals: loadExamGoals(),
        subjectBookMap: loadSubjectBookMap(),
      };
      return { v: 1, updatedAt: now, data: payload };
    }
    case 'shelf-bookmarks': {
      const marks = await collectCurrentShelfBookmarks();
      return { v: 1, updatedAt: now, data: marks };
    }
    case 'prefs-spiritual': {
      const payload: PrefsSpiritualPayload = {
        bibleProgress: loadBibleProgress(),
        liturgyPrefs: loadLiturgyPrefs(),
        prayerLocation: loadPrayerLocation(),
        lang: loadSavedAppLang(),
        displayPrefs: loadDisplayPrefs(),
        wednesdayPrefs: loadWednesdayPrefs(),
        studyPrefs: loadStudyPrefs(),
      };
      return { v: 1, updatedAt: now, data: payload };
    }
    case 'palm-folio': {
      const progress = loadPalmFolioProgress();
      return { v: 1, updatedAt: progress.updatedAt || now, data: progress };
    }
    case 'modular-frame': {
      const frame = loadFrameState();
      return { v: 1, updatedAt: frame.updatedAt || now, data: frame };
    }
  }
}

async function applyRemoteSlotEnvelope(slot: LiveSyncSlotId, env: SlotEnvelope<unknown>): Promise<boolean> {
  const store = loadPdaStore();
  const tombstones = loadSyncTombstones();

  if (slot === 'pda-tasks') {
    const res = mergeTimestampedItems<PdaTask>(store.tasks, (env.data as PdaTask[]) || [], tombstones['pda-tasks'], env.tombstones);
    tombstones['pda-tasks'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) savePdaStore({ ...store, tasks: res.items }, { fromRemoteSync: true });
    return res.changedLocal;
  }
  if (slot === 'pda-events') {
    const res = mergeTimestampedItems<PdaEvent>(store.events, (env.data as PdaEvent[]) || [], tombstones['pda-events'], env.tombstones);
    tombstones['pda-events'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) savePdaStore({ ...store, events: res.items }, { fromRemoteSync: true });
    return res.changedLocal;
  }
  if (slot === 'pda-reminders') {
    const res = mergeTimestampedItems<PdaReminder>(store.reminders, (env.data as PdaReminder[]) || [], tombstones['pda-reminders'], env.tombstones);
    tombstones['pda-reminders'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) {
      savePdaStore({ ...store, reminders: res.items }, { fromRemoteSync: true });
      syncAllNativeReminders(res.items);
    }
    return res.changedLocal;
  }
  if (slot === 'pda-notes') {
    const res = mergeTimestampedItems<PdaNote>(store.notes, (env.data as PdaNote[]) || [], tombstones['pda-notes'], env.tombstones);
    tombstones['pda-notes'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) savePdaStore({ ...store, notes: res.items }, { fromRemoteSync: true });
    return res.changedLocal;
  }
  if (slot === 'pda-contacts') {
    const res = mergeTimestampedItems<PdaContact>(store.contacts, (env.data as PdaContact[]) || [], tombstones['pda-contacts'], env.tombstones);
    tombstones['pda-contacts'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) savePdaStore({ ...store, contacts: res.items }, { fromRemoteSync: true });
    return res.changedLocal;
  }
  if (slot === 'pda-sessions') {
    const res = mergeTimestampedItems<PdaStudySession>(store.sessions, (env.data as PdaStudySession[]) || [], tombstones['pda-sessions'], env.tombstones);
    tombstones['pda-sessions'] = res.tombstones;
    saveSyncTombstones(tombstones);
    if (res.changedLocal) savePdaStore({ ...store, sessions: res.items }, { fromRemoteSync: true });
    return res.changedLocal;
  }
  if (slot === 'wednesday-thread') {
    await initDeskThread();
    const local = getDeskThreadState();
    const remote = env.data as DeskThreadState;
    if (!remote || !Array.isArray(remote.messages)) return false;
    const { merged, changedLocal } = mergeDeskThreads(local, remote);
    if (changedLocal) replaceDeskThreadState(merged);
    return changedLocal;
  }
  if (slot === 'wednesday-memory') {
    const local = loadWednesdayMemory();
    const remote = (env.data as MemoryEntry[]) || [];
    const res = mergeTimestampedItems(local, remote);
    if (res.changedLocal) saveWednesdayMemory(res.items);
    return res.changedLocal;
  }
  if (slot === 'stillness-state') {
    const remote = env.data as StillnessSlotPayload;
    if (!remote) return false;
    let changed = false;

    const ptRes = mergeTimestampedItems(loadParkedThoughts(), remote.parkedThoughts || []);
    if (ptRes.changedLocal) {
      saveParkedThoughts(ptRes.items, true);
      changed = true;
    }

    const logMap = new Map<string, StillnessSessionLog>();
    for (const l of loadStillnessLog()) logMap.set(l.id, l);
    let logsChanged = false;
    for (const rl of remote.stillnessLog || []) {
      if (!logMap.has(rl.id)) {
        logMap.set(rl.id, rl);
        logsChanged = true;
      }
    }
    if (logsChanged) {
      const mergedLogs = Array.from(logMap.values())
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 365);
      try {
        localStorage.setItem(STILLNESS_LOG_KEY, JSON.stringify(mergedLogs));
      } catch {}
      changed = true;
    }

    const habRes = mergeTimestampedItems(loadHabitRewires(), remote.habits || []);
    if (habRes.changedLocal) {
      saveHabitRewires(habRes.items, true);
      changed = true;
    }
    return changed;
  }
  if (slot === 'academic-state') {
    const remote = env.data as AcademicSlotPayload;
    if (!remote) return false;
    let changed = false;

    const fcRes = mergeTimestampedItems(loadFlashcards(), remote.flashcards || []);
    if (fcRes.changedLocal) {
      saveFlashcards(fcRes.items);
      changed = true;
    }
    const exRes = mergeTimestampedItems(loadExamGoals(), remote.examGoals || []);
    if (exRes.changedLocal) {
      saveExamGoals(exRes.items);
      changed = true;
    }
    if (remote.subjectBookMap && Object.keys(remote.subjectBookMap).length > 0) {
      const mergedMap = { ...remote.subjectBookMap, ...loadSubjectBookMap() };
      saveSubjectBookMap(mergedMap);
    }
    return changed;
  }
  if (slot === 'shelf-bookmarks') {
    const remoteMarks = (env.data as ShelfBookmark[]) || [];
    const localMarks = await collectCurrentShelfBookmarks();
    const { merged, changedLocal } = mergeShelfBookmarkLists(localMarks, remoteMarks);
    saveShelfBookmarks(merged);

    if (changedLocal) {
      try {
        const books = await getBooks();
        const byTitle = new Map(merged.map(m => [m.title.trim().toLowerCase(), m]));
        for (const b of books) {
          const mark = byTitle.get(b.title.trim().toLowerCase());
          if (!mark) continue;
          const mRead = mark.lastReadAt || 0;
          const bRead = b.lastReadAt || 0;
          if (mRead > bRead || (mRead === bRead && mark.currentPage > b.currentPage)) {
            await saveBook({ ...b, currentPage: Math.min(b.totalPages || mark.currentPage, mark.currentPage), lastReadAt: mark.lastReadAt });
          }
          if (mark.notesRaw && !localStorage.getItem(`pocket-library-notes-${b.id}`)) {
            localStorage.setItem(`pocket-library-notes-${b.id}`, mark.notesRaw);
          }
        }
      } catch {}
    }
    return changedLocal;
  }
  if (slot === 'prefs-spiritual') {
    const remote = env.data as PrefsSpiritualPayload;
    if (!remote) return false;
    let changed = false;
    if (remote.bibleProgress) {
      const bp = mergeBibleProgressState(loadBibleProgress(), remote.bibleProgress);
      if (bp.changedLocal) {
        saveBibleProgress(bp.merged);
        changed = true;
      }
    }
    if (remote.liturgyPrefs) saveLiturgyPrefs(remote.liturgyPrefs);
    if (remote.prayerLocation) savePrayerLocation(remote.prayerLocation);
    if (remote.displayPrefs) saveDisplayPrefs(remote.displayPrefs);
    if (remote.wednesdayPrefs) saveWednesdayPrefs(remote.wednesdayPrefs);
    if (remote.studyPrefs) saveStudyPrefs(remote.studyPrefs);
    return changed;
  }
  if (slot === 'palm-folio') {
    const remote = env.data as Partial<TrilogyProgress> | null;
    if (!remote || typeof remote !== 'object') return false;
    const local = loadPalmFolioProgress();
    const { merged, changedLocal } = mergePalmFolioProgress(local, remote);
    if (changedLocal) {
      savePalmFolioProgress(merged, { fromRemoteSync: true });
    }
    return changedLocal;
  }
  if (slot === 'modular-frame') {
    const remote = env.data as Partial<FrameState> | null;
    if (!remote || typeof remote !== 'object') return false;
    const local = loadFrameState();
    const { merged, changedLocal } = mergeFrameState(local, remote);
    if (changedLocal) {
      saveFrameState(merged, { fromRemoteSync: true });
    }
    return changedLocal;
  }
  return false;
}

// ===========================================================================
// LIVE SYNC CONTROLLER (Pull-Before-Push + Hibernatable WebSocket)
// ===========================================================================

let currentStatus: LiveSyncStatus = {
  linked: Boolean(loadLiveSyncKey()),
  state: loadLiveSyncKey() ? 'connecting' : 'unlinked',
  lastSyncedAt: loadSyncMeta().lastSyncedAt,
  lastError: '',
  deviceId: getOrCreateDeviceId(),
};

const statusListeners = new Set<(s: LiveSyncStatus) => void>();
let wsConn: WebSocket | null = null;
let wsReconnectTimer: number | null = null;
let pushDebounceTimer: number | null = null;
const pendingDirtySlots = new Set<LiveSyncSlotId>();
let syncInFlight = false;
let engineStarted = false;

function setStatus(patch: Partial<LiveSyncStatus>): void {
  currentStatus = { ...currentStatus, ...patch };
  for (const fn of statusListeners) {
    try {
      fn(currentStatus);
    } catch {}
  }
}

export function getLiveSyncStatus(): LiveSyncStatus {
  return currentStatus;
}

export function subscribeLiveSyncStatus(fn: (s: LiveSyncStatus) => void): () => void {
  statusListeners.add(fn);
  fn(currentStatus);
  return () => {
    statusListeners.delete(fn);
  };
}

function getSyncApiBase(): string {
  return loadOtaOrigin().replace(/\/+$/, '');
}

export async function pullAndMergeLiveSync(fullPull = false): Promise<{ appliedSlots: LiveSyncSlotId[]; serverNow: number }> {
  const key = loadLiveSyncKey();
  if (!key) return { appliedSlots: [], serverNow: Date.now() };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setStatus({ linked: true, state: 'offline' });
    return { appliedSlots: [], serverNow: Date.now() };
  }

  const { vaultId, aesKey } = await deriveSyncCrypto(key);
  const meta = loadSyncMeta();
  const since = fullPull ? 0 : meta.lastPullServerNow;
  const resp = await fetch(`${getSyncApiBase()}/api/sync/${vaultId}/pull?since=${since}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!resp.ok) throw new Error(`Sync pull failed (HTTP ${resp.status})`);

  const json = (await resp.json()) as { ok: boolean; serverNow: number; items: RemotePullItem[] };
  const appliedSlots: LiveSyncSlotId[] = [];

  for (const item of json.items || []) {
    const slot = item.slot as LiveSyncSlotId;
    if (!ALL_LIVE_SYNC_SLOTS.includes(slot)) continue;
    try {
      const env = await decryptJsonPayload<SlotEnvelope<unknown>>(item.ciphertext, aesKey);
      const changed = await applyRemoteSlotEnvelope(slot, env);
      meta.slotUpdatedAt[slot] = Math.max(meta.slotUpdatedAt[slot] || 0, item.updatedAt);
      if (changed) appliedSlots.push(slot);
    } catch (err) {
      console.warn(`[LiveSync] Skipped unreadable slot ${slot}:`, err);
    }
  }

  meta.lastPullServerNow = Math.max(meta.lastPullServerNow, json.serverNow || Date.now());
  meta.lastSyncedAt = Date.now();
  saveSyncMeta(meta);

  if (appliedSlots.length > 0 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-live-sync-applied', { detail: { slots: appliedSlots } }));
  }
  return { appliedSlots, serverNow: json.serverNow || Date.now() };
}

export async function pushLiveSyncSlots(slots: LiveSyncSlotId[]): Promise<number> {
  const key = loadLiveSyncKey();
  if (!key || slots.length === 0) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    setStatus({ linked: true, state: 'offline' });
    return 0;
  }

  const { vaultId, aesKey } = await deriveSyncCrypto(key);
  const deviceId = getOrCreateDeviceId();
  const meta = loadSyncMeta();
  const payloadItems: Array<{ slot: string; ciphertext: string; updatedAt: number }> = [];

  for (const slot of slots) {
    const env = await buildSlotEnvelope(slot);
    const updatedAt = Math.max(env.updatedAt, (meta.slotUpdatedAt[slot] || 0) + 1);
    env.updatedAt = updatedAt;
    const ciphertext = await encryptJsonPayload(env, aesKey);
    payloadItems.push({ slot, ciphertext, updatedAt });
  }

  const resp = await fetch(`${getSyncApiBase()}/api/sync/${vaultId}/push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId, items: payloadItems }),
  });
  if (!resp.ok) throw new Error(`Sync push failed (HTTP ${resp.status})`);

  const json = (await resp.json()) as { ok: boolean; accepted: number; serverNow: number };
  for (const it of payloadItems) {
    meta.slotUpdatedAt[it.slot as LiveSyncSlotId] = it.updatedAt;
  }
  meta.lastSyncedAt = Date.now();
  saveSyncMeta(meta);
  return json.accepted || 0;
}

export async function syncNowLive(opts?: { fullPull?: boolean; pushAllAfterPull?: boolean }): Promise<LiveSyncStatus> {
  const key = loadLiveSyncKey();
  if (!key) {
    setStatus({ linked: false, state: 'unlinked', lastError: '' });
    return currentStatus;
  }
  if (syncInFlight) return currentStatus;
  syncInFlight = true;
  setStatus({ linked: true, state: 'syncing', lastError: '' });

  try {
    // 1. ALWAYS PULL FIRST ("Sleeping Laptop Protection")
    await pullAndMergeLiveSync(Boolean(opts?.fullPull));

    // 2. Push locally dirty slots (or all slots on initial pair/manual sync)
    const toPush = opts?.pushAllAfterPull
      ? [...ALL_LIVE_SYNC_SLOTS]
      : Array.from(pendingDirtySlots);
    pendingDirtySlots.clear();

    if (toPush.length > 0) {
      await pushLiveSyncSlots(toPush);
    }

    const meta = loadSyncMeta();
    setStatus({
      linked: true,
      state: 'live',
      lastSyncedAt: meta.lastSyncedAt || Date.now(),
      lastError: '',
    });
  } catch (err) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    setStatus({
      linked: true,
      state: offline ? 'offline' : 'error',
      lastError: offline ? 'Offline — changes queued safely on device.' : (err as Error).message || 'Live Sync error',
    });
  } finally {
    syncInFlight = false;
  }
  return currentStatus;
}

function disconnectLiveSocket(): void {
  if (wsReconnectTimer) {
    window.clearTimeout(wsReconnectTimer);
    wsReconnectTimer = null;
  }
  if (wsConn) {
    try {
      wsConn.close();
    } catch {}
    wsConn = null;
  }
}

async function connectLiveSocket(): Promise<void> {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
  const key = loadLiveSyncKey();
  if (!key) {
    disconnectLiveSocket();
    return;
  }
  if (navigator.onLine === false) {
    setStatus({ linked: true, state: 'offline' });
    return;
  }
  if (wsConn && (wsConn.readyState === WebSocket.OPEN || wsConn.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    const { vaultId } = await deriveSyncCrypto(key);
    const deviceId = getOrCreateDeviceId();
    const wsBase = getSyncApiBase().replace(/^http/i, 'ws');
    const socket = new WebSocket(`${wsBase}/api/sync/${vaultId}/ws?deviceId=${encodeURIComponent(deviceId)}`);
    wsConn = socket;

    socket.onopen = () => {
      setStatus({ linked: true, state: 'live', lastError: '' });
    };

    socket.onmessage = ev => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type?: string; deviceId?: string };
        if (msg.type === 'sync-ping' && msg.deviceId !== deviceId) {
          void syncNowLive({ fullPull: false, pushAllAfterPull: false });
        }
      } catch {}
    };

    socket.onclose = () => {
      if (wsConn === socket) wsConn = null;
      if (loadLiveSyncKey() && navigator.onLine !== false) {
        wsReconnectTimer = window.setTimeout(() => void connectLiveSocket(), 4500);
      }
    };

    socket.onerror = () => {
      try {
        socket.close();
      } catch {}
    };
  } catch {}
}

export function notifyLiveSyncDirty(slots: LiveSyncSlotId[]): void {
  if (!loadLiveSyncKey()) return;
  for (const s of slots) pendingDirtySlots.add(s);
  if (typeof window === 'undefined') return;
  if (pushDebounceTimer) window.clearTimeout(pushDebounceTimer);
  pushDebounceTimer = window.setTimeout(() => {
    pushDebounceTimer = null;
    void syncNowLive({ fullPull: false, pushAllAfterPull: false });
  }, 1100);
}

export async function linkLiveSyncDevice(rawKey: string): Promise<LiveSyncStatus> {
  saveLiveSyncKey(rawKey);
  setStatus({ linked: true, state: 'syncing', lastError: '' });
  await connectLiveSocket();
  return syncNowLive({ fullPull: true, pushAllAfterPull: true });
}

export function unlinkLiveSyncDevice(): void {
  disconnectLiveSocket();
  clearLiveSyncKey();
  pendingDirtySlots.clear();
  setStatus({ linked: false, state: 'unlinked', lastSyncedAt: null, lastError: '' });
}

export function startLiveSyncEngine(): () => void {
  if (typeof window === 'undefined' || engineStarted) return () => {};
  engineStarted = true;

  const onDirty = (ev: Event) => {
    const detail = (ev as CustomEvent<{ slots?: LiveSyncSlotId[] }>).detail;
    if (detail?.slots?.length) notifyLiveSyncDirty(detail.slots);
  };

  const onWakeOrOnline = () => {
    if (!loadLiveSyncKey()) return;
    if (document.visibilityState === 'hidden') return;
    if (navigator.onLine === false) {
      setStatus({ linked: true, state: 'offline' });
      return;
    }
    void connectLiveSocket();
    void syncNowLive({ fullPull: true, pushAllAfterPull: false });
  };

  const onOffline = () => {
    if (loadLiveSyncKey()) setStatus({ linked: true, state: 'offline' });
  };

  window.addEventListener('pocket-live-sync-dirty', onDirty);
  window.addEventListener('online', onWakeOrOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onWakeOrOnline);

  if (loadLiveSyncKey()) {
    void connectLiveSocket();
    void syncNowLive({ fullPull: true, pushAllAfterPull: false });
  }

  return () => {
    engineStarted = false;
    window.removeEventListener('pocket-live-sync-dirty', onDirty);
    window.removeEventListener('online', onWakeOrOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onWakeOrOnline);
    disconnectLiveSocket();
  };
}
