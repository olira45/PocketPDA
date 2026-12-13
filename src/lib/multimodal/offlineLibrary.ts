import JSZip from './jszip-shim';
import { TWENTY_PILLARS } from '../../data/multimodal/twentyPillars';
import {
  cleanTextForNarration,
  HighlightColor,
  loadAllBookmarks,
  loadAllHighlights,
  loadAllToneOverrides,
  loadPronunciationRules,
  mergeBookmarks,
  mergeHighlights,
  mergeToneOverrides,
  PronunciationRule,
  ReadingBookmark,
  savePronunciationRules,
  ToneOverride,
} from './audiobookSpeechEngine';
import {
  extractSectionsFromCsv,
  extractSectionsFromDocx,
  extractSectionsFromOdt,
  extractSectionsFromPdfAdvanced,
  extractSectionsFromPptx,
  extractSectionsFromRtf,
  extractSectionsFromXlsx,
  PdfLayoutOptions,
} from './documentParsers';

export const SUPPORTED_DOCUMENT_ACCEPT =
  '.pdf,.epub,.docx,.odt,.rtf,.pptx,.xlsx,.csv,.txt,.md,.html,.htm,.json';

export interface PriorityBookSlot {
  slotId: string;
  pillarId: string;
  pillarLabel: string;
  title: string;
  shortRole: string;
}

export const PRIORITY_BOOK_SLOTS: PriorityBookSlot[] = [
  {
    slotId: 'britannica-concise',
    pillarId: 'encyclopedia',
    pillarLabel: '03. Encyclopedia',
    title: 'Britannica Concise Encyclopedia',
    shortRole:
      'World knowledge, science, history, and first-principles factual articles',
  },
  {
    slotId: 'britannica-religions',
    pillarId: 'encyclopedia',
    pillarLabel: '03. Encyclopedia',
    title: 'Britannica Encyclopedia of World Religions',
    shortRole:
      'Comparative world religions, sacred texts, traditions, and philosophy',
  },
  {
    slotId: 'rogets-thesaurus',
    pillarId: 'thesaurus',
    pillarLabel: '02. Thesaurus',
    title: "New American Roget's College Thesaurus",
    shortRole:
      'Conceptual synonyms & precise wording when refining how you explain ideas',
  },
  {
    slotId: 'websters-dictionary',
    pillarId: 'dictionary',
    pillarLabel: '01. Dictionary',
    title: "New American Webster's Handy College Dictionary",
    shortRole:
      'Exact definitions, pronunciation, and word senses for everyday clarity',
  },
];

export interface StoredBookMeta {
  id: string;
  slotId?: string;
  pillarId: string;
  pillarLabel: string;
  title: string;
  fileName: string;
  fileSizeBytes: number;
  chunkCount: number;
  wordCount: number;
  importedAt: number;
}

export interface StoredPassageChunk {
  id: string;
  bookId: string;
  bookTitle: string;
  pillarId: string;
  pillarLabel: string;
  heading: string;
  pageOrSection: string;
  text: string;
  lowerHeading: string;
  lowerText: string;
}

export interface LibrarySearchHit {
  chunk: StoredPassageChunk;
  score: number;
  matchedTerms: string[];
  isBuiltInGuide?: boolean;
}

export interface ConcordanceHit {
  id: string;
  bookTitle: string;
  pillarLabel: string;
  pageOrSection: string;
  leftContext: string;
  keyword: string;
  rightContext: string;
}

const DB_NAME = 'multimodal_offline_vault_v2';
const DB_VERSION = 1;
const STORE_BOOKS = 'books';
const STORE_CHUNKS = 'chunks';

