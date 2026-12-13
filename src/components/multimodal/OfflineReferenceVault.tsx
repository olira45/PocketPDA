import { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Trash2,
  CheckCircle2,
  HardDrive,
  AlertCircle,
  Loader2,
  Plus,
  Download,
  FolderInput,
  Search,
  Headphones,
} from 'lucide-react';
import {
  PILLAR_FAMILIES,
  PillarFamily,
  TWENTY_PILLARS,
  KnowledgePillar,
} from '../../data/multimodal/twentyPillars';
import {
  PRIORITY_BOOK_SLOTS,
  SUPPORTED_DOCUMENT_ACCEPT,
  StoredBookMeta,
  deleteStoredBook,
  exportVaultSnapshot,
  importReferenceFile,
  listStoredBooks,
  restoreVaultSnapshot,
} from '../../lib/multimodal/offlineLibrary';
import {
  DEFAULT_PDF_LAYOUT_OPTIONS,
  PdfLayoutOptions,
} from '../../lib/multimodal/documentParsers';

interface OfflineReferenceVaultProps {
  onLibraryChanged?: (bookCount: number) => void;
  onQueryPillarInWorkbench?: (query: string) => void;
  onListenBook?: (bookId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function OfflineReferenceVault({
  onLibraryChanged,
  onQueryPillarInWorkbench,
  onListenBook,
}: OfflineReferenceVaultProps) {
  const [books, setBooks] = useState<StoredBookMeta[]>([]);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{
    pct: number;
    status: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 20-Pillar Explorer state
  const [familyFilter, setFamilyFilter] = useState<'All' | PillarFamily>('All');
  const [activePillar, setActivePillar] = useState<KnowledgePillar>(
    TWENTY_PILLARS[0]
  );
  // Spatial PDF Parser Settings (2-Column Reordering + Header/Footer Crop + Hyphen Stitching)
  const [pdfLayout, setPdfLayout] = useState<PdfLayoutOptions>(
    DEFAULT_PDF_LAYOUT_OPTIONS
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImportRef = useRef<{
    slotId?: string;
    title?: string;
    pillarId: string;
  } | null>(null);

  const refreshBooks = async () => {
    try {
      const list = await listStoredBooks();
      setBooks(list);
      onLibraryChanged?.(list.length);
    } catch {
      // IndexedDB unavailable
    }
  };

  useEffect(() => {
    refreshBooks();
  }, []);

  const triggerUpload = (target: {
    slotId?: string;
    title?: string;
    pillarId: string;
  }) => {
    setErrorMsg(null);
    setStatusMessage(null);
    pendingImportRef.current = target;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = pendingImportRef.current;
    if (!file || !target) return;

    const finalTitle =
      target.title ??
      file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');

    setImporting(true);
    setErrorMsg(null);
    setImportProgress({ pct: 5, status: `Reading ${file.name} locally...` });

    try {
      const meta = await importReferenceFile(file, {
        slotId: target.slotId,
        title: finalTitle,
        pillarId: target.pillarId,
        pdfLayout,
        onProgress: (pct, status) => setImportProgress({ pct, status }),
      });
      await refreshBooks();
      setStatusMessage(
        `Indexed "${meta.title}" offline (${meta.chunkCount.toLocaleString()} searchable passages saved on this device).`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to import this file.'
      );
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  };

  const handleExportBackup = async () => {
    setErrorMsg(null);
    try {
      const blob = await exportVaultSnapshot();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `multimodal-offline-vault-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(
        'Offline Vault backup downloaded. Copy this file to your phone and click "Restore Backup" to load all indexed books without re-parsing PDFs.'
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to export backup.'
      );
    }
  };

  const handleRestoreBackup = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setErrorMsg(null);
    setImportProgress({ pct: 40, status: 'Restoring local offline vault...' });
    try {
      const count = await restoreVaultSnapshot(file);
      await refreshBooks();
      setStatusMessage(
        `Restored ${count} indexed reference book${count === 1 ? '' : 's'} onto this device.`
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to restore backup file.'
      );
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  };

  const handleDelete = async (id: string) => {
    await deleteStoredBook(id);
    await refreshBooks();
  };

  const bookBySlot = new Map(
    books.filter((b) => b.slotId).map((b) => [b.slotId!, b])
  );
  const booksByPillar = new Map<string, StoredBookMeta[]>();
  for (const b of books) {
    const list = booksByPillar.get(b.pillarId) ?? [];
    list.push(b);
    booksByPillar.set(b.pillarId, list);
  }
  const stockedPillarCount = booksByPillar.size;
  const totalPassages = books.reduce((s, b) => s + b.chunkCount, 0);
  const totalWords = books.reduce((s, b) => s + b.wordCount, 0);

  const visiblePillars =
    familyFilter === 'All'
      ? TWENTY_PILLARS
      : TWENTY_PILLARS.filter((p) => p.family === familyFilter);

  const activePillarBooks = booksByPillar.get(activePillar.id) ?? [];

  return (
    <section
      id="reference-vault"
      className="py-16 md:py-24 border-t border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-6 space-y-12">
        {/* Hidden Local File Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept={SUPPORTED_DOCUMENT_ACCEPT}
          onChange={handleFileChosen}
          className="hidden"
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json"
          onChange={handleRestoreBackup}
          className="hidden"
        />

        {/* Header + Vault Transfer Actions */}
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
              <span>20-Pillar Universal Offline Vault</span>
              <span aria-hidden="true">·</span>
              <span>On-Device IndexedDB</span>
              <span aria-hidden="true">·</span>
              <span>PDF, EPUB, DOCX, PPTX, XLSX, CSV, TXT</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 mb-3">
              Load books &amp; documents across all 20 pillars offline
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Import PDFs (with automatic 2-column reading order and header/footer
              cropping), EPUBs, Word docs, PowerPoints (including Speaker Notes),
              or Excel/CSV spreadsheets. Everything is parsed and indexed
              privately on your device for search and offline audiobook listening.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={books.length === 0 || importing}
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Vault for Phone
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FolderInput className="w-3.5 h-3.5" aria-hidden="true" />
              Restore Backup
            </button>
          </div>
        </div>

        {/* Progress / Feedback */}
        {importProgress && (
          <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-sky-950">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                {importProgress.status}
              </span>
              <span className="font-mono tabular-nums">{importProgress.pct}%</span>
            </div>
            <div className="h-1.5 bg-sky-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${importProgress.pct}%` }}
                className="h-full bg-sky-600 rounded-full transition-all duration-200"
              />
            </div>
          </div>
        )}

        {statusMessage && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2 text-xs text-emerald-950">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-800">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Priority 4 Books Card Strip */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">
                Your 4 Core Downloaded Volumes
              </h3>
              <p className="text-xs text-slate-500">
                Import your local PDF or EPUB copies directly—everything stays
                inside your device&apos;s IndexedDB storage.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                {books.length} books · {totalPassages.toLocaleString()} passages
                · {totalWords.toLocaleString()} words
              </span>
            </div>
          </div>

          {/* Spatial PDF Layout & Margin Crop Controls */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="font-medium text-slate-700">
              PDF Import Engine (Multi-Column &amp; Header/Footer Cleaning)
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pdfLayout.detectColumns}
                  onChange={(e) =>
                    setPdfLayout((prev) => ({
                      ...prev,
                      detectColumns: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>2-Column Auto-Order</span>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pdfLayout.stitchHyphens}
                  onChange={(e) =>
                    setPdfLayout((prev) => ({
                      ...prev,
                      stitchHyphens: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Stitch Hyphens</span>
              </label>

              <label className="inline-flex items-center gap-2 text-slate-700">
                <span>Crop Top/Bottom:</span>
                <select
                  value={pdfLayout.cropMarginPercent}
                  onChange={(e) =>
                    setPdfLayout((prev) => ({
                      ...prev,
                      cropMarginPercent: Number(e.target.value),
                    }))
                  }
                  className="px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md text-slate-900"
                >
                  <option value={0}>0% (Off)</option>
                  <option value={8}>8% (Standard)</option>
                  <option value={12}>12% (Heavy)</option>
                </select>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PRIORITY_BOOK_SLOTS.map((slot) => {
              const loaded = bookBySlot.get(slot.slotId);
              return (
                <div
                  key={slot.slotId}
                  className={`p-4 rounded-xl border flex flex-col justify-between gap-4 ${
                    loaded
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-slate-50/70 border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                      <span>{slot.pillarLabel}</span>
                      {loaded && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-medium">
                            Indexed offline
                          </span>
                        </>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">
                      {slot.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-1">
                      {loaded
                        ? `${loaded.fileName} · ${loaded.chunkCount.toLocaleString()} passages · ${formatBytes(loaded.fileSizeBytes)}`
                        : slot.shortRole}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60">
                    <button
                      type="button"
                      disabled={importing}
                      onClick={() =>
                        triggerUpload({
                          slotId: slot.slotId,
                          title: slot.title,
                          pillarId: slot.pillarId,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg hover:border-sky-500 hover:text-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {loaded ? 'Replace PDF / EPUB' : 'Import PDF / EPUB'}
                    </button>
                    <div className="flex items-center gap-2">
                      {loaded && onListenBook && (
                        <button
                          type="button"
                          onClick={() => onListenBook(loaded.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                          Listen
                        </button>
                      )}
                      {loaded && (
                        <button
                          type="button"
                          onClick={() => handleDelete(loaded.id)}
                          aria-label={`Remove ${slot.title}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Full 20 Pillars Knowledge Architecture Shelf & Built-In Master Guide */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
                <span>Built-In Master Taxonomy</span>
                <span aria-hidden="true">·</span>
                <span>{stockedPillarCount} of 20 Pillars Stocked Locally</span>
              </div>
              <h3 className="text-xl font-semibold text-slate-900">
                The 20 Pillars of Human Knowledge Organization
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Select any pillar to read its full etymology, anatomy, and
                history offline—or attach a downloaded PDF/EPUB directly to that
                shelf.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter 20 knowledge pillars by family"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
            >
              {(['All', ...PILLAR_FAMILIES] as const).map((fam) => (
                <button
                  key={fam}
                  role="tab"
                  aria-selected={familyFilter === fam}
                  type="button"
                  onClick={() => setFamilyFilter(fam)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    familyFilter === fam
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {fam === 'Literary & Scholarly Compilations'
                    ? 'Literary & Scholarly'
                    : fam}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Interactive 20-Pillar Directory Grid */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {visiblePillars.map((pillar) => {
                const count = booksByPillar.get(pillar.id)?.length ?? 0;
                const isSelected = activePillar.id === pillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setActivePillar(pillar)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/70 text-slate-900'
                        : count > 0
                          ? 'border-emerald-200 bg-emerald-50/30 text-slate-800 hover:border-emerald-400'
                          : 'border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums mb-1">
                      <span>{String(pillar.number).padStart(2, '0')}</span>
                      {count > 0 && (
                        <span className="text-emerald-700 font-semibold">
                          {count} PDF
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 leading-snug">
                      {pillar.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {pillar.coreUnit}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right: Active Pillar Deep Dossier + Direct Import */}
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 mb-1">
                    Pillar {activePillar.number} · {activePillar.family}
                  </div>
                  <h4 className="text-lg font-semibold text-slate-900">
                    {activePillar.name}
                  </h4>
                </div>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() =>
                    triggerUpload({
                      pillarId: activePillar.id,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add PDF Here
                </button>
              </div>

              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div>
                  <span className="font-semibold text-slate-900">
                    Distinguishing Feature:{' '}
                  </span>
                  {activePillar.distinguishingFeature}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">
                    Etymology:{' '}
                  </span>
                  {activePillar.etymology}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">
                    Structural Anatomy:{' '}
                  </span>
                  {activePillar.anatomy}
                </div>
                <div>
                  <span className="font-semibold text-slate-900">
                    History:{' '}
                  </span>
                  {activePillar.history}
                </div>
              </div>

              {/* Files Loaded Under This Pillar */}
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  Loaded Offline Files ({activePillarBooks.length})
                </div>
                {activePillarBooks.length === 0 ? (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {activePillar.offlineAcquisitionHint}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activePillarBooks.map((b) => (
                      <div
                        key={b.id}
                        className="p-2.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {b.title}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {b.chunkCount.toLocaleString()} passages ·{' '}
                            {formatBytes(b.fileSizeBytes)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onListenBook && (
                            <button
                              type="button"
                              onClick={() => onListenBook(b.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer"
                            >
                              <Headphones className="w-3 h-3" aria-hidden="true" />
                              Listen
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDelete(b.id)}
                            aria-label={`Remove ${b.title}`}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {onQueryPillarInWorkbench && (
                  <button
                    type="button"
                    onClick={() =>
                      onQueryPillarInWorkbench(
                        `Explain ${activePillar.name} and how it differs from similar reference works`
                      )
                    }
                    className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    Ask Offline Sounding Board About {activePillar.name}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
