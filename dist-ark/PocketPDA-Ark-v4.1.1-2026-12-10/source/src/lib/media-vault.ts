import { useEffect, useState } from 'react';

const MEDIA_DB_NAME = 'pocket-note-media-db';
const MEDIA_STORE = 'media';
const IDB_MEDIA_PREFIX = 'idb-media://';
const resolvedUrlCache = new Map<string, string>();

interface StoredMediaRecord {
  id: string;
  kind: 'audio' | 'photo';
  blob: Blob;
  createdAt: number;
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(MEDIA_STORE)) {
          req.result.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}

export function isIndexedMediaRef(value?: string): boolean {
  return Boolean(value && value.startsWith(IDB_MEDIA_PREFIX));
}

export async function saveNoteMediaBlob(
  kind: 'audio' | 'photo',
  input: string | Blob
): Promise<string> {
  if (typeof input === 'string' && isIndexedMediaRef(input)) return input;
  const db = await openMediaDb();
  if (!db) {
    if (typeof input === 'string') return input;
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error ?? new Error('Could not read media blob.'));
      reader.readAsDataURL(input);
    });
  }

  const blob = typeof input === 'string' ? await dataUrlToBlob(input) : input;
  const id = `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ref = `${IDB_MEDIA_PREFIX}${id}`;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    tx.objectStore(MEDIA_STORE).put({ id, kind, blob, createdAt: Date.now() } as StoredMediaRecord);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not store note media.'));
  });

  if (typeof URL !== 'undefined' && URL.createObjectURL) {
    resolvedUrlCache.set(ref, URL.createObjectURL(blob));
  }
  return ref;
}

export async function resolveNoteMediaUrl(refOrDataUrl?: string): Promise<string | undefined> {
  if (!refOrDataUrl) return undefined;
  if (!isIndexedMediaRef(refOrDataUrl)) return refOrDataUrl;
  const cached = resolvedUrlCache.get(refOrDataUrl);
  if (cached) return cached;

  const db = await openMediaDb();
  if (!db) return undefined;
  const id = refOrDataUrl.slice(IDB_MEDIA_PREFIX.length);
  const rec = await new Promise<StoredMediaRecord | undefined>(resolve => {
    try {
      const tx = db.transaction(MEDIA_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_STORE).get(id);
      req.onsuccess = () => resolve(req.result as StoredMediaRecord | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
  if (!rec?.blob || typeof URL === 'undefined' || !URL.createObjectURL) return undefined;
  const objectUrl = URL.createObjectURL(rec.blob);
  resolvedUrlCache.set(refOrDataUrl, objectUrl);
  return objectUrl;
}

export function useResolvedMediaUrl(refOrDataUrl?: string): string | undefined {
  const [url, setUrl] = useState<string | undefined>(() => {
    if (!refOrDataUrl) return undefined;
    if (!isIndexedMediaRef(refOrDataUrl)) return refOrDataUrl;
    return resolvedUrlCache.get(refOrDataUrl);
  });

  useEffect(() => {
    if (!refOrDataUrl) {
      setUrl(undefined);
      return;
    }
    if (!isIndexedMediaRef(refOrDataUrl)) {
      setUrl(refOrDataUrl);
      return;
    }
    const cached = resolvedUrlCache.get(refOrDataUrl);
    if (cached) {
      setUrl(cached);
      return;
    }
    let cancelled = false;
    void resolveNoteMediaUrl(refOrDataUrl).then(resolved => {
      if (!cancelled) setUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [refOrDataUrl]);

  return url;
}
