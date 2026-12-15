import type { AppLang } from './i18n';
import type { SubjectId } from './learning-hub';

export const OFFLINE_VAULT_VERSION = '2.5.0';
const VAULT_DB_NAME = 'pocket-offline-vault-v2';
const VAULT_DB_VERSION = 2;
const STORE_META = 'meta';
const STORE_BIBLE = 'bible';
const STORE_LEXICON_SHARDS = 'lexicon_shards';
const STORE_PRIMERS = 'primers';
const META_KEY = 'vault-status';

export interface OfflineBibleBook {
  id: number;
  abbrev: string;
  name: string;
  key: string; // lowercased book name
  testament: 'OT' | 'NT';
  chapters: string[][];
}

export interface OfflineLexiconEntry {
  key: string; // `${lang}:${word}`
  w: string;
  l: AppLang;
  p: string;
  d: string;
  s?: string[];
  g?: string;
}

export interface LexiconShardRecord {
  shardKey: string;
  entries: OfflineLexiconEntry[];
}

export interface OfflineSubjectPrimer {
  id: SubjectId;
  title: string;
  foundationalConcepts: Array<{ term: string; summary: string; example: string }>;
  keyThinkers: Array<{ name: string; era: string; contribution: string }>;
  primaryFrameworks: Array<{ title: string; steps: string[] }>;
  logicalFallaciesAndLenses: Array<{ name: string; description: string; checkQuestion: string }>;
  timeline: Array<{ period: string; milestone: string }>;
  seminarGuides: Array<{ title: string; prompt: string; takeaways: string[] }>;
}

export interface OfflineVaultMeta {
  key: string;
  version: string;
  unpackedAt: number;
  bibleBooks: number;
  bibleChapters: number;
  bibleVerses: number;
  lexiconEntries: number;
  primerSubjects: number;
  totalPackBytes: number;
}

export interface OfflineVaultStatus {
  ready: boolean;
  unpacking: boolean;
  version: string;
  bibleBooks: number;
  bibleVerses: number;
  lexiconEntries: number;
  primerSubjects: number;
  totalPackMb: number;
  persisted: boolean | null;
  error?: string;
}

let unpackingPromise: Promise<OfflineVaultStatus> | null = null;
let cachedPersisted: boolean | null = null;
let lastError = '';

function foldLexiconAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export function lexiconShardKey(rawWord: string): string {
  const clean = foldLexiconAccents(rawWord.trim());
  const p2 = clean.slice(0, 2);
  return /^[a-z]{2}$/.test(p2) ? p2 : 'other';
}

export function isIosSafariPwa(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  return !/Android/i.test(ua);
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        // Purge legacy unsharded lexicon store so storage never doubles
        if (db.objectStoreNames.contains('lexicon')) {
          db.deleteObjectStore('lexicon');
        }
        if (!db.objectStoreNames.contains(STORE_META)) db.createObjectStore(STORE_META, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_BIBLE)) db.createObjectStore(STORE_BIBLE, { keyPath: 'key' });
        if (!db.objectStoreNames.contains(STORE_LEXICON_SHARDS)) {
          db.createObjectStore(STORE_LEXICON_SHARDS, { keyPath: 'shardKey' });
        }
        if (!db.objectStoreNames.contains(STORE_PRIMERS)) db.createObjectStore(STORE_PRIMERS, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

async function idbGetAll<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise(resolve => {
    try {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbClearStore(db: IDBDatabase, storeName: string): Promise<void> {
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbPutBatch<T>(db: IDBDatabase, storeName: string, items: T[], chunkSize = 15): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    const slice = items.slice(i, i + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of slice) store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error(`IndexedDB write failed for ${storeName}`));
    });
    // Yield explicitly between chunked transactions to keep iOS Safari WebKit memory flat
    await new Promise<void>(r => setTimeout(r, 0));
  }
}

export async function requestPersistentStorageShield(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    const already = await navigator.storage.persisted?.();
    if (already) {
      cachedPersisted = true;
      return true;
    }
    const granted = await navigator.storage.persist();
    cachedPersisted = Boolean(granted);
    return cachedPersisted;
  } catch {
    return false;
  }
}

