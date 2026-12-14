import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Download,
  Eraser,
  Eye,
  FileDown,
  Heading2,
  Highlighter,
  ImagePlus,
  Italic,
  List,
  Loader2,
  Mic,
  MicOff,
  Pencil,
  PenTool,
  Pin,
  Plus,
  RotateCcw,
  ScanText,
  Search,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  CaptureResolution,
  NoteItem,
  PaperStyle,
  SketchItem,
} from '../types/pda';
import {triggerFileDownload} from '../lib/db';
import {
  isSpeechRecognitionSupported,
  startVoiceListening,
  type VoiceListenerHandle,
} from '../lib/voiceEngine';
import {buildWordDocx, runOfflineOCR, triggerBlobDownload} from '../lib/docScanner';
import {getEffectiveCanvasDpr} from '../lib/performanceEngine';

interface NotesModuleProps {
  notes: NoteItem[];
  sketches: SketchItem[];
  captureResolution?: CaptureResolution;
  initialSelectedId?: string;
  onSaveNote: (note: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onSaveSketch: (sketch: SketchItem) => void;
  onOpenScanner?: () => void;
}

const FOLDERS = ['All', 'Personal', 'Work', 'Journal', 'Reference'];

const NOTE_INK_COLORS = [
  {name: 'Ink Black', hex: '#0F172A'},
  {name: 'Cobalt', hex: '#1D4ED8'},
  {name: 'Crimson', hex: '#DC2626'},
  {name: 'Forest', hex: '#15803D'},
  {name: 'Amber', hex: '#D97706'},
];

function applyDictationFormatting(raw: string): string {
  return raw
    .replace(/\bnew paragraph\b/gi, '\n\n')
    .replace(/\bnew line\b/gi, '\n')
    .replace(/\s+\bperiod\b/gi, '.')
    .replace(/\s+\bcomma\b/gi, ',')
    .replace(/\s+\bquestion mark\b/gi, '?')
    .replace(/\s+\bexclamation mark\b/gi, '!')
    .trim();
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*')) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-blue-700 dark:text-blue-300"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

const SafeMarkdownView: React.FC<{content: string; sketches: SketchItem[]}> = ({
  content,
  sketches,
}) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      {lines.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-2" />;

        // Embedded stylus ink sketch reference: ![Label](sketch:sk-id)
        const sketchMatch = line.trim().match(/^!\[([^\]]*)\]\(sketch:([a-zA-Z0-9_-]+)\)$/);
        if (sketchMatch) {
          const [, alt, sketchId] = sketchMatch;
          const found = sketches.find((s) => s.id === sketchId);
          if (found?.dataUrl) {
            return (
              <figure
                key={idx}
                className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-2"
              >
                <img
                  src={found.dataUrl}
                  alt={alt || found.title}
                  className="max-h-[380px] w-full object-contain rounded-lg"
                />
                <figcaption className="mt-1.5 px-1 text-[11px] text-slate-500">
                  {alt || found.title}
                </figcaption>
              </figure>
            );
          }
          return (
            <div
              key={idx}
              className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 px-3 py-2 text-xs text-slate-500"
            >
              Handwritten ink page ({alt || sketchId})
            </div>
          );
        }

        if (line.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-display text-base font-semibold text-slate-900 dark:text-white pt-2">
              {renderInlineMarkdown(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={idx} className="font-display text-lg font-semibold text-slate-900 dark:text-white pt-2">
              {renderInlineMarkdown(line.slice(3))}
            </h3>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={idx} className="font-display text-xl font-bold text-slate-900 dark:text-white pt-1">
              {renderInlineMarkdown(line.slice(2))}
            </h2>
          );
        }
        if (line.startsWith('> ')) {
          return (
            <blockquote
              key={idx}
              className="rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 px-4 py-2.5 italic text-slate-600 dark:text-slate-300"
            >
              {renderInlineMarkdown(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith('- [x] ') || line.startsWith('- [X] ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1 inline-block h-3.5 w-3.5 rounded border border-emerald-600 bg-emerald-600 text-center text-[10px] leading-3 text-white">
                ✓
              </span>
              <span className="line-through text-slate-400">
                {renderInlineMarkdown(line.slice(6))}
              </span>
            </div>
          );
        }
        if (line.startsWith('- [ ] ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1 inline-block h-3.5 w-3.5 rounded border border-slate-400 dark:border-slate-600" />
              <span>{renderInlineMarkdown(line.slice(6))}</span>
            </div>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-slate-400">•</span>
              <span>{renderInlineMarkdown(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
};

export const NotesModule: React.FC<NotesModuleProps> = ({
  notes,
  sketches,
  captureResolution = '1080p',
  initialSelectedId,
  onSaveNote,
  onDeleteNote,
  onSaveSketch,
  onOpenScanner,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? notes[0]?.id ?? null,
  );
  const [folderFilter, setFolderFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState<'edit' | 'stylus' | 'preview'>('edit');

  // Voice Dictation inside Notes
  const [isDictating, setIsDictating] = useState(false);
  const [interimDictation, setInterimDictation] = useState('');
  const [dictationError, setDictationError] = useState<string | null>(null);
  const dictationHandleRef = useRef<VoiceListenerHandle | null>(null);
  const dictatingActiveRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Inline Stylus Pad inside Notes (high-refresh coalesced pointer tracking)
  const inkCanvasRef = useRef<HTMLCanvasElement>(null);
  const [inkTool, setInkTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [inkColor, setInkColor] = useState('#0F172A');
  const [inkWidth, setInkWidth] = useState(3);
  const [inkPaper, setInkPaper] = useState<PaperStyle>('lined');
  const [inkOcrBusy, setInkOcrBusy] = useState(false);
  const [inkStatus, setInkStatus] = useState<string | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{x: number; y: number} | null>(null);
  const inkHistoryRef = useRef<string[]>([]);
  const [canUndoInk, setCanUndoInk] = useState(false);

  useEffect(() => {
    if (initialSelectedId && notes.some((n) => n.id === initialSelectedId)) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, notes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (folderFilter !== 'All' && n.folder !== folderFilter) return false;
        if (
          q &&
          !`${n.title} ${n.content} ${n.folder} ${n.tags.join(' ')}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, folderFilter, search]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? filteredNotes[0] ?? null,
    [notes, selectedId, filteredNotes],
  );

  const activeNoteRef = useRef<NoteItem | null>(activeNote);
  useEffect(() => {
    activeNoteRef.current = activeNote;
  }, [activeNote]);

  const updateActive = useCallback(
    (patch: Partial<NoteItem>) => {
      const target = activeNoteRef.current;
      if (!target) return;
      onSaveNote({
        ...target,
        ...patch,
        updatedAt: Date.now(),
      });
    },
    [onSaveNote],
  );

  // Stop voice dictation safely
  const stopDictation = useCallback(() => {
    dictatingActiveRef.current = false;
    setIsDictating(false);
    setInterimDictation('');
    if (dictationHandleRef.current) {
      dictationHandleRef.current.stop();
      dictationHandleRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopDictation();
    };
  }, [stopDictation]);

  const appendTextToActiveNote = useCallback(
    (incomingText: string) => {
      const target = activeNoteRef.current;
      if (!target || !incomingText.trim()) return;
      const formatted = applyDictationFormatting(incomingText);
      if (!formatted) return;

      const ta = textareaRef.current;
      if (ta && mode === 'edit') {
        const start = ta.selectionStart ?? target.content.length;
        const end = ta.selectionEnd ?? target.content.length;
        const before = target.content.slice(0, start);
        const after = target.content.slice(end);
        const spacer = before && !before.endsWith(' ') && !before.endsWith('\n') && !/^[.,!?]/.test(formatted) ? ' ' : '';
        const nextContent = `${before}${spacer}${formatted}${after}`;
        updateActive({content: nextContent});
      } else {
        const sep = target.content && !target.content.endsWith('\n') ? ' ' : '';
        updateActive({content: `${target.content}${sep}${formatted}`});
      }
    },
    [mode, updateActive],
  );

  const startDictationLoop = useCallback(() => {
    if (!dictatingActiveRef.current) return;
    const handle = startVoiceListening({
      continuous: true,
      onStart: () => {
        setIsDictating(true);
        setDictationError(null);
      },
      onInterim: (txt) => {
        setInterimDictation(txt);
      },
      onFinal: (finalTxt) => {
        setInterimDictation('');
        appendTextToActiveNote(finalTxt);
      },
      onEnd: () => {
        dictationHandleRef.current = null;
        if (dictatingActiveRef.current) {
          window.setTimeout(() => {
            if (dictatingActiveRef.current) startDictationLoop();
          }, 250);
        } else {
          setIsDictating(false);
          setInterimDictation('');
        }
      },
      onError: (msg) => {
        setDictationError(msg);
        dictatingActiveRef.current = false;
        setIsDictating(false);
        setInterimDictation('');
        dictationHandleRef.current = null;
      },
    });
    if (handle) {
      dictationHandleRef.current = handle;
    }
  }, [appendTextToActiveNote]);

  const toggleDictation = () => {
    if (!isSpeechRecognitionSupported()) {
      setDictationError('Voice dictation is not supported in this browser.');
      return;
    }
    if (isDictating) {
      stopDictation();
      return;
    }
    setDictationError(null);
    setMode('edit');
    dictatingActiveRef.current = true;
    setIsDictating(true);
    startDictationLoop();
  };

  // --- Inline Stylus Pad Helpers ---
  const drawNotePaper = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, style: PaperStyle) => {
      ctx.save();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      if (style === 'lined') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let y = 42; y < h; y += 34) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.strokeStyle = '#FECACA';
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(56, h);
        ctx.stroke();
      } else if (style === 'grid') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        for (let x = 28; x < w; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = 28; y < h; y += 28) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      } else if (style === 'dots') {
        ctx.fillStyle = '#CBD5E1';
        for (let x = 24; x < w; x += 24) {
          for (let y = 24; y < h; y += 24) {
            ctx.beginPath();
            ctx.arc(x, y, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    },
    [],
  );

  const initInkCanvas = useCallback(
    (style: PaperStyle) => {
      const canvas = inkCanvasRef.current;
      if (!canvas) return;
      const dpr = getEffectiveCanvasDpr(captureResolution);
      const logicalW = 920;
      const logicalH = 440;
      canvas.width = Math.round(logicalW * dpr);
      canvas.height = Math.round(logicalH * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawNotePaper(ctx, logicalW, logicalH, style);
      inkHistoryRef.current = [canvas.toDataURL('image/png')];
      setCanUndoInk(false);
    },
    [captureResolution, drawNotePaper],
  );

  useEffect(() => {
    if (mode === 'stylus') {
      initInkCanvas(inkPaper);
    }
  }, [mode, inkPaper, initInkCanvas]);

  const toCanvasLogicalPoint = (clientX: number, clientY: number) => {
    const canvas = inkCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const logicalW = 920;
    const logicalH = 440;
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * logicalW,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * logicalH,
    };
  };

  const handleInkPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPtRef.current = toCanvasLogicalPoint(e.clientX, e.clientY);
  };

  const handleInkPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPtRef.current) return;
    const canvas = inkCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Sample all coalesced native hardware pointer events for 90Hz/120Hz/240Hz stylus precision
    const nativeEv = e.nativeEvent as PointerEvent;
    const samples =
      typeof nativeEv.getCoalescedEvents === 'function' && nativeEv.getCoalescedEvents().length > 0
        ? nativeEv.getCoalescedEvents()
        : [nativeEv];

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const sample of samples) {
      const pt = toCanvasLogicalPoint(sample.clientX, sample.clientY);
      const pressure =
        sample.pointerType === 'pen' && sample.pressure > 0
          ? Math.max(0.45, sample.pressure * 1.65)
          : 1;

      if (inkTool === 'eraser') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = inkWidth * 5;
        ctx.globalAlpha = 1;
      } else if (inkTool === 'highlighter') {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = inkWidth * 4.5;
        ctx.globalAlpha = 0.22;
      } else {
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = inkWidth * pressure;
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      lastPtRef.current = pt;
    }

    ctx.restore();
  };

  const handleInkPointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    inkHistoryRef.current = [...inkHistoryRef.current.slice(-18), canvas.toDataURL('image/png')];
    setCanUndoInk(inkHistoryRef.current.length > 1);
  };

  const handleUndoInk = () => {
    if (inkHistoryRef.current.length <= 1) return;
    inkHistoryRef.current.pop();
    const prevUrl = inkHistoryRef.current[inkHistoryRef.current.length - 1];
    const canvas = inkCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !prevUrl) return;
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    };
    img.src = prevUrl;
    setCanUndoInk(inkHistoryRef.current.length > 1);
  };

  const handleConvertHandwritingToText = async () => {
    const canvas = inkCanvasRef.current;
    if (!canvas || !activeNote) return;
    setInkOcrBusy(true);
    setInkStatus('Reading your handwriting offline...');
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const result = await runOfflineOCR(dataUrl, (pct) => {
        setInkStatus(`Reading handwriting offline (${pct}%)...`);
      });
      if (result.text.trim()) {
        const next = activeNote.content
          ? `${activeNote.content}\n\n${result.text.trim()}`
          : result.text.trim();
        updateActive({content: next});
        setInkStatus('Handwriting converted & added to your note!');
        setMode('edit');
      } else {
        setInkStatus('Could not read text yet — try writing a little larger with dark ink.');
      }
    } catch {
      setInkStatus('Offline handwriting recognition failed. Try again.');
    } finally {
      setInkOcrBusy(false);
    }
  };

  const handleEmbedInkInNote = () => {
    const canvas = inkCanvasRef.current;
    if (!canvas || !activeNote) return;
    const now = Date.now();
    const sketchId = `sk-note-${now}`;
    const label = `${activeNote.title || 'Note'} Ink ${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`;
    // Compact JPEG keeps inline note ink fast & syncable across Phone and Web Mode
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    onSaveSketch({
      id: sketchId,
      title: label,
      dataUrl,
      paperStyle: inkPaper,
      createdAt: now,
      updatedAt: now,
    });
    const embedLine = `![${label}](sketch:${sketchId})`;
    const next = activeNote.content ? `${activeNote.content}\n\n${embedLine}` : embedLine;
    updateActive({content: next});
    setInkStatus('Handwritten page embedded into note!');
    setMode('preview');
  };

  const handleCreateNote = () => {
    const now = Date.now();
    const newNote: NoteItem = {
      id: `note-${now}`,
      title: 'Untitled Note',
      content: '',
      folder: folderFilter === 'All' ? 'Personal' : folderFilter,
      tags: [],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    onSaveNote(newNote);
    setSelectedId(newNote.id);
    setMode('edit');
  };

  const insertSnippet = (snippet: string) => {
    if (!activeNote) return;
    const next = activeNote.content ? `${activeNote.content}\n${snippet}` : snippet;
    updateActive({content: next});
    setMode('edit');
  };

  const handleExportMd = () => {
    if (!activeNote) return;
    const safeName = (activeNote.title || 'note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    triggerFileDownload(
      `${safeName || 'note'}.md`,
      `# ${activeNote.title}\n\n${activeNote.content}`,
      'text/markdown;charset=utf-8',
    );
  };

  const handleExportWord = async () => {
    if (!activeNote) return;
    const safeName = (activeNote.title || 'note')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const cleanText = activeNote.content.replace(/!\[([^\]]*)\]\(sketch:[a-zA-Z0-9_-]+\)/g, '[Handwritten Ink: $1]');
    const {blob} = await buildWordDocx(activeNote.title || 'Untitled Note', cleanText);
    triggerBlobDownload(`${safeName || 'note'}.docx`, blob);
  };

  const wordCount = activeNote
    ? activeNote.content.trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Notes Sidebar List */}
      <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col lg:col-span-4 lg:h-[calc(100vh-11rem)]">
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                title="Scan paper notes with camera"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-cyan-600/40 bg-cyan-50 dark:bg-cyan-950/40 px-2.5 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-950 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ScanText className="h-3.5 w-3.5" />
                Scan
              </button>
            )}
            <button
              type="button"
              onClick={handleCreateNote}
              className="inline-flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {FOLDERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  folderFilter === f
                    ? 'bg-slate-900 dark:bg-slate-700 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[240px] lg:max-h-none">
          {filteredNotes.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No notes in this folder.
            </div>
          ) : (
            filteredNotes.map((note) => {
              const selected = activeNote?.id === note.id;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => {
                    stopDictation();
                    setSelectedId(note.id);
                  }}
                  className={`block w-full p-3.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {note.title || 'Untitled Note'}
                    </span>
                    {note.pinned && (
                      <Pin className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {note.content.replace(/[#*>`-]/g, '').trim() || 'Empty note'}
                  </p>
                  <div className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                    {note.folder} · {new Date(note.updatedAt).toLocaleDateString()}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Note Editor: Type + Speak + Stylus + Preview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col lg:col-span-8 lg:h-[calc(100vh-11rem)]">
        {!activeNote ? (
          <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select a note or create a new one.
            </p>
            <button
              type="button"
              onClick={handleCreateNote}
              className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              Create First Note
            </button>
          </div>
        ) : (
          <>
            {/* Top Mode & Formatting Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMode('edit')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'edit'
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Type
                </button>

                {/* Speak / Voice Dictation Toggle */}
                <button
                  type="button"
                  onClick={toggleDictation}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                    isDictating
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300'
                  }`}
                >
                  {isDictating ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      Stop Speaking
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      Speak
                    </>
                  )}
                </button>

                {/* Inline Stylus Handwriting Mode */}
                <button
                  type="button"
                  onClick={() => {
                    stopDictation();
                    setInkStatus(null);
                    setMode('stylus');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'stylus'
                      ? 'bg-rose-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  Stylus
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopDictation();
                    setMode('preview');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    mode === 'preview'
                      ? 'bg-slate-900 dark:bg-slate-700 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </button>

                {mode === 'edit' && (
                  <>
                    <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:inline-block" />
                    <button
                      type="button"
                      onClick={() => insertSnippet('## Heading')}
                      title="Heading"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Heading2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('**bold text**')}
                      title="Bold"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Bold className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('*italic text*')}
                      title="Italic"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Italic className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('- List item')}
                      title="Bullet list"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('- [ ] Checklist item')}
                      title="Checklist"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <CheckSquare className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => insertSnippet('`code`')}
                      title="Code"
                      className="hidden sm:flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Code className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={activeNote.folder}
                  onChange={(e) => updateActive({folder: e.target.value})}
                  aria-label="Note folder"
                  className="h-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  {FOLDERS.filter((f) => f !== 'All').map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => updateActive({pinned: !activeNote.pinned})}
                  aria-label={activeNote.pinned ? 'Unpin note' : 'Pin note'}
                  className={`flex h-8 w-8 items-center justify-center rounded-md cursor-pointer ${
                    activeNote.pinned
                      ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportWord()}
                  title="Download Word (.docx)"
                  aria-label="Download Word (.docx)"
                  className="flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">.docx</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportMd}
                  title="Download Markdown"
                  aria-label="Download Markdown"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopDictation();
                    onDeleteNote(activeNote.id);
                    setSelectedId(null);
                  }}
                  aria-label="Delete note"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Live Voice Dictation Banner */}
            {(isDictating || dictationError) && (
              <div
                className={`border-b px-4 py-2 text-xs flex items-center justify-between gap-2 ${
                  dictationError
                    ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200'
                    : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Mic className={`h-3.5 w-3.5 shrink-0 ${isDictating ? 'animate-pulse' : ''}`} />
                  <span className="truncate">
                    {dictationError ||
                      (interimDictation
                        ? `Hearing: "${interimDictation}"`
                        : 'Listening — speak naturally (say "new line", "period", or "comma")...')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    stopDictation();
                    setDictationError(null);
                  }}
                  className="shrink-0 font-semibold hover:underline cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}

            {/* Title & Active Editor Surface */}
            <div className="flex flex-1 flex-col overflow-hidden p-4 lg:p-6">
              <input
                type="text"
                value={activeNote.title}
                onChange={(e) => updateActive({title: e.target.value})}
                placeholder="Note title"
                className="w-full bg-transparent font-display text-xl font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <div className="mt-1.5 mb-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{wordCount} words</span>
                <span aria-hidden="true">·</span>
                <span>
                  Updated{' '}
                  {new Date(activeNote.updatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
                <span aria-hidden="true">·</span>
                <input
                  type="text"
                  value={activeNote.tags.join(', ')}
                  onChange={(e) =>
                    updateActive({
                      tags: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Add tags separated by commas"
                  className="flex-1 bg-transparent text-xs text-slate-600 dark:text-slate-300 placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {mode === 'edit' && (
                <textarea
                  ref={textareaRef}
                  value={activeNote.content}
                  onChange={(e) => updateActive({content: e.target.value})}
                  placeholder="Type here, tap Speak to dictate with your voice, or switch to Stylus to write by hand..."
                  className="flex-1 min-h-[260px] w-full resize-none bg-transparent font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none"
                />
              )}

              {mode === 'stylus' && (
                <div className="flex flex-1 flex-col gap-3 min-h-[300px]">
                  {/* Inline Stylus Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 p-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setInkTool('pen')}
                        className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                          inkTool === 'pen'
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        Pen
                      </button>
                      <button
                        type="button"
                        onClick={() => setInkTool('highlighter')}
                        className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                          inkTool === 'highlighter'
                            ? 'bg-amber-500 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Highlighter className="h-3.5 w-3.5" />
                        Highlight
                      </button>
                      <button
                        type="button"
                        onClick={() => setInkTool('eraser')}
                        className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium cursor-pointer ${
                          inkTool === 'eraser'
                            ? 'bg-rose-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        Erase
                      </button>

                      <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />

                      <div className="flex items-center gap-1">
                        {NOTE_INK_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.name}
                            onClick={() => {
                              setInkColor(c.hex);
                              if (inkTool === 'eraser') setInkTool('pen');
                            }}
                            style={{backgroundColor: c.hex}}
                            className={`h-5 w-5 rounded-full cursor-pointer transition-transform ${
                              inkColor === c.hex
                                ? 'scale-110 ring-2 ring-offset-1 ring-blue-500'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>

                      <input
                        type="range"
                        min={1.5}
                        max={8}
                        step={0.5}
                        value={inkWidth}
                        onChange={(e) => setInkWidth(Number(e.target.value))}
                        aria-label="Pen thickness"
                        className="w-16 accent-blue-600"
                      />

                      <select
                        value={inkPaper}
                        onChange={(e) => setInkPaper(e.target.value as PaperStyle)}
                        aria-label="Paper style"
                        className="h-7 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 text-[11px] text-slate-700 dark:text-slate-200"
                      >
                        <option value="lined">Ruled</option>
                        <option value="dots">Dots</option>
                        <option value="grid">Grid</option>
                        <option value="blank">Blank</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!canUndoInk}
                        onClick={handleUndoInk}
                        title="Undo stroke"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => initInkCanvas(inkPaper)}
                        title="Clear pad"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* High-Refresh Stylus Surface */}
                  <div className="relative flex-1 min-h-[220px] overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white shadow-inner">
                    <canvas
                      ref={inkCanvasRef}
                      onPointerDown={handleInkPointerDown}
                      onPointerMove={handleInkPointerMove}
                      onPointerUp={handleInkPointerUp}
                      onPointerCancel={handleInkPointerUp}
                      className="h-full w-full touch-none cursor-crosshair block"
                    />
                  </div>

                  {/* Convert Handwriting to Text OR Embed Ink Drawing */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {inkStatus || 'Write naturally with stylus, finger, or mouse.'}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={inkOcrBusy}
                        onClick={() => void handleConvertHandwritingToText()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                      >
                        {inkOcrBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Handwriting → Text
                      </button>
                      <button
                        type="button"
                        onClick={handleEmbedInkInNote}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-rose-500" />
                        Embed Ink in Note
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {mode === 'preview' && (
                <div className="flex-1 min-h-[260px] overflow-y-auto pr-2">
                  <SafeMarkdownView content={activeNote.content} sketches={sketches} />
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
