export interface Book {
  id: string;
  title: string;
  author: string;
  genre: string;
  tags: string[];
  pdf: Blob;
  cover: Blob;
  totalPages: number;
  currentPage: number;
  addedAt: number;
  lastReadAt: number | null;
  publisher?: string;
  year?: string;
  edition?: string;
  isbnOrDoi?: string;
  examDate?: string;
}

const DB_NAME = 'pocket-library';
const STORE = 'books';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open your local library.'));
  });
}

export async function getBooks(): Promise<Book[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve((request.result as Book[]) || []);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBook(book: Book): Promise<void> {
  // Auto-relink synced shelf bookmark when a PDF is freshly imported onto a second device
  let bookToSave = book;
  if (book.currentPage <= 1) {
    try {
      const raw = localStorage.getItem('pocket-library-shelf-bookmarks-v1');
      if (raw) {
        const list = JSON.parse(raw) as Array<{ title: string; totalPages: number; currentPage: number; lastReadAt: number | null; notesRaw?: string | null; author?: string; genre?: string }>;
        const match = Array.isArray(list)
          ? list.find(b => b.title.trim().toLowerCase() === book.title.trim().toLowerCase() && b.totalPages === book.totalPages) ||
            list.find(b => b.title.trim().toLowerCase() === book.title.trim().toLowerCase())
          : undefined;
        if (match) {
          bookToSave = {
            ...book,
            currentPage: Math.min(book.totalPages, Math.max(1, match.currentPage || 1)),
            lastReadAt: match.lastReadAt ?? book.lastReadAt,
            author: book.author || match.author || '',
            genre: book.genre === 'Imported' && match.genre ? match.genre : book.genre,
          };
          if (match.notesRaw && !localStorage.getItem(`pocket-library-notes-${book.id}`)) {
            localStorage.setItem(`pocket-library-notes-${book.id}`, match.notesRaw);
          }
        }
      }
    } catch {}
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(bookToSave);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteBook(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getBook(id: string): Promise<Book | undefined> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result as Book | undefined);
    request.onerror = () => reject(request.error);
  });
}

export function storageMessage(error: unknown): string {
  const e = error as DOMException;
  if (e?.name === 'QuotaExceededError') {
    return 'Your device is low on storage. Free up space and try importing this PDF again.';
  }
  return e?.message || 'This change could not be saved on this device. Please try again.';
}


export interface PreloadedBookManifestEntry {
  id: string;
  fileName: string;
  title: string;
  author: string;
  genre: string;
  totalPages: number;
}

