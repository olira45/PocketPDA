import { useEffect, useState } from 'react';
import {
  Archive,
  BookOpen,
  Download,
  FileSpreadsheet,
  FileText,
  Presentation,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  generateForgeDocxBytes,
  generateForgePdfBytes,
  generateForgePptxBytes,
  type ForgeDocumentInput,
} from '../lib/document-forge';
import { saveVaultFile } from '../lib/files-vault';
import type { Book } from '../lib/library-db';
import { buildDocumentOfflineHtml, downloadOfflineHtmlFile } from '../lib/offline-html-export';
import { exportBinaryFile, loadGeminiApiKey, loadStudyPrefs, type PdaNote } from '../lib/pda-db';
import {
  buildDocumentFromPassages,
  ensureBookPagesIndexed,
  parseTextWithCitations,
  runSourceNotebookQuery,
  type BookHighlightSource,
  type IndexedBookSource,
  type SourceNotebookResult,
} from '../lib/source-notebook';
import type { SharePayload } from './ShareSheetModal';

interface SourceNotebookPanelProps {
  books: Book[];
  defaultSelectedBookIds: string[];
  notes?: Array<Pick<PdaNote, 'id' | 'title' | 'body' | 'bookId'>>;
  highlightsByBook?: Record<string, BookHighlightSource[]>;
  preloadedPagesByBook?: Record<string, Record<number, string[]>>;
  titleHint: string;
  isDark: boolean;
  compact?: boolean;
  onJumpToBookPage: (bookId: string, page: number) => void;
  onShare: (payload: SharePayload) => void;
  onSaveToNotes?: (title: string, body: string) => void;
}

type ExportFormat = 'pptx' | 'docx' | 'pdf';