export async function checkPersistentStorageStatus(): Promise<boolean | null> {
  if (cachedPersisted !== null) return cachedPersisted;
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return null;
  try {
    cachedPersisted = await navigator.storage.persisted();
    return cachedPersisted;
  } catch {
    return null;
  }
}

export async function getOfflineVaultStatus(): Promise<OfflineVaultStatus> {
  const persisted = await checkPersistentStorageStatus();
  const db = await openVaultDb();
  if (!db) {
    return {
      ready: false,
      unpacking: Boolean(unpackingPromise),
      version: OFFLINE_VAULT_VERSION,
      bibleBooks: 0,
      bibleVerses: 0,
      lexiconEntries: 0,
      primerSubjects: 0,
      totalPackMb: 0,
      persisted,
      error: lastError || undefined,
    };
  }
  const meta = await idbGet<OfflineVaultMeta>(db, STORE_META, META_KEY);
  const ready = Boolean(
    meta &&
      meta.version === OFFLINE_VAULT_VERSION &&
      meta.bibleBooks >= 66 &&
      meta.lexiconEntries >= 1000 &&
      meta.primerSubjects >= 6
  );
  return {
    ready,
    unpacking: Boolean(unpackingPromise),
    version: meta?.version || OFFLINE_VAULT_VERSION,
    bibleBooks: meta?.bibleBooks || 0,
    bibleVerses: meta?.bibleVerses || 0,
    lexiconEntries: meta?.lexiconEntries || 0,
    primerSubjects: meta?.primerSubjects || 0,
    totalPackMb: meta?.totalPackBytes ? Number((meta.totalPackBytes / (1024 * 1024)).toFixed(2)) : 0,
    persisted,
    error: lastError || undefined,
  };
}

