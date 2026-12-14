import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Minus,
  Plus,
  Search,
  StickyNote,
  Volume2,
  X,
} from 'lucide-react';
import type {StoredFileItem} from '../types/pda';
import {
  dataUrlToArrayBuffer,
  type DocBlock,
  type ParsedDocument,
  parseStoredFile,
  renderPdfPageToCanvas,
} from '../lib/universalReader';
import {formatBytes} from '../lib/db';
import {startReadingTextAloud} from '../lib/screenReader';

interface UniversalFileViewerProps {
  file: StoredFileItem;
  onClose: () => void;
  onUpdateTextFile?: (file: StoredFileItem, nextText: string) => void;
  onSaveToNotes?: (title: string, content: string) => void;
}

const BlocksRenderer: React.FC<{blocks: DocBlock[]; fontSizePx: number}> = ({
  blocks,
  fontSizePx,
}) => (
  <div className="space-y-3.5 max-w-3xl mx-auto" style={{fontSize: `${fontSizePx}px`}}>
    {blocks.map((b, idx) => {
      if (b.type === 'h1') {
        return (
          <h1
            key={idx}
            className="font-display text-2xl font-bold text-slate-900 dark:text-white pt-3 leading-snug"
          >
            {b.text}
          </h1>
        );
      }
      if (b.type === 'h2') {
        return (
          <h2
            key={idx}
            className="font-display text-xl font-semibold text-slate-900 dark:text-white pt-2 leading-snug"
          >
            {b.text}
          </h2>
        );
      }
      if (b.type === 'h3') {
        return (
          <h3
            key={idx}
            className="font-display text-lg font-semibold text-slate-900 dark:text-white pt-1.5"
          >
            {b.text}
          </h3>
        );
      }
      if (b.type === 'li') {
        return (
          <div
            key={idx}
            className="flex items-start gap-2.5 pl-2 leading-relaxed text-slate-800 dark:text-slate-200"
          >
            <span className="text-blue-600 dark:text-blue-400">•</span>
            <span>{b.text}</span>
          </div>
        );
      }
      if (b.type === 'quote') {
        return (
          <blockquote
            key={idx}
            className="rounded-lg bg-slate-100 dark:bg-slate-900 px-4 py-3 italic leading-relaxed text-slate-700 dark:text-slate-300"
          >
            {b.text}
          </blockquote>
        );
      }
      return (
        <p key={idx} className="leading-relaxed text-slate-800 dark:text-slate-200">
          {b.text}
        </p>
      );
    })}
  </div>
);

