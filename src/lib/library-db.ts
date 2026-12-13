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

let seedPromise: Promise<void> | null = null;

export async function seedPreloadedBooksIfNeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existing = await getBooks();
      const existingIds = new Set(existing.map(b => b.id));
      const res = await fetch('/packs/books-rag-index.json');
      if (!res.ok) return;
      const rag = await res.json() as { chunks?: Array<{ book: string; title: string; page: number }> };
      const chunks = Array.isArray(rag.chunks) ? rag.chunks : [];
      const byBook = new Map<string, { title: string; author: string; maxPage: number }>();
      for (const c of chunks) {
        if (!c.book) continue;
        const raw = c.title || c.book.replace(/\.epub$/i, '');
        const parts = raw.split(' — ');
        const title = parts[0]?.trim() || raw;
        const author = parts.slice(1).join(' — ').trim() || 'Pocket Library';
        const prev = byBook.get(c.book);
        byBook.set(c.book, {
          title,
          author,
          maxPage: Math.max(prev?.maxPage ?? 12, (c.page || 1) * 4),
        });
      }

      let idx = 0;
      for (const [fileName, meta] of byBook.entries()) {
        const id = `vault-epub-${fileName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        if (existingIds.has(id)) continue;
        // Store a lightweight pointer blob; openPdf() fetches /books/<fileName> lazily on open
        const pointerBlob = new Blob([JSON.stringify({ vaultFile: fileName })], { type: 'application/vnd.pocket-vault-epub+json' });
        await saveBook({
          id,
          title: meta.title,
          author: meta.author,
          genre: 'Foundational Vault',
          tags: ['epub', 'vault'],
          pdf: pointerBlob,
          cover: makeCleanCoverBlob(meta.title, meta.author),
          totalPages: meta.maxPage,
          currentPage: 1,
          addedAt: Date.now() - idx * 1000,
          lastReadAt: null,
        });
        idx += 1;
      }
    } catch {
      // Offline fallback if index not yet fetched
    }
  })();
  return seedPromise;
}