export const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'what', 'does', 'mean',
  'about', 'into', 'your', 'have', 'how', 'why', 'when', 'where', 'which',
  'are', 'was', 'were', 'been', 'being', 'can', 'could', 'would', 'should',
  'they', 'them', 'their', 'there', 'here', 'explain', 'tell', 'define',
  'definition', 'synonym', 'synonyms', 'word', 'meanings', 'just', 'like',
  'kind', 'really', 'thing', 'things', 'because', 'basically', 'actually',
  'think', 'know', 'want', 'trying', 'make', 'sure', 'point', 'across',
  'something', 'looking', 'working', 'using', 'into', 'also', 'very',
  'more', 'most', 'some', 'than', 'then', 'only', 'over', 'such', 'other',
]);

function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
        const chunkStore = db.createObjectStore(STORE_CHUNKS, {
          keyPath: 'id',
        });
        chunkStore.createIndex('bookId', 'bookId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('Unable to open local IndexedDB vault.'));
  });
}

function stripHtmlToText(html: string): string {
  const cleaned = html
    // Step 1 of Audiobook Pipeline: Strip non-reading navigation, headers, footers, asides & footnote superscripts
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ')
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(
      /<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|br|section|article)>/gi,
      '\n\n'
    )
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return cleanTextForNarration(cleaned);
}

function extractHtmlChapterTitle(html: string, fallback: string): string {
  const headingMatch =
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ??
    html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i) ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!headingMatch) return fallback;
  const rawTitle = headingMatch[1]
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (rawTitle.length >= 2 && rawTitle.length <= 72) {
    return rawTitle;
  }
  return fallback;
}

async function extractSectionsFromEpub(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<Array<{ label: string; text: string }>> {
  onProgress?.(10, 'Opening EPUB archive locally...');
  const zip = await JSZip.loadAsync(file);
  const contentFiles = Object.keys(zip.files)
    .filter(
      (name) =>
        /\.(xhtml|html|htm)$/i.test(name) &&
        !name.includes('__MACOSX') &&
        !/(?:^|\/)(?:toc|nav|cover|copyright|colophon)\.(?:xhtml|html|htm)$/i.test(
          name
        )
    )
    .sort();

  const sections: Array<{ label: string; text: string }> = [];
  for (let i = 0; i < contentFiles.length; i++) {
    const entry = zip.files[contentFiles[i]];
    if (entry.dir) continue;
    const html = await entry.async('string');
    const text = stripHtmlToText(html);
    if (text.length > 35) {
      const label = extractHtmlChapterTitle(html, `Chapter ${sections.length + 1}`);
      sections.push({ label, text });
    }
    if (i % 5 === 0 || i === contentFiles.length - 1) {
      const pct =
        15 + Math.round(((i + 1) / Math.max(1, contentFiles.length)) * 65);
      onProgress?.(
        pct,
        `Cleaning & reading EPUB chapter ${i + 1} of ${contentFiles.length}...`
      );
    }
  }
  return sections;
}

function extractTextFromJson(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') return item;
          if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            const head =
              obj.word ?? obj.term ?? obj.title ?? obj.headword ?? obj.entry ?? '';
            const body =
              obj.definition ??
              obj.text ??
              obj.content ??
              obj.synonyms ??
              obj.description ??
              JSON.stringify(obj);
            return head ? `${String(head)}: ${String(body)}` : String(body);
          }
          return '';
        })
        .filter(Boolean)
        .join('\n\n');
    }
    if (parsed && typeof parsed === 'object') {
      return Object.entries(parsed as Record<string, unknown>)
        .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
        .join('\n\n');
    }
  } catch {
    // Fallback to raw text
  }
  return raw;
}

function detectHeading(paragraph: string, fallbackLabel: string): string {
  const firstLine = paragraph.split('\n')[0].trim();
  const colonIdx = firstLine.indexOf(':');
  if (colonIdx > 1 && colonIdx < 50) {
    return firstLine.slice(0, colonIdx).trim();
  }
  const dashIdx = firstLine.indexOf(' — ');
  if (dashIdx > 1 && dashIdx < 50) {
    return firstLine.slice(0, dashIdx).trim();
  }
  const words = firstLine.split(/\s+/).slice(0, 6).join(' ');
  return words.length > 2 ? words.replace(/[.,;]+$/, '') : fallbackLabel;
}

