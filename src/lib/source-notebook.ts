import type { ForgeDocumentInput } from './document-forge';
import type { Book } from './library-db';
import type { PdaNote } from './pda-db';
import { callStudyGemini } from './study-helper';

export interface IndexedBookPage {
  page: number;
  text: string;
}

export interface BookHighlightSource {
  page: number;
  text: string;
  note?: string;
}

export interface IndexedBookSource {
  book: Pick<Book, 'id' | 'title' | 'author' | 'totalPages' | 'currentPage'>;
  pages: IndexedBookPage[];
  highlights?: BookHighlightSource[];
}

export interface RetrievedPassage {
  id: string;
  sourceType: 'pdf' | 'highlight' | 'note';
  bookId?: string;
  bookTitle: string;
  page?: number;
  citation: string;
  excerpt: string;
  score: number;
}

export interface SourceNotebookResult {
  query: string;
  answer: string;
  passages: RetrievedPassage[];
  sources: string[];
  covered: boolean;
  usedAi: boolean;
  forgeDoc: ForgeDocumentInput;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'what', 'when',
  'where', 'which', 'how', 'why', 'who', 'are', 'was', 'were', 'been', 'have', 'has',
  'had', 'does', 'did', 'can', 'could', 'would', 'should', 'make', 'create', 'build',
  'give', 'summarize', 'explain', 'please', 'book', 'chapter', 'page', 'notes', 'study',
]);

const SRC_INDEX_DB_NAME = 'pocket-source-index-db';
const SRC_INDEX_STORE = 'book-pages';
const memoryBookIndexCache = new Map<string, IndexedBookPage[]>();

function openSourceIndexDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(SRC_INDEX_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(SRC_INDEX_STORE)) {
          req.result.createObjectStore(SRC_INDEX_STORE, { keyPath: 'bookId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadIndexedBookPages(bookId: string): IndexedBookPage[] | null {
  if (!bookId) return null;
  const cached = memoryBookIndexCache.get(bookId);
  if (cached) return cached;
  try {
    const raw = localStorage.getItem(`pocket-library-srcidx-${bookId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IndexedBookPage[];
    if (!Array.isArray(parsed)) return null;
    const clean = parsed.filter(p => typeof p?.page === 'number' && typeof p?.text === 'string');
    memoryBookIndexCache.set(bookId, clean);
    return clean;
  } catch {
    return null;
  }
}

export async function loadIndexedBookPagesAsync(bookId: string): Promise<IndexedBookPage[] | null> {
  if (!bookId) return null;
  const cached = memoryBookIndexCache.get(bookId);
  if (cached) return cached;
  const db = await openSourceIndexDb();
  if (db) {
    try {
      const rec = await new Promise<{ bookId: string; pages: IndexedBookPage[] } | undefined>(resolve => {
        const tx = db.transaction(SRC_INDEX_STORE, 'readonly');
        const req = tx.objectStore(SRC_INDEX_STORE).get(bookId);
        req.onsuccess = () => resolve(req.result as { bookId: string; pages: IndexedBookPage[] } | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (rec && Array.isArray(rec.pages)) {
        memoryBookIndexCache.set(bookId, rec.pages);
        return rec.pages;
      }
    } catch {}
  }
  const legacy = loadIndexedBookPages(bookId);
  if (legacy && db) {
    saveIndexedBookPages(bookId, legacy);
  }
  return legacy;
}

export function saveIndexedBookPages(bookId: string, pages: IndexedBookPage[]): void {
  if (!bookId) return;
  const compact = pages
    .filter(p => p.text.trim().length > 0)
    .map(p => ({ page: p.page, text: p.text.replace(/\s+/g, ' ').trim().slice(0, 2600) }));
  memoryBookIndexCache.set(bookId, compact);

  if (typeof indexedDB !== 'undefined') {
    void openSourceIndexDb().then(db => {
      if (!db) return;
      try {
        const tx = db.transaction(SRC_INDEX_STORE, 'readwrite');
        tx.objectStore(SRC_INDEX_STORE).put({ bookId, pages: compact });
        tx.oncomplete = () => {
          try {
            localStorage.removeItem(`pocket-library-srcidx-${bookId}`);
          } catch {}
        };
      } catch {}
    });
    return;
  }

  try {
    localStorage.setItem(`pocket-library-srcidx-${bookId}`, JSON.stringify(compact));
  } catch {}
}

export async function ensureBookPagesIndexed(
  book: Book,
  options?: {
    maxPages?: number;
    pageRange?: [number, number];
    preloadedMap?: Record<number, string[]>;
  }
): Promise<IndexedBookPage[]> {
  const existing = (await loadIndexedBookPagesAsync(book.id)) || [];
  const pageMap = new Map<number, string>();
  for (const item of existing) pageMap.set(item.page, item.text);

  if (options?.preloadedMap) {
    for (const [pKey, paras] of Object.entries(options.preloadedMap)) {
      const pNum = Number(pKey);
      if (pNum > 0 && paras?.length) {
        pageMap.set(pNum, paras.join(' ').replace(/\s+/g, ' ').trim());
      }
    }
  }

  // Pull any cached OCR text stored for scanned pages across the entire book
  const total = Math.max(1, book.totalPages || 1);
  for (let p = 1; p <= total; p++) {
    if (pageMap.has(p)) continue;
    try {
      const rawOcr = localStorage.getItem(`pocket-library-ocr-${book.id}-${p}`);
      if (rawOcr) {
        const arr = JSON.parse(rawOcr) as string[];
        if (Array.isArray(arr) && arr.length) {
          pageMap.set(p, arr.join(' ').replace(/\s+/g, ' ').trim());
        }
      }
    } catch {}
  }

  const startPage = Math.max(1, options?.pageRange?.[0] ?? 1);
  const maxPages = options?.maxPages ?? total;
  const endPage = Math.min(total, options?.pageRange?.[1] ?? Math.min(total, startPage + maxPages - 1));

  let missingAny = false;
  for (let p = startPage; p <= endPage; p++) {
    if (!pageMap.has(p)) {
      missingAny = true;
      break;
    }
  }

  if (missingAny && book.pdf) {
    try {
      const { openPdf } = await import('./pdf-tools');
      const pdf = await openPdf(book);
      for (let p = startPage; p <= endPage; p++) {
        if (pageMap.has(p)) continue;
        const pdfPage = await pdf.getPage(p);
        const content = await pdfPage.getTextContent();
        const text = (content.items as Array<{ str?: string }>)
          .map(it => (typeof it.str === 'string' ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (text) pageMap.set(p, text);
      }
      await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
    } catch {}
  }

  const merged = Array.from(pageMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([page, text]) => ({ page, text }));
  saveIndexedBookPages(book.id, merged);
  return merged;
}

export function extractQueryKeywords(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñàâçéèêëîïôûùüÿ\s-]/gi, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));
}

function buildWindowSnippet(fullText: string, keywords: string[], maxLen = 320): string {
  const clean = fullText.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const lower = clean.toLowerCase();
  let bestIdx = 0;
  for (const kw of keywords) {
    const idx = lower.indexOf(kw);
    if (idx >= 0) {
      bestIdx = Math.max(0, idx - 70);
      break;
    }
  }
  const slice = clean.slice(bestIdx, bestIdx + maxLen).trim();
  return `${bestIdx > 0 ? '…' : ''}${slice}${bestIdx + maxLen < clean.length ? '…' : ''}`;
}

export function retrieveGroundedPassages(
  query: string,
  sources: IndexedBookSource[],
  notes: Array<Pick<PdaNote, 'id' | 'title' | 'body' | 'bookId'>> = [],
  maxResults = 6
): RetrievedPassage[] {
  const keywords = extractQueryKeywords(query);
  const phrase = query.trim().toLowerCase();
  const isBroadOverview = keywords.length === 0 || /\b(summary|overview|brief|slide|deck|study guide|review|quiz)\b/i.test(query);
  const candidates: RetrievedPassage[] = [];

  for (const src of sources) {
    const bTitle = src.book.title || 'Untitled Book';

    for (const h of src.highlights ?? []) {
      const hay = `${h.text} ${h.note || ''}`.toLowerCase();
      let score = isBroadOverview ? 2.5 : 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) score += 3;
      }
      if (phrase.length >= 5 && hay.includes(phrase)) score += 5;
      if (score > 0) {
        candidates.push({
          id: `hl-${src.book.id}-${h.page}-${candidates.length}`,
          sourceType: 'highlight',
          bookId: src.book.id,
          bookTitle: bTitle,
          page: h.page,
          citation: `[${bTitle}, p. ${h.page}]`,
          excerpt: h.note ? `${h.text} (Note: ${h.note})` : h.text,
          score: score + 0.5,
        });
      }
    }

    for (const p of src.pages) {
      const hay = p.text.toLowerCase();
      let score = isBroadOverview ? 1.2 : 0;
      for (const kw of keywords) {
        if (hay.includes(kw)) score += 2;
      }
      if (phrase.length >= 5 && hay.includes(phrase)) score += 4;
      if (score > 0) {
        candidates.push({
          id: `pg-${src.book.id}-${p.page}`,
          sourceType: 'pdf',
          bookId: src.book.id,
          bookTitle: bTitle,
          page: p.page,
          citation: `[${bTitle}, p. ${p.page}]`,
          excerpt: buildWindowSnippet(p.text, keywords),
          score,
        });
      }
    }
  }

  for (const note of notes) {
    const content = `${note.title} ${note.body || ''}`.trim();
    if (!content) continue;
    const hay = content.toLowerCase();
    let score = isBroadOverview ? 1.5 : 0;
    for (const kw of keywords) {
      if (hay.includes(kw)) score += 2.2;
    }
    if (phrase.length >= 5 && hay.includes(phrase)) score += 4;
    if (score > 0) {
      candidates.push({
        id: `note-${note.id}`,
        sourceType: 'note',
        bookId: note.bookId,
        bookTitle: note.title || 'Study Note',
        citation: `[Note: ${note.title || 'Untitled'}]`,
        excerpt: buildWindowSnippet(note.body || note.title, keywords),
        score,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, maxResults);
}

export function buildDocumentFromPassages(
  topicTitle: string,
  answerSummary: string,
  passages: RetrievedPassage[]
): ForgeDocumentInput {
  const uniqueSources = Array.from(new Set(passages.map(p => p.citation)));
  const grouped = new Map<string, RetrievedPassage[]>();
  for (const p of passages) {
    const key = p.bookTitle;
    grouped.set(key, [...(grouped.get(key) ?? []), p]);
  }

  const sections = Array.from(grouped.entries()).map(([heading, items]) => {
    const bullets = items.slice(0, 5).map(it => {
      const firstSentence = it.excerpt.split(/(?<=[.!?])\s+/)[0] || it.excerpt;
      return `${firstSentence.slice(0, 145).trim()} ${it.citation}`;
    });
    return {
      heading,
      bullets,
      citations: Array.from(new Set(items.map(i => i.citation))),
    };
  });

  if (sections.length === 0) {
    sections.push({
      heading: 'Grounded Findings',
      bullets: ['No matching passages were found in the selected sources.'],
      citations: [],
    });
  }

  return {
    title: topicTitle || 'Source Notebook Study Brief',
    subtitle: 'Grounded Source Notebook Export — Pocket PDA Mark 1',
    summary: answerSummary,
    sections,
    excerpts: passages.slice(0, 5).map(p => ({ text: p.excerpt, citation: p.citation })),
    sources: uniqueSources,
  };
}

export async function runSourceNotebookQuery(options: {
  query: string;
  sources: IndexedBookSource[];
  notes?: Array<Pick<PdaNote, 'id' | 'title' | 'body' | 'bookId'>>;
  geminiKey?: string;
  localOnly?: boolean;
  online?: boolean;
  titleHint?: string;
}): Promise<SourceNotebookResult> {
  const passages = retrieveGroundedPassages(options.query, options.sources, options.notes ?? [], 6);
  const sourcesList = Array.from(new Set(passages.map(p => p.citation)));

  if (passages.length === 0) {
    const emptyMsg =
      'Not covered in the selected sources. Pin additional PDFs or notes, extract scanned OCR pages if needed, or ask about a topic present in these pages.';
    return {
      query: options.query,
      answer: emptyMsg,
      passages: [],
      sources: [],
      covered: false,
      usedAi: false,
      forgeDoc: buildDocumentFromPassages(options.titleHint || options.query, emptyMsg, []),
    };
  }

  const canUseAi = Boolean(
    options.geminiKey?.trim() &&
      !options.localOnly &&
      (typeof options.online === 'boolean' ? options.online : typeof navigator === 'undefined' || navigator.onLine)
  );

  if (canUseAi) {
    try {
      const contextBlock = passages
        .map((p, i) => `(${i + 1}) ${p.citation}\n${p.excerpt}`)
        .join('\n\n');
      const prompt = [
        'You are the grounded Source Notebook inside Pocket PDA — Mark 1.',
        'Answer the user strictly using ONLY the provided numbered passages.',
        'Every claim MUST include its exact inline bracket citation such as [Book Title, p. 12] or [Note: Title].',
        'If the provided passages do not answer part of the question, state clearly: "Not covered in your selected sources."',
        '',
        `Question: ${options.query}`,
        '',
        'PASSAGES:',
        contextBlock,
      ].join('\n');

      const aiText = await callStudyGemini(options.geminiKey!.trim(), prompt);
      return {
        query: options.query,
        answer: aiText,
        passages,
        sources: sourcesList,
        covered: true,
        usedAi: true,
        forgeDoc: buildDocumentFromPassages(options.titleHint || options.query, aiText, passages),
      };
    } catch {
      // Fall through gracefully to offline synthesis
    }
  }

  const offlineLines = [
    `Grounded Synthesis (${passages.length} matching source passage${passages.length === 1 ? '' : 's'}):`,
    '',
    ...passages.map(p => `• ${p.excerpt} ${p.citation}`),
  ];
  const answer = offlineLines.join('\n');
  return {
    query: options.query,
    answer,
    passages,
    sources: sourcesList,
    covered: true,
    usedAi: false,
    forgeDoc: buildDocumentFromPassages(options.titleHint || options.query, answer, passages),
  };
}

export interface CitationSegment {
  type: 'text' | 'citation';
  raw: string;
  bookTitle?: string;
  page?: number;
}

export function parseTextWithCitations(text: string): CitationSegment[] {
  const regex = /(\[[^[\]]+?,\s*p\.\s*\d+\])/g;
  const parts = text.split(regex);
  return parts
    .filter(p => p.length > 0)
    .map(part => {
      const m = part.match(/^\[([^[\]]+?),\s*p\.\s*(\d+)\]$/);
      if (m) {
        return {
          type: 'citation',
          raw: part,
          bookTitle: m[1].trim(),
          page: Number(m[2]),
        };
      }
      return { type: 'text', raw: part };
    });
}
