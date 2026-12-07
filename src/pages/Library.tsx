import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { BookOpen, Search, Plus, LayoutGrid, List, SlidersHorizontal, ChevronDown, Pencil, X, Upload, ShieldCheck, FolderOpen, Library as LibraryIcon, Clock3, Moon, Sun, FileText, Download, CalendarCheck2 } from 'lucide-react';
import type { Book } from '../lib/library-db';
import { deleteBook, getBooks, saveBook, storageMessage } from '../lib/library-db';
import { openPdf, readPdf } from '../lib/pdf-tools';
import { exportDownloadFile, loadPdaStore, savePdaStore, syncAllNativeReminders, type PdaStore } from '../lib/pda-db';
import BookEditor from '../components/BookEditor';
import { useTheme } from '../lib/theme';

const filters = ['Everything', 'In progress', 'Finished'];
const sorts = [
  ['recent', 'Recently Read'], ['added', 'Date Added'], ['title', 'Title A–Z'], ['author', 'Author A–Z'], ['genre', 'Genre A–Z'],
];

const SEARCH_DB = 'pocket-library-search-index';
const SEARCH_STORE = 'bookText';
interface IndexedBookText { id: string; pages: string[]; }
interface SearchHit { bookId: string; title: string; author: string; page: number; snippet: string; }
interface BackupBookMeta {
  title: string; author: string; genre: string; tags: string[];
  totalPages: number; currentPage: number; addedAt: number; lastReadAt: number | null;
  notesRaw?: string | null;
}
interface LibraryBackup {
  version: 1; exportedAt: string; readerPrefs?: string | null; books: BackupBookMeta[]; pda?: PdaStore;
}

function openSearchDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SEARCH_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(SEARCH_STORE)) req.result.createObjectStore(SEARCH_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllIndexedIds(): Promise<Set<string>> {
  const db = await openSearchDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_STORE, 'readonly');
    const req = tx.objectStore(SEARCH_STORE).getAllKeys();
    req.onsuccess = () => resolve(new Set((req.result as string[]).map(String)));
    req.onerror = () => reject(req.error);
  });
}

