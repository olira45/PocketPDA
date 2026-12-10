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
