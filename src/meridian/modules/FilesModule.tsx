import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  ChevronRight,
  Download,
  File as FileIcon,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Film,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Music,
  Presentation,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {FileFolder, StoredFileItem} from '../types/pda';
import {formatBytes} from '../lib/db';
import {detectFileKind, extractIndexableTextFromUpload} from '../lib/universalReader';
import {UniversalFileViewer} from '../components/UniversalFileViewer';

interface FilesModuleProps {
  folders: FileFolder[];
  files: StoredFileItem[];
  initialFolderId?: string | null;
  initialFileId?: string;
  onSaveFolder: (folder: FileFolder) => void;
  onDeleteFolder: (folderId: string) => void;
  onSaveFile: (file: StoredFileItem) => void;
  onDeleteFile: (fileId: string) => void;
  onSaveToNotes?: (title: string, content: string) => void;
}

export const FilesModule: React.FC<FilesModuleProps> = ({
  folders,
  files,
  initialFolderId,
  initialFileId,
  onSaveFolder,
  onDeleteFolder,
  onSaveFile,
  onDeleteFile,
  onSaveToNotes,
}) => {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(initialFolderId ?? null);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(initialFileId ?? null);
  const [viewerFile, setViewerFile] = useState<StoredFileItem | null>(null);
  const [search, setSearch] = useState('');
  const [importing, setImporting] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocName, setNewDocName] = useState('');
  const [newDocBody, setNewDocBody] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialFolderId !== undefined) {
      setCurrentFolderId(initialFolderId);
    }
  }, [initialFolderId]);

  useEffect(() => {
    if (initialFileId) {
      const target = files.find((f) => f.id === initialFileId);
      if (target) {
        setCurrentFolderId(target.folderId);
        setSelectedFileId(target.id);
      }
    }
  }, [initialFileId, files]);

  const folderMap = useMemo(() => {
    const map = new Map<string, FileFolder>();
    folders.forEach((f) => map.set(f.id, f));
    return map;
  }, [folders]);

  const breadcrumbs = useMemo(() => {
    const trail: FileFolder[] = [];
    let cursor = currentFolderId;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const fld = folderMap.get(cursor);
      if (!fld) break;
      trail.unshift(fld);
      cursor = fld.parentId;
    }
    return trail;
  }, [currentFolderId, folderMap]);

  const visibleFolders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return folders
      .filter((f) => {
        if (q) return f.name.toLowerCase().includes(q);
        return f.parentId === currentFolderId;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [folders, currentFolderId, search]);

  const visibleFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => {
        if (q) {
          return `${f.name} ${f.textPreview} ${f.notes} ${f.mimeType}`
            .toLowerCase()
            .includes(q);
        }
        return f.folderId === currentFolderId;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [files, currentFolderId, search]);

  const selectedFile = useMemo(
    () => files.find((f) => f.id === selectedFileId) ?? null,
    [files, selectedFileId],
  );

  const countItemsInFolder = (folderId: string) => {
    const subFolders = folders.filter((f) => f.parentId === folderId).length;
    const childFiles = files.filter((f) => f.folderId === folderId).length;
    return subFolders + childFiles;
  };

  const renderFileIcon = (file: StoredFileItem) => {
    const kind = detectFileKind(file.name, file.mimeType);
    switch (kind) {
      case 'epub':
        return <BookOpen className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'spreadsheet':
        return <FileSpreadsheet className="h-4 w-4 text-green-600 dark:text-green-400" />;
      case 'pptx':
        return <Presentation className="h-4 w-4 text-orange-600 dark:text-orange-400" />;
      case 'pdf':
        return <FileText className="h-4 w-4 text-red-600 dark:text-red-400" />;
      case 'docx':
      case 'odt':
      case 'rtf':
        return <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
      case 'image':
        return <ImageIcon className="h-4 w-4 text-sky-600 dark:text-sky-400" />;
      case 'audio':
        return <Music className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'video':
        return <Film className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />;
      default:
        return <FileIcon className="h-4 w-4 text-slate-600 dark:text-slate-300" />;
    }
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    onSaveFolder({
      id: `fld-${Date.now()}`,
      name: trimmed,
      parentId: currentFolderId,
      createdAt: Date.now(),
    });
    setNewFolderName('');
    setNewFolderOpen(false);
  };

  const handleCreateTextFile = (e: React.FormEvent) => {
    e.preventDefault();
    let name = newDocName.trim();
    if (!name) return;
    if (!name.includes('.')) name = `${name}.txt`;
    const now = Date.now();
    const dataUrl = `data:text/plain;charset=utf-8,${encodeURIComponent(newDocBody)}`;
    const item: StoredFileItem = {
      id: `fil-${now}`,
      name,
      folderId: currentFolderId,
      mimeType: name.endsWith('.md') ? 'text/markdown' : 'text/plain',
      sizeBytes: new Blob([newDocBody]).size,
      dataUrl,
      textPreview: newDocBody,
      notes: '',
      createdAt: now,
      updatedAt: now,
    };
    onSaveFile(item);
    setSelectedFileId(item.id);
    setNewDocName('');
    setNewDocBody('');
    setNewDocOpen(false);
  };

  const ingestFileList = async (list: FileList | File[]) => {
    const arr = Array.from(list);
    if (arr.length === 0) return;
    setImporting(true);

    try {
      for (let i = 0; i < arr.length; i++) {
        const file = arr[i];
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });

        // Automatically extract full searchable text from PDF, Word, EPUB, Excel, PPTX, ODT, RTF, TXT
        const indexedText = await extractIndexableTextFromUpload(
          file.name,
          file.type || 'application/octet-stream',
          dataUrl,
        );

        const now = Date.now() + i;
        const item: StoredFileItem = {
          id: `fil-${now}`,
          name: file.name,
          folderId: currentFolderId,
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          dataUrl,
          textPreview: indexedText,
          notes: '',
          createdAt: now,
          updatedAt: now,
        };
        onSaveFile(item);
        if (i === 0) {
          setSelectedFileId(item.id);
          setViewerFile(item);
        }
      }
    } finally {
      setImporting(false);
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      await ingestFileList(e.target.files);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await ingestFileList(e.dataTransfer.files);
    }
  };

  const handleDownloadFile = (file: StoredFileItem) => {
    const a = document.createElement('a');
    a.href = file.dataUrl;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleUpdateTextContent = (file: StoredFileItem, nextText: string) => {
    const updated: StoredFileItem = {
      ...file,
      textPreview: nextText,
      sizeBytes: new Blob([nextText]).size,
      dataUrl: `data:${file.mimeType || 'text/plain'};charset=utf-8,${encodeURIComponent(nextText)}`,
      updatedAt: Date.now(),
    };
    onSaveFile(updated);
    if (viewerFile?.id === file.id) {
      setViewerFile(updated);
    }
  };

  return (
    <div
      className="space-y-5"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
    >
      {/* Supported Formats & Drag-Drop Import Strip */}
      <div
        className={`rounded-lg border p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]'
        }`}
      >
        <div>
          <div className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Universal Offline File Reader &amp; Cabinet
          </div>
          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            PDF · EPUB · Word (.docx) · Excel (.xlsx/.xls/.csv) · PowerPoint (.pptx) · ODT · RTF · HTML · Text · Images · Audio · Video · Binary
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setNewFolderOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-blue-500 cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="h-4 w-4" />
            New Folder
          </button>
          <button
            type="button"
            onClick={() => setNewDocOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-blue-500 cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="h-4 w-4" />
            New Doc
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-11 items-center gap-1.5 rounded-md bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            {importing ? 'Indexing Offline...' : 'Open / Import Any File'}
          </button>
        </div>
      </div>

      {/* Search & Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Folder path" className="flex flex-wrap items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setCurrentFolderId(null);
              setSearch('');
            }}
            className={`rounded-md px-2.5 py-1.5 font-medium cursor-pointer ${
              currentFolderId === null
                ? 'text-white bg-blue-600'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Files
          </button>
          {breadcrumbs.map((b) => (
            <React.Fragment key={b.id}>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => {
                  setCurrentFolderId(b.id);
                  setSearch('');
                }}
                className={`rounded-md px-2.5 py-1.5 font-medium cursor-pointer ${
                  b.id === currentFolderId
                    ? 'text-white bg-blue-600'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {b.name}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filenames & inside docs..."
            className="h-10 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Main Split: Explorer + Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] lg:col-span-7 divide-y divide-slate-100 dark:divide-slate-800/80">
          {visibleFolders.map((folder) => (
            <div
              key={folder.id}
              className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
            >
              <button
                type="button"
                onClick={() => {
                  setCurrentFolderId(folder.id);
                  setSearch('');
                }}
                className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-blue-600 text-white">
                  <Folder className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {folder.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Folder · {countItemsInFolder(folder.id)} items
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onDeleteFolder(folder.id)}
                aria-label={`Delete folder ${folder.name}`}
                className="flex h-10 w-10 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}

          {visibleFiles.map((file) => {
            const active = selectedFile?.id === file.id;
            return (
              <div
                key={file.id}
                className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                  active
                    ? 'bg-blue-50/70 dark:bg-blue-950/30'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedFileId(file.id)}
                  onDoubleClick={() => setViewerFile(file)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
                    {renderFileIcon(file)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {file.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {formatBytes(file.sizeBytes)} ·{' '}
                      {new Date(file.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewerFile(file)}
                    className="h-9 rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteFile(file.id);
                      if (selectedFileId === file.id) setSelectedFileId(null);
                    }}
                    aria-label={`Delete ${file.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}

          {visibleFolders.length === 0 && visibleFiles.length === 0 && (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {search
                ? `No files or folders match "${search}".`
                : 'This folder is empty. Tap Open / Import Any File or drop PDFs, EPUBs, Word docs, or Excel sheets here.'}
            </div>
          )}
        </section>

        {/* File Details & Quick Preview */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 lg:col-span-5">
          {!selectedFile ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Tap any file to inspect details, move folders, or launch the full-screen Universal Offline Reader.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                    {selectedFile.name}
                  </h3>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {formatBytes(selectedFile.sizeBytes)} · {detectFileKind(selectedFile.name, selectedFile.mimeType).toUpperCase()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setViewerFile(selectedFile)}
                  className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="h-4 w-4" />
                  Open in Reader
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile(selectedFile)}
                  className="h-11 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Save
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Folder Location
                </label>
                <select
                  value={selectedFile.folderId ?? ''}
                  onChange={(e) =>
                    onSaveFile({
                      ...selectedFile,
                      folderId: e.target.value || null,
                      updatedAt: Date.now(),
                    })
                  }
                  className="h-10 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="">All Files (Root)</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedFile.textPreview && (
                <div>
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Indexed Text Excerpt (Searchable by Steward)
                  </div>
                  <div className="max-h-44 overflow-y-auto rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {selectedFile.textPreview.slice(0, 900)}
                    {selectedFile.textPreview.length > 900 ? '…' : ''}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Personal Notes on File
                </label>
                <textarea
                  rows={2}
                  value={selectedFile.notes}
                  onChange={(e) =>
                    onSaveFile({...selectedFile, notes: e.target.value, updatedAt: Date.now()})
                  }
                  placeholder="Add keywords or reminders about this file..."
                  className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none resize-none"
                />
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Full-Screen Universal Offline Document Viewer */}
      {viewerFile && (
        <UniversalFileViewer
          file={viewerFile}
          onClose={() => setViewerFile(null)}
          onUpdateTextFile={
            detectFileKind(viewerFile.name, viewerFile.mimeType) === 'text'
              ? handleUpdateTextContent
              : undefined
          }
          onSaveToNotes={onSaveToNotes}
        />
      )}

      {/* Create Folder Modal */}
      {newFolderOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setNewFolderOpen(false)}
        >
          <form
            onSubmit={handleCreateFolder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                New Folder
              </h3>
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name (e.g., Books or Tax 2026)"
              className="h-10 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewFolderOpen(false)}
                className="rounded-md border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Document Modal */}
      {newDocOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onClick={() => setNewDocOpen(false)}
        >
          <form
            onSubmit={handleCreateTextFile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                New Local Document
              </h3>
              <button
                type="button"
                onClick={() => setNewDocOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={newDocName}
              onChange={(e) => setNewDocName(e.target.value)}
              placeholder="Filename (e.g., study-notes.md)"
              className="h-10 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <textarea
              rows={6}
              value={newDocBody}
              onChange={(e) => setNewDocBody(e.target.value)}
              placeholder="Write document contents..."
              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewDocOpen(false)}
                className="rounded-md border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                Save Document
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