export default function SourceNotebookPanel({
  books,
  defaultSelectedBookIds,
  notes = [],
  highlightsByBook = {},
  preloadedPagesByBook = {},
  titleHint,
  isDark,
  compact = false,
  onJumpToBookPage,
  onShare,
  onSaveToNotes,
}: SourceNotebookPanelProps) {
  const [selectedBookIds, setSelectedBookIds] = useState<string[]>(() =>
    defaultSelectedBookIds.length ? defaultSelectedBookIds : books.slice(0, 2).map(b => b.id)
  );
  const [includeNotes, setIncludeNotes] = useState(true);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgeBusy, setForgeBusy] = useState<ExportFormat | null>(null);
  const [result, setResult] = useState<SourceNotebookResult | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (defaultSelectedBookIds.length > 0 && selectedBookIds.length === 0) {
      setSelectedBookIds(defaultSelectedBookIds);
    }
  }, [defaultSelectedBookIds]);

  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  function toggleBook(bookId: string) {
    setSelectedBookIds(prev =>
      prev.includes(bookId) ? prev.filter(id => id !== bookId) : [...prev, bookId]
    );
  }

  async function runQuery(customQuery?: string) {
    const q = (customQuery ?? query).trim() || `Key concepts and summary for ${titleHint}`;
    if (customQuery) setQuery(customQuery);
    setBusy(true);
    setStatusMsg('');
    try {
      const targetBooks = books.filter(b => selectedBookIds.includes(b.id));
      const indexedSources: IndexedBookSource[] = [];
      for (const b of targetBooks) {
        const pre = preloadedPagesByBook[b.id];
        const pages = await ensureBookPagesIndexed(b, {
          maxPages: compact ? 35 : Math.max(120, b.totalPages || 600),
          pageRange: compact && b.currentPage ? [Math.max(1, b.currentPage - 12), b.currentPage + 12] : undefined,
          preloadedMap: pre,
        });
        indexedSources.push({
          book: b,
          pages,
          highlights: highlightsByBook[b.id] ?? [],
        });
      }

      const studyPrefs = loadStudyPrefs();
      const apiKey = loadGeminiApiKey();
      const res = await runSourceNotebookQuery({
        query: q,
        sources: indexedSources,
        notes: includeNotes ? notes : [],
        geminiKey: apiKey,
        localOnly: studyPrefs.localOnly,
        titleHint,
      });
      setResult(res);
    } catch (err) {
      setStatusMsg((err as Error)?.message || 'Could not retrieve passages from selected sources.');
    } finally {
      setBusy(false);
    }
  }

  async function buildActiveForgeDoc(): Promise<ForgeDocumentInput> {
    if (result?.forgeDoc) return result.forgeDoc;
    // Build immediately from highlights/notes/pinned pages if user taps Export before searching
    const targetBooks = books.filter(b => selectedBookIds.includes(b.id));
    const synthSources: IndexedBookSource[] = [];
    for (const b of targetBooks) {
      const pages = await ensureBookPagesIndexed(b, {
        maxPages: 15,
        pageRange: b.currentPage ? [Math.max(1, b.currentPage - 4), b.currentPage + 4] : [1, 8],
        preloadedMap: preloadedPagesByBook[b.id],
      });
      synthSources.push({ book: b, pages: pages.slice(0, 5), highlights: highlightsByBook[b.id] ?? [] });
    }
    const passages = (await runSourceNotebookQuery({
      query: `Overview and key takeaways from ${titleHint}`,
      sources: synthSources,
      notes: includeNotes ? notes : [],
      localOnly: true,
      titleHint,
    })).passages;
    const summaryText = passages.length
      ? passages.map(p => `${p.excerpt} ${p.citation}`).join('\n\n')
      : `Study brief compiled for ${titleHint}.`;
    return buildDocumentFromPassages(titleHint, summaryText, passages);
  }

  async function handleExport(fmt: ExportFormat, action: 'download' | 'vault' | 'share') {
    setForgeBusy(fmt);
    setStatusMsg('');
    try {
      const doc = await buildActiveForgeDoc();
      const slug = (doc.title || 'source-brief').replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'source-brief';
      let bytes: Uint8Array;
      let mimeType: string;
      let filename: string;

      if (fmt === 'pptx') {
        bytes = await generateForgePptxBytes(doc);
        mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        filename = `${slug}.pptx`;
      } else if (fmt === 'docx') {
        bytes = await generateForgeDocxBytes(doc);
        mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        filename = `${slug}.docx`;
      } else {
        bytes = generateForgePdfBytes(doc);
        mimeType = 'application/pdf';
        filename = `${slug}.pdf`;
      }

      if (action === 'download') {
        exportBinaryFile(filename, mimeType, bytes);
        setStatusMsg(`Downloaded ${filename}.`);
      } else if (action === 'vault') {
        await saveVaultFile({ name: filename, mimeType, data: bytes, source: 'created' });
        setStatusMsg(`Saved ${filename} to Universal File Vault.`);
      } else {
        onShare({
          title: `${doc.title} (${fmt.toUpperCase()})`,
          text: `${doc.title}\n\n${doc.summary.slice(0, 260)}`,
          filename,
          mimeType,
          bytes,
        });
      }
    } catch (err) {
      setStatusMsg((err as Error)?.message || `Could not build ${fmt.toUpperCase()} export.`);
    } finally {
      setForgeBusy(null);
    }
  }

  function resolveBookIdForTitle(bookTitle?: string): string | undefined {
    if (!bookTitle) return undefined;
    const exact = books.find(b => b.title.toLowerCase() === bookTitle.toLowerCase());
    if (exact) return exact.id;
    return books.find(b => b.title.toLowerCase().includes(bookTitle.toLowerCase()))?.id || selectedBookIds[0] || books[0]?.id;
  }

  return (
    <div className="space-y-3 text-xs">
      {/* Source Scoping Pills */}
      {books.length > 1 && (
        <div className="space-y-1.5 rounded-xl border border-current/15 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
              Pinned PDF Sources ({selectedBookIds.length}/{books.length})
            </span>
            {notes.length > 0 && (
              <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold">
                <input
                  type="checkbox"
                  checked={includeNotes}
                  onChange={e => setIncludeNotes(e.target.checked)}
                  className="accent-[#45695a]"
                />
                Include Notes ({notes.length})
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {books.map(b => {
              const pinned = selectedBookIds.includes(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => toggleBook(b.id)}
                  className={`inline-flex max-w-[210px] items-center gap-1 truncate rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    pinned ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75 hover:opacity-100'
                  }`}
                >
                  <BookOpen size={11} className="shrink-0" />
                  <span className="truncate">{b.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Query Bar + Quick Synthesis Presets */}
      <div className="space-y-2 rounded-xl border border-current/15 p-2.5">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') void runQuery();
            }}
            placeholder={
              compact
                ? `Ask this book & highlights…`
                : `Ask pinned sources in ${titleHint} (returns [Book, p. X] citations)…`
            }
            className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void runQuery()}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3.5 py-2 font-semibold text-white disabled:opacity-50"
          >
            <Search size={13} />
            {busy ? 'Retrieving…' : 'Ask'}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            ['Chapter Brief', `Summarize the key arguments, terms, and definitions in ${titleHint}`],
            ['Study Concepts', `Extract core concepts and examples with page citations for ${titleHint}`],
            ['Quiz & Review', `Create grounded study questions and answers from ${titleHint}`],
          ].map(([label, promptText]) => (
            <button
              key={label}
              type="button"
              disabled={busy}
              onClick={() => void runQuery(promptText)}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold hover:bg-black/5 disabled:opacity-50"
            >
              <Sparkles size={10} className="text-[#45695a]" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-[#45695a]/15 px-3 py-2 text-[11px] font-semibold text-[#36594d] dark:text-[#b7d6c6]">
          {statusMsg}
        </div>
      )}

      {/* Grounded Response with Clickable [Book, p. X] Citations */}
      {result && (
        <div className="space-y-2.5 rounded-xl border border-[#45695a]/30 bg-[#45695a]/[0.05] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#45695a] dark:text-[#b7d6c6]">
              {result.usedAi ? 'Source-Grounded Gemini Brief' : 'Offline Passage Synthesis'} · {result.sources.length} Source(s)
            </span>
            {onSaveToNotes && result.covered && (
              <button
                type="button"
                onClick={() => {
                  onSaveToNotes(`Brief: ${titleHint}`, result.answer);
                  setStatusMsg('Saved grounded brief to Notes.');
                }}
                className="text-[11px] font-semibold text-[#45695a] underline underline-offset-2 dark:text-[#b7d6c6]"
              >
                Save Brief to Notes
              </button>
            )}
          </div>

          <div className="whitespace-pre-wrap text-xs leading-relaxed">
            {parseTextWithCitations(result.answer).map((seg, i) => {
              if (seg.type === 'citation' && seg.page) {
                const targetBookId = resolveBookIdForTitle(seg.bookTitle);
                return targetBookId ? (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onJumpToBookPage(targetBookId, seg.page!)}
                    className="mx-0.5 inline-flex items-center rounded-md bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-[#36594d]"
                  >
                    {seg.raw}
                  </button>
                ) : (
                  <span key={i} className="mx-0.5 rounded bg-[#45695a]/15 px-1 py-0.5 font-semibold">
                    {seg.raw}
                  </span>
                );
              }
              return <span key={i}>{seg.raw}</span>;
            })}
          </div>

          {result.passages.length > 0 && (
            <div className="space-y-1.5 border-t border-current/15 pt-2">
              <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                Top Retrieved Passages ({result.passages.length})
              </p>
              {result.passages.slice(0, 4).map(p => (
                <div key={p.id} className="flex items-start justify-between gap-2 rounded-lg border border-current/10 bg-black/[0.025] px-2.5 py-1.5 dark:bg-white/[0.03]">
                  <p className="min-w-0 flex-1 text-[11px] leading-snug opacity-90">{p.excerpt}</p>
                  {p.bookId && p.page ? (
                    <button
                      type="button"
                      onClick={() => onJumpToBookPage(p.bookId!, p.page!)}
                      className="shrink-0 rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#36594d] hover:bg-[#45695a]/25 dark:text-[#b7d6c6]"
                    >
                      p.{p.page}
                    </button>
                  ) : (
                    <span className="shrink-0 text-[10px] font-semibold opacity-70">{p.citation}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3-Format Document Forge */}
      <div className="space-y-2 rounded-xl border border-current/15 p-2.5">
        <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
          Three-Format Document Forge (.pptx · .docx · .pdf)
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {([
            ['pptx', 'Slide Deck', '.pptx', Presentation],
            ['docx', 'Word Doc', '.docx', FileSpreadsheet],
            ['pdf', 'Study PDF', '.pdf', FileText],
          ] as const).map(([fmt, label, ext, Icon]) => (
            <div key={fmt} className="flex flex-col justify-between gap-1.5 rounded-xl border border-current/15 p-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <Icon size={13} className="text-[#45695a]" />
                <span>{label}</span>
                <span className={`text-[10px] font-mono ${subText}`}>{ext}</span>
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={forgeBusy !== null}
                  onClick={() => void handleExport(fmt, 'download')}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#45695a] px-2 py-1 text-[10px] font-semibold text-white disabled:opacity-50"
                >
                  <Download size={10} />
                  {forgeBusy === fmt ? '…' : 'Save'}
                </button>
                <button
                  type="button"
                  title="Save to Universal File Vault"
                  disabled={forgeBusy !== null}
                  onClick={() => void handleExport(fmt, 'vault')}
                  className="inline-flex items-center justify-center rounded-lg border border-current/20 px-2 py-1 text-[10px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  <Archive size={10} />
                </button>
                <button
                  type="button"
                  title="Share to Drive, OneDrive, Email or Quick Share"
                  disabled={forgeBusy !== null}
                  onClick={() => void handleExport(fmt, 'share')}
                  className="inline-flex items-center justify-center rounded-lg border border-current/20 px-2 py-1 text-[10px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  <Share2 size={10} />
                </button>
              </div>
            </div>
          ))}
          {result && (
            <button
              type="button"
              onClick={() => {
                const html = buildDocumentOfflineHtml({
                  eyebrow: 'Pocket PDA · Source Notebook Brief',
                  title: result.query,
                  subtitle: `${result.passages.length} grounded source passage(s)`,
                  sections: [{ heading: 'Grounded Synthesis', body: result.answer, bullets: result.sources }],
                });
                downloadOfflineHtmlFile('source-notebook-brief.html', html);
              }}
              className="flex items-center justify-center gap-1 rounded-xl border border-current/20 px-2.5 py-2 text-[11px] font-semibold hover:bg-black/5"
            >
              <Download size={12} /> .HTML
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