function makeCleanCoverBlob(title: string, author: string): Blob {
  const safeTitle = title.replace(/[<>&"']/g, '').slice(0, 64);
  const safeAuthor = (author || 'Pocket Library Vault').replace(/[<>&"']/g, '').slice(0, 44);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1e352f"/>
        <stop offset="100%" stop-color="#101c19"/>
      </linearGradient>
    </defs>
    <rect width="360" height="480" rx="18" fill="url(#g)"/>
    <rect x="20" y="20" width="320" height="440" rx="12" fill="none" stroke="#d4af6a" stroke-opacity="0.45" stroke-width="2"/>
    <text x="36" y="72" fill="#d4af6a" font-family="Georgia, serif" font-size="13" font-weight="bold" letter-spacing="2">POCKET LIBRARY</text>
    <foreignObject x="36" y="108" width="288" height="230">
      <div xmlns="http://www.w3.org/1999/xhtml" style="color:#f7f3e8;font-family:Georgia,serif;font-size:24px;font-weight:bold;line-height:1.28;">${safeTitle}</div>
    </foreignObject>
    <text x="36" y="424" fill="#c7d2cc" font-family="system-ui, sans-serif" font-size="14">${safeAuthor}</text>
  </svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

const CATALOG_CACHE_KEY = 'pocket-library-books-catalog-v1';

type CatalogBookEntry = {
  id: string;
  slugFile: string;
  title: string;
  author: string;
  totalPages: number;
};

async function loadBooksCatalog(): Promise<CatalogBookEntry[]> {
  const candidates: string[] = [];
  if (typeof document !== 'undefined' && document.baseURI) {
    try {
      candidates.push(new URL('packs/books-catalog.json', document.baseURI).toString());
    } catch {}
  }
  candidates.push('./packs/books-catalog.json', '/packs/books-catalog.json');

  for (const url of Array.from(new Set(candidates))) {
    try {
      const res = await fetch(url);
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || ct.includes('text/html')) continue;
      const data = (await res.json()) as { books?: CatalogBookEntry[] };
      if (Array.isArray(data.books) && data.books.length > 0) {
        try {
          localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(data.books));
        } catch {}
        return data.books;
      }
    } catch {
      // Try next URL or localStorage cache
    }
  }

  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CatalogBookEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [];
}

export async function lookupVaultBookSlugById(bookId: string): Promise<string | null> {
  if (!bookId) return null;
  const catalog = await loadBooksCatalog();
  const match = catalog.find(item => item.id === bookId);
  return match?.slugFile ?? null;
}

let seedPromise: Promise<void> | null = null;

async function isCorruptedOrInvalidPreloadedBlob(blob: Blob | undefined, expectedSlugFile: string): Promise<boolean> {
  if (!blob || blob.size === 0) return true;
  const ct = (blob.type || '').toLowerCase();
  if (ct.includes('text/html')) return true;

  if (ct === 'application/vnd.pocket-vault-epub+json') {
    try {
      const text = await blob.text();
      const parsed = JSON.parse(text) as { vaultFile?: string };
      return parsed?.vaultFile !== expectedSlugFile;
    } catch {
      return true;
    }
  }

  try {
    const head = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
    // Valid inline ZIP/EPUB (PK\x03\x04) or PDF (%PDF-)
    if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return false;
    if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2d) return false;
    const headText = new TextDecoder('utf-8', { fatal: false }).decode(head).trimStart().toLowerCase();
    if (headText.startsWith('<!doctype') || headText.startsWith('<html') || headText.startsWith('<')) return true;
  } catch {
    return true;
  }
  return true;
}

export async function seedPreloadedBooksIfNeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existing = await getBooks();
      const existingById = new Map<string, Book>();
      for (const b of existing) {
        if (b.id.startsWith('vault-epub-')) {
          await deleteBook(b.id);
        } else {
          existingById.set(b.id, b);
        }
      }
      const list = await loadBooksCatalog();
      if (list.length === 0) {
        seedPromise = null;
        return;
      }
      let idx = 0;
      for (const item of list) {
        const current = existingById.get(item.id);
        const pointerBlob = new Blob([JSON.stringify({ vaultFile: item.slugFile })], {
          type: 'application/vnd.pocket-vault-epub+json',
        });

        if (current) {
          const badPages = !current.totalPages || current.totalPages <= 2;
          const badBlob = await isCorruptedOrInvalidPreloadedBlob(current.pdf, item.slugFile);
          if (badPages || badBlob) {
            await saveBook({
              ...current,
              title: current.title || item.title,
              author: current.author || item.author,
              pdf: badBlob ? pointerBlob : current.pdf,
              cover: current.cover && current.cover.size > 0 ? current.cover : makeCleanCoverBlob(item.title, item.author),
              totalPages: badPages && item.totalPages > 2 ? item.totalPages : current.totalPages,
              currentPage: Math.min(Math.max(1, current.currentPage || 1), item.totalPages || 1),
            });
          }
          continue;
        }

        await saveBook({
          id: item.id,
          title: item.title,
          author: item.author,
          genre: 'Foundational Vault',
          tags: ['epub', 'vault'],
          pdf: pointerBlob,
          cover: makeCleanCoverBlob(item.title, item.author),
          totalPages: item.totalPages,
          currentPage: 1,
          addedAt: Date.now() - idx * 1000,
          lastReadAt: null,
        });
        idx += 1;
      }
    } catch {
      // Allow re-hydration on next call if seeding failed
      seedPromise = null;
    }
  })();
  return seedPromise;
}
