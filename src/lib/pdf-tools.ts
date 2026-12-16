import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Book } from './library-db';
import { lookupVaultBookSlugById, saveBook } from './library-db';
import { isPdfBytes, openVirtualDocument } from './document-adapter';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function readPdf(file: File): Promise<Pick<Book, 'title' | 'author' | 'totalPages' | 'cover'>> {
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const meta = await pdf.getMetadata().catch(() => ({ info: {} as Record<string, string> }));
  const info = (meta?.info ?? {}) as Record<string, string>;
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(900 / base.width, 1200 / base.height, 1.1);
  const scaled = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(scaled.width);
  canvas.height = Math.ceil(scaled.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare a cover preview for this PDF.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: scaled }).promise;
  const cover = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('Could not save the cover preview.'))),
      'image/jpeg',
      0.84
    )
  );
  const totalPages = pdf.numPages;
  await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
  return {
    title: info.Title?.trim() || file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
    author: info.Author?.trim() || '',
    totalPages,
    cover,
  };
}

const EPUB_CACHE_DB = 'pocket-library-epub-cache';
const EPUB_CACHE_STORE = 'epubs';
const epubMemoryCache = new Map<string, Blob>();

function openEpubCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(EPUB_CACHE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(EPUB_CACHE_STORE)) {
        req.result.createObjectStore(EPUB_CACHE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open EPUB cache.'));
  });
}

async function isValidEpubBlob(blob: Blob): Promise<boolean> {
  if (!blob || blob.size < 32) return false;
  if ((blob.type || '').toLowerCase().includes('text/html')) return false;
  const head = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  // ZIP local file header PK\x03\x04 (standard EPUB container)
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) {
    return true;
  }
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(head).trimStart().toLowerCase();
  if (headText.startsWith('<!doctype') || headText.startsWith('<html') || headText.startsWith('<')) {
    return false;
  }
  return false;
}

async function deleteCachedEpubBlob(key: string): Promise<void> {
  epubMemoryCache.delete(key);
  try {
    const db = await openEpubCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(EPUB_CACHE_STORE, 'readwrite');
      tx.objectStore(EPUB_CACHE_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Best-effort cache eviction
  }
}

async function getCachedEpubBlob(key: string): Promise<Blob | null> {
  const mem = epubMemoryCache.get(key);
  if (mem) {
    if (await isValidEpubBlob(mem)) return mem;
    epubMemoryCache.delete(key);
  }
  try {
    const db = await openEpubCacheDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const req = db.transaction(EPUB_CACHE_STORE, 'readonly').objectStore(EPUB_CACHE_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (blob) {
      if (await isValidEpubBlob(blob)) {
        epubMemoryCache.set(key, blob);
        return blob;
      }
      // Evict poisoned/HTML/corrupted IndexedDB cache entry
      await deleteCachedEpubBlob(key);
    }
  } catch {
    // IndexedDB unavailable; continue to Cache API / asset fetch
  }
  return null;
}

async function putCachedEpubBlob(key: string, blob: Blob): Promise<void> {
  epubMemoryCache.set(key, blob);
  try {
    const db = await openEpubCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(EPUB_CACHE_STORE, 'readwrite');
      tx.objectStore(EPUB_CACHE_STORE).put(blob, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    // Best-effort cache write
  }
}

function buildVaultAssetUrls(vaultFile: string, includeRemoteFallback = false): string[] {
  const clean = vaultFile.replace(/^\/+/, '');
  const urls: string[] = [];
  if (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null') {
    urls.push(`${window.location.origin}/books/${clean}`);
  }
  urls.push(`/books/${clean}`);
  if (typeof window === 'undefined' || !window.location?.origin?.startsWith('http')) {
    urls.push(`./books/${clean}`);
  }
  if (includeRemoteFallback) {
    urls.push(`https://pocket-library.o-lira45.workers.dev/books/${clean}`);
  }
  return Array.from(new Set(urls));
}

async function loadVaultEpubBlob(vaultFile: string): Promise<Blob> {
  const clean = vaultFile.replace(/^\/+/, '');
  const cachedIdb = await getCachedEpubBlob(clean);
  if (cachedIdb) return cachedIdb;

  const localCandidates = buildVaultAssetUrls(clean, false);

  if (typeof caches !== 'undefined') {
    try {
      const cacheNames = await caches.keys();
      const targetCaches = Array.from(new Set(['pocket-pda-books-vault-v1', ...cacheNames]));
      for (const name of targetCaches) {
        const cache = await caches.open(name);
        for (const url of localCandidates) {
          const hit = await cache.match(url, { ignoreSearch: true });
          if (!hit) continue;
          const ct = (hit.headers.get('content-type') || '').toLowerCase();
          const blob = await hit.blob();
          if (!ct.includes('text/html') && (await isValidEpubBlob(blob))) {
            await putCachedEpubBlob(clean, blob);
            return blob;
          }
          // Evict poisoned or non-EPUB entry from Cache Storage
          await cache.delete(url, { ignoreSearch: true }).catch(() => false);
        }
      }
    } catch {
      // Cache API unavailable
    }
  }

  const recoverUrl =
    typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? `${window.location.origin}/books/${clean}?recover=${Date.now()}`
      : `/books/${clean}?recover=${Date.now()}`;

  const fetchCandidates = Array.from(
    new Set([...localCandidates, recoverUrl, ...buildVaultAssetUrls(clean, true)])
  );
  for (const url of fetchCandidates) {
    try {
      const resp = await fetch(url, { cache: 'no-store' });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!resp.ok || ct.includes('text/html')) continue;
      const blob = await resp.blob();
      if (!(await isValidEpubBlob(blob))) continue;
      await putCachedEpubBlob(clean, blob);
      // Repair CacheStorage vault entry if available
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open('pocket-pda-books-vault-v1');
          const canonical = localCandidates[0] || `/books/${clean}`;
          await cache.put(
            canonical,
            new Response(blob, {
              status: 200,
              headers: { 'Content-Type': 'application/epub+zip' },
            })
          );
        } catch {}
      }
      return blob;
    } catch {
      // Try next candidate URL
    }
  }

  throw new Error(`Vault file ${clean} could not be loaded as a valid offline EPUB.`);
}