function chunkSections(
  sections: Array<{ label: string; text: string }>,
  bookId: string,
  bookTitle: string,
  pillarId: string,
  pillarLabel: string
): StoredPassageChunk[] {
  const chunks: StoredPassageChunk[] = [];
  const MAX_CHUNK_CHARS = 850;

  for (const section of sections) {
    const paragraphs = section.text
      .replace(/\r\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 20);

    let buffer = '';
    const flush = () => {
      const clean = buffer.trim();
      if (!clean) return;
      const heading = detectHeading(clean, section.label);
      chunks.push({
        id: `${bookId}::${chunks.length}`,
        bookId,
        bookTitle,
        pillarId,
        pillarLabel,
        heading,
        pageOrSection: section.label,
        text: clean,
        lowerHeading: heading.toLowerCase(),
        lowerText: clean.toLowerCase(),
      });
      buffer = '';
    };

    for (const para of paragraphs) {
      if (para.length > MAX_CHUNK_CHARS) {
        flush();
        const sentences = para.split(/(?<=[.!?])\s+/);
        for (const s of sentences) {
          if (
            (buffer + ' ' + s).length > MAX_CHUNK_CHARS &&
            buffer.length > 140
          ) {
            flush();
          }
          buffer = buffer ? `${buffer} ${s}` : s;
        }
        flush();
      } else if (
        (buffer + '\n\n' + para).length > MAX_CHUNK_CHARS &&
        buffer.length > 180
      ) {
        flush();
        buffer = para;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
    }
    flush();
  }
  return chunks;
}

export function getPillarLabel(pillarId: string): string {
  const found = TWENTY_PILLARS.find((p) => p.id === pillarId);
  if (!found) return 'Reference';
  return `${String(found.number).padStart(2, '0')}. ${found.singular}`;
}

export async function importReferenceFile(
  file: File,
  options: {
    title: string;
    pillarId: string;
    slotId?: string;
    pdfLayout?: Partial<PdfLayoutOptions>;
    onProgress?: (pct: number, status: string) => void;
  }
): Promise<StoredBookMeta> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'txt';
  let sections: Array<{ label: string; text: string }> = [];

  if (ext === 'epub') {
    sections = await extractSectionsFromEpub(file, options.onProgress);
  } else if (ext === 'pdf') {
    sections = await extractSectionsFromPdfAdvanced(
      file,
      options.pdfLayout,
      options.onProgress
    );
  } else if (ext === 'docx') {
    sections = await extractSectionsFromDocx(file, options.onProgress);
  } else if (ext === 'odt') {
    sections = await extractSectionsFromOdt(file, options.onProgress);
  } else if (ext === 'rtf') {
    options.onProgress?.(25, 'Stripping RTF formatting locally...');
    sections = extractSectionsFromRtf(await file.text());
  } else if (ext === 'pptx') {
    sections = await extractSectionsFromPptx(file, options.onProgress);
  } else if (ext === 'xlsx') {
    sections = await extractSectionsFromXlsx(file, options.onProgress);
  } else if (ext === 'csv') {
    options.onProgress?.(25, 'Formatting CSV rows for spoken narration...');
    sections = extractSectionsFromCsv(await file.text(), options.title);
  } else if (ext === 'html' || ext === 'htm' || ext === 'xml') {
    options.onProgress?.(25, 'Extracting text locally...');
    sections = [{ label: 'Document', text: stripHtmlToText(await file.text()) }];
  } else if (ext === 'json') {
    options.onProgress?.(25, 'Parsing structured JSON entries locally...');
    sections = [{ label: 'Entries', text: extractTextFromJson(await file.text()) }];
  } else {
    options.onProgress?.(25, 'Reading text file locally...');
    sections = [{ label: 'Text', text: cleanTextForNarration(await file.text()) }];
  }

  const totalChars = sections.reduce((sum, s) => sum + s.text.length, 0);
  if (totalChars < 20) {
    throw new Error(
      'No selectable text was found in this file. If this PDF is a scanned image of pages, run offline OCR (such as Apple Live Text, Calibre, or Tesseract) or import an EPUB / searchable PDF version.'
    );
  }

  options.onProgress?.(82, 'Building local passage & concordance index...');
  const bookId =
    options.slotId ??
    `book-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const pillarLabel = getPillarLabel(options.pillarId);

  const chunks = chunkSections(
    sections,
    bookId,
    options.title,
    options.pillarId,
    pillarLabel
  );

  const wordCount = sections.reduce(
    (sum, s) => sum + s.text.split(/\s+/).filter(Boolean).length,
    0
  );

  const meta: StoredBookMeta = {
    id: bookId,
    slotId: options.slotId,
    pillarId: options.pillarId,
    pillarLabel,
    title: options.title,
    fileName: file.name,
    fileSizeBytes: file.size,
    chunkCount: chunks.length,
    wordCount,
    importedAt: Date.now(),
  };

  options.onProgress?.(90, 'Saving permanently to device IndexedDB...');
  await deleteStoredBook(bookId);

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_CHUNKS], 'readwrite');
    tx.objectStore(STORE_BOOKS).put(meta);
    const chunkStore = tx.objectStore(STORE_CHUNKS);
    for (const c of chunks) {
      chunkStore.put(c);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Failed saving book to local IndexedDB.'));
  });
  db.close();

  options.onProgress?.(100, 'Stored offline on this device.');
  return meta;
}

export async function listStoredBooks(): Promise<StoredBookMeta[]> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const req = tx.objectStore(STORE_BOOKS).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as StoredBookMeta[]).sort(
        (a, b) => b.importedAt - a.importedAt
      );
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed listing offline books.'));
    };
  });
}

export async function deleteStoredBook(bookId: string): Promise<void> {
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_CHUNKS], 'readwrite');
    tx.objectStore(STORE_BOOKS).delete(bookId);
    const index = tx.objectStore(STORE_CHUNKS).index('bookId');
    const cursorReq = index.openCursor(IDBKeyRange.only(bookId));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed deleting book.'));
    };
  });
}

export function extractMeaningfulTerms(query: string): string[] {
  const raw = query
    .toLowerCase()
    .replace(/[^a-z0-9'\-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return Array.from(new Set(raw));
}

function getBuiltInPillarChunks(): StoredPassageChunk[] {
  return TWENTY_PILLARS.map((p) => {
    const text = `${p.name} (${p.family}): ${p.primaryPurpose}. Distinguishing feature: ${p.distinguishingFeature}. Etymology: ${p.etymology} Anatomy: ${p.anatomy} History: ${p.history}`;
    return {
      id: `builtin-pillar::${p.id}`,
      bookId: 'builtin-20-pillars',
      bookTitle: 'Built-In 20 Pillars Master Guide',
      pillarId: p.id,
      pillarLabel: `${String(p.number).padStart(2, '0')}. ${p.singular}`,
      heading: p.name,
      pageOrSection: `Pillar ${p.number}`,
      text,
      lowerHeading: p.name.toLowerCase(),
      lowerText: text.toLowerCase(),
    };
  });
}

function scoreChunk(
  chunk: StoredPassageChunk,
  trimmedLower: string,
  effectiveTerms: string[],
  boostMultiplier = 1
): LibrarySearchHit | null {
  let score = 0;
  const matched: string[] = [];

  if (trimmedLower.length >= 3 && chunk.lowerHeading.includes(trimmedLower)) {
    score += 20;
  } else if (
    trimmedLower.length >= 4 &&
    chunk.lowerText.includes(trimmedLower)
  ) {
    score += 10;
  }

  for (const term of effectiveTerms) {
    let termFound = false;
    if (chunk.lowerHeading.includes(term)) {
      score += 6.5;
      termFound = true;
    }
    let idx = chunk.lowerText.indexOf(term);
    let occurrences = 0;
    while (idx !== -1 && occurrences < 6) {
      occurrences++;
      idx = chunk.lowerText.indexOf(term, idx + term.length);
    }
    if (occurrences > 0) {
      score += (occurrences * 2.4) / (occurrences + 1.15);
      termFound = true;
    }
    if (termFound) matched.push(term);
  }

  if (score <= 0) return null;
  const coverage = matched.length / effectiveTerms.length;
  return {
    chunk,
    score: score * (0.6 + 0.8 * coverage) * boostMultiplier,
    matchedTerms: matched,
  };
}

export async function searchOfflineLibrary(
  query: string,
  limit = 6,
  options?: { pillarFilter?: string; includeBuiltInGuide?: boolean }
): Promise<LibrarySearchHit[]> {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];
  const terms = extractMeaningfulTerms(trimmed);
  const effectiveTerms = terms.length > 0 ? terms : [trimmed];
  const pillarFilter = options?.pillarFilter;
  const includeBuiltIn = options?.includeBuiltInGuide ?? true;

  const hits: LibrarySearchHit[] = [];

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readonly');
    const cursorReq = tx.objectStore(STORE_CHUNKS).openCursor();

    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor) {
        resolve();
        return;
      }
      const chunk = cursor.value as StoredPassageChunk;
      if (!pillarFilter || chunk.pillarId === pillarFilter) {
        // User's imported books get a 1.35x priority boost over the built-in guide
        const hit = scoreChunk(chunk, trimmed, effectiveTerms, 1.35);
        if (hit) hits.push(hit);
      }
      cursor.continue();
    };
    cursorReq.onerror = () =>
      reject(cursorReq.error ?? new Error('Offline search failed.'));
  });
  db.close();

  if (includeBuiltIn) {
    for (const guideChunk of getBuiltInPillarChunks()) {
      if (!pillarFilter || guideChunk.pillarId === pillarFilter) {
        const hit = scoreChunk(guideChunk, trimmed, effectiveTerms, 0.9);
        if (hit) {
          hits.push({ ...hit, isBuiltInGuide: true });
        }
      }
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

// Pillar #11: True Key-Word-In-Context (KWIC) Concordance Search across all local books
export async function searchConcordanceKWIC(
  keyword: string,
  maxResults = 18
): Promise<ConcordanceHit[]> {
  const needle = keyword.trim().toLowerCase();
  if (needle.length < 2) return [];

  const results: ConcordanceHit[] = [];
  const scanChunk = (chunk: StoredPassageChunk) => {
    if (results.length >= maxResults) return;
    let pos = chunk.lowerText.indexOf(needle);
    let perChunkCount = 0;
    while (pos !== -1 && perChunkCount < 3 && results.length < maxResults) {
      const start = Math.max(0, pos - 65);
      const end = Math.min(chunk.text.length, pos + needle.length + 75);
      const leftContext =
        (start > 0 ? '…' : '') + chunk.text.slice(start, pos);
      const matchedText = chunk.text.slice(pos, pos + needle.length);
      const rightContext =
        chunk.text.slice(pos + needle.length, end) +
        (end < chunk.text.length ? '…' : '');
      results.push({
        id: `${chunk.id}@${pos}`,
        bookTitle: chunk.bookTitle,
        pillarLabel: chunk.pillarLabel,
        pageOrSection: chunk.pageOrSection,
        leftContext,
        keyword: matchedText,
        rightContext,
      });
      perChunkCount++;
      pos = chunk.lowerText.indexOf(needle, pos + needle.length);
    }
  };

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readonly');
    const cursorReq = tx.objectStore(STORE_CHUNKS).openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (!cursor || results.length >= maxResults) {
        resolve();
        return;
      }
      scanChunk(cursor.value as StoredPassageChunk);
      cursor.continue();
    };
    cursorReq.onerror = () =>
      reject(cursorReq.error ?? new Error('Concordance scan failed.'));
  });
  db.close();

  if (results.length < maxResults) {
    for (const guideChunk of getBuiltInPillarChunks()) {
      scanChunk(guideChunk);
    }
  }

  return results;
}

export const BUILT_IN_AUDIOBOOK_DEMO_ID = 'built-in-audiobook-guide';

export function getBuiltInAudiobookDemoChunks(): StoredPassageChunk[] {
  const chapters: Array<{ heading: string; pageOrSection: string; text: string }> = [
    {
      heading: 'From Wax Cylinders to Offline Digital Books',
      pageOrSection: 'Chapter 1 · History',
      text: 'The concept of the audiobook began in 1877 when Thomas Edison invented the phonograph. By 1932, the Library of Congress established the Talking Books program using slower 33 1/3 RPM vinyl records. From 1960s–1980s, cassette tapes and the Sony Walkman brought unabridged books to everyday commuters, and in 1995 Audible pioneered digital audio.',
    },
    {
      heading: 'Text Cleaning & Normalization in Action',
      pageOrSection: 'Chapter 2 · Speech Pipeline',
      text: 'Before reading aloud, an offline narration engine cleans headers, footers, and footnotes[1], then normalizes symbols from context. For example, a book priced at $19.99 in 1999 on Main St. is spoken differently from St. Augustine writing in the 400s! Notice homographs too: I like to read every evening, and yesterday I read a chapter on lead pipes and minute details.',
    },
    {
      heading: 'Prosody, Pauses & Human-in-the-Loop Pronunciations',
      pageOrSection: 'Chapter 3 · Prosody & Mastering',
      text: 'Prosody gives spoken reference books rhythm, stress, and natural pauses—especially around em-dashes, questions, and quiet moments. "Listen closely," she whispered softly, "because a steady -18dB loudness level and clear pronunciation make hours of study effortless." Using your custom pronunciation dictionary below, terms like Roget\'s, Upanishads, Bodhisattva, Steppes, and Hermione are pronounced exactly the way you want.',
    },
  ];

  return chapters.map((ch, idx) => ({
    id: `${BUILT_IN_AUDIOBOOK_DEMO_ID}::${idx}`,
    bookId: BUILT_IN_AUDIOBOOK_DEMO_ID,
    bookTitle: 'Audiobook Narration & Speech Engine Showcase (Built-In)',
    pillarId: 'handbook',
    pillarLabel: 'Built-In Guide',
    heading: ch.heading,
    pageOrSection: ch.pageOrSection,
    text: ch.text,
    lowerHeading: ch.heading.toLowerCase(),
    lowerText: ch.text.toLowerCase(),
  }));
}

export async function getBookChunks(bookId: string): Promise<StoredPassageChunk[]> {
  if (bookId === BUILT_IN_AUDIOBOOK_DEMO_ID) {
    return getBuiltInAudiobookDemoChunks();
  }
  const db = await openVaultDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readonly');
    const index = tx.objectStore(STORE_CHUNKS).index('bookId');
    const req = index.getAll(IDBKeyRange.only(bookId));
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as StoredPassageChunk[]).sort((a, b) => {
        const numA = parseInt(a.id.split('::').pop() ?? '0', 10);
        const numB = parseInt(b.id.split('::').pop() ?? '0', 10);
        return numA - numB;
      });
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed loading book sections from local vault.'));
    };
  });
}

export async function importQuickTextToVault(options: {
  title: string;
  text: string;
  pillarId?: string;
}): Promise<StoredBookMeta> {
  const cleaned = cleanTextForNarration(options.text);
  if (cleaned.length < 20) {
    throw new Error('Please paste at least a full sentence of text.');
  }
  const bookId = `capture-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const pillarId = options.pillarId ?? 'handbook';
  const pillarLabel = getPillarLabel(pillarId);
  const chunks = chunkSections(
    [{ label: 'Captured Text', text: cleaned }],
    bookId,
    options.title.trim() || 'Captured Offline Reading',
    pillarId,
    pillarLabel
  );
  const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
  const meta: StoredBookMeta = {
    id: bookId,
    pillarId,
    pillarLabel,
    title: options.title.trim() || 'Captured Offline Reading',
    fileName: 'pasted-ocr-text.txt',
    fileSizeBytes: new Blob([cleaned]).size,
    chunkCount: chunks.length,
    wordCount,
    importedAt: Date.now(),
  };

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_CHUNKS], 'readwrite');
    tx.objectStore(STORE_BOOKS).put(meta);
    const chunkStore = tx.objectStore(STORE_CHUNKS);
    for (const c of chunks) chunkStore.put(c);
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('Failed saving captured text to local vault.'));
  });
  db.close();
  return meta;
}