async function getAllIndexedTexts(): Promise<IndexedBookText[]> {
  const db = await openSearchDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_STORE, 'readonly');
    const req = tx.objectStore(SEARCH_STORE).getAll();
    req.onsuccess = () => resolve((req.result as IndexedBookText[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function saveIndexedText(entry: IndexedBookText): Promise<void> {
  const db = await openSearchDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_STORE, 'readwrite');
    tx.objectStore(SEARCH_STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function renderSnippet(snippet: string, term: string) {
  const q = term.trim();
  if (!q) return snippet;
  const idx = snippet.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return snippet;
  return (
    <>
      {snippet.slice(0, idx)}
      <mark className="rounded bg-[#fef08a] px-0.5 text-[#2c2508]">{snippet.slice(idx, idx + q.length)}</mark>
      {snippet.slice(idx + q.length)}
    </>
  );
}

export default function Library() {
  const { isDark, toggleTheme } = useTheme();
  const [, setLocation] = useLocation();
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [author, setAuthor] = useState('All authors');
  const [genre, setGenre] = useState('All genres');
  const [tag, setTag] = useState('All folders');
  const [filter, setFilter] = useState('Everything');
  const [sort, setSort] = useState('recent');
  const [view, setView] = useState<'grid'|'list'>('grid');
  const [editing, setEditing] = useState<Book | null>(null);
  const [toast, setToast] = useState('');
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [importError, setImportError] = useState('');
  const [showFullSearch, setShowFullSearch] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [fullQuery, setFullQuery] = useState('');
  const [indexedIds, setIndexedIds] = useState<Set<string>>(new Set());
  const [indexing, setIndexing] = useState(false);
  const [indexStatus, setIndexStatus] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [searchingText, setSearchingText] = useState(false);
  const cancelIndexRef = useRef(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const backupRef = useRef<HTMLInputElement>(null);
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    try { setBooks(await getBooks()); } catch (e) { setImportError(storageMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    void getAllIndexedIds().then(setIndexedIds).catch(() => {});
  }, [books.length]);
  useEffect(() => {
    const urls: Record<string, string> = {};
    books.forEach(b => { urls[b.id] = URL.createObjectURL(b.cover); });
    setCoverUrls(urls);
    return () => Object.values(urls).forEach(URL.revokeObjectURL);
  }, [books]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(''), 3300); return () => window.clearTimeout(t); }, [toast]);

  useEffect(() => {
    if (!showFullSearch) return;
    const term = fullQuery.trim().toLowerCase();
    if (term.length < 2) { setSearchHits([]); return; }
    let cancelled = false;
    setSearchingText(true);
    const timer = window.setTimeout(() => {
      void getAllIndexedTexts().then(entries => {
        if (cancelled) return;
        const bookMap = new Map(books.map(b => [b.id, b]));
        const hits: SearchHit[] = [];
        for (const entry of entries) {
          const b = bookMap.get(entry.id);
          if (!b) continue;
          for (let i = 0; i < entry.pages.length; i++) {
            const text = entry.pages[i];
            const idx = text.toLowerCase().indexOf(term);
            if (idx !== -1) {
              const start = Math.max(0, idx - 45);
              const end = Math.min(text.length, idx + term.length + 75);
              const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
              hits.push({ bookId: b.id, title: b.title, author: b.author, page: i + 1, snippet });
              if (hits.length >= 60) break;
            }
          }
          if (hits.length >= 60) break;
        }
        setSearchHits(hits);
        setSearchingText(false);
      }).catch(() => { if (!cancelled) setSearchingText(false); });
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [fullQuery, showFullSearch, books, indexedIds]);

  async function startIndexing() {
    const missing = books.filter(b => !indexedIds.has(b.id));
    if (missing.length === 0) return;
    cancelIndexRef.current = false;
    setIndexing(true);
    for (let i = 0; i < missing.length; i++) {
      if (cancelIndexRef.current) break;
      const b = missing[i];
      setIndexStatus(`Indexing ${i + 1} of ${missing.length}: ${b.title}`);
      try {
        const pdf = await openPdf(b);
        const pages: string[] = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          if (cancelIndexRef.current) break;
          const pdfPage = await pdf.getPage(p);
          const content = await pdfPage.getTextContent();
          const txt = (content.items as Array<{ str?: string }>)
            .map(it => it.str || '')
            .join(' ')
            .replace(/([a-zA-Z])-\s+([a-zA-Z])/g, '$1$2')
            .replace(/\s+/g, ' ')
            .trim();
          pages.push(txt);
        }
        if (!cancelIndexRef.current) {
          await saveIndexedText({ id: b.id, pages });
          setIndexedIds(prev => { const next = new Set(prev); next.add(b.id); return next; });
        }
        await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
      } catch {}
    }
    setIndexing(false);
    setIndexStatus('');
  }

  function stopIndexing() {
    cancelIndexRef.current = true;
    setIndexing(false);
    setIndexStatus('');
  }

  function openSearchHit(bookId: string, pageNum: number) {
    try { sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: bookId, page: pageNum })); } catch {}
    setShowFullSearch(false);
    setLocation(`/read/${bookId}`);
  }

  function exportBackup() {
    setBackupError('');
    try {
      const payload: LibraryBackup = {
        version: 1,
        exportedAt: new Date().toISOString(),
        readerPrefs: localStorage.getItem('pocket-library-reader-prefs'),
        books: books.map(b => ({
          title: b.title, author: b.author, genre: b.genre, tags: b.tags,
          totalPages: b.totalPages, currentPage: b.currentPage, addedAt: b.addedAt, lastReadAt: b.lastReadAt,
          notesRaw: localStorage.getItem(`pocket-library-notes-${b.id}`),
        })),
        pda: loadPdaStore(),
      };
      exportDownloadFile(
        `pocket-library-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
        JSON.stringify(payload, null, 2)
      );
      setToast('Backup file saved.');
    } catch {
      setBackupError('Could not create backup file.');
    }
  }

  async function restoreBackup(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBackupError('');
    try {
      const parsed = JSON.parse(await file.text()) as Partial<LibraryBackup>;
      if (!Array.isArray(parsed.books)) throw new Error('Invalid backup file.');
      if (parsed.readerPrefs) {
        try { localStorage.setItem('pocket-library-reader-prefs', parsed.readerPrefs); } catch {}
      }
      if (parsed.pda) {
        const restoredPda: PdaStore = {
          tasks: Array.isArray(parsed.pda.tasks) ? parsed.pda.tasks : [],
          events: Array.isArray(parsed.pda.events) ? parsed.pda.events : [],
          notes: Array.isArray(parsed.pda.notes) ? parsed.pda.notes : [],
          reminders: Array.isArray(parsed.pda.reminders) ? parsed.pda.reminders : [],
          contacts: Array.isArray(parsed.pda.contacts) ? parsed.pda.contacts : [],
        };
        savePdaStore(restoredPda);
        syncAllNativeReminders(restoredPda.reminders);
      }
      const byKey = new Map<string, BackupBookMeta>();
      const byTitle = new Map<string, BackupBookMeta>();
      for (const item of parsed.books) {
        if (!item?.title) continue;
        byKey.set(`${item.title.toLowerCase()}::${item.totalPages}`, item);
        byTitle.set(item.title.toLowerCase(), item);
      }
      let restored = 0;
      for (const b of books) {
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
          try { localStorage.setItem(`pocket-library-notes-${b.id}`, match.notesRaw); } catch {}
        }
        restored++;
      }
      await refresh();
      setShowBackup(false);
      setToast(restored > 0 ? `Restored details & notes for ${restored} book${restored === 1 ? '' : 's'}.` : 'No matching books on shelf to restore.');
    } catch {
      setBackupError('Please choose a valid Pocket Library backup (.json) file.');
    }
    if (backupRef.current) backupRef.current.value = '';
  }

  const authors = useMemo(() => ['All authors', ...Array.from(new Set(books.map(b => b.author).filter(Boolean))).sort((a,b)=>a.localeCompare(b))], [books]);
  const genres = useMemo(() => ['All genres', ...Array.from(new Set(books.map(b => b.genre).filter(Boolean))).sort((a,b)=>a.localeCompare(b))], [books]);
  const tags = useMemo(() => ['All folders', ...Array.from(new Set(books.flatMap(b => b.tags))).sort((a,b)=>a.localeCompare(b))], [books]);
  useEffect(() => {
    if (!authors.includes(author)) setAuthor('All authors');
    if (!genres.includes(genre)) setGenre('All genres');
    if (!tags.includes(tag)) setTag('All folders');
  }, [authors, genres, tags, author, genre, tag]);
  const visible = useMemo(() => {
    let result = books.filter(b => {
      const q = query.toLowerCase().trim();
      return (!q || [b.title,b.author,b.genre].some(v => v.toLowerCase().includes(q))) &&
        (author === 'All authors' || b.author === author) &&
        (genre === 'All genres' || b.genre === genre) &&
        (tag === 'All folders' || b.tags.includes(tag)) &&
        (filter === 'Everything' || (filter === 'In progress' ? b.currentPage < b.totalPages : b.currentPage >= b.totalPages));
    });
    result = [...result].sort((a,b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'author' ? a.author.localeCompare(b.author) : sort === 'genre' ? a.genre.localeCompare(b.genre) : sort === 'added' ? b.addedAt-a.addedAt : (b.lastReadAt ?? 0)-(a.lastReadAt ?? 0));
    return result;
  }, [books, query, author, genre, tag, filter, sort]);

  async function importFiles(files: FileList | null, fromFolder = false) {
    if (!files?.length) return;
    const allFiles = Array.from(files);
    const pdfFiles = allFiles.filter(
      (file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    );

    if (pdfFiles.length === 0) {
      setImportError(
        fromFolder
          ? 'No PDF files were found inside that folder.'
          : 'Please choose at least one PDF file.'
      );
      if (fileRef.current) fileRef.current.value = '';
      if (folderRef.current) folderRef.current.value = '';
      return;
    }

    setImporting(true);
    setImportError('');
    setImportProgress(`Found ${pdfFiles.length} PDF${pdfFiles.length === 1 ? '' : 's'}. Getting your pages in order…`);

    let success = 0;
    let skipped = 0;
    const errors: string[] = [];
    const existingKeys = new Set(
      books.map((b) => `${b.pdf?.size ?? 0}::${b.title.toLowerCase()}`)
    );

    for (let i = 0; i < pdfFiles.length; i++) {
      const file = pdfFiles[i];
      setImportProgress(`Adding ${i + 1} of ${pdfFiles.length}: ${file.name}`);
      try {
        const parsed = await readPdf(file);
        const key = `${file.size}::${parsed.title.toLowerCase()}`;
        if (existingKeys.has(key)) {
          skipped++;
          continue;
        }
        existingKeys.add(key);

        const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        const folderTag = relPath.includes('/') ? relPath.split('/')[0].trim() : '';

        const book: Book = {
          id: crypto.randomUUID(),
          ...parsed,
          genre: '',
          tags: folderTag ? [folderTag] : [],
          pdf: file.slice(0, file.size, 'application/pdf'),
          currentPage: 1,
          addedAt: Date.now(),
          lastReadAt: null,
        };
        await saveBook(book);
        success++;
      } catch (e) {
        errors.push(`${file.name}: ${storageMessage(e)}`);
      }
    }

    await refresh();
    setImporting(false);
    setImportProgress('');
    if (errors.length) setImportError(errors.join(' '));
    if (success > 0 && skipped > 0) {
      setToast(`${success} added (${skipped} duplicate${skipped === 1 ? '' : 's'} skipped).`);
    } else if (success > 0) {
      setToast(success === 1 ? 'A new book has found its shelf.' : `${success} books have found their shelf.`);
    } else if (skipped > 0) {
      setToast(`All ${skipped} book${skipped === 1 ? ' is' : 's are'} already on your shelf.`);
    }
    if (fileRef.current) fileRef.current.value = '';
    if (folderRef.current) folderRef.current.value = '';
  }

  async function updateBook(book: Book) { try { await saveBook(book); await refresh(); setToast('Details saved on this device.'); } catch (e) { throw new Error(storageMessage(e)); } }
  async function removeBook(book: Book) { await deleteBook(book.id); await refresh(); setToast('Book removed from this device.'); }

  const indexedCount = books.filter(b => indexedIds.has(b.id)).length;
  return <main className="min-h-[100dvh] overflow-hidden pb-12">
    <div className="app-grain" aria-hidden="true"/>
    <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-5 pt-6 sm:px-9 sm:pt-8">
      <Link href="/" className="flex items-center gap-3 text-inherit no-underline" data-testid="link-library-home">
        <span className="grid h-11 w-11 place-items-center rounded-[15px] bg-[#45695a] text-[#f5f3ec] shadow-sm"><BookOpen size={22}/></span>
        <span><span className="font-display block text-[22px] leading-none">Pocket Library</span><span className="mt-1 block text-[10px] font-bold uppercase tracking-[.2em] text-[#71817a]">Your own little reading nook</span></span>
      </Link>
      <div className="flex items-center gap-2">
        <Link href="/pda" data-testid="link-open-pda" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 text-xs font-semibold text-white no-underline shadow-sm transition hover:-translate-y-0.5 hover:bg-[#36594d]">
          <CalendarCheck2 size={15}/><span>PDA</span>
        </Link>
        <button type="button" data-testid="button-backup-menu" aria-label="Backup and restore" onClick={() => { setBackupError(''); setShowBackup(true); }} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#e2e2d7] bg-[#fbfaf4] px-3 text-xs font-semibold text-[#557567] transition hover:-translate-y-0.5">
          <Download size={15}/><span className="hidden sm:inline">Backup</span>
        </button>
        <button type="button" data-testid="button-theme-toggle" aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} aria-pressed={isDark} onClick={toggleTheme} className="grid h-10 w-10 place-items-center rounded-full border border-[#e2e2d7] bg-[#fbfaf4] text-[#557567] transition hover:-translate-y-0.5">
          {isDark ? <Sun size={17}/> : <Moon size={17}/>}
        </button>
        <div className="flex items-center gap-2 rounded-full border border-[#e2e2d7] bg-[#fbfaf4] px-3 py-2 text-xs font-medium text-[#687970]"><ShieldCheck size={15} className="text-[#557567]"/><span className="hidden sm:inline">Private by nature</span><span className="sm:hidden">On this device</span></div>
      </div>
    </header>

    <section className="relative z-0 mx-auto max-w-7xl px-5 pb-8 pt-12 sm:px-9 sm:pt-16">
      <div className="absolute right-[8%] top-12 -z-10 hidden h-40 w-40 rounded-full bg-[#e7e9cf] opacity-70 blur-2xl sm:block"/>
      <div className="flex flex-col justify-between gap-7 md:flex-row md:items-end">
        <div className="fade-in max-w-2xl">
          <p className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.18em] text-[#71817a]"><span className="h-px w-7 bg-[#a4b098]"/> A quieter kind of library</p>
          <h1 className="font-display text-[43px] leading-[1.05] tracking-[-.035em] text-[#263e37] sm:text-[58px]">A little room<br className="hidden sm:block"/> for your <em className="text-[#788d64]">books.</em></h1>
          <p className="mt-4 max-w-lg text-[15px] leading-7 text-[#71817a]">Keep the PDFs you love close. Your books, notes of progress, and reading place stay right here on this device.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="hidden" data-testid="input-import-pdfs" onChange={e => void importFiles(e.target.files, false)}/>
          <input ref={folderRef} type="file" multiple {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} className="hidden" data-testid="input-import-folder" onChange={e => void importFiles(e.target.files, true)}/>
          <button data-testid="button-import-pdfs" onClick={() => fileRef.current?.click()} disabled={importing} className="inline-flex items-center gap-2.5 rounded-full bg-[#45695a] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(54,89,77,.18)] transition hover:-translate-y-0.5 hover:bg-[#36594d] disabled:opacity-60"><Plus size={18}/>{importing ? 'Adding PDFs…' : 'Add PDFs'}</button>
          <button data-testid="button-import-folder" onClick={() => folderRef.current?.click()} disabled={importing} className="inline-flex items-center gap-2 rounded-full border border-[#d7d8cb] bg-[#fbfaf4] px-5 py-3.5 text-sm font-semibold text-[#36594d] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#f0efe4] disabled:opacity-60"><FolderOpen size={17}/>Import Folder</button>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:max-w-xl sm:grid-cols-3">
        <div className="rounded-2xl border border-[#e8e5d8] bg-[#fbfaf4]/80 px-4 py-3"><div className="font-display text-2xl">{loading ? '—' : books.length}</div><div className="mt-0.5 text-xs text-[#71817a]">books on your shelf</div></div>
        <div className="rounded-2xl border border-[#e8e5d8] bg-[#fbfaf4]/80 px-4 py-3"><div className="font-display text-2xl">{loading ? '—' : books.filter(b=>b.currentPage < b.totalPages).length}</div><div className="mt-0.5 text-xs text-[#71817a]">still in progress</div></div>
        <div className="col-span-2 flex items-center gap-2 rounded-2xl border border-[#e8e5d8] bg-[#fbfaf4]/80 px-4 py-3 text-xs text-[#71817a] sm:col-span-1"><ShieldCheck size={17} className="shrink-0 text-[#557567]"/>Stored only in this browser</div>
      </div>
    </section>

    <section className="relative z-20 mx-auto max-w-7xl px-5 sm:px-9">
      {importing && <div role="status" data-testid="status-import-progress" className="mb-4 flex items-center gap-3 rounded-2xl border border-[#d9dfc2] bg-[#f0f2df] px-4 py-3 text-sm text-[#526b58]"><span className="h-4 w-4 shrink-0 animate-pulse rounded-full bg-[#8da078]"/><span className="truncate">{importProgress}</span></div>}
      {importError && <div role="alert" data-testid="status-import-error" className="mb-4 flex items-start justify-between gap-4 rounded-2xl border border-[#e9cfc4] bg-[#fbede7] px-4 py-3 text-sm leading-6 text-[#874c3e]"><span>{importError}</span><button aria-label="Dismiss error" onClick={()=>setImportError('')}><X size={17}/></button></div>}
      <div className="mb-5 flex items-center justify-between gap-4 border-b border-[#e3e2d7] pb-4">
        <div className="flex items-center gap-2"><LibraryIcon size={19} className="text-[#567465]"/><h2 className="font-display text-[25px]">Your shelf</h2><span className="rounded-full bg-[#e8e9d9] px-2.5 py-1 text-[11px] font-semibold text-[#667469]">{visible.length}</span></div>
        <div className="hidden items-center gap-1 rounded-full bg-[#eae9df] p-1 sm:flex" role="tablist" aria-label="Library filter">
          {filters.map(f=><button key={f} role="tab" aria-selected={filter===f} data-testid={`filter-${f.toLowerCase().replaceAll(' ','-')}`} onClick={()=>setFilter(f)} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${filter===f?'bg-[#fffdf7] text-[#36594d] shadow-sm':'text-[#758078] hover:text-[#36594d]'}`}>{f}</button>)}
        </div>
      </div>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 items-center gap-2 lg:max-w-[500px]">
          <label className="relative block flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89968e]"/><input type="search" aria-label="Search title author or genre" data-testid="input-search-library" placeholder="Find a title, author, or genre…" value={query} onChange={e=>setQuery(e.target.value)} className="w-full rounded-full border border-[#e4e2d8] bg-[#fbfaf4] py-3 pl-11 pr-4 text-sm outline-none transition placeholder:text-[#9aa49d] focus:border-[#8da596]"/></label>
          {books.length > 0 && <button type="button" data-testid="button-search-inside-books" onClick={()=>setShowFullSearch(true)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#d7d8cb] bg-[#fbfaf4] px-3.5 py-3 text-xs font-semibold text-[#36594d] transition hover:bg-[#f0efe4]"><FileText size={15}/>Inside Books</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-[#78857c]"><SlidersHorizontal size={15}/><span className="hidden text-xs sm:inline">Narrow by</span></div>
          <label className="relative"><select data-testid="select-author-filter" value={author} onChange={e=>setAuthor(e.target.value)} className="max-w-[150px] appearance-none rounded-full border border-[#e4e2d8] bg-[#fbfaf4] py-2.5 pl-4 pr-9 text-xs font-semibold text-[#52685d] outline-none"><option>{authors[0]}</option>{authors.slice(1).map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71817a]"/></label>
          <label className="relative"><select data-testid="select-genre-filter" value={genre} onChange={e=>setGenre(e.target.value)} className="appearance-none rounded-full border border-[#e4e2d8] bg-[#fbfaf4] py-2.5 pl-4 pr-9 text-xs font-semibold text-[#52685d] outline-none"><option>{genres[0]}</option>{genres.slice(1).map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71817a]"/></label>
          <label className="relative"><select data-testid="select-tag-filter" value={tag} onChange={e=>setTag(e.target.value)} className="max-w-[140px] appearance-none rounded-full border border-[#e4e2d8] bg-[#fbfaf4] py-2.5 pl-4 pr-9 text-xs font-semibold text-[#52685d] outline-none"><option>{tags[0]}</option>{tags.slice(1).map(x=><option key={x}>{x}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71817a]"/></label>
          <label className="relative"><select data-testid="select-sort-books" value={sort} onChange={e=>setSort(e.target.value)} className="appearance-none rounded-full border border-[#e4e2d8] bg-[#fbfaf4] py-2.5 pl-4 pr-9 text-xs font-semibold text-[#52685d] outline-none">{sorts.map(([v,l])=><option value={v} key={v}>Sort: {l}</option>)}</select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#71817a]"/></label>
          <div className="flex rounded-full border border-[#e4e2d8] bg-[#fbfaf4] p-1">
            <button aria-label="Grid view" aria-pressed={view==='grid'} data-testid="button-grid-view" onClick={()=>setView('grid')} className={`rounded-full p-2 ${view==='grid'?'bg-[#e9ebdd] text-[#45695a]':'text-[#87928b]'}`}><LayoutGrid size={16}/></button>
            <button aria-label="List view" aria-pressed={view==='list'} data-testid="button-list-view" onClick={()=>setView('list')} className={`rounded-full p-2 ${view==='list'?'bg-[#e9ebdd] text-[#45695a]':'text-[#87928b]'}`}><List size={16}/></button>
          </div>
        </div>
      </div>
      <div className="mb-4 flex gap-2 overflow-x-auto scrollbar-none sm:hidden">{filters.map(f=><button key={f} data-testid={`mobile-filter-${f.toLowerCase().replaceAll(' ','-')}`} onClick={()=>setFilter(f)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${filter===f?'bg-[#45695a] text-white':'border border-[#e4e2d8] bg-[#fbfaf4] text-[#71817a]'}`}>{f}</button>)}</div>

      {loading ? <div data-testid="status-library-loading" className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{[0,1,2,3,4].map(i=><div key={i} className="animate-pulse"><div className="aspect-[.72] rounded-[18px] bg-[#e8e6dc]"/><div className="mt-3 h-4 w-3/4 rounded bg-[#e8e6dc]"/><div className="mt-2 h-3 w-1/2 rounded bg-[#e8e6dc]"/></div>)}</div>
      : books.length===0 ? <div data-testid="empty-library" className="relative overflow-hidden rounded-[28px] border border-[#e1e1d3] bg-[#eeefe1] px-6 py-12 text-center sm:py-16"><div className="absolute -right-8 -top-12 h-44 w-44 rounded-full border border-[#d2d9bb]"/><div className="absolute -left-12 bottom-[-78px] h-52 w-52 rounded-full border border-[#d2d9bb]"/><span className="relative mx-auto grid h-16 w-16 place-items-center rounded-[22px] bg-[#dce3c5] text-[#597362]"><FolderOpen size={28}/></span><p className="relative mt-5 text-[11px] font-bold uppercase tracking-[.18em] text-[#758071]">A shelf, waiting</p><h3 className="relative mt-2 font-display text-3xl">Bring a book along.</h3><p className="relative mx-auto mt-2 max-w-sm text-sm leading-6 text-[#71817a]">Choose PDFs or import a whole folder from your device. They’ll stay in this browser, ready whenever you are.</p><div className="relative mt-6 flex flex-wrap items-center justify-center gap-3"><button data-testid="button-empty-import" onClick={()=>fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-[#45695a] px-5 py-3 text-sm font-semibold text-white"><Upload size={16}/>Choose PDFs</button><button data-testid="button-empty-import-folder" onClick={()=>folderRef.current?.click()} className="inline-flex items-center gap-2 rounded-full border border-[#c8ccb9] bg-[#fbfaf4] px-5 py-3 text-sm font-semibold text-[#36594d]"><FolderOpen size={16}/>Import Folder</button></div><p className="relative mx-auto mt-4 max-w-xs text-[11px] text-[#7b877e]">Tip: Press &amp; hold or Shift-click to select multiple PDFs at once.</p></div>
      : visible.length===0 ? <div data-testid="empty-search-results" className="rounded-[26px] border border-dashed border-[#d9d9ca] bg-[#fbfaf4] px-6 py-12 text-center"><Search size={25} className="mx-auto text-[#8c998b]"/><h3 className="mt-3 font-display text-2xl">Nothing on this shelf.</h3><p className="mt-1 text-sm text-[#71817a]">Try another search or loosen your filters.</p><button data-testid="button-clear-filters" onClick={()=>{setQuery('');setAuthor('All authors');setGenre('All genres');setTag('All folders');setFilter('Everything');}} className="mt-4 text-sm font-semibold text-[#45695a] underline underline-offset-4">Clear search & filters</button></div>
      : <div data-testid="book-results" className={view==='grid'?'grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-5':'space-y-3'}>
        {visible.map(book => {
          const progress = Math.max(0, Math.min(100, Math.round(book.currentPage / Math.max(1, book.totalPages) * 100)));
          return view==='grid' ? <article key={book.id} data-testid={`book-card-${book.id}`} className="group relative min-w-0">
            <Link href={`/read/${book.id}`} data-testid={`link-book-${book.id}`} className="block text-inherit no-underline">
              <div className="book-cover relative aspect-[.72] overflow-hidden rounded-[17px] bg-[#e4e5d9] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_28px_rgba(45,62,53,.18)]">
                {coverUrls[book.id] ? <img data-testid={`img-cover-${book.id}`} src={coverUrls[book.id]} alt={`Cover preview for ${book.title}`} className="h-full w-full object-contain"/> : <div className="grid h-full place-items-center"><BookOpen className="text-[#82917f]"/></div>}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#17251f]/75 to-transparent p-3 pt-10 text-[10px] font-medium text-white/90">{book.totalPages} pages</div>
              </div>
              <h3 data-testid={`text-title-${book.id}`} className="mt-3 truncate text-[14px] font-semibold leading-5 text-[#2c443b]">{book.title}</h3>
              <p data-testid={`text-author-${book.id}`} className="mt-0.5 truncate text-xs text-[#77847c]">{book.author || 'Author unknown'}</p>
              <div className="mt-2 flex items-center justify-between gap-2"><span data-testid={`text-genre-${book.id}`} className="truncate rounded-full bg-[#e8eadb] px-2.5 py-1 text-[10px] font-semibold text-[#627365]">{book.genre || 'Unsorted'}</span><span data-testid={`text-page-${book.id}`} className="shrink-0 text-[10px] text-[#7b877e]">{book.currentPage} / {book.totalPages}</span></div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#e5e5d9]"><div className="h-full rounded-full bg-[#93a37d] transition-all" style={{width:`${progress}%`}}/></div>
              <p className="mt-1.5 flex items-center gap-1 text-[10px] text-[#859087]"><Clock3 size={11}/>{progress===100?'Finished':`${progress}% through`}</p>
            </Link>
            <button aria-label={`Edit ${book.title}`} data-testid={`button-edit-${book.id}`} onClick={()=>setEditing(book)} className="absolute right-2 top-2 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/70 bg-[#fffdf7]/90 text-[#4f6b5c] opacity-100 shadow-sm transition sm:opacity-0 sm:group-hover:opacity-100"><Pencil size={15}/></button>
          </article> : <article key={book.id} data-testid={`book-row-${book.id}`} className="group flex items-center gap-3 rounded-[19px] border border-[#e7e5da] bg-[#fbfaf4] p-3 transition hover:border-[#cbd4c4] sm:gap-5 sm:p-4">
            <Link href={`/read/${book.id}`} data-testid={`link-book-${book.id}`} className="flex min-w-0 flex-1 items-center gap-3 text-inherit no-underline sm:gap-5">
              <img src={coverUrls[book.id]} alt="" className="book-cover h-[76px] w-[57px] rounded-lg bg-[#e6e5d9] object-contain sm:h-[92px] sm:w-[68px]"/>
              <div className="min-w-0 flex-1"><h3 className="truncate font-semibold">{book.title}</h3><p className="mt-1 truncate text-sm text-[#75827a]">{book.author || 'Author unknown'}</p><div className="mt-2 flex flex-wrap gap-2 text-xs text-[#75827a]"><span>{book.genre||'Unsorted'}</span><span>·</span><span>{book.currentPage} of {book.totalPages} pages</span></div><div className="mt-2 h-1 max-w-sm rounded-full bg-[#e6e5d9]"><div className="h-full rounded-full bg-[#93a37d]" style={{width:`${progress}%`}}/></div></div>
            </Link><button aria-label={`Edit ${book.title}`} data-testid={`button-edit-${book.id}`} onClick={()=>setEditing(book)} className="rounded-full p-3 text-[#71817a] hover:bg-[#e9eadf]"><Pencil size={16}/></button>
          </article>;
        })}
      </div>}
    </section>
    <footer className="mx-auto mt-14 flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-[11px] text-[#859087] sm:flex-row sm:px-9"><p className="flex items-center gap-2"><ShieldCheck size={14}/>Your library lives on this device. It isn’t synced or backed up.</p><p>Pocket Library · A little space to read</p></footer>
    {toast && <div data-testid="status-toast" role="status" className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#36594d] px-5 py-3 text-sm font-medium text-white shadow-xl">{toast}</div>}
    {editing && <BookEditor book={editing} onClose={()=>setEditing(null)} onSave={updateBook} onDelete={removeBook}/>}

    {showFullSearch && (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={()=>setShowFullSearch(false)}>
        <div onClick={e=>e.stopPropagation()} className={`flex max-h-[88dvh] w-full max-w-xl flex-col rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl ${isDark?'border-white/15 bg-[#1b2923] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div><h2 className="font-display text-lg">Search Inside Books</h2><p className="text-[11px] opacity-70">{indexedCount} of {books.length} book{books.length===1?'':'s'} indexed for full-text search</p></div>
            <button type="button" aria-label="Close full-text search" onClick={()=>setShowFullSearch(false)} className="rounded-full p-1.5 hover:bg-black/5"><X size={17}/></button>
          </div>
          {indexedCount < books.length && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-current/15 px-3 py-2.5 text-xs">
              <span className="truncate">{indexing ? indexStatus : `${books.length - indexedCount} book${books.length - indexedCount === 1 ? '' : 's'} not indexed yet`}</span>
              {indexing ? <button type="button" onClick={stopIndexing} className="shrink-0 rounded-full bg-[#b24b3a] px-3 py-1 font-semibold text-white">Stop</button> : <button type="button" onClick={()=>void startIndexing()} className="shrink-0 rounded-full bg-[#45695a] px-3 py-1 font-semibold text-white">Index Now</button>}
            </div>
          )}
          <label className="relative mb-3 block"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50"/><input type="search" autoFocus value={fullQuery} onChange={e=>setFullQuery(e.target.value)} placeholder="Type a word or phrase (min 2 letters)…" className={`w-full rounded-full border py-2.5 pl-10 pr-4 text-sm outline-none ${isDark?'border-white/15 bg-black/20':'border-[#dcd7c5] bg-white'}`}/></label>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {fullQuery.trim().length < 2 ? <p className="py-10 text-center text-xs opacity-60">{indexedCount === 0 ? 'Tap "Index Now" first so we can scan the text inside your books.' : 'Type any word or quote to search across your indexed books.'}</p> :
              searchingText ? <p className="py-10 text-center text-xs opacity-60">Searching…</p> :
              searchHits.length === 0 ? <p className="py-10 text-center text-xs opacity-60">No matches found in {indexedCount} indexed book{indexedCount===1?'':'s'}.</p> :
              searchHits.map((hit, i) => (
                <button key={`${hit.bookId}-${hit.page}-${i}`} type="button" onClick={()=>openSearchHit(hit.bookId, hit.page)} className={`block w-full rounded-2xl border p-3 text-left transition ${isDark?'border-white/10 hover:bg-white/5':'border-[#e4e2d8] bg-white/80 hover:bg-[#f4f5ea]'}`}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs"><span className="truncate font-semibold">{hit.title}</span><span className="shrink-0 rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#45695a]">Page {hit.page}</span></div>
                  <p className="text-xs leading-relaxed opacity-80">{renderSnippet(hit.snippet, fullQuery)}</p>
                </button>
              ))}
          </div>
        </div>
      </div>
    )}

    {showBackup && (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={()=>setShowBackup(false)}>
        <div onClick={e=>e.stopPropagation()} className={`w-full max-w-md rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${isDark?'border-white/15 bg-[#1b2923] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
          <div className="mb-3 flex items-center justify-between"><h2 className="font-display text-xl">Backup &amp; Restore</h2><button type="button" aria-label="Close backup" onClick={()=>setShowBackup(false)} className="rounded-full p-1.5 hover:bg-black/5"><X size={17}/></button></div>
          <p className="mb-4 text-xs leading-5 opacity-75">Save all your genres, authors, folders, reading positions, bookmarks, highlights, and notes into one small file—or restore them after re-importing your PDFs on a new phone or site.</p>
          {backupError && <p className="mb-3 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{backupError}</p>}
          <input ref={backupRef} type="file" accept="application/json,.json" className="hidden" onChange={e=>void restoreBackup(e.target.files)}/>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={exportBackup} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#45695a] px-4 py-3 text-xs font-semibold text-white"><Download size={15}/>Save Backup</button>
            <button type="button" onClick={()=>backupRef.current?.click()} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-4 py-3 text-xs font-semibold"><Upload size={15}/>Restore Backup</button>
          </div>
        </div>
      </div>
    )}
  </main>;
}
