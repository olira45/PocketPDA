import { shouldIgnoreKeyboardShortcut } from '../lib/keyboard-hub';
import { useCallback, useEffect, useRef, useState, type TouchEvent, type UIEvent } from 'react';
import { useLocation, useRoute } from 'wouter';
import { ArrowLeft, ChevronLeft, ChevronRight, List, Moon, Sun, Maximize, AlertCircle, ZoomIn, ZoomOut, Type, BookOpen, Volume2, Square, X, Bookmark, FileText, Pencil, Copy, Download, Trash2, Plus, Sparkles, Pause, Play, ScanText, Layers, Eye } from 'lucide-react';
import ShareSheetModal, { type SharePayload } from '../components/ShareSheetModal';
import SourceNotebookPanel from '../components/SourceNotebookPanel';
import type { Book } from '../lib/library-db';
import { getBook, saveBook, storageMessage } from '../lib/library-db';
import { openPdf } from '../lib/pdf-tools';
import { callAndroidAsync, exportDownloadFile, isRunningInAndroidApp } from '../lib/pda-db';
import { CitationStyle, createFlashcard, formatCitation, loadFlashcards, saveFlashcards } from '../lib/academic-db';
import { buildOfflineQuizQuestions, extractVocabularyCandidates, summarizeOfflineText } from '../lib/wednesday-offline-nlp';
import { useTheme } from '../lib/theme';
import { hasSpeechEngine, speakUtterance, stopSpeaking as stopUnifiedSpeech } from '../lib/voice-service';
import { addParkedThought } from '../lib/psychology-core';
import { HorizonRoutePicker } from '../components/HorizonRoutePicker';
import { localDateIsoFromDate, routeHorizonDirect } from '../lib/schedule-unified';
import { setActiveDeskSnapshot } from '../lib/wednesday';

type FontChoice = 'serif' | 'sans' | 'readable' | 'dyslexic';
type PaperSurface = 'cream' | 'parchment' | 'sepia' | 'newsprint';
type MarginChoice = 'narrow' | 'cozy' | 'wide';
type HighlightColor = 'yellow' | 'green' | 'blue';
interface ReaderPrefs {
  sepia: boolean;
  paperSurface: PaperSurface;
  paperGrain: boolean;
  margins: MarginChoice;
  font: FontChoice;
  fontSize: number;
  lineHeight: number;
  scrollMode: boolean;
  speechRate: number;
  autoPageTurn: boolean;
  readingRuler?: boolean;
  bilingualSplit?: boolean;
}
interface BookHighlight {
  id: string;
  page: number;
  para: number;
  sent: number;
  text: string;
  color: HighlightColor;
  note: string;
  createdAt: number;
}
interface BookPageNote {
  id: string;
  page: number;
  note: string;
  createdAt: number;
}
interface BookAnnotations {
  bookmarks: number[];
  highlights: BookHighlight[];
  pageNotes: BookPageNote[];
}

const DEFAULT_PREFS: ReaderPrefs = {
  sepia: false,
  paperSurface: 'cream',
  paperGrain: true,
  margins: 'cozy',
  font: 'serif',
  fontSize: 18,
  lineHeight: 1.75,
  scrollMode: false,
  speechRate: 1,
  autoPageTurn: true,
  readingRuler: false,
  bilingualSplit: false,
};
const EMPTY_NOTES: BookAnnotations = { bookmarks: [], highlights: [], pageNotes: [] };
const PREFS_KEY = 'pocket-library-reader-prefs';
const TRANSLATE_LANGS = ['Spanish', 'French', 'Arabic', 'Italian', 'Chinese', 'English'] as const;
const LANG_VOICE_PREFS: Record<string, { prefix: string; bcp47: string; locales: string[] }> = {
  English: { prefix: 'en', bcp47: 'en-US', locales: ['en-us', 'en-gb'] },
  Spanish: { prefix: 'es', bcp47: 'es-ES', locales: ['es-us', 'es-es', 'es-mx'] },
  French:  { prefix: 'fr', bcp47: 'fr-FR', locales: ['fr-fr', 'fr-ca'] },
  Arabic:  { prefix: 'ar', bcp47: 'ar-SA', locales: ['ar-sa', 'ar-eg'] },
  Italian: { prefix: 'it', bcp47: 'it-IT', locales: ['it-it'] },
  Chinese: { prefix: 'zh', bcp47: 'zh-CN', locales: ['zh-cn', 'zh-tw'] },
};
const FONT_CSS: Record<FontChoice, string> = {
  serif: '"Newsreader", Georgia, Cambria, "Times New Roman", serif',
  sans: '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  readable: 'Verdana, "Trebuchet MS", system-ui, sans-serif',
  dyslexic: '"OpenDyslexic", "Comic Sans MS", Verdana, sans-serif',
};

const SURFACE_STYLE: Record<PaperSurface, { stage: string; paper: string; header: string; pdfFilter?: string; label: string }> = {
  cream: {
    label: 'Warm Cream',
    stage: 'bg-[#ebe8dc]',
    paper: 'bg-[#fffdf6] text-[#243832]',
    header: 'border-[#e0dfd4] bg-[#f8f6ef]',
  },
  parchment: {
    label: 'Parchment',
    stage: 'bg-[#e7dec8]',
    paper: 'bg-[#f8f1dc] text-[#3a2d1b]',
    header: 'border-[#ddd1b4] bg-[#f5ebd2]',
    pdfFilter: 'sepia(0.18) brightness(0.99)',
  },
  sepia: {
    label: 'Sepia',
    stage: 'bg-[#e5d8bc]',
    paper: 'bg-[#f4ecd8] text-[#433422]',
    header: 'border-[#dfd3b6] bg-[#f7efda]',
    pdfFilter: 'sepia(0.32) contrast(0.97) brightness(0.97)',
  },
  newsprint: {
    label: 'Newsprint',
    stage: 'bg-[#dcdbd4]',
    paper: 'bg-[#f0efe9] text-[#252826]',
    header: 'border-[#d3d2cb] bg-[#eae9e2]',
    pdfFilter: 'grayscale(0.35) contrast(0.98) brightness(0.96)',
  },
};

function loadPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch { return DEFAULT_PREFS; }
}

function loadAnnotations(bookId: string): BookAnnotations {
  if (!bookId) return EMPTY_NOTES;
  try {
    const raw = localStorage.getItem(`pocket-library-notes-${bookId}`);
    return raw ? { ...EMPTY_NOTES, ...JSON.parse(raw) } : EMPTY_NOTES;
  } catch { return EMPTY_NOTES; }
}

function saveAnnotations(bookId: string, data: BookAnnotations) {
  if (!bookId) return;
  try { localStorage.setItem(`pocket-library-notes-${bookId}`, JSON.stringify(data)); } catch {}
}

function loadCachedTranslation(bookId: string, pageNum: number, lang: string): string[] | null {
  if (!bookId || !lang) return null;
  try {
    const raw = localStorage.getItem(`pocket-library-tr-${bookId}-${pageNum}-${lang}`);
    return raw ? (JSON.parse(raw) as string[]) : null;
  } catch { return null; }
}

function saveCachedTranslation(bookId: string, pageNum: number, lang: string, paras: string[]) {
  if (!bookId || !lang) return;
  try { localStorage.setItem(`pocket-library-tr-${bookId}-${pageNum}-${lang}`, JSON.stringify(paras)); } catch {}
}

function loadCachedOcr(bookId: string, pageNum: number): string[] | null {
  if (!bookId) return null;
  try {
    const raw = localStorage.getItem(`pocket-library-ocr-${bookId}-${pageNum}`);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((s): s is string => typeof s === 'string' && s.trim().length > 0) : null;
  } catch {
    return null;
  }
}

function saveCachedOcr(bookId: string, pageNum: number, paras: string[]) {
  if (!bookId || !paras.length) return;
  try { localStorage.setItem(`pocket-library-ocr-${bookId}-${pageNum}`, JSON.stringify(paras)); } catch {}
}

function buildStudyGuide(book: Book, notes: BookAnnotations): string {
  const lines: string[] = [
    `STUDY GUIDE: ${book.title}`,
    `Author: ${book.author || 'Unknown'}`,
    `Exported: ${new Date().toLocaleDateString()}`,
    '',
  ];
  if (notes.bookmarks.length > 0) {
    lines.push('BOOKMARKED PAGES');
    lines.push(notes.bookmarks.map(p => `- Page ${p}`).join('\n'));
    lines.push('');
  }
  const items = [
    ...notes.highlights.map(h => ({ page: h.page, quote: h.text, note: h.note })),
    ...notes.pageNotes.map(n => ({ page: n.page, quote: '', note: n.note })),
  ].sort((a, b) => a.page - b.page);

  lines.push('HIGHLIGHTS & MARGINAL NOTES');
  if (items.length === 0) {
    lines.push('(No highlights or notes yet.)');
  } else {
    items.forEach(item => {
      lines.push(`\n[Page ${item.page}]`);
      if (item.quote) lines.push(`"${item.quote}"`);
      if (item.note) lines.push(`Note: ${item.note}`);
    });
  }
  return lines.join('\n');
}