// Offline Device-to-Device Backup Export (Transfer indexed PDFs/EPUBs, custom pronunciations, tone overrides & bookmarks from computer to phone offline!)
export async function exportVaultSnapshot(): Promise<Blob> {
  const db = await openVaultDB();
  const books = await new Promise<StoredBookMeta[]>((resolve, reject) => {
    const req = db.transaction(STORE_BOOKS, 'readonly').objectStore(STORE_BOOKS).getAll();
    req.onsuccess = () => resolve(req.result as StoredBookMeta[]);
    req.onerror = () => reject(req.error);
  });
  const chunks = await new Promise<StoredPassageChunk[]>((resolve, reject) => {
    const req = db.transaction(STORE_CHUNKS, 'readonly').objectStore(STORE_CHUNKS).getAll();
    req.onsuccess = () => resolve(req.result as StoredPassageChunk[]);
    req.onerror = () => reject(req.error);
  });
  db.close();

  const payload = JSON.stringify({
    format: 'multimodal-offline-vault-v2',
    exportedAt: Date.now(),
    books,
    chunks,
    pronunciationRules: loadPronunciationRules(),
    readingBookmarks: loadAllBookmarks(),
    toneOverrides: loadAllToneOverrides(),
    highlights: loadAllHighlights(),
  });
  return new Blob([payload], { type: 'application/json' });
}

