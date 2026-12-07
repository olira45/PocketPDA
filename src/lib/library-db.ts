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
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(book);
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