function splitSentences(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const tokens = clean.match(/[^.!?]+(?:[.!?]+["'”’)\]]*|$)/g);
  if (!tokens) return [clean];
  const out: string[] = [];
  const abbrev = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|Ph\.D|U\.S|[A-Z])\.$/i;
  for (const raw of tokens) {
    const part = raw.trim();
    if (!part) continue;
    if (out.length > 0 && abbrev.test(out[out.length - 1])) out[out.length - 1] = `${out[out.length - 1]} ${part}`;
    else out.push(part);
  }
  return out;
}

async function extractParagraphs(pdfPage: { getTextContent: () => Promise<{ items: unknown[] }> }): Promise<string[]> {
  const content = await pdfPage.getTextContent();
  const items = content.items as Array<{ str?: string; hasEOL?: boolean; transform?: number[] }>;
  const paras: string[] = [];
  let cur = '';
  let lastY: number | null = null;
  for (const item of items) {
    if (typeof item.str !== 'string') continue;
    const y = Array.isArray(item.transform) ? item.transform[5] : null;
    if (lastY !== null && y !== null && Math.abs(y - lastY) > 18 && cur.trim()) {
      paras.push(cur.trim());
      cur = '';
    }
    const piece = item.str;
    if (/[a-zA-Z]-$/.test(cur) && /^[a-zA-Z]/.test(piece.trimStart())) {
      cur = cur.slice(0, -1) + piece.trimStart();
    } else {
      if (cur && piece && !cur.endsWith(' ') && !piece.startsWith(' ')) cur += ' ';
      cur += piece;
    }
    if (item.hasEOL && !/[a-zA-Z]-$/.test(cur)) cur += ' ';
    if (y !== null) lastY = y;
  }
  if (cur.trim()) paras.push(cur.trim());
  return paras;
}

function PdfScrollPage({
  pdfDoc, pageNum, viewportWidth, zoom, night, sepia, onTap,
}: {
  pdfDoc: Awaited<ReturnType<typeof openPdf>> | null;
  pageNum: number; viewportWidth: number; zoom: number; night: boolean; sepia: boolean; onTap: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [inView, setInView] = useState(false);
  const [minH, setMinH] = useState(() => Math.round(Math.min(viewportWidth, 700) * 1.35));

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '900px 0px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || !pdfDoc || !canvasRef.current) return;
    let cancelled = false;
    let task: { cancel: () => void } | undefined;
    void (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(pageNum);
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const pad = viewportWidth < 640 ? 4 : 48;
        const available = Math.max(280, Math.min(viewportWidth - pad, 1040));
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: (available / base.width) * zoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        setMinH(Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        task = pdfPage.render({ canvas, canvasContext: ctx, viewport, transform: ratio !== 1 ? [ratio,0,0,ratio,0,0] : undefined });
        await (task as unknown as { promise: Promise<void> }).promise;
      } catch {}
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [inView, pdfDoc, pageNum, viewportWidth, zoom]);

  return (
    <div ref={wrapRef} data-scroll-page={pageNum} className="mb-3 flex flex-col items-center" style={{ minHeight: `${minH}px` }}>
      <canvas ref={canvasRef} onClick={onTap} style={!night && sepia ? { filter: 'sepia(0.32) contrast(0.97) brightness(0.97)' } : undefined} className={`reader-page block shrink-0 bg-[#fffdf8] shadow-[0_8px_24px_rgba(34,48,41,.14)] ${night ? 'night-reader' : ''}`}/>
      <span className="mt-1.5 text-[10px] opacity-50">Page {pageNum}</span>
    </div>
  );
}

export default function Reader() {
  const [, params] = useRoute('/read/:id');
  const [, setLocation] = useLocation();
  const id = params?.id ?? '';
  const [book, setBook] = useState<Book | null>(null);
  const [pdfDocState, setPdfDocState] = useState<Awaited<ReturnType<typeof openPdf>> | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [visible, setVisible] = useState(true);
  const [showAa, setShowAa] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [chapters, setChapters] = useState<Array<{ title: string; pageNumber: number }>>([]);
  const [showNotes, setShowNotes] = useState(false);
  const [notesPanelMode, setNotesPanelMode] = useState<'notes' | 'brief'>('notes');
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const [showAi, setShowAi] = useState(false);
  const [notesTab, setNotesTab] = useState<'all' | 'highlights' | 'bookmarks'>('all');
  const [highlightMode, setHighlightMode] = useState(false);
  const [selectedSent, setSelectedSent] = useState<{ page: number; para: number; sent: number; text: string } | null>(null);
  const [hlColor, setHlColor] = useState<HighlightColor>('yellow');
  const [hlNote, setHlNote] = useState('');
  const [newPageNote, setNewPageNote] = useState('');
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [annotations, setAnnotations] = useState<BookAnnotations>(() => loadAnnotations(id));
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [transLang, setTransLang] = useState('');
  const [transMap, setTransMap] = useState<Record<string, string[]>>({});
  const [translatingPage, setTranslatingPage] = useState(false);
  const [ocrBusyPage, setOcrBusyPage] = useState<number | null>(null);
  const [ocrError, setOcrError] = useState('');
  const [rulerPercent, setRulerPercent] = useState(44);
  const [citStyle, setCitStyle] = useState<CitationStyle>('mla');
  const [citCopied, setCitCopied] = useState(false);
  const [cardToast, setCardToast] = useState('');
  const { isDark: night, toggleTheme } = useTheme();
  const [prefs, setPrefs] = useState<ReaderPrefs>(loadPrefs);
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [mindPillOpen, setMindPillOpen] = useState(false);
  const [mindParkInput, setMindParkInput] = useState('');
  const [mindSummary, setMindSummary] = useState('');
  const [saveState, setSaveState] = useState('Saved on this device');
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  const [zoom, setZoom] = useState(1);
  const [viewMode, setViewMode] = useState<'pdf' | 'text'>('pdf');
  const [textMap, setTextMap] = useState<Record<number, string[]>>({});
  const [scrollPages, setScrollPages] = useState<number[]>([1]);
  const [textLoading, setTextLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speakingPos, setSpeakingPos] = useState<{ page: number; para: number; sent: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const touchStart = useRef<number | null>(null);
  const pdfRef = useRef<ReturnType<typeof openPdf> | null>(null);
  const pageRef = useRef(1);
  const speechGenRef = useRef(0);
  const isSpeakingRef = useRef(false);
  const isPausedRef = useRef(false);
  const autoPageTurnRef = useRef(prefs.autoPageTurn ?? true);
  const speechRateRef = useRef(prefs.speechRate);
  const activeTransLangRef = useRef('');
  const transCacheRef = useRef<Record<string, string[]>>({});
  const lastSpokenPageRef = useRef<number | null>(null);
  const sentRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const textCacheRef = useRef<Record<number, string[]>>({});
  const saveTimerRef = useRef<number | null>(null);

  function updatePrefs(patch: Partial<ReaderPrefs>) {
    if (patch.speechRate !== undefined) speechRateRef.current = patch.speechRate;
    if (patch.autoPageTurn !== undefined) autoPageTurnRef.current = patch.autoPageTurn;
    setPrefs(prev => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  function updateAnnotations(updater: (prev: BookAnnotations) => BookAnnotations) {
    setAnnotations(prev => {
      const next = updater(prev);
      saveAnnotations(id, next);
      return next;
    });
  }

  function toggleBookmark() {
    updateAnnotations(prev => {
      const exists = prev.bookmarks.includes(page);
      const bookmarks = exists ? prev.bookmarks.filter(p => p !== page) : [...prev.bookmarks, page].sort((a, b) => a - b);
      return { ...prev, bookmarks };
    });
  }

  function openSentenceEditor(pNum: number, pIdx: number, sIdx: number, text: string) {
    const existing = annotations.highlights.find(h => h.page === pNum && h.para === pIdx && h.sent === sIdx);
    setSelectedSent({ page: pNum, para: pIdx, sent: sIdx, text });
    setHlColor(existing?.color ?? 'yellow');
    setHlNote(existing?.note ?? '');
  }

  function saveSelectedHighlight() {
    if (!selectedSent) return;
    updateAnnotations(prev => {
      const rest = prev.highlights.filter(h => !(h.page === selectedSent.page && h.para === selectedSent.para && h.sent === selectedSent.sent));
      const item: BookHighlight = {
        id: `${selectedSent.page}-${selectedSent.para}-${selectedSent.sent}`,
        ...selectedSent, color: hlColor, note: hlNote.trim(), createdAt: Date.now(),
      };
      return { ...prev, highlights: [...rest, item] };
    });
    setSelectedSent(null);
  }

  function removeSelectedHighlight() {
    if (!selectedSent) return;
    updateAnnotations(prev => ({
      ...prev,
      highlights: prev.highlights.filter(h => !(h.page === selectedSent.page && h.para === selectedSent.para && h.sent === selectedSent.sent)),
    }));
    setSelectedSent(null);
  }

  function addPageNote() {
    const text = newPageNote.trim();
    if (!text) return;
    updateAnnotations(prev => ({
      ...prev,
      pageNotes: [{ id: crypto.randomUUID(), page, note: text, createdAt: Date.now() }, ...prev.pageNotes],
    }));
    setNewPageNote('');
  }

  function saveAiToNotes() {
    const text = aiAnswer.trim();
    if (!text) return;
    updateAnnotations(prev => ({
      ...prev,
      pageNotes: [{ id: crypto.randomUUID(), page, note: `[Study Note] ${text}`, createdAt: Date.now() }, ...prev.pageNotes],
    }));
    setAiError('');
    setShowAi(false);
    setShowNotes(true);
  }

  const ensurePageParas = useCallback(async (pNum: number): Promise<string[]> => {
    if (textCacheRef.current[pNum]) return textCacheRef.current[pNum];
    const cachedOcr = loadCachedOcr(id, pNum);
    if (cachedOcr?.length) {
      textCacheRef.current[pNum] = cachedOcr;
      setTextMap(m => ({ ...m, [pNum]: cachedOcr }));
      return cachedOcr;
    }
    if (!book) return [];
    const pdf = await (pdfRef.current ?? (pdfRef.current = openPdf(book)));
    const pdfPage = await pdf.getPage(pNum);
    const paras = await extractParagraphs(pdfPage);
    textCacheRef.current[pNum] = paras;
    setTextMap(m => ({ ...m, [pNum]: paras }));
    return paras;
  }, [book, id]);

  const runScannedPageOcr = useCallback(async (pNum: number): Promise<string[]> => {
    const cachedOcr = loadCachedOcr(id, pNum);
    if (cachedOcr?.length) {
      textCacheRef.current[pNum] = cachedOcr;
      setTextMap(m => ({ ...m, [pNum]: cachedOcr }));
      return cachedOcr;
    }
    if (!book) return [];
    setOcrBusyPage(pNum);
    setOcrError('');
    try {
      const pdf = await (pdfRef.current ?? (pdfRef.current = openPdf(book)));
      const pdfPage = await pdf.getPage(pNum);
      const viewport = pdfPage.getViewport({ scale: 2 });
      const offCanvas = document.createElement('canvas');
      offCanvas.width = Math.max(1, Math.floor(viewport.width));
      offCanvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = offCanvas.getContext('2d');
      if (!ctx) throw new Error('Could not create canvas context for OCR.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, offCanvas.width, offCanvas.height);
      const renderTask = pdfPage.render({ canvas: offCanvas, canvasContext: ctx, viewport });
      await (renderTask as unknown as { promise: Promise<void> }).promise;
      const jpegDataUrl = offCanvas.toDataURL('image/jpeg', 0.88);

      let rawText = '';
      if (isRunningInAndroidApp() && window.AndroidBridge?.recognizePageImage) {
        const res = await callAndroidAsync<{ ok?: boolean; text?: string; error?: string }>(
          reqId => window.AndroidBridge?.recognizePageImage?.(reqId, jpegDataUrl),
          45000
        );
        if (!res.ok) throw new Error(res.error || 'Android on-device OCR failed.');
        rawText = res.text?.trim() || '';
      } else {
        throw new Error('On-device OCR runs offline inside the Android APK.');
      }

      const paras = rawText
        .split(/\n{2,}/)
        .map(block => block.replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (!paras.length) {
        throw new Error(`No readable text was detected on page ${pNum}.`);
      }
      saveCachedOcr(id, pNum, paras);
      textCacheRef.current[pNum] = paras;
      setTextMap(m => ({ ...m, [pNum]: paras }));
      return paras;
    } catch (err) {
      setOcrError((err as Error)?.message || 'OCR failed on this page.');
      return [];
    } finally {
      setOcrBusyPage(null);
    }
  }, [book, id]);

  useEffect(() => {
    if (!book) return;
    let cancelled = false;
    const syncSnapshot = (paras: string[]) => {
      if (cancelled) return;
      const pageHighlights = annotations.highlights
        .filter(h => h.page === page)
        .map(h => ({ text: h.text, note: h.note || undefined }));
      setActiveDeskSnapshot({
        activeView: 'reader',
        readerBook: {
          bookId: book.id,
          title: book.title,
          author: book.author,
          currentPage: page,
          totalPages: book.totalPages,
          pageText: paras.join('\n\n'),
          highlightsOnPage: pageHighlights,
        },
      });
    };
    const existing = textMap[page] || textCacheRef.current[page];
    if (existing?.length) {
      syncSnapshot(existing);
    } else {
      syncSnapshot([]);
      void ensurePageParas(page).then(syncSnapshot).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [book, page, textMap, annotations.highlights, ensurePageParas]);

  useEffect(() => {
    return () => {
      setActiveDeskSnapshot({ readerBook: null });
    };
  }, []);

  function addFlashcardFromQuote(frontText: string, backText: string, pageNum: number) {
    if (!book) return;
    const deck = book.title || 'Reader Highlights';
    const card = createFlashcard({
      deck,
      front: frontText.trim() || `${book.title} (p. ${pageNum})`,
      back: backText.trim(),
      sourceBookId: book.id,
      page: pageNum,
    });
    const existing = loadFlashcards();
    saveFlashcards([card, ...existing]);
    setCardToast(`Flashcard saved to "${deck}"`);
    window.setTimeout(() => setCardToast(''), 2400);
  }

  async function copyBookCitation() {
    if (!book) return;
    const text = formatCitation(book, citStyle, page);
    try {
      await navigator.clipboard.writeText(text);
      setCitCopied(true);
      window.setTimeout(() => setCitCopied(false), 2200);
    } catch {}
  }

  const translatePageToLang = useCallback(async (pNum: number, targetLang: string): Promise<string[]> => {
    const cacheKey = `${pNum}-${targetLang}`;
    const cached = transCacheRef.current[cacheKey] || loadCachedTranslation(id, pNum, targetLang);
    if (cached?.length) {
      transCacheRef.current[cacheKey] = cached;
      setTransMap(m => (m[cacheKey] ? m : { ...m, [cacheKey]: cached }));
      return cached;
    }
    const paras = await ensurePageParas(pNum);
    if (paras.length === 0) return [];
    throw new Error(`Offline translation to ${targetLang} requires a pre-cached translation on this page; original text remains available offline.`);
  }, [ensurePageParas, id]);

  async function runAiStudy(taskPrompt: string) {
    if (!book) return;
    setAiBusy(true); setAiError(''); setAiAnswer('');
    try {
      const paras = await ensurePageParas(page);
      const rawText = paras.join('\n\n').trim();
      if (!rawText) throw new Error('This page has no readable text (it may be a scanned image).');
      const lowerTask = taskPrompt.toLowerCase();
      const pageCit = `p. ${page}`;
      if (/quiz|question/.test(lowerTask)) {
        const quizText = buildOfflineQuizQuestions(rawText, book.title, 3);
        setAiAnswer(quizText || summarizeOfflineText(rawText, book.title, pageCit, 3));
      } else if (/term|vocab|takeaway|key/.test(lowerTask)) {
        const vocab = extractVocabularyCandidates(rawText, 6);
        const summary = summarizeOfflineText(rawText, book.title, pageCit, 3);
        setAiAnswer(
          `${summary}${vocab.length > 0 ? `\n\nKey Terms: ${vocab.join(', ')}` : ''}`
        );
      } else {
        setAiAnswer(summarizeOfflineText(rawText, book.title, pageCit, 4));
      }
    } catch (e) {
      setAiError((e as Error).message || 'Could not complete offline page study.');
    } finally {
      setAiBusy(false);
    }
  }

  async function translateCurrentPage(targetLang: string) {
    if (!book) return;
    if (!targetLang) {
      activeTransLangRef.current = '';
      lastSpokenPageRef.current = null;
      setTransLang('');
      setShowAi(false);
      setShowAa(false);
      return;
    }
    setAiBusy(true); setAiError('');
    try {
      const outParas = await translatePageToLang(page, targetLang);
      if (outParas.length === 0) throw new Error('This page has no selectable text to translate.');
      activeTransLangRef.current = targetLang;
      lastSpokenPageRef.current = null;
      setTransLang(targetLang);
      setViewMode('text');
      setShowAi(false);
      setShowAa(false);
    } catch (e) {
      setAiError((e as Error).message || 'Translation failed.');
      if (!showAi) { setShowAa(false); setShowAi(true); }
    } finally {
      setAiBusy(false);
    }
  }

  async function copyStudyGuide() {
    if (!book) return;
    try {
      await navigator.clipboard.writeText(buildStudyGuide(book, annotations));
      setCopiedGuide(true);
      window.setTimeout(() => setCopiedGuide(false), 2200);
    } catch {}
  }

  function downloadStudyGuide() {
    if (!book) return;
    exportDownloadFile(
      `${book.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'book'} - Study Guide.txt`,
      'text/plain;charset=utf-8',
      buildStudyGuide(book, annotations)
    );
  }

  const persistProgress = useCallback((b: Book, p: number) => {
    setSaveState('Saving…');
    void saveBook({ ...b, currentPage: p, lastReadAt: Date.now() }).then(() => {
      setSaveError(''); setSaveState('Saved on this device');
      window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: ['shelf-bookmarks'] } }));
    }).catch(e => { setSaveError(storageMessage(e)); setSaveState('Couldn’t save'); });
  }, []);

  const movePage = useCallback((next: number, resetScroll = true) => {
    if (!book) return;
    const bounded = Math.max(1, Math.min(book.totalPages, next));
    if (bounded === pageRef.current && !resetScroll) return;
    pageRef.current = bounded;
    setPage(bounded);
    if (prefs.scrollMode) {
      if (resetScroll) {
        setScrollPages(bounded < book.totalPages ? [bounded, bounded + 1] : [bounded]);
        if (stageRef.current) stageRef.current.scrollTop = 0;
      } else {
        setScrollPages(prev => (prev.includes(bounded) ? prev : [...prev, bounded].sort((a, b) => a - b)));
      }
    }
    persistProgress(book, bounded);
  }, [book, persistProgress, prefs.scrollMode]);

  const stopSpeech = useCallback(() => {
    speechGenRef.current += 1;
    isSpeakingRef.current = false;
    isPausedRef.current = false;
    lastSpokenPageRef.current = null;
    setIsSpeaking(false);
    setIsPaused(false);
    setSpeakingPos(null);
    stopUnifiedSpeech();
  }, []);

  const getActiveParas = useCallback((pNum: number): string[] => {
    const tLang = activeTransLangRef.current;
    if (tLang) {
      const tr = transCacheRef.current[`${pNum}-${tLang}`] || loadCachedTranslation(id, pNum, tLang);
      if (tr?.length) return tr;
    }
    return textCacheRef.current[pNum] ?? [];
  }, [id]);

  const speakSentence = useCallback((paras: string[], pIdx: number, sIdx: number, currentPage: number, totalPages: number) => {
    if (!hasSpeechEngine()) {
      setSaveError('Read-along speech engine is unavailable on this device or browser.');
      stopSpeech();
      return;
    }
    const gen = ++speechGenRef.current;
    lastSpokenPageRef.current = currentPage;

    if (pIdx >= paras.length) {
      if (isSpeakingRef.current && autoPageTurnRef.current && currentPage < totalPages) {
        setSpeakingPos(null);
        movePage(currentPage + 1, !prefs.scrollMode);
      } else {
        stopSpeech();
      }
      return;
    }

    const sentences = splitSentences(paras[pIdx] ?? '');
    if (sIdx >= sentences.length) { speakSentence(paras, pIdx + 1, 0, currentPage, totalPages); return; }
    const text = sentences[sIdx]?.trim();
    if (!text) { speakSentence(paras, pIdx, sIdx + 1, currentPage, totalPages); return; }

    setSpeakingPos({ page: currentPage, para: pIdx, sent: sIdx });
    sentRefs.current[`${currentPage}-${pIdx}-${sIdx}`]?.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const targetLang = activeTransLangRef.current || 'English';
    const langCfg = LANG_VOICE_PREFS[targetLang] ?? LANG_VOICE_PREFS.English;

    const started = speakUtterance({
      text,
      bcp47: langCfg.bcp47,
      rate: speechRateRef.current,
      preferMale: true,
      source: 'reader',
      onEnd: () => {
        if (speechGenRef.current === gen && isSpeakingRef.current && !isPausedRef.current) {
          speakSentence(paras, pIdx, sIdx + 1, currentPage, totalPages);
        }
      },
      onError: msg => {
        if (speechGenRef.current !== gen) return;
        setSaveError(msg);
        stopSpeech();
      },
    });
    if (!started) {
      setSaveError('Read-along speech engine could not start on this device.');
      stopSpeech();
    }
  }, [movePage, prefs.scrollMode, stopSpeech]);

  async function toggleSpeech() {
    if (!book) return;
    if (isSpeakingRef.current) { stopSpeech(); return; }
    setSaveError('');
    if (!hasSpeechEngine()) {
      setSaveError('Read-along speech engine is unavailable on this device or browser.');
      return;
    }
    isSpeakingRef.current = true;
    isPausedRef.current = false;
    setIsSpeaking(true);
    setIsPaused(false);

    let paras = getActiveParas(page);
    if (!paras.length) {
      try {
        paras = activeTransLangRef.current
          ? await translatePageToLang(page, activeTransLangRef.current)
          : await ensurePageParas(page);
        if (!paras.length && !activeTransLangRef.current && isRunningInAndroidApp()) {
          paras = await runScannedPageOcr(page);
        }
        if (!isSpeakingRef.current) return;
      } catch {
        setSaveError('Could not extract text from this page.');
        stopSpeech();
        return;
      }
    }
    if (!paras.length) {
      setSaveError('This page appears to be a scanned image or has no extractable text to read aloud.');
      stopSpeech();
      return;
    }
    speakSentence(paras, 0, 0, page, book.totalPages);
  }

  function togglePauseSpeech() {
    if (!book || !isSpeakingRef.current) return;
    if (isPausedRef.current) {
      isPausedRef.current = false;
      setIsPaused(false);
      const paras = getActiveParas(page);
      if (paras.length) {
        speakSentence(paras, speakingPos?.para ?? 0, speakingPos?.sent ?? 0, page, book.totalPages);
      }
    } else {
      isPausedRef.current = true;
      setIsPaused(true);
      speechGenRef.current += 1;
      stopUnifiedSpeech();
    }
  }

  function cycleRate() {
    const rates = [1, 1.25, 1.5, 0.85];
    const next = rates[(rates.indexOf(prefs.speechRate) + 1) % rates.length];
    updatePrefs({ speechRate: next });
    const paras = getActiveParas(page);
    if (isSpeakingRef.current && book && paras.length) speakSentence(paras, speakingPos?.para ?? 0, speakingPos?.sent ?? 0, page, book.totalPages);
  }

  useEffect(() => { setAnnotations(loadAnnotations(id)); }, [id]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
    let active = true;
    setBusy(true);
    pdfRef.current = null;
    setPdfDocState(null);
    textCacheRef.current = {};
    transCacheRef.current = {};
    activeTransLangRef.current = '';
    setTransLang('');
    setTransMap({});
    setTextMap({});
    void getBook(id).then(async found => {
      if (!active) return;
      if (!found) { setError('This book isn’t on your shelf. It may have been removed from this device.'); setBusy(false); return; }
      let startPage = found.currentPage || 1;
      try {
        const urlPage = Number(new URLSearchParams(window.location.search).get('page'));
        if (urlPage >= 1 && urlPage <= found.totalPages) {
          startPage = urlPage;
        }
        const jumpRaw = sessionStorage.getItem('pocket-jump-page');
        if (jumpRaw) {
          const jump = JSON.parse(jumpRaw) as { id?: string; page?: number };
          if (jump.id === found.id && typeof jump.page === 'number' && jump.page >= 1) {
            startPage = Math.min(found.totalPages, jump.page);
            sessionStorage.removeItem('pocket-jump-page');
          }
        }
      } catch {}
      const openedBook = { ...found, currentPage: startPage, lastReadAt: Date.now() };
      setBook(openedBook); pageRef.current = startPage; setPage(startPage);
      setScrollPages(startPage < found.totalPages ? [startPage, startPage + 1] : [startPage]);
      setBusy(false);
      void saveBook(openedBook).catch(e => { if (active) setSaveError(storageMessage(e)); });
      try {
        const pdf = await (pdfRef.current ?? (pdfRef.current = openPdf(openedBook)));
        if (active) {
          setPdfDocState(pdf);
          const vDoc = pdf as unknown as {
            isVirtualTextDoc?: boolean;
            chapters?: Array<{ title: string; startPage: number }>;
            getOutline?: () => Promise<Array<{ title?: string; pageNumber?: number }>>;
          };
          if (typeof vDoc.getOutline === 'function') {
            void vDoc.getOutline().then(outline => {
              if (!active || !Array.isArray(outline)) return;
              const mapped = outline
                .filter(item => item && item.title)
                .map(item => ({
                  title: String(item.title),
                  pageNumber: Math.max(1, Number(item.pageNumber) || 1),
                }));
              if (mapped.length > 0) setChapters(mapped);
            }).catch(() => {});
          } else if (Array.isArray(vDoc.chapters) && vDoc.chapters.length > 0) {
            setChapters(vDoc.chapters.map(c => ({ title: c.title, pageNumber: c.startPage })));
          }
          if (vDoc.isVirtualTextDoc) {
            setViewMode('text');
            if (pdf.numPages > 0 && openedBook.totalPages !== pdf.numPages) {
              const synced = { ...openedBook, totalPages: pdf.numPages };
              setBook(synced);
              void saveBook(synced).catch(() => {});
            }
          }
        }
      } catch (e) {
        if (active) setError(storageMessage(e));
      }
    }).catch(e => { if (active) { setError(storageMessage(e)); setBusy(false); } });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const updateWidth = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => () => { stopSpeech(); if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current); }, [stopSpeech]);

  useEffect(() => {
    if (!book) return;
    let cancelled = false;
    let renderTask: { cancel: () => void } | undefined;
    void (async () => {
      try {
        const pdf = await (pdfRef.current ?? (pdfRef.current = openPdf(book)));
        if (cancelled) return;
        if (!pdfDocState) setPdfDocState(pdf);

        const tLang = activeTransLangRef.current;
        if (viewMode === 'text' || isSpeakingRef.current || tLang) {
          const pagesToExtract = prefs.scrollMode && viewMode === 'text'
            ? (scrollPages.includes(page) ? scrollPages : [...scrollPages, page])
            : [page];
          if (viewMode === 'text' && !textCacheRef.current[page]) setTextLoading(true);
          for (const p of pagesToExtract) {
            if (cancelled) return;
            if (!textCacheRef.current[p]) {
              const pdfPage = await pdf.getPage(p);
              if (cancelled) return;
              const paras = await extractParagraphs(pdfPage);
              textCacheRef.current[p] = paras;
              setTextMap(m => ({ ...m, [p]: paras }));
            }
            if (tLang && !(transCacheRef.current[`${p}-${tLang}`] || loadCachedTranslation(id, p, tLang))) {
              setTranslatingPage(true);
              try {
                await translatePageToLang(p, tLang);
              } catch (e) {
                if (!cancelled) setSaveError((e as Error).message || 'Could not translate next page.');
              } finally {
                if (!cancelled) setTranslatingPage(false);
              }
            }
          }
          if (cancelled) return;
          setTextLoading(false);
          const curParas = getActiveParas(page);
          if (isSpeakingRef.current && !isPausedRef.current && lastSpokenPageRef.current !== page) {
            if (curParas.length > 0) speakSentence(curParas, 0, 0, page, book.totalPages);
            else if (autoPageTurnRef.current && page < book.totalPages) movePage(page + 1, !prefs.scrollMode);
            else {
              setSaveError('Reached an image or empty page with no extractable text.');
              stopSpeech();
            }
          }
          if (viewMode === 'text') return;
        }

        if (prefs.scrollMode || !canvasRef.current) return;
        const pdfPage = await pdf.getPage(page);
        if (cancelled || !canvasRef.current) return;
        const canvas = canvasRef.current;
        const pad = viewportWidth < 640 ? 4 : 48;
        const available = Math.max(280, Math.min(viewportWidth - pad, 1040));
        const base = pdfPage.getViewport({ scale: 1 });
        const viewport = pdfPage.getViewport({ scale: (available / base.width) * zoom });
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * ratio);
        canvas.height = Math.floor(viewport.height * ratio);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Could not display this page.');
        renderTask = pdfPage.render({ canvas, canvasContext: ctx, viewport, transform: ratio !== 1 ? [ratio,0,0,ratio,0,0] : undefined });
        await (renderTask as unknown as { promise: Promise<void> }).promise;
      } catch (e) {
        if (!cancelled && (e as Error).name !== 'RenderingCancelledException') {
          setTextLoading(false);
          setError((e as Error).message || 'This page could not be displayed.');
        }
      }
    })();
    return () => { cancelled = true; renderTask?.cancel(); };
  }, [book, id, page, viewportWidth, zoom, viewMode, prefs.scrollMode, scrollPages, pdfDocState, transLang, movePage, speakSentence, stopSpeech, getActiveParas, translatePageToLang]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (showNotes || selectedSent || showAi) return;
      if (e.key === 'Escape') {
        if (showAa) setShowAa(false);
        else setLocation('/?view=library');
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (shouldIgnoreKeyboardShortcut(e)) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') movePage(pageRef.current + 1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') movePage(pageRef.current - 1);
      if (e.key.toLowerCase() === 'n') toggleTheme();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [movePage, setLocation, toggleTheme, showNotes, selectedSent, showAi, showAa]);

  function handleStageScroll(e: UIEvent<HTMLElement>) {
    if (!prefs.scrollMode || !book) return;
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 500) {
      setScrollPages(prev => {
        const last = prev[prev.length - 1] ?? pageRef.current;
        return last < book.totalPages ? [...prev, last + 1] : prev;
      });
    }
    const nodes = el.querySelectorAll<HTMLElement>('[data-scroll-page]');
    const mid = el.getBoundingClientRect().top + el.clientHeight * 0.35;
    let current = pageRef.current;
    nodes.forEach(node => {
      const rect = node.getBoundingClientRect();
      if (rect.top <= mid && rect.bottom >= el.getBoundingClientRect().top) {
        const p = Number(node.dataset.scrollPage);
        if (p) current = p;
      }
    });
    if (current !== pageRef.current) {
      pageRef.current = current;
      setPage(current);
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => persistProgress(book, current), 700);
    }
  }

  function onTouchStart(e: TouchEvent<HTMLElement>) { touchStart.current = e.changedTouches[0]?.clientX ?? null; }
  function onTouchEnd(e: TouchEvent<HTMLElement>) {
    if (prefs.scrollMode || touchStart.current === null || (viewMode === 'pdf' && zoom > 1.05)) { touchStart.current = null; return; }
    const delta = e.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(delta) > 55) movePage(pageRef.current + (delta < 0 ? 1 : -1));
    touchStart.current = null;
  }

  const progress = book ? Math.round(page / book.totalPages * 100) : 0;
  const activeSurface: PaperSurface = prefs.paperSurface || (prefs.sepia ? 'sepia' : 'cream');
  const surfCfg = SURFACE_STYLE[activeSurface];
  const stageBg = night ? '' : surfCfg.stage;
  const grainCls = prefs.paperGrain ? 'paper-grain-surface' : '';
  const marginCls =
    prefs.margins === 'narrow'
      ? 'max-w-3xl px-4 py-5 sm:px-7 sm:py-7'
      : prefs.margins === 'wide'
        ? 'max-w-xl px-9 py-7 sm:px-14 sm:py-10'
        : 'max-w-2xl px-7 py-6 sm:px-12 sm:py-9';
  const paperColors = `${night ? 'bg-[#1c2924] text-[#e6e4d8]' : surfCfg.paper} ${grainCls}`;
  const isBookmarked = annotations.bookmarks.includes(page);
  const totalNotes = annotations.bookmarks.length + annotations.highlights.length + annotations.pageNotes.length;
  const hlBg = (c: HighlightColor) => c === 'yellow' ? (night ? 'bg-[#5c4f1d]/75 text-[#fff8d6]' : 'bg-[#fef08a]/85 text-[#2c2508]') : c === 'green' ? (night ? 'bg-[#264b3b]/80 text-[#e1f5e9]' : 'bg-[#d9f99d]/75 text-[#1b3314]') : (night ? 'bg-[#1e3a5f]/80 text-[#dbeafe]' : 'bg-[#bae6fd]/80 text-[#0c2d48]');

  return <main className={`reader-shell flex h-[100dvh] flex-col overflow-hidden transition-colors duration-300 ${night ? 'reader-night' : surfCfg.stage}`}>
    <header className={`reader-toolbar z-20 flex min-h-[60px] items-center justify-between gap-1.5 border-b px-3 py-2.5 sm:px-7 ${night ? '' : surfCfg.header}`} style={{display:visible?'flex':'none'}}>
      <button data-testid="button-reader-back" onClick={()=>setLocation('/?view=library')} className="flex shrink-0 items-center gap-1 rounded-full px-2 py-2 text-sm font-semibold text-inherit hover:bg-black/5"><ArrowLeft size={18}/><span className="hidden sm:inline">Library</span></button>
      <div className="min-w-0 flex-1 text-center"><h1 data-testid="text-reader-title" className="truncate font-display text-[17px] sm:text-xl">{book?.title || 'Opening your book'}</h1><p className={`truncate text-[10px] ${night?'text-[#aab5aa]':'text-[#7a877e]'}`}>{book?.author}</p></div>
      <div className="flex shrink-0 items-center gap-1">
        <span data-testid="status-reader-save" className="hidden text-[10px] text-[#8c9a8e] md:block">{saveState}</span>
        {isSpeaking && (
          <>
            <button type="button" onClick={togglePauseSpeech} aria-label={isPaused ? 'Resume read-along' : 'Pause read-along'} className={`grid h-8 w-8 place-items-center rounded-full ${night ? 'bg-white/10 text-[#d8e6d5]' : 'bg-[#e6ebd9] text-[#36594d]'}`}>
              {isPaused ? <Play size={13} fill="currentColor" /> : <Pause size={13} />}
            </button>
            <button type="button" onClick={() => updatePrefs({ autoPageTurn: !prefs.autoPageTurn })} aria-label="Toggle auto page turn" className={`hidden rounded-full px-2 py-1 text-[10px] font-bold sm:inline-block ${prefs.autoPageTurn ? 'bg-[#45695a] text-white' : night ? 'bg-white/10 text-[#a4b2a9]' : 'bg-black/5 text-[#52685d]'}`}>
              {prefs.autoPageTurn ? 'Auto-Turn On' : 'Stay'}
            </button>
            <button type="button" onClick={cycleRate} aria-label="Change reading speed" className={`rounded-full px-2 py-1 text-[11px] font-bold ${night?'bg-white/10 text-[#d8e6d5]':'bg-[#e6ebd9] text-[#36594d]'}`}>{prefs.speechRate}x</button>
          </>
        )}
        <button type="button" onClick={() => { setMindPillOpen(v => !v); setMindSummary(''); }} aria-label="Park a Thought or Explain Page Plainly" title="Park a Thought or Explain Page Plainly" className={`grid h-8 w-8 place-items-center rounded-full ${night ? 'bg-white/10 text-[#d8e6dc]' : 'bg-black/5 text-[#263e37]'}`}><BookOpen size={15} /></button>
        <button type="button" data-testid="button-read-aloud" aria-label={isSpeaking?'Stop read-along':'Start read-along'} aria-pressed={isSpeaking} onClick={()=>void toggleSpeech()} className={`grid h-9 w-9 place-items-center rounded-full transition ${isSpeaking?'bg-[#45695a] text-white':'hover:bg-black/5'}`}>{isSpeaking?<Square size={14} fill="currentColor"/>:<Volume2 size={18}/>}</button>
        {chapters.length > 0 && (
          <button
            type="button"
            data-testid="button-chapters-toc"
            aria-label="Chapters and Table of Contents"
            title="Chapters / TOC"
            onClick={() => { setShowAa(false); setShowChapters(s => !s); }}
            className={`inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-bold transition ${showChapters ? 'bg-[#45695a] text-white' : 'hover:bg-black/5'}`}
          >
            <List size={16} />
            <span className="hidden sm:inline">TOC</span>
          </button>
        )}
        <button type="button" data-testid="button-page-study" aria-label="Page Study & Translate" onClick={()=>{ setAiError(''); setShowAa(false); setShowChapters(false); setShowAi(true); }} className={`grid h-9 w-9 place-items-center rounded-full transition ${transLang?'bg-[#45695a] text-white':'hover:bg-black/5'}`}><Sparkles size={17}/></button>
        <button type="button" data-testid="button-aa-menu" aria-label="Reading settings" aria-expanded={showAa} onClick={()=>setShowAa(s=>!s)} className={`h-9 rounded-full px-2.5 text-sm font-bold transition ${showAa?'bg-[#45695a] text-white':'hover:bg-black/5'}`}>Aa</button>
        <button data-testid="button-night-reading" aria-label={night?'Turn off night reading':'Turn on night reading'} aria-pressed={night} onClick={toggleTheme} className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5">{night?<Sun size={18}/>:<Moon size={18}/>}</button>
        <button data-testid="button-reader-fullscreen" aria-label="Toggle fullscreen" onClick={()=>document.fullscreenElement?void document.exitFullscreen():void document.documentElement.requestFullscreen?.()} className="hidden h-9 w-9 place-items-center rounded-full hover:bg-black/5 sm:grid"><Maximize size={17}/></button>
      </div>
    </header>

    {mindPillOpen && visible && (
      <div className={`fixed left-3 right-3 top-[64px] z-30 mx-auto max-w-xl rounded-2xl border p-3 text-xs shadow-lg ${night ? 'border-white/15 bg-[#192620] text-[#e6e4d8]' : 'border-[#d8d2bf] bg-[#fffdf7] text-[#263e37]'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold">Reader Focus Guard (Park Thought / Feynman Check)</span>
          <button type="button" onClick={() => setMindPillOpen(false)} className="opacity-65 hover:opacity-100"><X size={14} /></button>
        </div>
        <div className="mt-2 flex gap-1.5">
          <input type="text" value={mindParkInput} onChange={e => setMindParkInput(e.target.value)} placeholder="Park stray thought while reading…" className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${night ? 'border-white/15 bg-black/25' : 'border-[#d8d2bf] bg-white'}`} />
          <button type="button" onClick={() => { const c = addParkedThought(mindParkInput, 'reader'); if (c) { setMindParkInput(''); setMindSummary(`Parked "${c.text}" into Stillness Studio.`); } }} className="rounded-lg bg-[#45695a] px-3 py-1.5 font-semibold text-white">Park</button>
          <button type="button" onClick={() => { const txt = getActiveParas(page).join(' '); setMindSummary(txt ? summarizeOfflineText(txt, book?.title, `p. ${page}`, 3) : 'Open text mode or a readable page first to summarize plainly.'); }} className="rounded-lg border border-current/20 px-2.5 py-1.5 font-semibold">Explain Page</button>
        </div>
          {mindParkInput.trim().length > 0 && (
            <div className="mt-2 border-t border-current/10 pt-2">
              <HorizonRoutePicker
                todayIso={localDateIsoFromDate(new Date())}
                compact
                isDark={night}
                onSelect={(horizon, dateIso) => {
                  const msg = routeHorizonDirect({
                    horizon,
                    title: mindParkInput.trim(),
                    notes: book ? `From "${book.title}" (p. ${page})` : `From Reader (p. ${page})`,
                    dateIso,
                    category: 'reading',
                  });
                  if (msg) {
                    setMindParkInput('');
                    setMindSummary(msg);
                  }
                }}
              />
            </div>
          )}
        {mindSummary && <p className="mt-2 whitespace-pre-line rounded-lg bg-black/5 p-2 leading-relaxed dark:bg-white/5">{mindSummary}</p>}
      </div>
    )}

    {showChapters && visible && chapters.length > 0 && (
      <div data-testid="panel-chapters-toc" className={`fixed left-3 right-3 top-[64px] z-30 mx-auto max-h-[75dvh] max-w-md overflow-y-auto rounded-2xl border p-4 shadow-xl ${night ? 'border-white/15 bg-[#1f2f29] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider opacity-75">Chapters &amp; Contents ({chapters.length})</span>
          <button type="button" aria-label="Close chapters" onClick={() => setShowChapters(false)} className="rounded-full p-1 hover:bg-black/5"><X size={15} /></button>
        </div>
        <div className="space-y-1">
          {chapters.map((ch, idx) => {
            const isCurrent = page >= ch.pageNumber && (idx === chapters.length - 1 || page < chapters[idx + 1].pageNumber);
            return (
              <button
                key={`${ch.pageNumber}-${idx}`}
                type="button"
                onClick={() => {
                  movePage(ch.pageNumber);
                  setShowChapters(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition ${
                  isCurrent
                    ? 'bg-[#45695a] font-semibold text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                <span className="truncate">{ch.title}</span>
                <span className={`shrink-0 font-mono text-[10px] ${isCurrent ? 'text-white/85' : 'opacity-60'}`}>p. {ch.pageNumber}</span>
              </button>
            );
          })}
        </div>
      </div>
    )}

    {showAa && visible && (
      <div data-testid="panel-aa-settings" className={`fixed right-3 top-[64px] z-30 max-h-[80dvh] w-72 overflow-y-auto rounded-2xl border p-4 shadow-xl ${night?'border-white/15 bg-[#1f2f29] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
        <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider opacity-70">Reading Style</span><button aria-label="Close settings" onClick={()=>setShowAa(false)} className="rounded-full p-1 hover:bg-black/5"><X size={15}/></button></div>
        <div className="mb-3"><p className="mb-1.5 text-[11px] font-semibold opacity-70">Paper Surface</p><div className="grid grid-cols-2 gap-1.5">
          {([
            ['cream', 'Warm Cream', 'bg-[#fffdf6] text-[#243832]'],
            ['parchment', 'Parchment', 'bg-[#f8f1dc] text-[#3a2d1b]'],
            ['sepia', 'Sepia', 'bg-[#f4ecd8] text-[#433422]'],
            ['newsprint', 'Newsprint', 'bg-[#f0efe9] text-[#252826]'],
          ] as Array<[PaperSurface, string, string]>).map(([surf, label, cls]) => (
            <button
              key={surf}
              type="button"
              onClick={() => {
                if (night) toggleTheme();
                updatePrefs({ paperSurface: surf, sepia: surf === 'sepia' || surf === 'parchment' });
              }}
              className={`rounded-xl border py-1.5 text-xs font-semibold ${!night && activeSurface === surf ? 'border-[#45695a] ring-2 ring-[#45695a]/35' : 'border-black/15'} ${cls}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex items-center gap-1.5">
          <button type="button" onClick={() => { if (!night) toggleTheme(); }} className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold ${night ? 'border-[#8da596] ring-2 ring-[#8da596]/40' : 'border-black/15'} bg-[#1c2924] text-[#e6e4d8]`}>Night Mode</button>
          <button type="button" onClick={() => updatePrefs({ paperGrain: !prefs.paperGrain })} className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${prefs.paperGrain ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'}`}>
            Grain {prefs.paperGrain ? 'On' : 'Off'}
          </button>
        </div></div>
        <div className="mb-3"><p className="mb-1.5 text-[11px] font-semibold opacity-70">Book Margins (Text Mode)</p><div className="grid grid-cols-3 gap-1.5">
          {(['narrow', 'cozy', 'wide'] as MarginChoice[]).map(m => (
            <button key={m} type="button" onClick={() => updatePrefs({ margins: m })} className={`rounded-xl border py-1.5 text-xs font-semibold capitalize ${prefs.margins === m ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-black/10'}`}>
              {m}
            </button>
          ))}
        </div></div>
        <div className="mb-3"><p className="mb-1.5 text-[11px] font-semibold opacity-70">Page Flow</p><div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={()=>updatePrefs({scrollMode:false})} className={`rounded-xl border py-1.5 text-xs font-semibold ${!prefs.scrollMode?'border-[#45695a] bg-[#45695a] text-white':'border-black/10'}`}>Paged</button>
          <button type="button" onClick={()=>{ updatePrefs({scrollMode:true}); if(book) setScrollPages(page<book.totalPages?[page,page+1]:[page]); }} className={`rounded-xl border py-1.5 text-xs font-semibold ${prefs.scrollMode?'border-[#45695a] bg-[#45695a] text-white':'border-black/10'}`}>Scroll</button>
        </div></div>
        <div className="mb-3 flex flex-col gap-1.5 rounded-xl border border-current/10 px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold">Auto-Turn Page (Read-Along)</span>
            <button type="button" onClick={() => updatePrefs({ autoPageTurn: !prefs.autoPageTurn })} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${prefs.autoPageTurn ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>
              {prefs.autoPageTurn ? 'On' : 'Off'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold"><Eye size={12} /> Focus Reading Ruler</span>
            <button type="button" onClick={() => updatePrefs({ readingRuler: !prefs.readingRuler })} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${prefs.readingRuler ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>
              {prefs.readingRuler ? 'On' : 'Off'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold"><Layers size={12} /> Bilingual Split View</span>
            <button type="button" onClick={() => updatePrefs({ bilingualSplit: !prefs.bilingualSplit })} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${prefs.bilingualSplit ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>
              {prefs.bilingualSplit ? 'Side-by-Side' : 'Single'}
            </button>
          </div>
        </div>
        <div className="mb-3"><p className="mb-1.5 text-[11px] font-semibold opacity-70">Font (Text Mode)</p><div className="grid grid-cols-2 gap-1.5">
          {([['serif','Serif'],['sans','Sans'],['readable','Readable'],['dyslexic','OpenDyslexic']] as Array<[FontChoice, string]>).map(([f, label])=><button key={f} type="button" onClick={()=>updatePrefs({font:f})} className={`rounded-xl border py-1.5 text-xs font-semibold ${prefs.font===f?'border-[#45695a] bg-[#45695a] text-white':'border-black/10'}`}>{label}</button>)}
        </div></div>
        <div className="mb-3"><p className="mb-1.5 text-[11px] font-semibold opacity-70">Line Spacing (Text Mode)</p><div className="grid grid-cols-3 gap-1.5">
          {([['Tight',1.45],['Cozy',1.75],['Airy',2.05]] as const).map(([label,val])=><button key={label} type="button" onClick={()=>updatePrefs({lineHeight:val})} className={`rounded-xl border py-1.5 text-xs font-semibold ${prefs.lineHeight===val?'border-[#45695a] bg-[#45695a] text-white':'border-black/10'}`}>{label}</button>)}
        </div></div>
        <div>
          <p className="mb-1.5 text-[11px] font-semibold opacity-70">Read &amp; Voice Language</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(['English','Spanish','French','Arabic','Italian','Chinese'] as const).map(lang => {
              const active = lang === 'English' ? !transLang || transLang === 'English' : transLang === lang;
              return <button key={lang} type="button" disabled={aiBusy} onClick={()=>void translateCurrentPage(lang === 'English' ? '' : lang)} className={`rounded-xl border py-1.5 text-xs font-semibold disabled:opacity-50 ${active?'border-[#45695a] bg-[#45695a] text-white':'border-black/10'}`}>{lang}</button>;
            })}
          </div>
        </div>
      </div>
    )}

    {highlightMode && viewMode === 'text' && (
      <div className="z-20 flex items-center justify-between gap-2 bg-[#fef08a] px-4 py-2 text-xs font-semibold text-[#3f3205]">
        <span>Tap any sentence to highlight or add a note</span>
        <button type="button" onClick={()=>setHighlightMode(false)} className="rounded-full bg-[#3f3205] px-3 py-1 text-[11px] text-white">Done</button>
      </div>
    )}

    <section ref={stageRef} onScroll={handleStageScroll} className={`reader-stage relative flex flex-1 items-start overflow-auto px-0.5 py-2 sm:px-6 sm:py-6 ${stageBg}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {!prefs.scrollMode && <>
        <button data-testid="button-reader-prev" aria-label="Previous page" disabled={!book || page<=1} onClick={()=>movePage(page-1)} style={{display:visible?'grid':'none'}} className={`fixed left-1 top-1/2 z-10 h-8 w-8 -translate-y-1/2 place-items-center rounded-full border opacity-65 shadow-md transition disabled:opacity-15 sm:left-5 sm:h-11 sm:w-11 ${night?'border-white/10 bg-[#253a33]/90 text-white':'border-[#e0dfd4] bg-[#fffdf7]/90 text-[#48665a]'}`}><ChevronLeft size={18}/></button>
        <button data-testid="button-reader-next" aria-label="Next page" disabled={!book || page>=book.totalPages} onClick={()=>movePage(page+1)} style={{display:visible?'grid':'none'}} className={`fixed right-1 top-1/2 z-10 h-8 w-8 -translate-y-1/2 place-items-center rounded-full border opacity-65 shadow-md transition disabled:opacity-15 sm:right-5 sm:h-11 sm:w-11 ${night?'border-white/10 bg-[#253a33]/90 text-white':'border-[#e0dfd4] bg-[#fffdf7]/90 text-[#48665a]'}`}><ChevronRight size={18}/></button>
      </>}

      <div className="relative flex min-h-full min-w-full justify-center">
        {busy ? <div data-testid="status-reader-loading" className="mx-auto mt-10 aspect-[.72] w-full max-w-[700px] animate-pulse rounded-md bg-[#dcdacf]"/> :
          error ? <div data-testid="status-reader-error" role="alert" className="mx-auto mt-16 max-w-md rounded-3xl border border-[#e1ddd0] bg-[#fffdf7] p-8 text-center"><AlertCircle size={28} className="mx-auto text-[#a66854]"/><h2 className="mt-3 font-display text-2xl">We couldn’t open this book.</h2><p className="mt-2 text-sm leading-6 text-[#71817a]">{error}</p><button onClick={()=>setLocation('/?view=library')} className="mt-5 rounded-full bg-[#45695a] px-5 py-3 text-sm font-semibold text-white">Return to library</button></div> :
          viewMode === 'text' ? <div onClick={()=>{ if(showAa) setShowAa(false); else if(!highlightMode) setVisible(v=>!v); }} className={`mx-auto w-full rounded-xl shadow-sm ${transLang && prefs.bilingualSplit ? 'max-w-5xl px-4 py-6 sm:px-7' : marginCls} ${paperColors}`} style={{fontSize:`${prefs.fontSize}px`,lineHeight:prefs.lineHeight,fontFamily:FONT_CSS[prefs.font],letterSpacing:prefs.font==='dyslexic'?'0.04em':prefs.font==='readable'?'0.015em':undefined,wordSpacing:prefs.font==='dyslexic'?'0.12em':undefined}}>
            {transLang && (
              <div onClick={e=>e.stopPropagation()} className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 px-3 py-2 text-xs">
                <span className="font-semibold">{translatingPage ? `Translating page ${page} to ${transLang}…` : `Translated to ${transLang}`}</span>
                <div className="flex items-center gap-2.5">
                  <button type="button" onClick={() => updatePrefs({ bilingualSplit: !prefs.bilingualSplit })} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${prefs.bilingualSplit ? 'bg-[#45695a] text-white' : 'border border-current/20'}`}>
                    {prefs.bilingualSplit ? 'Side-by-Side ✓' : 'Split View'}
                  </button>
                  <button type="button" onClick={()=>{ activeTransLangRef.current=''; lastSpokenPageRef.current=null; setTransLang(''); }} className="font-bold underline underline-offset-2">Show Original</button>
                </div>
              </div>
            )}
            {(textLoading || translatingPage) && !(transLang ? (transMap[`${page}-${transLang}`]?.length) : (textMap[page]?.length)) ? <p className="text-center text-sm opacity-60">{translatingPage ? `Translating to ${transLang}…` : 'Reading page text…'}</p> :
              (prefs.scrollMode ? scrollPages : [page]).map(pNum => {
                const origParas = textMap[pNum] ?? [];
                const tr = transLang ? (transMap[`${pNum}-${transLang}`] || loadCachedTranslation(id, pNum, transLang)) : null;
                const paras = tr?.length ? tr : origParas;
                const showSplit = Boolean(transLang && prefs.bilingualSplit && tr?.length && origParas.length);
                return <div key={pNum} data-scroll-page={pNum} className="mb-8">
                  {prefs.scrollMode && <p className="mb-4 border-b border-current/10 pb-1 text-center text-[11px] font-semibold uppercase tracking-widest opacity-45">Page {pNum}</p>}
                  {paras.length === 0 ? (
                    <div onClick={e => e.stopPropagation()} className="py-8 text-center text-sm">
                      <p className="opacity-75">Page {pNum} looks like a scanned image with no selectable text.</p>
                      <div className="mt-4 flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          disabled={ocrBusyPage === pNum}
                          onClick={() => void runScannedPageOcr(pNum)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          <ScanText size={14} />
                          {ocrBusyPage === pNum ? 'Scanning OCR…' : 'Scan Page Text (OCR)'}
                        </button>
                        {!prefs.scrollMode && (
                          <button type="button" onClick={()=>{setViewMode('pdf');setZoom(1.25);}} className="rounded-full border border-current/20 px-4 py-2 text-xs font-semibold">
                            Switch to Page View + Zoom
                          </button>
                        )}
                      </div>
                      {ocrError && <p className="mx-auto mt-3 max-w-md rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-600">{ocrError}</p>}
                    </div>
                  ) : showSplit ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 border-b border-current/15 pb-1.5 text-[11px] font-bold uppercase tracking-wider opacity-60 md:grid-cols-2 md:gap-6">
                        <span>Original</span>
                        <span>{transLang}</span>
                      </div>
                      {Array.from({ length: Math.max(origParas.length, paras.length) }).map((_, pIdx) => {
                        const oPara = origParas[pIdx] ?? '';
                        const tPara = paras[pIdx] ?? '';
                        const sents = splitSentences(tPara);
                        return (
                          <div key={pIdx} className="grid grid-cols-1 gap-3 border-b border-current/10 pb-3 md:grid-cols-2 md:gap-6">
                            <p className="opacity-85">{oPara}</p>
                            <p>
                              {sents.map((s, sIdx) => {
                                const active = speakingPos?.page === pNum && speakingPos.para === pIdx && speakingPos.sent === sIdx;
                                const hl = annotations.highlights.find(h => h.page === pNum && h.para === pIdx && h.sent === sIdx);
                                const cls = hl ? hlBg(hl.color) : active ? (night ? 'bg-[#355648] text-white' : prefs.sepia ? 'bg-[#e3cfa2] text-[#24170a]' : 'bg-[#dfe9c8] text-[#172b24]') : '';
                                return <span key={sIdx} ref={el=>{ sentRefs.current[`${pNum}-${pIdx}-${sIdx}`] = el; }} onClick={e=>{ if(highlightMode){ e.stopPropagation(); openSentenceEditor(pNum, pIdx, sIdx, s); } }} className={`rounded px-0.5 transition-colors ${highlightMode?'cursor-pointer hover:underline':''} ${cls} ${active && hl ? 'ring-2 ring-[#45695a]' : ''}`}>{s}{sIdx < sents.length - 1 ? ' ' : ''}</span>;
                              })}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    paras.map((para, pIdx) => {
                      const sents = splitSentences(para);
                      return <p key={pIdx} className="mb-4">{sents.map((s, sIdx) => {
                        const active = speakingPos?.page === pNum && speakingPos.para === pIdx && speakingPos.sent === sIdx;
                        const hl = annotations.highlights.find(h => h.page === pNum && h.para === pIdx && h.sent === sIdx);
                        const cls = hl ? hlBg(hl.color) : active ? (night ? 'bg-[#355648] text-white' : prefs.sepia ? 'bg-[#e3cfa2] text-[#24170a]' : 'bg-[#dfe9c8] text-[#172b24]') : '';
                        return <span key={sIdx} ref={el=>{ sentRefs.current[`${pNum}-${pIdx}-${sIdx}`] = el; }} onClick={e=>{ if(highlightMode){ e.stopPropagation(); openSentenceEditor(pNum, pIdx, sIdx, s); } }} className={`rounded px-0.5 transition-colors ${highlightMode?'cursor-pointer hover:underline':''} ${cls} ${active && hl ? 'ring-2 ring-[#45695a]' : ''}`}>{s}{sIdx < sents.length - 1 ? ' ' : ''}</span>;
                      })}</p>;
                    })
                  )}
                </div>;
              })}
          </div> :
          prefs.scrollMode ? <div className="flex w-full flex-col items-center">
            {scrollPages.map(pNum => <PdfScrollPage key={pNum} pdfDoc={pdfDocState} pageNum={pNum} viewportWidth={viewportWidth} zoom={zoom} night={night} sepia={prefs.sepia} onTap={()=>{ if(showAa) setShowAa(false); else setVisible(v=>!v); }}/>)}
          </div> :
          <canvas ref={canvasRef} data-testid="canvas-reader-page" aria-label={`Page ${page} of ${book?.totalPages}`} style={!night && surfCfg.pdfFilter ? { filter: surfCfg.pdfFilter } : undefined} className={`reader-page block shrink-0 bg-[#fffdf8] shadow-[0_12px_36px_rgba(34,48,41,.16)] ${night?'night-reader':''}`} onClick={()=>{ if(showAa) setShowAa(false); else setVisible(v=>!v); }}/>}
      </div>
      {!visible && <button aria-label="Show reader controls" data-testid="button-show-reader-controls" onClick={()=>setVisible(true)} className="fixed inset-x-0 top-0 z-20 h-16 bg-transparent"/>}
      {prefs.readingRuler && (
        <div aria-label="Focus reading ruler" className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
          <div style={{ height: `${Math.max(8, rulerPercent - 6)}%` }} className="w-full bg-black/30 transition-[height] duration-75" />
          <div className="relative h-14 w-full border-y border-[#45695a]/50 bg-transparent">
            <div className="pointer-events-auto absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-full bg-[#243832]/90 px-2 py-1 text-[10px] font-bold text-white shadow">
              <button type="button" onClick={() => setRulerPercent(p => Math.max(14, p - 6))} className="px-1">▲</button>
              <span>Focus</span>
              <button type="button" onClick={() => setRulerPercent(p => Math.min(84, p + 6))} className="px-1">▼</button>
              <button type="button" aria-label="Close focus ruler" onClick={() => updatePrefs({ readingRuler: false })} className="ml-0.5 px-1 opacity-80">×</button>
            </div>
          </div>
          <div className="h-full w-full bg-black/30" />
        </div>
      )}
      {cardToast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#36594d] px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {cardToast}
        </div>
      )}
    </section>

    {selectedSent && (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-3 sm:items-center" onClick={()=>setSelectedSent(null)}>
        <div onClick={e=>e.stopPropagation()} className={`w-full max-w-md rounded-2xl border p-4 shadow-2xl ${night?'border-white/15 bg-[#1f2f29] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
          <div className="mb-2 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wider opacity-70">Highlight • Page {selectedSent.page}</span><button onClick={()=>setSelectedSent(null)}><X size={16}/></button></div>
          <p className="mb-3 line-clamp-3 rounded-xl bg-black/5 px-3 py-2 text-xs italic">“{selectedSent.text}”</p>
          <div className="mb-3 flex gap-2">
            {(['yellow','green','blue'] as HighlightColor[]).map(c=>(
              <button key={c} type="button" onClick={()=>setHlColor(c)} className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold capitalize ${hlColor===c?'ring-2 ring-[#45695a]':'opacity-75'} ${c==='yellow'?'bg-[#fef08a] text-[#2c2508]':c==='green'?'bg-[#d9f99d] text-[#1b3314]':'bg-[#bae6fd] text-[#0c2d48]'}`}>{c}</button>
            ))}
          </div>
          <textarea rows={2} value={hlNote} onChange={e=>setHlNote(e.target.value)} placeholder="Add a marginal note (optional)…" className={`mb-3 w-full rounded-xl border p-2.5 text-xs outline-none ${night?'border-white/15 bg-black/20':'border-black/15 bg-white'}`}/>
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={removeSelectedHighlight} className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-[#b24b3a] hover:bg-black/5"><Trash2 size={14}/>Remove</button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  addFlashcardFromQuote(
                    hlNote.trim() || `${book?.title || 'Study'} (p. ${selectedSent.page})`,
                    selectedSent.text,
                    selectedSent.page
                  );
                  saveSelectedHighlight();
                }}
                className="rounded-xl border border-[#45695a]/40 px-3 py-2 text-xs font-semibold text-[#45695a] dark:text-[#b4d6c4]"
              >
                + Flashcard
              </button>
              <button type="button" onClick={saveSelectedHighlight} className="rounded-xl bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </div>
        </div>
      </div>
    )}

    {showNotes && (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={()=>setShowNotes(false)}>
        <div onClick={e=>e.stopPropagation()} className={`flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl ${night?'border-white/15 bg-[#1f2f29] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div><h2 className="font-display text-lg">Study Guide &amp; Source Brief</h2><p className="text-[11px] opacity-65">{totalNotes} saved item{totalNotes===1?'':'s'}</p></div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={()=>void copyStudyGuide()} className="inline-flex items-center gap-1 rounded-full border border-current/15 px-3 py-1.5 text-xs font-semibold"><Copy size={13}/>{copiedGuide?'Copied!':'Copy'}</button>
              <button type="button" onClick={downloadStudyGuide} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"><Download size={13}/>.txt</button>
              <button type="button" aria-label="Close notes" onClick={()=>setShowNotes(false)} className="rounded-full p-1.5 hover:bg-black/5"><X size={16}/></button>
            </div>
          </div>

          <div className="mb-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => setNotesPanelMode('notes')}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${notesPanelMode === 'notes' ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-75'}`}
            >
              Notes &amp; Citations
            </button>
            <button
              type="button"
              data-testid="button-reader-source-brief"
              onClick={() => setNotesPanelMode('brief')}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${notesPanelMode === 'brief' ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-75'}`}
            >
              Source Brief &amp; Export
            </button>
          </div>

          {notesPanelMode === 'brief' && book ? (
            <div className="flex-1 overflow-y-auto pr-1">
              <SourceNotebookPanel
                compact
                books={[book]}
                defaultSelectedBookIds={[book.id]}
                notes={annotations.pageNotes.map(n => ({ id: n.id, title: `Page ${n.page} Note`, body: n.note, bookId: id }))}
                highlightsByBook={{ [book.id]: annotations.highlights.map(h => ({ page: h.page, text: h.text, note: h.note })) }}
                preloadedPagesByBook={{ [book.id]: textMap }}
                titleHint={book.title}
                isDark={night}
                onJumpToBookPage={(_bId, targetPage) => {
                  movePage(targetPage);
                  setShowNotes(false);
                }}
                onShare={payload => setSharePayload(payload)}
                onSaveToNotes={(_title, body) => {
                  updateAnnotations(prev => ({
                    ...prev,
                    pageNotes: [{ id: crypto.randomUUID(), page, note: `[Source Brief] ${body}`, createdAt: Date.now() }, ...prev.pageNotes],
                  }));
                }}
              />
            </div>
          ) : (
          <>
          <div className="mb-3 flex gap-1.5">
            <input type="text" value={newPageNote} onChange={e=>setNewPageNote(e.target.value)} onKeyDown={e=>{if(e.key==='Enter') addPageNote();}} placeholder={`Add a note for Page ${page}…`} className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${night?'border-white/15 bg-black/20':'border-black/15 bg-white'}`}/>
            <button type="button" onClick={addPageNote} className="inline-flex items-center gap-1 rounded-xl bg-[#45695a] px-3 py-2 text-xs font-semibold text-white"><Plus size={14}/>Add</button>
          </div>

          <div className="mb-3 rounded-2xl border border-current/10 p-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[10px] font-bold uppercase tracking-wider opacity-65">Cite p.{page}:</span>
                {(['mla', 'apa', 'chicago', 'bibtex'] as CitationStyle[]).map(style => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setCitStyle(style)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${citStyle === style ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-75'}`}
                  >
                    {style}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => void copyBookCitation()} className="inline-flex items-center gap-1 rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#36594d] dark:text-[#b7d6c6]">
                <Copy size={11} />
                {citCopied ? 'Cited!' : 'Copy Citation'}
              </button>
            </div>
            {book && <p className="mt-1.5 line-clamp-2 font-mono text-[10px] opacity-75">{formatCitation(book, citStyle, page)}</p>}
          </div>

          <div className="mb-3 flex gap-1.5">
            {([['all','All'],['highlights','Highlights'],['bookmarks','Bookmarks']] as const).map(([k,label])=>(
              <button key={k} type="button" onClick={()=>setNotesTab(k)} className={`rounded-full px-3 py-1 text-xs font-semibold ${notesTab===k?'bg-[#45695a] text-white':'border border-current/15 opacity-75'}`}>{label}</button>
            ))}
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {(notesTab === 'all' || notesTab === 'bookmarks') && annotations.bookmarks.length > 0 && (
              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-60">Bookmarks</p>
                <div className="flex flex-wrap gap-1.5">
                  {annotations.bookmarks.map(bPage => (
                    <div key={bPage} className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-xs font-semibold">
                      <button type="button" onClick={()=>{ movePage(bPage); setShowNotes(false); }}>Page {bPage}</button>
                      <button type="button" aria-label={`Remove bookmark page ${bPage}`} onClick={()=>updateAnnotations(prev=>({...prev, bookmarks: prev.bookmarks.filter(p=>p!==bPage)}))} className="opacity-60 hover:opacity-100"><X size={12}/></button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(notesTab === 'all' || notesTab === 'highlights') && annotations.highlights.slice().sort((a,b)=>a.page-b.page).map(h => (
              <div key={h.id} className="rounded-2xl border border-current/10 p-3 text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <button type="button" onClick={()=>{ movePage(h.page); setShowNotes(false); }} className="font-bold text-[#45695a] underline underline-offset-2">Page {h.page}</button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addFlashcardFromQuote(h.note || `${book?.title || 'Highlight'} (p. ${h.page})`, h.text, h.page)}
                      className="rounded-full border border-[#45695a]/30 px-2 py-0.5 text-[10px] font-bold text-[#45695a] dark:text-[#b7d6c6]"
                    >
                      + Card
                    </button>
                    <button type="button" aria-label="Delete highlight" onClick={()=>updateAnnotations(prev=>({...prev, highlights: prev.highlights.filter(x=>x.id!==h.id)}))} className="opacity-60 hover:opacity-100"><Trash2 size={13}/></button>
                  </div>
                </div>
                <p className={`rounded-lg px-2 py-1 italic ${hlBg(h.color)}`}>“{h.text}”</p>
                {h.note && <p className="mt-1.5 opacity-85">Note: {h.note}</p>}
              </div>
            ))}

            {notesTab === 'all' && annotations.pageNotes.slice().sort((a,b)=>a.page-b.page).map(n => (
              <div key={n.id} className="rounded-2xl border border-current/10 p-3 text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <button type="button" onClick={()=>{ movePage(n.page); setShowNotes(false); }} className="font-bold text-[#45695a] underline underline-offset-2">Page {n.page} Note</button>
                  <button type="button" aria-label="Delete note" onClick={()=>updateAnnotations(prev=>({...prev, pageNotes: prev.pageNotes.filter(x=>x.id!==n.id)}))} className="opacity-60 hover:opacity-100"><Trash2 size={13}/></button>
                </div>
                <p>{n.note}</p>
              </div>
            ))}

            {totalNotes === 0 && <p className="py-8 text-center text-xs opacity-60">No bookmarks, highlights, or notes yet. Tap the Bookmark icon or switch to Text Mode and tap Highlight!</p>}
          </div>
          </>
          )}
        </div>
      </div>
    )}

    {sharePayload && (
      <ShareSheetModal
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    )}

    {showAi && (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={()=>setShowAi(false)}>
        <div onClick={e=>e.stopPropagation()} className={`flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl ${night?'border-white/15 bg-[#1f2f29] text-[#e6e4d8]':'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'}`}>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2"><Sparkles size={17} className="text-[#45695a]"/><h2 className="font-display text-lg">Offline Page Study</h2><span className="text-[11px] opacity-60">Page {page}</span></div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Close Study Panel" onClick={()=>setShowAi(false)} className="rounded-full p-1.5 hover:bg-black/5"><X size={16}/></button>
            </div>
          </div>

          <div className="mb-3">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider opacity-65">Translate This Page</p>
            <div className="flex flex-wrap gap-1.5">
              {transLang && <button type="button" disabled={aiBusy} onClick={()=>void translateCurrentPage('')} className="rounded-full border border-current/20 px-3 py-1 text-xs font-semibold">Original</button>}
              {TRANSLATE_LANGS.map(lang => (
                <button key={lang} type="button" disabled={aiBusy} onClick={()=>void translateCurrentPage(lang)} className={`rounded-full px-3 py-1 text-xs font-semibold ${transLang===lang?'bg-[#45695a] text-white':'border border-current/15'}`}>{lang}</button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider opacity-65">Study Partner</p>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {([
                ['Summarize', 'Summarize the main ideas of this page in 3–5 clear bullet points.'],
                ['Explain Simply', 'Explain this page in plain, simple everyday language.'],
                ['Key Takeaways', 'List the most important terms, arguments, or quotes from this page.'],
                ['Quiz Me', 'Write 3 short study questions based on this page with brief answers below.'],
              ] as const).map(([label, prompt]) => (
                <button key={label} type="button" disabled={aiBusy} onClick={()=>void runAiStudy(prompt)} className="rounded-full border border-current/15 px-3 py-1 text-xs font-semibold hover:bg-black/5">{label}</button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input type="text" value={aiQuestion} onChange={e=>setAiQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter' && aiQuestion.trim()) void runAiStudy(aiQuestion);}} placeholder="Ask anything about this page…" className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${night?'border-white/15 bg-black/20':'border-black/15 bg-white'}`}/>
              <button type="button" disabled={aiBusy || !aiQuestion.trim()} onClick={()=>void runAiStudy(aiQuestion)} className="rounded-xl bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">Ask</button>
            </div>
          </div>

          {aiError && <p className="mb-2 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{aiError}</p>}
          <div className="flex-1 overflow-y-auto rounded-2xl border border-current/10 p-3 text-xs leading-relaxed">
            {aiBusy ? <p className="py-6 text-center opacity-65">Thinking…</p> :
              aiAnswer ? <>
                <p className="whitespace-pre-wrap">{aiAnswer}</p>
                <button type="button" onClick={saveAiToNotes} className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"><Plus size={13}/>Save to Notes</button>
              </> : <p className="py-6 text-center opacity-55">Tap a language above to translate, or tap Summarize / ask a question about Page {page}.</p>}
          </div>
        </div>
      </div>
    )}

    <footer className={`reader-toolbar z-20 border-t px-3 py-2.5 sm:px-8 ${night ? '' : prefs.sepia ? 'border-[#dfd3b6] bg-[#f7efda]' : 'border-[#e0dfd4] bg-[#f8f6ef]'}`} style={{display:visible?'block':'none'}}>
      <div className="mx-auto flex max-w-4xl flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={()=>{ setViewMode(m=>m==='pdf'?'text':'pdf'); setHighlightMode(false); }} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7] text-[#36594d]'}`}>
              {viewMode === 'pdf' ? <><Type size={13}/>Text</> : <><BookOpen size={13}/>PDF</>}
            </button>
            {viewMode === 'text' && (
              <button type="button" onClick={()=>setHighlightMode(h=>!h)} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${highlightMode?'border-[#a18211] bg-[#fef08a] text-[#3f3205]':night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7] text-[#36594d]'}`}>
                <Pencil size={13}/>Highlight
              </button>
            )}
            <button type="button" onClick={toggleBookmark} aria-label={isBookmarked?'Remove bookmark':'Bookmark this page'} className={`grid h-8 w-8 place-items-center rounded-full border ${isBookmarked?'border-[#45695a] bg-[#45695a] text-white':night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}>
              <Bookmark size={14} fill={isBookmarked?'currentColor':'none'}/>
            </button>
            <button type="button" onClick={()=>setShowNotes(true)} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7] text-[#36594d]'}`}>
              <FileText size={13}/>Notes{totalNotes>0?` (${totalNotes})`:''}
            </button>
          </div>
          {viewMode === 'pdf' ? <div className="flex items-center gap-1">
            <button type="button" aria-label="Zoom out" onClick={()=>setZoom(z=>Math.max(0.8, Number((z-0.2).toFixed(2))))} className={`grid h-8 w-8 place-items-center rounded-full border ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}><ZoomOut size={14}/></button>
            <button type="button" onClick={()=>setZoom(1)} className={`min-w-[46px] rounded-full border px-2 py-1 text-xs font-semibold ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}>{Math.round(zoom*100)}%</button>
            <button type="button" aria-label="Zoom in" onClick={()=>setZoom(z=>Math.min(2.5, Number((z+0.2).toFixed(2))))} className={`grid h-8 w-8 place-items-center rounded-full border ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}><ZoomIn size={14}/></button>
          </div> : <div className="flex items-center gap-1">
            <button type="button" aria-label="Smaller text" onClick={()=>updatePrefs({fontSize:Math.max(14, prefs.fontSize-2)})} className={`rounded-full border px-2 py-1 text-xs font-semibold ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}>A-</button>
            <span className="min-w-[38px] text-center text-xs font-semibold">{prefs.fontSize}</span>
            <button type="button" aria-label="Larger text" onClick={()=>updatePrefs({fontSize:Math.min(30, prefs.fontSize+2)})} className={`rounded-full border px-2 py-1 text-xs font-semibold ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}>A+</button>
          </div>}
        </div>
        <div className="flex items-center gap-2.5 sm:gap-4">
          <label className="flex shrink-0 items-center gap-1.5"><input type="number" min="1" max={book?.totalPages || 1} value={page} aria-label="Current page number" data-testid="input-page-number" onChange={e=>movePage(Number(e.target.value)||1)} className={`w-12 rounded-lg border px-1.5 py-1 text-center text-xs font-semibold outline-none ${night?'border-white/15 bg-white/5':'border-[#dfded3] bg-[#fffdf7]'}`}/><span className="text-xs text-[#849087]">/ {book?.totalPages ?? '—'}</span></label>
          <input type="range" min="1" max={book?.totalPages || 1} value={page} onChange={e=>movePage(Number(e.target.value))} data-testid="input-page-slider" aria-label="Jump to page" className="h-1.5 flex-1 cursor-pointer accent-[#6f896f]"/>
          <span className="shrink-0 text-xs text-[#849087]">{progress}%</span>
        </div>
      </div>
      {saveError && (
        <div role="alert" data-testid="status-progress-error" className="mx-auto mt-2 flex max-w-4xl items-center justify-between gap-2 rounded-xl bg-[#fbede7] px-3 py-1.5 text-xs text-[#874c3e]">
          <span>{saveError}</span>
          <button type="button" aria-label="Dismiss notice" onClick={() => setSaveError('')} className="rounded-full p-0.5 hover:bg-black/5"><X size={13} /></button>
        </div>
      )}
    </footer>
    {!visible && <button data-testid="button-toggle-reader-toolbar" aria-label="Show reader toolbar" onClick={()=>setVisible(true)} className="fixed bottom-0 left-0 right-0 z-20 h-16 bg-transparent"/>}
  </main>;
}