async function fetchPackWithBytes<T>(url: string): Promise<{ data: T; bytes: number }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url} (${res.status})`);
  const ct = (res.headers?.get('content-type') || '').toLowerCase();
  if (ct && !ct.includes('application/json') && !ct.includes('text/plain')) {
    throw new Error(`Unexpected response format for ${url}`);
  }
  const txt = await res.text();
  if (txt.trimStart().startsWith('<')) {
    throw new Error(`Received HTML instead of JSON pack for ${url}`);
  }
  return { data: JSON.parse(txt) as T, bytes: txt.length };
}

export async function ensureOfflinePacksUnpacked(force = false): Promise<OfflineVaultStatus> {
  if (unpackingPromise && !force) return unpackingPromise;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return getOfflineVaultStatus();
  }

  unpackingPromise = (async () => {
    lastError = '';
    const db = await openVaultDb();
    if (!db) return getOfflineVaultStatus();

    const existing = await idbGet<OfflineVaultMeta>(db, STORE_META, META_KEY);
    if (!force) {
      if (
        existing &&
        existing.version === OFFLINE_VAULT_VERSION &&
        existing.bibleBooks >= 66 &&
        existing.lexiconEntries >= 1000 &&
        existing.primerSubjects >= 6
      ) {
        return getOfflineVaultStatus();
      }
    }

    try {
      // Clear legacy/previous static pack stores before sequential unpack so IndexedDB never doubles
      await idbClearStore(db, STORE_BIBLE);
      await idbClearStore(db, STORE_LEXICON_SHARDS);
      await idbClearStore(db, STORE_PRIMERS);

      let totalPackBytes = 0;

      // 1. Strict Sequential Pack Unpack: 66-book Bible (stored as 66 book records)
      const bibleRes = await fetchPackWithBytes<{
        bookCount: number;
        chapterCount: number;
        verseCount: number;
        books: Array<{ id: number; abbrev: string; name: string; testament: 'OT' | 'NT'; chapters: string[][] }>;
      }>('/packs/bible-full.json');
      totalPackBytes += bibleRes.bytes;
      const bibleItems: OfflineBibleBook[] = bibleRes.data.books.map(b => ({
        ...b,
        key: b.name.toLowerCase(),
      }));
      await idbPutBatch(db, STORE_BIBLE, bibleItems, 11);
      const bibleCount = bibleItems.length;
      const chapterCount = bibleRes.data.chapterCount || 1189;
      const verseCount = bibleRes.data.verseCount || 31102;

      await new Promise<void>(r => setTimeout(r, 0));

      // 2. Strict Sequential Pack Unpack: Sharded Academic Lexicon (2-letter prefix buckets aa..zz + other)
      const lexiconRes = await fetchPackWithBytes<{
        entryCount: number;
        entries: Array<{ w: string; l: AppLang; p: string; d: string; s?: string[]; g?: string }>;
      }>('/packs/lexicon-academic.json');
      totalPackBytes += lexiconRes.bytes;
      const shardMap = new Map<string, OfflineLexiconEntry[]>();
      let lexCount = 0;
      for (const e of lexiconRes.data.entries) {
        const lowerW = e.w.toLowerCase();
        const sk = lexiconShardKey(lowerW);
        let bucket = shardMap.get(sk);
        if (!bucket) {
          bucket = [];
          shardMap.set(sk, bucket);
        }
        bucket.push({ ...e, key: `${e.l}:${lowerW}` });
        lexCount += 1;
      }
      const shardRecords: LexiconShardRecord[] = Array.from(shardMap.entries()).map(([shardKey, entries]) => ({
        shardKey,
        entries,
      }));
      shardMap.clear();
      await idbPutBatch(db, STORE_LEXICON_SHARDS, shardRecords, 35);

      await new Promise<void>(r => setTimeout(r, 0));

      // 3. Strict Sequential Pack Unpack: Learning Hub Subject Primers
      const primersRes = await fetchPackWithBytes<{
        subjectCount: number;
        subjects: Record<SubjectId, Omit<OfflineSubjectPrimer, 'id'>>;
      }>('/packs/learning-primers.json');
      totalPackBytes += primersRes.bytes;
      const primerItems: OfflineSubjectPrimer[] = (
        Object.keys(primersRes.data.subjects) as SubjectId[]
      ).map(id => ({
        id,
        ...primersRes.data.subjects[id],
      }));
      await idbPutBatch(db, STORE_PRIMERS, primerItems, 6);

      const meta: OfflineVaultMeta = {
        key: META_KEY,
        version: OFFLINE_VAULT_VERSION,
        unpackedAt: Date.now(),
        bibleBooks: bibleCount,
        bibleChapters: chapterCount,
        bibleVerses: verseCount,
        lexiconEntries: lexCount,
        primerSubjects: primerItems.length,
        totalPackBytes,
      };
      await idbPutBatch(db, STORE_META, [meta], 1);
    } catch (err) {
      lastError = (err as Error)?.message || 'Could not unpack offline packs.';
    } finally {
      unpackingPromise = null;
    }
    return getOfflineVaultStatus();
  })();

  return unpackingPromise;
}

export function scheduleBackgroundVaultUnpack(): void {
  if (typeof window === 'undefined') return;
  const run = () => {
    void requestPersistentStorageShield();
    void ensureOfflinePacksUnpacked(false);
  };
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void };
  window.setTimeout(() => {
    if (w.requestIdleCallback) {
      w.requestIdleCallback(run, { timeout: 3000 });
    } else {
      run();
    }
  }, 1000);
}

const BOOK_ALIASES: Record<string, string> = {
  psalm: 'psalms',
  ps: 'psalms',
  psa: 'psalms',
  gen: 'genesis',
  ex: 'exodus',
  exod: 'exodus',
  lev: 'leviticus',
  num: 'numbers',
  deut: 'deuteronomy',
  josh: 'joshua',
  judg: 'judges',
  '1 sam': '1 samuel',
  '2 sam': '2 samuel',
  '1 kgs': '1 kings',
  '2 kgs': '2 kings',
  '1 chr': '1 chronicles',
  '2 chr': '2 chronicles',
  neh: 'nehemiah',
  prov: 'proverbs',
  eccl: 'ecclesiastes',
  song: 'song of solomon',
  isa: 'isaiah',
  jer: 'jeremiah',
  lam: 'lamentations',
  ezek: 'ezekiel',
  dan: 'daniel',
  matt: 'matthew',
  mt: 'matthew',
  mk: 'mark',
  lk: 'luke',
  jn: 'john',
  rom: 'romans',
  '1 cor': '1 corinthians',
  '2 cor': '2 corinthians',
  gal: 'galatians',
  eph: 'ephesians',
  phil: 'philippians',
  col: 'colossians',
  '1 thess': '1 thessalonians',
  '2 thess': '2 thessalonians',
  '1 tim': '1 timothy',
  '2 tim': '2 timothy',
  heb: 'hebrews',
  jas: 'james',
  '1 pet': '1 peter',
  '2 pet': '2 peter',
  '1 jn': '1 john',
  '2 jn': '2 john',
  '3 jn': '3 john',
  rev: 'revelation',
};

export async function lookupOfflineBiblePassage(
  reference: string
): Promise<{ reference: string; text: string; translation: string } | null> {
  const db = await openVaultDb();
  if (!db) return null;
  const clean = reference.trim();
  const m = clean.match(/^([123]?\s*[A-Za-z\s]+?)\s+(\d{1,3})(?::(\d{1,3})(?:\s*[–-]\s*(\d{1,3}))?)?$/);
  if (!m) return null;

  const rawBook = m[1].replace(/\s+/g, ' ').trim().toLowerCase();
  const bookKey = BOOK_ALIASES[rawBook] || rawBook;
  const chapNum = Number(m[2]);
  const vStart = m[3] ? Number(m[3]) : null;
  const vEnd = m[4] ? Number(m[4]) : vStart;

  let book = await idbGet<OfflineBibleBook>(db, STORE_BIBLE, bookKey);
  if (!book) {
    const all = await idbGetAll<OfflineBibleBook>(db, STORE_BIBLE);
    book = all.find(b => b.key === bookKey || b.key.startsWith(bookKey) || b.abbrev.toLowerCase() === bookKey);
  }
  if (!book) return null;

  const chapterVerses = book.chapters[chapNum - 1];
  if (!chapterVerses || chapterVerses.length === 0) return null;

  if (vStart === null) {
    const text = chapterVerses.map((v, idx) => `${idx + 1} ${v}`).join(' ');
    return {
      reference: `${book.name} ${chapNum}`,
      text,
      translation: 'KJV (Offline Vault)',
    };
  }

  const from = Math.max(1, Math.min(chapterVerses.length, vStart));
  const to = Math.max(from, Math.min(chapterVerses.length, vEnd ?? from));
  const slice = chapterVerses.slice(from - 1, to);
  const text =
    from === to
      ? slice[0]
      : slice.map((v, idx) => `${from + idx} ${v}`).join(' ');

  return {
    reference: `${book.name} ${chapNum}:${from}${to > from ? `–${to}` : ''}`,
    text,
    translation: 'KJV (Offline Vault)',
  };
}

export async function searchOfflineBiblePack(
  query: string,
  maxResults = 6
): Promise<Array<{ reference: string; text: string }>> {
  const db = await openVaultDb();
  if (!db) return [];
  const clean = query.trim().toLowerCase();
  const terms = clean
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3);
  if (terms.length === 0) return [];

  const allBooks = await idbGetAll<OfflineBibleBook>(db, STORE_BIBLE);
  if (allBooks.length === 0) return [];

  const matches: Array<{ score: number; reference: string; text: string }> = [];
  for (const book of allBooks) {
    for (let c = 0; c < book.chapters.length; c++) {
      const verses = book.chapters[c];
      for (let v = 0; v < verses.length; v++) {
        const txt = verses[v];
        const low = txt.toLowerCase();
        let score = 0;
        for (const t of terms) {
          if (low.includes(t)) score += 1;
        }
        if (score === 0) continue;
        if (clean.length >= 5 && low.includes(clean)) score += 3;
        if (score >= Math.min(2, terms.length)) {
          matches.push({
            score,
            reference: `${book.name} ${c + 1}:${v + 1}`,
            text: txt,
          });
        }
      }
    }
  }
  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, maxResults)
    .map(({ reference, text }) => ({ reference, text }));
}

export async function lookupOfflineLexiconPack(
  rawWord: string,
  lang: AppLang = 'en'
): Promise<OfflineLexiconEntry | null> {
  const db = await openVaultDb();
  if (!db) return null;
  const clean = rawWord.trim().toLowerCase();
  if (!clean) return null;

  const shard = await idbGet<LexiconShardRecord>(db, STORE_LEXICON_SHARDS, lexiconShardKey(clean));
  if (!shard?.entries?.length) return null;

  const langKey = `${lang}:${clean}`;
  const exact = shard.entries.find(e => e.key === langKey);
  if (exact) return exact;

  const foldedClean = foldLexiconAccents(clean);
  const foldedMatch = shard.entries.find(
    e => e.l === lang && foldLexiconAccents(e.w) === foldedClean
  );
  return foldedMatch ?? null;
}

export async function lookupOfflineCrossEquivalent(
  rawEnglishWord: string,
  targetLang: AppLang
): Promise<OfflineLexiconEntry | null> {
  if (targetLang === 'en') return null;
  const db = await openVaultDb();
  if (!db) return null;
  const clean = foldLexiconAccents(rawEnglishWord.trim());
  if (!clean) return null;

  const allShards = await idbGetAll<LexiconShardRecord>(db, STORE_LEXICON_SHARDS);
  const needleA = `en: ${clean}`;
  const needleB = `en : ${clean}`;
  for (const shard of allShards) {
    for (const item of shard.entries) {
      if (item.l !== targetLang || !item.g) continue;
      const gLow = foldLexiconAccents(item.g);
      if (
        gLow.includes(`${needleA} `) ||
        gLow.endsWith(needleA) ||
        gLow.includes(`${needleB} `) ||
        gLow.endsWith(needleB) ||
        gLow.includes(`${needleA} ·`) ||
        gLow.includes(`${needleB} ·`)
      ) {
        return item;
      }
    }
  }
  return null;
}

export async function searchOfflineLexiconPack(
  query: string,
  lang?: AppLang,
  limit = 8
): Promise<OfflineLexiconEntry[]> {
  const db = await openVaultDb();
  if (!db) return [];
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  // Read strictly the prefix shard first for O(1) memory-safe iOS Safari queries
  const primaryShard = await idbGet<LexiconShardRecord>(db, STORE_LEXICON_SHARDS, lexiconShardKey(q));
  const pool: OfflineLexiconEntry[] = primaryShard?.entries ? [...primaryShard.entries] : [];

  const scored: Array<{ score: number; item: OfflineLexiconEntry }> = [];
  for (const item of pool) {
    if (lang && item.l !== lang) continue;
    const wLow = item.w.toLowerCase();
    const dLow = item.d.toLowerCase();
    let score = 0;
    if (wLow === q) score += 20;
    else if (wLow.startsWith(q)) score += 10;
    else if (wLow.includes(q)) score += 5;
    else if (item.g?.toLowerCase().includes(q) || dLow.includes(q)) score += 2;
    if (score > 0) scored.push({ score, item });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.item.w.localeCompare(b.item.w))
    .slice(0, limit)
    .map(s => s.item);
}

export async function getOfflineSubjectPrimer(subjectId: SubjectId): Promise<OfflineSubjectPrimer | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return (await idbGet<OfflineSubjectPrimer>(db, STORE_PRIMERS, subjectId)) ?? null;
}

export async function getAllOfflineSubjectPrimers(): Promise<OfflineSubjectPrimer[]> {
  const db = await openVaultDb();
  if (!db) return [];
  return idbGetAll<OfflineSubjectPrimer>(db, STORE_PRIMERS);
}