async function parseVaultPointerMeta(blob: Blob): Promise<{ vaultFile: string } | null> {
  if (!blob || blob.size === 0 || blob.size > 4096) return null;
  const ct = (blob.type || '').toLowerCase();
  if (ct !== 'application/vnd.pocket-vault-epub+json' && ct !== 'application/json' && ct !== 'text/plain' && ct !== '') {
    return null;
  }
  try {
    const text = (await blob.text()).trim();
    if (!text.startsWith('{')) return null;
    const parsed = JSON.parse(text) as { vaultFile?: unknown };
    if (typeof parsed?.vaultFile === 'string' && parsed.vaultFile.trim()) {
      return { vaultFile: parsed.vaultFile.trim() };
    }
  } catch {}
  return null;
}

export async function openPdf(book: Book) {
  const meta = await parseVaultPointerMeta(book.pdf);
  if (meta) {
    const epubBlob = await loadVaultEpubBlob(meta.vaultFile);
    return (await openVirtualDocument({ ...book, pdf: epubBlob })) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
  }

  const bytes = new Uint8Array(await book.pdf.arrayBuffer());
  const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!isZip && !isPdfBytes(bytes)) {
    // Self-heal poisoned HTML/corrupted blobs for preloaded vault catalog books
    const catalogSlug = await lookupVaultBookSlugById(book.id);
    if (catalogSlug) {
      const epubBlob = await loadVaultEpubBlob(catalogSlug);
      const pointerBlob = new Blob([JSON.stringify({ vaultFile: catalogSlug })], {
        type: 'application/vnd.pocket-vault-epub+json',
      });
      void saveBook({ ...book, pdf: pointerBlob }).catch(() => {});
      return (await openVirtualDocument({ ...book, pdf: epubBlob })) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
    }
    return (await openVirtualDocument(book)) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
  }
  if (!isPdfBytes(bytes)) {
    return (await openVirtualDocument(book)) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
  }
  return pdfjs.getDocument({ data: bytes.slice(0) }).promise;
}

export async function extractPdfTextFromFile(file: File, maxPages = 20): Promise<string> {
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const pageCount = Math.min(pdf.numPages, maxPages);
  const chunks: string[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = (content.items as Array<{ str?: string }>)
      .map(it => (typeof it.str === 'string' ? it.str : ''))
      .filter(Boolean);
    if (lines.length) chunks.push(lines.join(' '));
  }
  await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
  return chunks.join('\n\n');
}