export const UniversalFileViewer: React.FC<UniversalFileViewerProps> = ({
  file,
  onClose,
  onUpdateTextFile,
  onSaveToNotes,
}) => {
  const [parsed, setParsed] = useState<ParsedDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [fontSize, setFontSize] = useState(16);
  const [copiedNoteBanner, setCopiedNoteBanner] = useState(false);

  // EPUB state
  const [chapterIdx, setChapterIdx] = useState(0);

  // PDF state
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfScale, setPdfScale] = useState(1.35);
  const [pdfViewMode, setPdfViewMode] = useState<'canvas' | 'text'>('canvas');
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);

  // Spreadsheet state
  const [sheetIdx, setSheetIdx] = useState(0);
  const [sheetSearch, setSheetSearch] = useState('');

  // Slide state
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChapterIdx(0);
    setPdfPage(1);
    setSheetIdx(0);
    setSlideIdx(0);

    parseStoredFile(file.name, file.mimeType, file.dataUrl).then((res) => {
      if (active) {
        setParsed(res);
        setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [file.id, file.name, file.mimeType, file.dataUrl]);

  // Render active PDF page onto canvas offline
  useEffect(() => {
    if (!parsed || parsed.kind !== 'pdf' || pdfViewMode !== 'canvas') return;
    const canvas = pdfCanvasRef.current;
    if (!canvas) return;
    const buffer = dataUrlToArrayBuffer(file.dataUrl);
    renderPdfPageToCanvas(buffer, pdfPage, canvas, pdfScale).catch(() => {});
  }, [parsed, pdfPage, pdfScale, pdfViewMode, file.dataUrl]);

  const activeSheet = parsed?.sheets?.[sheetIdx];
  const filteredSheetRows = useMemo(() => {
    if (!activeSheet) return [];
    const q = sheetSearch.trim().toLowerCase();
    if (!q) return activeSheet.rows;
    return activeSheet.rows.filter(
      (row, idx) => idx === 0 || row.some((cell) => cell.toLowerCase().includes(q)),
    );
  }, [activeSheet, sheetSearch]);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = file.dataUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleSendToNotes = () => {
    if (!onSaveToNotes || !parsed) return;
    const body = parsed.plainText || file.textPreview;
    if (!body) return;
    onSaveToNotes(file.name.replace(/\.[^.]+$/, ''), body);
    setCopiedNoteBanner(true);
    setTimeout(() => setCopiedNoteBanner(false), 2400);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-50 dark:bg-[#080B11]">
      {/* Reader Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] px-4 py-3 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
              {file.name}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {parsed?.formatLabel ?? 'Decoding offline...'} · {formatBytes(file.sizeBytes)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {parsed && ['epub', 'docx', 'odt', 'rtf', 'html'].includes(parsed.kind) && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5">
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(12, s - 2))}
                aria-label="Decrease text size"
                className="flex h-8 w-8 items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                {fontSize}px
              </span>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(26, s + 2))}
                aria-label="Increase text size"
                className="flex h-8 w-8 items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {parsed?.plainText && (
            <button
              type="button"
              onClick={() => startReadingTextAloud(file.name, parsed.plainText)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-blue-500 cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Read Aloud
            </button>
          )}

          {onSaveToNotes && parsed?.plainText && (
            <button
              type="button"
              onClick={handleSendToNotes}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-blue-500 cursor-pointer whitespace-nowrap"
            >
              <StickyNote className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {copiedNoteBanner ? 'Saved to Notes' : 'Save to Notes'}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Download
          </button>
        </div>
      </header>

      {/* Main Reader Viewport */}
      <div
        data-reader-fulltext={parsed?.plainText || ''}
        data-reader-title={file.name}
        className="flex-1 overflow-y-auto p-4 lg:p-8"
      >
        {loading || !parsed ? (
          <div className="py-24 text-center text-sm text-slate-500 dark:text-slate-400">
            Parsing document completely offline...
          </div>
        ) : parsed.kind === 'pdf' ? (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pdfPage <= 1}
                  onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <span className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums px-2">
                  Page {pdfPage} of {parsed.pdfPageCount ?? 1}
                </span>
                <button
                  type="button"
                  disabled={pdfPage >= (parsed.pdfPageCount ?? 1)}
                  onClick={() =>
                    setPdfPage((p) => Math.min(parsed.pdfPageCount ?? 1, p + 1))
                  }
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900 p-0.5">
                  <button
                    type="button"
                    onClick={() => setPdfViewMode('canvas')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      pdfViewMode === 'canvas'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Page View
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfViewMode('text')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      pdfViewMode === 'text'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Extracted Text
                  </button>
                </div>

                {pdfViewMode === 'canvas' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setPdfScale((z) => Math.max(0.75, +(z - 0.2).toFixed(2)))}
                      aria-label="Zoom out"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfScale((z) => Math.min(2.6, +(z + 0.2).toFixed(2)))}
                      aria-label="Zoom in"
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {pdfViewMode === 'canvas' ? (
              <div className="flex justify-center overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-950 p-4">
                <canvas ref={pdfCanvasRef} className="max-w-full shadow-lg bg-white" />
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {parsed.pdfPagesText?.[pdfPage - 1] ||
                  'No selectable text found on this page (it may be a scanned image PDF — switch to Page View to inspect visually).'}
              </div>
            )}
          </div>
        ) : parsed.kind === 'epub' && parsed.epubMeta ? (
          <div className="mx-auto max-w-4xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {parsed.epubMeta.title}
                  </div>
                  {parsed.epubMeta.author && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {parsed.epubMeta.author}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={chapterIdx}
                  onChange={(e) => setChapterIdx(Number(e.target.value))}
                  aria-label="Select EPUB chapter"
                  className="h-9 max-w-[220px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                >
                  {parsed.epubMeta.chapters.map((ch, idx) => (
                    <option key={idx} value={idx}>
                      {idx + 1}. {ch.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={chapterIdx <= 0}
                  onClick={() => setChapterIdx((c) => Math.max(0, c - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={chapterIdx >= parsed.epubMeta.chapters.length - 1}
                  onClick={() =>
                    setChapterIdx((c) =>
                      Math.min(parsed.epubMeta!.chapters.length - 1, c + 1),
                    )
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 lg:p-10">
              {parsed.epubMeta.chapters[chapterIdx] ? (
                <BlocksRenderer
                  blocks={parsed.epubMeta.chapters[chapterIdx].blocks}
                  fontSizePx={fontSize}
                />
              ) : (
                <p className="text-center text-sm text-slate-500">
                  No readable text chapters detected in this EPUB archive.
                </p>
              )}
            </article>
          </div>
        ) : parsed.kind === 'spreadsheet' && parsed.sheets ? (
          <div className="mx-auto max-w-6xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {parsed.sheets.map((s, idx) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSheetIdx(idx)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      sheetIdx === idx
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {s.name} ({s.rows.length})
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={sheetSearch}
                  onChange={(e) => setSheetSearch(e.target.value)}
                  placeholder="Filter rows..."
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-8 pr-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] max-h-[70vh]">
              <table className="w-full border-collapse text-left text-xs font-mono tabular-nums">
                <tbody>
                  {filteredSheetRows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? 'bg-slate-100 dark:bg-slate-900 font-semibold text-slate-900 dark:text-white sticky top-0'
                          : 'border-t border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-300'
                      }
                    >
                      <td className="px-3 py-2 text-slate-400 border-r border-slate-100 dark:border-slate-800 select-none">
                        {rIdx + 1}
                      </td>
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-3 py-2 border-r border-slate-100 dark:border-slate-800/60 max-w-xs truncate"
                          title={cell}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : parsed.kind === 'pptx' && parsed.slides ? (
          <div className="mx-auto max-w-3xl space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3.5">
              <button
                type="button"
                disabled={slideIdx <= 0}
                onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous Slide
              </button>
              <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                Slide {slideIdx + 1} of {parsed.slides.length}
              </span>
              <button
                type="button"
                disabled={slideIdx >= parsed.slides.length - 1}
                onClick={() =>
                  setSlideIdx((s) => Math.min(parsed.slides!.length - 1, s + 1))
                }
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium disabled:opacity-40 cursor-pointer"
              >
                Next Slide
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-[340px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 space-y-4">
              {parsed.slides[slideIdx]?.lines.map((line, i) => (
                <div
                  key={i}
                  className={
                    i === 0
                      ? 'font-display text-2xl font-bold text-slate-900 dark:text-white'
                      : 'text-base leading-relaxed text-slate-700 dark:text-slate-300'
                  }
                >
                  {line}
                </div>
              ))}
              {parsed.slides[slideIdx]?.lines.length === 0 && (
                <p className="text-sm text-slate-500">This slide contains visual elements only.</p>
              )}
            </div>
          </div>
        ) : parsed.blocks && parsed.blocks.length > 0 ? (
          <article className="mx-auto max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 lg:p-10">
            <BlocksRenderer blocks={parsed.blocks} fontSizePx={fontSize} />
          </article>
        ) : parsed.kind === 'gdoc-pointer' ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-blue-600 dark:text-blue-400">
              <FileText className="h-5 w-5" />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Google Drive Cloud Shortcut Detected
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <code>.gdoc</code>, <code>.gsheet</code>, and <code>.gslides</code> files are tiny pointer shortcuts that store a web URL instead of the actual document text. To read a Google Doc, Sheet, or Slide completely offline in Meridian, download it from Google Drive as <strong>Word (.docx)</strong>, <strong>PDF (.pdf)</strong>, <strong>EPUB (.epub)</strong>, <strong>Excel (.xlsx)</strong>, or <strong>OpenDocument (.odt)</strong> and import it here.
            </p>
            {parsed.gdocMeta?.url && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-3 font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
                Source Link: {parsed.gdocMeta.url}
              </div>
            )}
          </div>
        ) : parsed.kind === 'image' ? (
          <div className="flex justify-center">
            <img
              src={file.dataUrl}
              alt={file.name}
              className="max-h-[78vh] max-w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain"
            />
          </div>
        ) : parsed.kind === 'audio' ? (
          <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 space-y-4 text-center">
            <div className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Offline Audio Player
            </div>
            <audio controls src={file.dataUrl} className="w-full" />
          </div>
        ) : parsed.kind === 'video' ? (
          <div className="mx-auto max-w-4xl">
            <video
              controls
              src={file.dataUrl}
              className="max-h-[76vh] w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-black"
            />
          </div>
        ) : parsed.kind === 'binary' ? (
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Universal Hex &amp; ASCII Inspector (First 512 bytes)
            </div>
            <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-200 leading-relaxed">
              {parsed.hexPreview}
            </pre>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            {onUpdateTextFile ? (
              <textarea
                rows={22}
                value={file.textPreview || parsed.plainText}
                onChange={(e) => onUpdateTextFile(file, e.target.value)}
                className="w-full bg-transparent font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none"
              />
            ) : (
              <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {parsed.plainText}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