export async function restoreVaultSnapshot(file: File): Promise<number> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as {
    format?: string;
    books?: StoredBookMeta[];
    chunks?: StoredPassageChunk[];
    pronunciationRules?: PronunciationRule[];
    readingBookmarks?: Record<string, ReadingBookmark>;
    toneOverrides?: Record<string, ToneOverride>;
    highlights?: Record<string, HighlightColor>;
  };
  if (
    parsed.format !== 'multimodal-offline-vault-v2' ||
    !Array.isArray(parsed.books) ||
    !Array.isArray(parsed.chunks)
  ) {
    throw new Error('Selected file is not a valid Offline Vault backup (.json).');
  }

  const db = await openVaultDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_CHUNKS], 'readwrite');
    const bookStore = tx.objectStore(STORE_BOOKS);
    const chunkStore = tx.objectStore(STORE_CHUNKS);
    for (const b of parsed.books!) bookStore.put(b);
    for (const c of parsed.chunks!) chunkStore.put(c);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed restoring vault backup.'));
  });
  db.close();

  if (Array.isArray(parsed.pronunciationRules) && parsed.pronunciationRules.length > 0) {
    savePronunciationRules(parsed.pronunciationRules);
  }
  if (parsed.readingBookmarks && typeof parsed.readingBookmarks === 'object') {
    mergeBookmarks(parsed.readingBookmarks);
  }
  if (parsed.toneOverrides && typeof parsed.toneOverrides === 'object') {
    mergeToneOverrides(parsed.toneOverrides);
  }
  if (parsed.highlights && typeof parsed.highlights === 'object') {
    mergeHighlights(parsed.highlights);
  }

  return parsed.books.length;
}
