import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  Plus,
  Presentation,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import {
  deleteVaultFile,
  inspectUnknownFile,
  listVaultFiles,
  saveVaultFile,
  type FileInspectionReport,
  type VaultFile,
} from '../lib/files-vault';
import {
  buildPptxBytes,
  buildXlsxBytes,
  parsePresentationFile,
  parseSpreadsheetFile,
  serializeDelimited,
  type SheetData,
  type SlideItem,
} from '../lib/office-suite';
import { exportBinaryFile, exportDownloadFile, isRunningInAndroidApp, bytesToBase64 } from '../lib/pda-db';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { createZipArchive, readZipArchive, type ZipArchiveEntry } from '../lib/zip-suite';
import type { SharePayload } from './ShareSheetModal';

interface UniversalSuiteModalProps {
  initialTab?: 'sheets' | 'slides' | 'zip' | 'vault';
  incomingVaultFile?: VaultFile | null;
  onClose: () => void;
  onSaveToNotes: (title: string, body: string) => void;
  onShare: (payload: SharePayload) => void;
  onImportPdf?: (file: File) => void;
}

export default function UniversalSuiteModal({
  initialTab = 'sheets',
  incomingVaultFile,
  onClose,
  onSaveToNotes,
  onShare,
  onImportPdf,
}: UniversalSuiteModalProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [tab, setTab] = useState<'sheets' | 'slides' | 'zip' | 'vault'>(initialTab);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Sheets state
  const [sheetFileName, setSheetFileName] = useState('Study-Sheet.xlsx');
  const [sheets, setSheets] = useState<SheetData[]>([
    {
      name: 'Sheet1',
      rows: [
        ['Topic', 'Hours', 'Status'],
        ['Calculus Review', '1.5', 'In Progress'],
        ['A Living Faith Notes', '2.0', 'Complete'],
      ],
    },
  ]);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [sheetSearch, setSheetSearch] = useState('');

  // Slides state
  const [deckName, setDeckName] = useState('Study-Deck.pptx');
  const [slides, setSlides] = useState<SlideItem[]>([
    {
      id: 's1',
      title: 'A Living Faith — Core Synthesis',
      bullets: ['Orthopraxy: 1% better every day', 'Jesus as the Living Translation', 'Entry #63: Art of Peace + Art of War filtered by Love'],
      notes: 'Opening slide for discussion.',
    },
  ]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  // ZIP state
  const [zipName, setZipName] = useState('archive.zip');
  const [zipEntries, setZipEntries] = useState<ZipArchiveEntry[]>([]);
  const [selectedVaultIds, setSelectedVaultIds] = useState<Set<string>>(new Set());

  // Vault & Inspector state
  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>([]);
  const [inspection, setInspection] = useState<FileInspectionReport | null>(null);
  const [inspectedVault, setInspectedVault] = useState<VaultFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<'image' | 'audio' | 'video' | 'none'>('none');

  const fileInputRef = useRef<HTMLInputElement>(null);

  function getBrowserPlayableKind(name: string, mime: string): 'image' | 'audio' | 'video' | 'none' {
    const lower = name.toLowerCase();
    // Never fake playback for legacy or unsupported codecs
    if (/\.(heic|heif|psd|wmv|avi|asf|mkv|flv|raw|tiff?)$/.test(lower)) {
      return 'none';
    }
    if (/\.(png|jpe?g|webp|gif|svg|bmp|avif)$/.test(lower) || /^image\/(png|jpeg|webp|gif|svg\+xml|bmp|avif)$/i.test(mime)) {
      return 'image';
    }
    if (/\.(mp3|wav|ogg|m4a|aac|flac)$/.test(lower) || /^audio\//i.test(mime)) {
      return 'audio';
    }
    if (/\.(mp4|webm|mov|ogv)$/.test(lower) || /^video\/(mp4|webm|ogg)$/i.test(mime)) {
      return 'video';
    }
    return 'none';
  }

  useEffect(() => {
    if (!inspectedVault || tab !== 'vault') {
      setPreviewUrl(null);
      setPreviewKind('none');
      return;
    }
    const kind = getBrowserPlayableKind(inspectedVault.name, inspectedVault.mimeType);
    if (kind === 'none') {
      setPreviewUrl(null);
      setPreviewKind('none');
      return;
    }
    const fallbackMime =
      kind === 'image' ? 'image/png' : kind === 'audio' ? 'audio/mpeg' : 'video/mp4';
    const copy = new Uint8Array(inspectedVault.data.byteLength);
    copy.set(inspectedVault.data);
    const blob = new Blob([copy.buffer], {
      type:
        inspectedVault.mimeType && inspectedVault.mimeType !== 'application/octet-stream'
          ? inspectedVault.mimeType
          : fallbackMime,
    });
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    setPreviewKind(kind);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [inspectedVault, tab]);

  async function refreshVault() {
    try {
      setVaultFiles(await listVaultFiles());
    } catch {}
  }

  useEffect(() => {
    void refreshVault();
  }, []);

  useEffect(() => {
    if (incomingVaultFile) {
      void openVaultItem(incomingVaultFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingVaultFile?.id]);

  async function openVaultItem(vf: VaultFile) {
    setError('');
    setNotice('');
    const lower = vf.name.toLowerCase();
    try {
      if (/\.(xlsx|xls|csv|tsv|ods)$/.test(lower)) {
        const parsed = await parseSpreadsheetFile(vf.name, vf.data);
        setSheets(parsed);
        setSheetFileName(vf.name);
        setActiveSheetIdx(0);
        setTab('sheets');
        setNotice(`Opened spreadsheet "${vf.name}" (${parsed.length} sheet${parsed.length === 1 ? '' : 's'}).`);
        return;
      }
      if (/\.(pptx|odp)$/.test(lower)) {
        const parsed = await parsePresentationFile(vf.name, vf.data);
        setSlides(parsed);
        setDeckName(vf.name);
        setActiveSlideIdx(0);
        setTab('slides');
        setNotice(`Opened presentation "${vf.name}" (${parsed.length} slide${parsed.length === 1 ? '' : 's'}).`);
        return;
      }
      if (lower.endsWith('.zip')) {
        const entries = await readZipArchive(vf.data);
        setZipEntries(entries);
        setZipName(vf.name);
        setTab('zip');
        setNotice(`Opened ZIP "${vf.name}" (${entries.length} entries).`);
        return;
      }
      const rep = await inspectUnknownFile(vf.name, vf.mimeType, vf.data);
      setInspection(rep);
      setInspectedVault(vf);
      setTab('vault');
    } catch (e) {
      setError((e as Error).message || `Could not parse "${vf.name}". Opening in Universal Inspector.`);
      const rep = await inspectUnknownFile(vf.name, vf.mimeType, vf.data);
      setInspection(rep);
      setInspectedVault(vf);
      setTab('vault');
    }
  }

  async function handleUniversalUpload(files: FileList | null) {
    if (!files?.length) return;
    setError('');
    setNotice('');
    let lastSaved: VaultFile | null = null;
    for (const f of Array.from(files)) {
      if (f.name.toLowerCase().endsWith('.pdf') && onImportPdf) {
        onImportPdf(f);
      }
      const bytes = new Uint8Array(await f.arrayBuffer());
      lastSaved = await saveVaultFile({
        name: f.name,
        mimeType: f.type || 'application/octet-stream',
        data: bytes,
        source: 'upload',
      });
    }
    await refreshVault();
    if (lastSaved) {
      await openVaultItem(lastSaved);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const activeSheet = sheets[activeSheetIdx] || sheets[0];
  const filteredSheetRows = activeSheet
    ? activeSheet.rows
        .map((r, idx) => ({ r, idx }))
        .filter(({ r, idx }) => idx === 0 || !sheetSearch.trim() || r.some(c => c.toLowerCase().includes(sheetSearch.toLowerCase())))
    : [];

  function updateCell(rIdx: number, cIdx: number, val: string) {
    setSheets(prev =>
      prev.map((s, sIdx) =>
        sIdx !== activeSheetIdx
          ? s
          : { ...s, rows: s.rows.map((row, ri) => (ri !== rIdx ? row : row.map((c, ci) => (ci !== cIdx ? c : val)))) }
      )
    );
  }

  function addSheetRow() {
    setSheets(prev =>
      prev.map((s, sIdx) => {
        if (sIdx !== activeSheetIdx) return s;
        const cols = s.rows[0]?.length || 3;
        return { ...s, rows: [...s.rows, new Array<string>(cols).fill('')] };
      })
    );
  }

  function addSheetCol() {
    setSheets(prev =>
      prev.map((s, sIdx) => {
        if (sIdx !== activeSheetIdx) return s;
        return { ...s, rows: s.rows.map((r, ri) => [...r, ri === 0 ? `Col ${r.length + 1}` : '']) };
      })
    );
  }

  async function exportSheet(fmt: 'xlsx' | 'csv' | 'tsv', shareInstead = false) {
    try {
      const base = sheetFileName.replace(/\.[^.]+$/, '') || 'Pocket-Sheet';
      if (fmt === 'xlsx') {
        const bytes = await buildXlsxBytes(sheets);
        if (shareInstead) {
          onShare({
            title: `${base}.xlsx`,
            filename: `${base}.xlsx`,
            mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            bytes,
          });
        } else {
          exportBinaryFile(`${base}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', bytes);
          setNotice(`Exported ${base}.xlsx`);
        }
      } else {
        const sep = fmt === 'tsv' ? '\t' : ',';
        const content = serializeDelimited(activeSheet.rows, sep);
        if (shareInstead) {
          onShare({
            title: `${base}.${fmt}`,
            filename: `${base}.${fmt}`,
            mimeType: fmt === 'csv' ? 'text/csv;charset=utf-8' : 'text/tab-separated-values;charset=utf-8',
            text: content,
          });
        } else {
          exportDownloadFile(`${base}.${fmt}`, 'text/csv;charset=utf-8', content);
          setNotice(`Exported ${base}.${fmt}`);
        }
      }
    } catch (e) {
      setError((e as Error).message || 'Spreadsheet export failed.');
    }
  }

  const activeSlide = slides[activeSlideIdx] || slides[0];

  function updateSlide(patch: Partial<SlideItem>) {
    setSlides(prev => prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, ...patch } : s)));
  }

  async function exportDeckPptx(shareInstead = false) {
    try {
      const base = deckName.replace(/\.[^.]+$/, '') || 'Pocket-Deck';
      const bytes = await buildPptxBytes(slides);
      if (shareInstead) {
        onShare({
          title: `${base}.pptx`,
          filename: `${base}.pptx`,
          mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          bytes,
        });
      } else {
        exportBinaryFile(`${base}.pptx`, 'application/vnd.openxmlformats-officedocument.presentationml.presentation', bytes);
        setNotice(`Exported ${base}.pptx (PowerPoint / Google Slides / Keynote compatible).`);
      }
    } catch (e) {
      setError((e as Error).message || 'Could not export .pptx deck.');
    }
  }

  async function extractZipEntry(entry: ZipArchiveEntry) {
    await saveVaultFile({
      name: entry.name.split('/').pop() || entry.name,
      mimeType: 'application/octet-stream',
      data: entry.bytes,
      source: `extracted:${zipName}`,
    });
    await refreshVault();
    setNotice(`Extracted "${entry.name}" into Pocket PDA File Vault.`);
  }

  async function extractAllZip() {
    let count = 0;
    for (const entry of zipEntries) {
      if (entry.isDir) continue;
      await saveVaultFile({
        name: entry.name.split('/').pop() || entry.name,
        mimeType: 'application/octet-stream',
        data: entry.bytes,
        source: `extracted:${zipName}`,
      });
      count++;
    }
    await refreshVault();
    setNotice(`Extracted ${count} file${count === 1 ? '' : 's'} into Pocket PDA File Vault.`);
  }

  async function createZipFromSelected(shareInstead = false) {
    const chosen = vaultFiles.filter(f => selectedVaultIds.has(f.id));
    if (chosen.length === 0) {
      setError('Select one or more files from your File Vault below to compress into a .zip.');
      return;
    }
    try {
      const zipBytes = await createZipArchive(chosen.map(f => ({ name: f.name, bytes: f.data })));
      const outName = `pocket-bundle-${new Date().toISOString().slice(0, 10)}.zip`;
      await saveVaultFile({ name: outName, mimeType: 'application/zip', data: zipBytes, source: 'created-zip' });
      await refreshVault();
      if (shareInstead) {
        onShare({ title: outName, filename: outName, mimeType: 'application/zip', bytes: zipBytes });
      } else {
        exportBinaryFile(outName, 'application/zip', zipBytes);
        setNotice(`Compressed ${chosen.length} files into ${outName}.`);
      }
    } catch (e) {
      setError((e as Error).message || 'Could not create ZIP archive.');
    }
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('sheetsAndSlides')]}
      title={t('suiteTitle')}
      subtitle={t('suiteSubtitle')}
      onBack={onClose}
      rightActions={
        <>
          <input ref={fileInputRef} type="file" multiple accept="*/*" className="hidden" onChange={e => void handleUniversalUpload(e.target.files)} />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
          >
            <Upload size={13} /> {t('openAnyFile')}
          </button>
        </>
      }
      contentClassName="mx-auto flex w-full max-w-5xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >

        <div className="mb-3 flex flex-wrap gap-1.5">
          {([
            ['sheets', t('sheetsTab'), FileSpreadsheet],
            ['slides', t('slidesTab'), Presentation],
            ['zip', t('zipTab'), Archive],
            ['vault', `${t('vaultTab')} (${vaultFiles.length})`, FileText],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                tab === id ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
              }`}
            >
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-medium text-[#45695a]">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}><X size={13} /></button>
          </div>
        )}
        {error && (
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}><X size={13} /></button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto pr-0.5 text-xs">
          {tab === 'sheets' && activeSheet && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={sheetFileName}
                    onChange={e => setSheetFileName(e.target.value)}
                    className={`w-44 rounded-xl border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  />
                  {sheets.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        idx === activeSheetIdx ? 'bg-[#45695a] text-white' : 'border border-current/20'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = sheets.length + 1;
                      setSheets(prev => [...prev, { name: `Sheet${nextIdx}`, rows: [['Col 1', 'Col 2'], ['', '']] }]);
                      setActiveSheetIdx(sheets.length);
                    }}
                    className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    + Sheet
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={addSheetRow} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">+ Row</button>
                  <button type="button" onClick={addSheetCol} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">+ Col</button>
                  <button type="button" onClick={() => void exportSheet('xlsx')} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">
                    <Download size={11} /> .xlsx
                  </button>
                  <button type="button" onClick={() => void exportSheet('csv')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">.csv</button>
                  <button type="button" onClick={() => void exportSheet('xlsx', true)} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">
                    <Share2 size={11} /> Share
                  </button>
                </div>
              </div>

              <label className="relative block">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                <input
                  type="search"
                  value={sheetSearch}
                  onChange={e => setSheetSearch(e.target.value)}
                  placeholder="Filter rows in sheet…"
                  className={`w-full rounded-full border py-1.5 pl-8 pr-3 text-xs outline-none ${inputCls}`}
                />
              </label>

              <div className="max-h-[46dvh] overflow-auto rounded-2xl border border-current/15">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody>
                    {filteredSheetRows.map(({ r, idx: rIdx }) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'bg-[#45695a]/10 font-bold' : 'border-t border-current/10'}>
                        <td className={`w-8 select-none border-r border-current/10 px-2 py-1 text-center text-[10px] ${subText}`}>{rIdx + 1}</td>
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="min-w-[110px] border-r border-current/10 p-0">
                            <input
                              type="text"
                              value={cell}
                              onChange={e => updateCell(rIdx, cIdx, e.target.value)}
                              className="w-full bg-transparent px-2.5 py-1.5 text-xs outline-none focus:bg-[#45695a]/10"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'slides' && activeSlide && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={deckName}
                    onChange={e => setDeckName(e.target.value)}
                    className={`w-44 rounded-xl border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  />
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        idx === activeSlideIdx ? 'bg-[#45695a] text-white' : 'border border-current/20'
                      }`}
                    >
                      Slide {idx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const next: SlideItem = { id: `s-${Date.now()}`, title: `Slide ${slides.length + 1}`, bullets: ['Key point'], notes: '' };
                      setSlides(prev => [...prev, next]);
                      setActiveSlideIdx(slides.length);
                    }}
                    className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                  >
                    + Slide
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => void exportDeckPptx(false)} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">
                    <Download size={11} /> Export .pptx
                  </button>
                  <button type="button" onClick={() => void exportDeckPptx(true)} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">
                    <Share2 size={11} /> Share
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>Edit Slide {activeSlideIdx + 1}</p>
                  <input
                    type="text"
                    value={activeSlide.title}
                    onChange={e => updateSlide({ title: e.target.value })}
                    placeholder="Slide title…"
                    className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none ${inputCls}`}
                  />
                  <textarea
                    rows={5}
                    value={activeSlide.bullets.join('\n')}
                    onChange={e => updateSlide({ bullets: e.target.value.split('\n') })}
                    placeholder="One bullet point per line…"
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                  <input
                    type="text"
                    value={activeSlide.notes}
                    onChange={e => updateSlide({ notes: e.target.value })}
                    placeholder="Speaker notes (optional)…"
                    className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-[#45695a]/35 bg-[#45695a]/10 p-5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">Slide {activeSlideIdx + 1} Preview</p>
                    <h3 className="mt-2 font-display text-2xl">{activeSlide.title || 'Untitled Slide'}</h3>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                      {activeSlide.bullets.filter(Boolean).map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                  {activeSlide.notes && (
                    <p className={`mt-4 border-t border-current/10 pt-2 text-[11px] italic ${subText}`}>Notes: {activeSlide.notes}</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'zip' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3">
                <div>
                  <p className="font-semibold">Archive: {zipName}</p>
                  <p className={`text-[11px] ${subText}`}>Open any .zip to browse/extract, or select File Vault items below to compress into a new .zip.</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {zipEntries.length > 0 && (
                    <button type="button" onClick={() => void extractAllZip()} className="rounded-full bg-[#45695a] px-3 py-1.5 text-[11px] font-semibold text-white">
                      Extract All to Vault
                    </button>
                  )}
                  <button type="button" onClick={() => void createZipFromSelected(false)} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold">
                    <Plus size={12} /> Zip Selected ({selectedVaultIds.size})
                  </button>
                  <button type="button" onClick={() => void createZipFromSelected(true)} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold">
                    <Share2 size={12} /> Zip &amp; Share
                  </button>
                </div>
              </div>

              {zipEntries.length > 0 && (
                <div className="space-y-1.5 rounded-2xl border border-current/15 p-3">
                  <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>Entries in {zipName}</p>
                  {zipEntries.map((entry, idx) => (
                    <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{entry.name}</p>
                        <p className={`text-[10px] ${subText}`}>{entry.isDir ? 'Folder' : `${entry.uncompressedSize} B`}</p>
                      </div>
                      {!entry.isDir && (
                        <button
                          type="button"
                          onClick={() => void extractZipEntry(entry)}
                          className="shrink-0 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"
                        >
                          Extract
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 rounded-2xl border border-current/15 p-3">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>Select File Vault Items to Compress</p>
                {vaultFiles.length === 0 ? (
                  <p className={`py-4 text-center ${subText}`}>Open or extract files first to add them to your File Vault.</p>
                ) : (
                  vaultFiles.map(vf => {
                    const checked = selectedVaultIds.has(vf.id);
                    return (
                      <label key={vf.id} className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedVaultIds(prev => {
                                const next = new Set(prev);
                                if (next.has(vf.id)) next.delete(vf.id);
                                else next.add(vf.id);
                                return next;
                              })
                            }
                          />
                          <span className="truncate font-semibold">{vf.name}</span>
                        </span>
                        <span className={`text-[10px] ${subText}`}>{vf.size} B</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'vault' && (
            <div className="space-y-3">
              {inspection && inspectedVault && (
                <div className="space-y-2 rounded-2xl border border-[#45695a]/35 bg-[#45695a]/10 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">Universal File Inspector</p>
                      <h3 className="font-display text-lg">{inspection.name}</h3>
                      <p className={`text-[11px] ${subText}`}>
                        {inspection.detectedFormat} · {inspection.mimeType} · {inspection.sizeLabel} · Magic: {inspection.magicHex || '—'} · SHA-256: {inspection.sha256}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSaveToNotes(`File: ${inspection.name}`, inspection.readableText.slice(0, 6000));
                          setNotice(`Saved preview of "${inspection.name}" to Notes.`);
                        }}
                        className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Save to Notes
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onShare({
                            title: inspectedVault.name,
                            filename: inspectedVault.name,
                            mimeType: inspectedVault.mimeType,
                            bytes: inspectedVault.data,
                            text: inspection.readableText.slice(0, 1000),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                      >
                        <Share2 size={11} /> Share
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (isRunningInAndroidApp() && window.AndroidBridge?.openExternalFile) {
                            window.AndroidBridge.openExternalFile(
                              inspectedVault.name,
                              inspectedVault.mimeType,
                              bytesToBase64(inspectedVault.data)
                            );
                          } else {
                            exportBinaryFile(
                              inspectedVault.name,
                              inspectedVault.mimeType || 'application/octet-stream',
                              inspectedVault.data
                            );
                            setNotice(`Downloaded "${inspectedVault.name}" to open in a system player or app.`);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                      >
                        <ExternalLink size={11} /> Open in System Player / App
                      </button>
                    </div>
                  </div>
                  {previewUrl && previewKind === 'image' && (
                    <img
                      src={previewUrl}
                      alt={inspectedVault.name}
                      className="max-h-72 w-full rounded-xl border border-current/15 bg-black/5 object-contain"
                    />
                  )}
                  {previewUrl && previewKind === 'audio' && (
                    <audio src={previewUrl} controls className="w-full rounded-xl" />
                  )}
                  {previewUrl && previewKind === 'video' && (
                    <video
                      src={previewUrl}
                      controls
                      playsInline
                      className="max-h-72 w-full rounded-xl border border-current/15 bg-black"
                    />
                  )}
                  {previewKind === 'none' && (
                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px]">
                      <strong>Lost Format Rescue ({inspection.detectedFormat}):</strong> This browser cannot natively decode this codec or container, so playback is not simulated. Inspect the rescued metadata and printable strings below, or hand it off with <em>Open in System Player / App</em>.
                    </div>
                  )}
                  {inspection.zipContents.length > 0 && (
                    <p className={`text-[11px] ${subText}`}>
                      Container entries: {inspection.zipContents.slice(0, 12).join(', ')}
                      {inspection.zipContents.length > 12 ? ` (+${inspection.zipContents.length - 12} more)` : ''}
                    </p>
                  )}
                  <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl border border-current/15 bg-black/5 p-2.5 font-mono text-[11px]">
                    {inspection.readableText}
                  </pre>
                </div>
              )}

              <div className="space-y-2">
                {vaultFiles.length === 0 ? (
                  <p className={`py-8 text-center ${subText}`}>
                    Tap &ldquo;Open Any File&rdquo; above or send/share any file into Pocket PDA to inspect, edit, zip, or export it.
                  </p>
                ) : (
                  vaultFiles.map(vf => (
                    <div key={vf.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{vf.name}</p>
                        <p className={`text-[10px] ${subText}`}>
                          {vf.category} · {(vf.size / 1024).toFixed(1)} KB · {vf.source}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openVaultItem(vf)}
                          className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onShare({
                              title: vf.name,
                              filename: vf.name,
                              mimeType: vf.mimeType,
                              bytes: vf.data,
                            })
                          }
                          className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Share
                        </button>
                        <button
                          type="button"
                          aria-label="Delete file"
                          onClick={() => void deleteVaultFile(vf.id).then(refreshVault)}
                          className="rounded-full p-1 text-[#b24b3a]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
    </SpatialRoomShell>
  );
}
