import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Square,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Volume2,
  Bookmark,
  Plus,
  Trash2,
  SlidersHorizontal,
  Headphones,
  RotateCcw,
  Check,
  FileDown,
  Cpu,
  FolderArchive,
  ClipboardPaste,
  Eye,
  Undo2,
  Highlighter,
  Music,
  Pause,
} from 'lucide-react';
import {
  BUILT_IN_AUDIOBOOK_DEMO_ID,
  StoredBookMeta,
  StoredPassageChunk,
  getBookChunks,
  importQuickTextToVault,
  listStoredBooks,
} from '../../lib/multimodal/offlineLibrary';
import {
  DEFAULT_PRONUNCIATION_RULES,
  HighlightColor,
  OfflineAudiobookSpeaker,
  PronunciationRule,
  ProsodyStyle,
  ToneOverride,
  buildChapterizedBatchZip,
  buildCleanedScriptExport,
  buildProsodySegments,
  estimateReadingSeconds,
  formatDuration,
  loadAllBookmarks,
  loadAllHighlights,
  loadAllToneOverrides,
  loadAudioTimestamp,
  loadPronunciationRules,
  saveAudioTimestamp,
  savePronunciationRules,
  saveReadingBookmark,
  saveSentenceHighlight,
  saveToneOverride,
} from '../../lib/multimodal/audiobookSpeechEngine';

interface OfflineAudiobookReaderProps {
  vaultBookCount: number;
  selectedBookRequest?: { bookId: string; nonce: number } | null;
  onPronunciationRulesChanged?: () => void;
  onBookCaptured?: (newCount: number) => void;
}

const SPEED_OPTIONS = [0.75, 0.9, 1.0, 1.15, 1.3, 1.5];

const PROSODY_OPTIONS: Array<{
  id: ProsodyStyle;
  label: string;
  hint: string;
}> = [
  {
    id: 'nonfiction',
    label: 'Nonfiction Clear',
    hint: 'Steady Britannica & encyclopedia narration with crisp pauses',
  },
  {
    id: 'expressive',
    label: 'Expressive Audiobook',
    hint: 'Modulates pitch, volume, and pacing on dialogue & emotional cues',
  },
  {
    id: 'study',
    label: 'Calm Study',
    hint: 'Slightly slower pace with generous pauses for note-taking',
  },
];

export function OfflineAudiobookReader({
  vaultBookCount,
  selectedBookRequest,
  onPronunciationRulesChanged,
  onBookCaptured,
}: OfflineAudiobookReaderProps) {
  const [books, setBooks] = useState<StoredBookMeta[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<string>(
    BUILT_IN_AUDIOBOOK_DEMO_ID
  );
  const [chunks, setChunks] = useState<StoredPassageChunk[]>([]);
  const [chunkIndex, setChunkIndex] = useState<number>(0);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [loadingBook, setLoadingBook] = useState<boolean>(false);

  // Voice, Focus & Prosody settings
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    []
  );
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [speed, setSpeed] = useState<number>(1.0);
  const [prosodyStyle, setProsodyStyle] = useState<ProsodyStyle>('nonfiction');
  const [showPipeline, setShowPipeline] = useState<boolean>(false);
  const [showTip, setShowTip] = useState<boolean>(false);
  const [showPronunciationPanel, setShowPronunciationPanel] =
    useState<boolean>(false);
  const [showVoiceGuide, setShowVoiceGuide] = useState<boolean>(false);
  const [showQuickPaste, setShowQuickPaste] = useState<boolean>(false);
  const [showLocalAudioPlayer, setShowLocalAudioPlayer] =
    useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [readerSurface, setReaderSurface] = useState<
    'standard' | 'eink' | 'warm' | 'night'
  >('standard');
  const [fontSizeIdx, setFontSizeIdx] = useState<number>(0);

  // Color E Ink 4-Color Highlighter state
  const [highlights, setHighlights] = useState<Record<string, HighlightColor>>(
    () => loadAllHighlights()
  );
  const [activePen, setActivePen] = useState<HighlightColor | null>(null);
  const [highlightsOnly, setHighlightsOnly] = useState<boolean>(false);

  // Local Pre-Recorded Audiobook (.mp3 / .m4b) Immersion Player state
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [localAudioName, setLocalAudioName] = useState<string>('');
  const [localAudioKey, setLocalAudioKey] = useState<string>('');
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioTime, setAudioTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioRate, setAudioRate] = useState<number>(1.0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeWord, setActiveWord] = useState<{
    segmentIndex: number;
    charIndex: number;
    wordLength: number;
    wordText: string;
  } | null>(null);

  // Quick OCR / Scanned Page Paste state
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteBody, setPasteBody] = useState('');
  const [pasteSaving, setPasteSaving] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);

  // Human-in-the-Loop Pronunciation Rules & Per-Sentence Tone Overrides
  const [rules, setRules] = useState<PronunciationRule[]>(() =>
    loadPronunciationRules()
  );
  const [toneOverrides, setToneOverrides] = useState<
    Record<string, ToneOverride>
  >(() => loadAllToneOverrides());
  const [newWritten, setNewWritten] = useState('');
  const [newSpoken, setNewSpoken] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newIsRegex, setNewIsRegex] = useState(false);
  const [bookmarkSavedFlash, setBookmarkSavedFlash] = useState(false);
  const [exportingZip, setExportingZip] = useState(false);

  const speakerRef = useRef<OfflineAudiobookSpeaker | null>(null);
  const autoAdvanceRef = useRef<boolean>(false);

  useEffect(() => {
    speakerRef.current = new OfflineAudiobookSpeaker();
    return () => {
      speakerRef.current?.stop();
    };
  }, []);

  // Load device-local SpeechSynthesis voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith('en'));
      setAvailableVoices(voices);
      setSelectedVoiceName((prev) => {
        if (prev && voices.some((v) => v.name === prev)) return prev;
        const localVoice = voices.find((v) => v.localService) ?? voices[0];
        return localVoice ? localVoice.name : '';
      });
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }, []);

  // Refresh available books from IndexedDB whenever vault count changes
  useEffect(() => {
    let active = true;
    listStoredBooks()
      .then((list) => {
        if (!active) return;
        setBooks(list);
      })
      .catch(() => {
        if (!active) return;
        setBooks([]);
      });
    return () => {
      active = false;
    };
  }, [vaultBookCount]);

  // Honor external "Listen as Audiobook" jump from the 20-Pillar Vault
  useEffect(() => {
    if (!selectedBookRequest?.bookId) return;
    speakerRef.current?.stop();
    setIsPlaying(false);
    setSelectedBookId(selectedBookRequest.bookId);
  }, [selectedBookRequest]);

  // Load chunks & saved bookmark for selected book
  useEffect(() => {
    let active = true;
    setLoadingBook(true);
    speakerRef.current?.stop();
    setIsPlaying(false);

    getBookChunks(selectedBookId)
      .then((loaded) => {
        if (!active) return;
        setChunks(loaded);
        const saved = loadAllBookmarks()[selectedBookId];
        if (saved && saved.chunkIndex < loaded.length) {
          setChunkIndex(saved.chunkIndex);
          setActiveSentenceIdx(saved.sentenceIndex);
        } else {
          setChunkIndex(0);
          setActiveSentenceIdx(0);
        }
      })
      .catch(() => {
        if (!active) return;
        setChunks([]);
        setChunkIndex(0);
        setActiveSentenceIdx(0);
      })
      .finally(() => {
        if (active) setLoadingBook(false);
      });

    return () => {
      active = false;
    };
  }, [selectedBookId]);

  const currentChunk = chunks[chunkIndex] ?? null;

  const currentSectionToneOverrides = useMemo(() => {
    const prefix = `${selectedBookId}::${chunkIndex}::`;
    const map: Record<number, ToneOverride> = {};
    for (const [k, v] of Object.entries(toneOverrides)) {
      if (k.startsWith(prefix)) {
        const idx = parseInt(k.slice(prefix.length), 10);
        if (!Number.isNaN(idx)) map[idx] = v;
      }
    }
    return map;
  }, [selectedBookId, chunkIndex, toneOverrides]);

  const currentSectionHighlights = useMemo(() => {
    const prefix = `${selectedBookId}::${chunkIndex}::`;
    const map: Record<number, HighlightColor> = {};
    for (const [k, v] of Object.entries(highlights)) {
      if (k.startsWith(prefix)) {
        const idx = parseInt(k.slice(prefix.length), 10);
        if (!Number.isNaN(idx)) map[idx] = v;
      }
    }
    return map;
  }, [selectedBookId, chunkIndex, highlights]);

  const sectionHighlightCount = Object.keys(currentSectionHighlights).length;

  const segments = useMemo(() => {
    if (!currentChunk) return [];
    return buildProsodySegments(
      currentChunk.text,
      prosodyStyle,
      rules,
      currentSectionToneOverrides
    );
  }, [currentChunk, prosodyStyle, rules, currentSectionToneOverrides]);

  const visibleSegments = useMemo(() => {
    if (!highlightsOnly) return segments;
    return segments.filter((s) => Boolean(currentSectionHighlights[s.index]));
  }, [segments, highlightsOnly, currentSectionHighlights]);

  const activeSegment =
    segments[Math.min(activeSentenceIdx, Math.max(0, segments.length - 1))] ??
    null;

  const sectionSeconds = useMemo(() => {
    if (!currentChunk) return 0;
    return estimateReadingSeconds(currentChunk.text, speed);
  }, [currentChunk, speed]);

  // Auto-continue playback into next chapter when section finishes
  useEffect(() => {
    if (!autoAdvanceRef.current) return;
    autoAdvanceRef.current = false;
    if (segments.length > 0) {
      startPlaybackAt(0);
    }
  }, [chunkIndex, segments]);

  const persistBookmark = (cIdx: number, sIdx: number, flash = false) => {
    saveReadingBookmark({
      bookId: selectedBookId,
      chunkIndex: cIdx,
      sentenceIndex: sIdx,
      updatedAt: Date.now(),
    });
    if (flash) {
      setBookmarkSavedFlash(true);
      window.setTimeout(() => setBookmarkSavedFlash(false), 1800);
    }
  };

  const startPlaybackAt = (sentenceIdx: number) => {
    if (!speakerRef.current || segments.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(sentenceIdx, segments.length - 1));
    setActiveSentenceIdx(clampedIdx);
    setIsPlaying(true);
    persistBookmark(chunkIndex, clampedIdx);

    speakerRef.current.speakSegments(segments, clampedIdx, {
      voiceName: selectedVoiceName,
      baseRate: speed,
      onSegmentStart: (seg) => {
        setActiveSentenceIdx(seg.index);
        setActiveWord(null);
        persistBookmark(chunkIndex, seg.index);
      },
      onWordBoundary: (segmentIndex, charIndex, wordLength, wordText) => {
        setActiveWord({ segmentIndex, charIndex, wordLength, wordText });
      },
      onComplete: () => {
        setActiveWord(null);
        if (chunkIndex < chunks.length - 1) {
          autoAdvanceRef.current = true;
          setChunkIndex((prev) => prev + 1);
          setActiveSentenceIdx(0);
        } else {
          setIsPlaying(false);
        }
      },
      onStop: () => {
        setActiveWord(null);
        setIsPlaying(false);
      },
    });
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      speakerRef.current?.stop();
      setActiveWord(null);
      setIsPlaying(false);
    } else {
      startPlaybackAt(activeSentenceIdx);
    }
  };

  const handleStop = () => {
    speakerRef.current?.stop();
    setActiveWord(null);
    setIsPlaying(false);
  };

  const handleSentenceJump = (idx: number) => {
    if (activePen) {
      const existing = currentSectionHighlights[idx];
      const nextColor = existing === activePen ? null : activePen;
      saveSentenceHighlight(selectedBookId, chunkIndex, idx, nextColor);
      setHighlights(loadAllHighlights());
      return;
    }
    startPlaybackAt(idx);
  };

  // Cleanup local audio blob URL on unmount or file swap
  useEffect(() => {
    return () => {
      if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    };
  }, [localAudioUrl]);

  const handleLoadLocalAudioFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    const url = URL.createObjectURL(file);
    const key = `${file.name}::${file.size}`;
    setLocalAudioUrl(url);
    setLocalAudioName(file.name);
    setLocalAudioKey(key);
    setAudioPlaying(false);
    setAudioTime(loadAudioTimestamp(key));
    setShowLocalAudioPlayer(true);
  };

  const handleToggleLocalAudio = () => {
    const el = audioRef.current;
    if (!el || !localAudioUrl) return;
    // Pause TTS if switching to pre-recorded MP3/M4B
    if (!audioPlaying) {
      speakerRef.current?.stop();
      setIsPlaying(false);
      el.playbackRate = audioRate;
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const handleSkipLocalAudio = (deltaSec: number) => {
    const el = audioRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || 0, el.currentTime + deltaSec));
    el.currentTime = next;
    setAudioTime(next);
    if (localAudioKey) saveAudioTimestamp(localAudioKey, next);
  };

  const handleStepSentence = (delta: number) => {
    const next = activeSentenceIdx + delta;
    if (next >= 0 && next < segments.length) {
      if (isPlaying) {
        startPlaybackAt(next);
      } else {
        setActiveSentenceIdx(next);
        persistBookmark(chunkIndex, next);
      }
    } else if (delta > 0 && chunkIndex < chunks.length - 1) {
      speakerRef.current?.stop();
      if (isPlaying) autoAdvanceRef.current = true;
      setChunkIndex((prev) => prev + 1);
      setActiveSentenceIdx(0);
    } else if (delta < 0 && chunkIndex > 0) {
      speakerRef.current?.stop();
      setIsPlaying(false);
      setChunkIndex((prev) => prev - 1);
      setActiveSentenceIdx(0);
    }
  };

  const handleChangeSection = (nextIndex: number) => {
    speakerRef.current?.stop();
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(nextIndex, chunks.length - 1));
    setChunkIndex(clamped);
    setActiveSentenceIdx(0);
    persistBookmark(clamped, 0);
  };

  const handleAddRule = () => {
    const written = newWritten.trim();
    const spoken = newSpoken.trim();
    if (!written || !spoken) return;
    const updated: PronunciationRule[] = [
      {
        id: `rule-${Date.now()}`,
        written,
        spoken,
        note: newNote.trim() || undefined,
        isRegex: newIsRegex || undefined,
      },
      ...rules.filter(
        (r) => r.written.toLowerCase() !== written.toLowerCase()
      ),
    ];
    setRules(updated);
    savePronunciationRules(updated);
    onPronunciationRulesChanged?.();
    setNewWritten('');
    setNewSpoken('');
    setNewNote('');
    setNewIsRegex(false);
  };

  const handleSetSentenceTone = (sentenceIdx: number, tone: ToneOverride) => {
    saveToneOverride(selectedBookId, chunkIndex, sentenceIdx, tone);
    setToneOverrides(loadAllToneOverrides());
    if (isPlaying) {
      speakerRef.current?.stop();
      setIsPlaying(false);
    }
  };

  const handlePunchAndRoll = () => {
    if (segments.length === 0) return;
    const rollBackIdx = Math.max(0, activeSentenceIdx - 2);
    startPlaybackAt(rollBackIdx);
  };

  const handleExportChapterZip = async () => {
    if (chunks.length === 0 || exportingZip) return;
    setExportingZip(true);
    try {
      const blob = await buildChapterizedBatchZip(activeBookTitle, chunks, rules);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const slug = activeBookTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 44);
      a.download = `${slug || 'offline-book'}-batch-mp3-pack.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingZip(false);
    }
  };

  const handleSaveQuickPaste = async () => {
    if (!pasteBody.trim()) return;
    setPasteSaving(true);
    setPasteError(null);
    try {
      const meta = await importQuickTextToVault({
        title: pasteTitle.trim() || 'Scanned / Captured Offline Note',
        text: pasteBody,
      });
      const updated = await listStoredBooks();
      setBooks(updated);
      onBookCaptured?.(updated.length);
      setSelectedBookId(meta.id);
      setPasteTitle('');
      setPasteBody('');
      setShowQuickPaste(false);
    } catch (err: unknown) {
      setPasteError(
        err instanceof Error ? err.message : 'Could not save captured text.'
      );
    } finally {
      setPasteSaving(false);
    }
  };

  const handleDeleteRule = (id: string) => {
    const updated = rules.filter((r) => r.id !== id);
    setRules(updated);
    savePronunciationRules(updated);
    onPronunciationRulesChanged?.();
  };

  const handleResetRules = () => {
    setRules(DEFAULT_PRONUNCIATION_RULES);
    savePronunciationRules(DEFAULT_PRONUNCIATION_RULES);
    onPronunciationRulesChanged?.();
  };

  const handleTestPronunciation = (spokenText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    speakerRef.current?.stop();
    setIsPlaying(false);
    const u = new SpeechSynthesisUtterance(spokenText);
    const chosen = availableVoices.find((v) => v.name === selectedVoiceName);
    if (chosen) u.voice = chosen;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const activeBookTitle =
    selectedBookId === BUILT_IN_AUDIOBOOK_DEMO_ID
      ? 'Sample Audiobook · Getting Started Guide'
      : books.find((b) => b.id === selectedBookId)?.title ?? 'Offline Book';

  const localVoiceCount = useMemo(
    () => availableVoices.filter((v) => v.localService).length,
    [availableVoices]
  );

  const handleExportCleanedScript = () => {
    if (chunks.length === 0) return;
    const blob = buildCleanedScriptExport(activeBookTitle, chunks, rules);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = activeBookTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    a.download = `${slug || 'offline-book'}-narration-script.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderHighlightedSentence = (text: string, segmentIdx: number) => {
    if (
      !isPlaying ||
      !activeWord ||
      activeWord.segmentIndex !== segmentIdx ||
      !activeWord.wordText
    ) {
      return text;
    }

    const escaped = activeWord.wordText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    const match = regex.exec(text);
    if (!match) return text;

    const start = match.index;
    const end = start + match[0].length;
    return (
      <>
        {text.slice(0, start)}
        <mark className="bg-sky-200/90 text-slate-950 rounded px-0.5">
          {text.slice(start, end)}
        </mark>
        {text.slice(end)}
      </>
    );
  };

  return (
    <section
      id="audiobook-reader"
      className="py-6 md:py-8 border-t border-slate-200 scroll-mt-16"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl md:text-2xl font-semibold tracking-tight text-slate-900">
              Offline Audiobook Reader
            </h2>
            <button
              type="button"
              aria-label="Toggle reader tips"
              aria-expanded={showTip}
              onClick={() => setShowTip((p) => !p)}
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition-colors cursor-pointer ${
                showTip
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-slate-500'
              }`}
            >
              ?
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-600">
            Listen to any PDF or EPUB offline with synced sentence bookmarks.
          </p>
          {showTip && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 leading-relaxed">
              Automatically strips noisy headers, page numbers, and footnotes, normalizes numbers, years, abbreviations, and homographs from context, adds natural punctuation pauses, and remembers your exact sentence offline.
            </p>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {/* Top Book & Section Bar */}
          <div className="p-5 md:p-6 border-b border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 min-w-0 space-y-1.5">
              <label
                htmlFor="audiobook-select"
                className="block text-xs font-medium text-slate-500"
              >
                Active Book ({books.length > 0 ? `${books.length} books saved offline` : 'Sample book ready'})
              </label>
              <select
                id="audiobook-select"
                value={selectedBookId}
                onChange={(e) => setSelectedBookId(e.target.value)}
                className="w-full max-w-xl px-3.5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-sky-500"
              >
                <option value={BUILT_IN_AUDIOBOOK_DEMO_ID}>
                  Sample Audiobook · Getting Started Guide
                </option>
                {books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title} ({b.pillarLabel} · {b.chunkCount} sections)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => persistBookmark(chunkIndex, activeSentenceIdx, true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-sky-400 transition-colors cursor-pointer"
              >
                {bookmarkSavedFlash ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Bookmark Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    Save Bookmark
                  </>
                )}
              </button>

              <input
                ref={audioFileInputRef}
                type="file"
                accept=".mp3,.m4b,.m4a,.wav,.ogg,audio/*"
                onChange={handleLoadLocalAudioFile}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setShowLocalAudioPlayer((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  showLocalAudioPlayer || localAudioUrl
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                }`}
              >
                <Music className="w-3.5 h-3.5" aria-hidden="true" />
                {localAudioUrl ? 'MP3 / M4B Loaded' : 'Local MP3 / M4B'}
              </button>

              <button
                type="button"
                onClick={() => setShowQuickPaste((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  showQuickPaste
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                }`}
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                Paste OCR Text
              </button>

              <button
                type="button"
                onClick={handleExportChapterZip}
                disabled={chunks.length === 0 || exportingZip}
                title="Download chapterized .zip folder (001-chapter.txt, pronunciation rules, and Piper/Kokoro/Balabolka offline MP3 instructions)"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-sky-400 disabled:opacity-45 transition-colors cursor-pointer"
              >
                <FolderArchive className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                {exportingZip ? 'Packing...' : 'Batch Pack (.zip)'}
              </button>

              <button
                type="button"
                onClick={handleExportCleanedScript}
                disabled={chunks.length === 0}
                title="Download single cleaned & normalized text script"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:border-sky-400 disabled:opacity-45 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                Script (.txt)
              </button>

              <button
                type="button"
                onClick={() => setShowVoiceGuide((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  showVoiceGuide
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                Voices &amp; E-Readers
              </button>

              <button
                type="button"
                onClick={() => setFocusMode((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  focusMode
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Focus View
              </button>

              <button
                type="button"
                onClick={() => setShowPipeline((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  showPipeline
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                Voice Settings
              </button>

              <button
                type="button"
                onClick={() => setShowPronunciationPanel((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  showPronunciationPanel
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                }`}
              >
                <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                Pronunciations ({rules.length})
              </button>
            </div>
          </div>

          {/* Local Pre-Recorded Audiobook (.MP3 / .M4B) Immersion Player Drawer */}
          {showLocalAudioPlayer && (
            <div className="p-5 md:p-6 border-b border-slate-200 bg-slate-900 text-slate-100 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Offline Pre-Recorded Audiobook Player (.MP3 / .M4B / .M4A / .WAV)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Play any downloaded audiobook file strictly offline while reading your synced book text below (Immersion Reading)—your exact timestamp auto-saves on this device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => audioFileInputRef.current?.click()}
                  className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                >
                  {localAudioUrl ? 'Change Audio File' : 'Load Local .MP3 / .M4B'}
                </button>
              </div>

              {localAudioUrl && (
                <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-3">
                  <audio
                    ref={audioRef}
                    src={localAudioUrl}
                    onLoadedMetadata={(e) => {
                      const el = e.currentTarget;
                      setAudioDuration(el.duration || 0);
                      el.playbackRate = audioRate;
                      if (localAudioKey) {
                        const saved = loadAudioTimestamp(localAudioKey);
                        if (saved > 0 && saved < el.duration) {
                          el.currentTime = saved;
                          setAudioTime(saved);
                        }
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const cur = e.currentTarget.currentTime;
                      setAudioTime(cur);
                      if (localAudioKey && Math.floor(cur) % 3 === 0) {
                        saveAudioTimestamp(localAudioKey, cur);
                      }
                    }}
                    onPlay={() => setAudioPlaying(true)}
                    onPause={() => {
                      setAudioPlaying(false);
                      if (localAudioKey && audioRef.current) {
                        saveAudioTimestamp(localAudioKey, audioRef.current.currentTime);
                      }
                    }}
                    onEnded={() => setAudioPlaying(false)}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={handleToggleLocalAudio}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-500 cursor-pointer"
                      >
                        {audioPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                            Pause
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            Play File
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSkipLocalAudio(-15)}
                        className="px-2.5 py-2 text-xs font-mono text-slate-200 bg-slate-700 rounded-lg hover:bg-slate-600 cursor-pointer"
                      >
                        -15s
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSkipLocalAudio(30)}
                        className="px-2.5 py-2 text-xs font-mono text-slate-200 bg-slate-700 rounded-lg hover:bg-slate-600 cursor-pointer"
                      >
                        +30s
                      </button>
                      <span className="text-xs font-medium text-slate-200 truncate max-w-[220px] ml-1">
                        {localAudioName}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <select
                        aria-label="Audiobook file playback speed"
                        value={audioRate}
                        onChange={(e) => {
                          const r = Number(e.target.value);
                          setAudioRate(r);
                          if (audioRef.current) audioRef.current.playbackRate = r;
                        }}
                        className="px-2.5 py-1.5 text-xs font-mono text-white bg-slate-700 border border-slate-600 rounded-lg"
                      >
                        {[0.75, 0.9, 1.0, 1.15, 1.25, 1.5, 1.75, 2.0].map((r) => (
                          <option key={r} value={r}>
                            {r.toFixed(2)}x
                          </option>
                        ))}
                      </select>
                      <span className="text-xs font-mono text-slate-300 tabular-nums">
                        {formatDuration(Math.floor(audioTime))} / {formatDuration(Math.floor(audioDuration))}
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(audioDuration))}
                    value={Math.floor(audioTime)}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (audioRef.current) audioRef.current.currentTime = next;
                      setAudioTime(next);
                      if (localAudioKey) saveAudioTimestamp(localAudioKey, next);
                    }}
                    className="w-full accent-sky-500 cursor-pointer"
                  />
                </div>
              )}
            </div>
          )}

          {/* Quick Paste OCR / Physical Book Photo Text Capture Drawer */}
          {showQuickPaste && (
            <div className="p-5 md:p-6 border-b border-slate-200 bg-slate-50 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Capture Scanned Page, Photo OCR, or Article Offline
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Snap a textbook page with Apple Live Text, Android Lens, or
                    Windows Snipping Tool (Text Actions), copy the text, and
                    paste it here to save permanently into your offline vault
                    and listen immediately.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                <input
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="Title (e.g. Britannica Physical Page — Plate Tectonics)"
                  className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                />
                <textarea
                  rows={4}
                  value={pasteBody}
                  onChange={(e) => setPasteBody(e.target.value)}
                  placeholder="Paste extracted OCR text, article paragraphs, or study notes here..."
                  className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500 leading-relaxed"
                />
                {pasteError && (
                  <p className="text-xs text-red-600">{pasteError}</p>
                )}
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickPaste(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={pasteSaving || !pasteBody.trim()}
                    onClick={handleSaveQuickPaste}
                    className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                  >
                    {pasteSaving ? 'Saving Offline...' : 'Save to Vault & Open'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Optional Offline Neural Voices, Online vs Offline Comparison & Batch MP3 Companion Guide */}
          {showVoiceGuide && (
            <div className="p-5 md:p-6 border-b border-slate-200 bg-sky-50/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Offline Neural Voices, Ecosystem Tools &amp; Online vs. Offline Trade-Offs
                </h3>
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {localVoiceCount} local offline voice{localVoiceCount === 1 ? '' : 's'} detected on this device
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-700">
                <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="font-semibold text-slate-900">Apple (iPhone / iPad / Mac)</div>
                  <p className="leading-relaxed">
                    <strong>Settings → Accessibility → Spoken Content → Voices</strong> — download free <strong>Siri</strong>, <strong>Enhanced</strong>, or <strong>Premium</strong> offline voices (Ava, Allison, Evan). Also great with <strong>Voice Dream Reader</strong>.
                  </p>
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="font-semibold text-slate-900">Windows 11 &amp; Android</div>
                  <p className="leading-relaxed">
                    On Windows 11, install free <strong>Natural Voices</strong> (Aria, Guy, Jenny) in Narrator settings. On Android, install Google/Samsung offline voice packs (or pair with <strong>@Voice Aloud Reader</strong>).
                  </p>
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="font-semibold text-slate-900">Desktop Batch (.MP3 / .M4B)</div>
                  <p className="leading-relaxed">
                    Click <strong>Batch Pack (.zip)</strong> above to export numbered chapter files ready for <strong>Balabolka</strong> (Windows) or <strong>Calibre</strong> to batch-render entire books into offline MP3s at 50x speed.
                  </p>
                </div>
                <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                  <div className="font-semibold text-slate-900">Local Offline TTS Tools</div>
                  <p className="leading-relaxed">
                    For studio-grade free offline narration on your own PC/Mac hardware, feed your exported <strong>Batch Pack (.zip)</strong> into local <strong>Piper TTS</strong> or <strong>Kokoro TTS</strong> models.
                  </p>
                </div>
              </div>

              {/* Clean Online vs. Offline Comparison Table */}
              <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2 px-3 font-medium">Dimension</th>
                      <th className="py-2 px-3 font-medium">Cloud TTS (Online)</th>
                      <th className="py-2 px-3 font-medium text-sky-800">On-Device Edge TTS (This App)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-900">Privacy</td>
                      <td className="py-2 px-3">Uploads text to external cloud servers</td>
                      <td className="py-2 px-3">100% air-gapped — books never leave your device</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-900">Cost &amp; Access</td>
                      <td className="py-2 px-3">Monthly subscription / word credits + Wi-Fi required</td>
                      <td className="py-2 px-3">100% free forever; works on flights &amp; off-grid</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-900">Voice Engine</td>
                      <td className="py-2 px-3">Remote server-farm models</td>
                      <td className="py-2 px-3">Local 50–500MB offline voice packs on your CPU/NPU</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Dedicated E-Reader Hardware Comparison Matrix (Kindle vs Kobo vs Onyx Boox / PocketBook) */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold text-slate-900">
                    Dedicated E-Reader Hardware Field Guide (E Ink, Magazines &amp; Offline Audio)
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    Kaleido 3 Color E Ink · 10.3&quot;–13.3&quot; for Magazines &amp; Reference PDFs
                  </span>
                </div>
                <div className="overflow-x-auto bg-white border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="py-2 px-3 font-medium">E-Reader Ecosystem</th>
                        <th className="py-2 px-3 font-medium">Commercial Audiobooks</th>
                        <th className="py-2 px-3 font-medium">Read ANY Book / PDF Aloud (TTS)</th>
                        <th className="py-2 px-3 font-medium">Magazines &amp; Speakers</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      <tr>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          Amazon Kindle (Paperwhite / Colorsoft / Scribe)
                        </td>
                        <td className="py-2 px-3">Audible + Whispersync (Bluetooth)</td>
                        <td className="py-2 px-3">Via VoiceView accessibility screen reader</td>
                        <td className="py-2 px-3">Kindle Unlimited · Bluetooth only</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          Rakuten Kobo (Clara / Libra Colour)
                        </td>
                        <td className="py-2 px-3">Kobo Audiobooks (Bluetooth)</td>
                        <td className="py-2 px-3">Not built in</td>
                        <td className="py-2 px-3">Direct OverDrive / Libby · Bluetooth only</td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-medium text-sky-800">
                          Onyx Boox / PocketBook (Go Color 7 / Palma 2 / Note)
                        </td>
                        <td className="py-2 px-3">Audible, Libby, Spotify, MP3 &amp; M4B</td>
                        <td className="py-2 px-3">Built-in 1-tap offline TTS + auto page-turn (and runs this PWA!)</td>
                        <td className="py-2 px-3">Full Play Store (Libby, PressReader, Zinio) + Built-in speakers</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Transport Controls Row */}
          <div className="p-5 md:p-6 border-b border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Play / Step / Punch & Roll Controls */}
            <div className="lg:col-span-5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                disabled={segments.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    Pause Narration
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    Listen Offline
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handlePunchAndRoll}
                disabled={segments.length === 0}
                title="Punch & Roll: step back 2 sentences to catch the lead-in context and roll smoothly through this spot"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-800 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                Punch &amp; Roll
              </button>

              <button
                type="button"
                onClick={() => handleStepSentence(-1)}
                disabled={segments.length === 0}
                aria-label="Previous sentence"
                className="p-2.5 text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleStepSentence(1)}
                disabled={segments.length === 0}
                aria-label="Next sentence"
                className="p-2.5 text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>

              {isPlaying && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Stop
                </button>
              )}
            </div>

            {/* Speed, Prosody & Local Voice */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="audiobook-speed"
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  Reading Speed
                </label>
                <select
                  id="audiobook-speed"
                  value={speed}
                  onChange={(e) => {
                    const nextSpeed = Number(e.target.value);
                    setSpeed(nextSpeed);
                    if (isPlaying) {
                      speakerRef.current?.stop();
                      setIsPlaying(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                >
                  {SPEED_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.toFixed(2)}x speed
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="audiobook-prosody"
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  Prosody Cadence
                </label>
                <select
                  id="audiobook-prosody"
                  value={prosodyStyle}
                  onChange={(e) => {
                    setProsodyStyle(e.target.value as ProsodyStyle);
                    if (isPlaying) {
                      speakerRef.current?.stop();
                      setIsPlaying(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                >
                  {PROSODY_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="audiobook-voice"
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  On-Device Voice
                </label>
                <select
                  id="audiobook-voice"
                  value={selectedVoiceName}
                  onChange={(e) => {
                    setSelectedVoiceName(e.target.value);
                    if (isPlaying) {
                      speakerRef.current?.stop();
                      setIsPlaying(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                >
                  {availableVoices.length === 0 ? (
                    <option value="">System Default Voice</option>
                  ) : (
                    availableVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} {v.localService ? '(Offline)' : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Main Reading Canvas + Optional Pronunciation Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Interactive Chapter / Sentence Canvas */}
            <div
              className={`${
                showPronunciationPanel ? 'lg:col-span-7 border-b lg:border-b-0 lg:border-r border-slate-200' : 'lg:col-span-12'
              } p-5 md:p-6 space-y-5`}
            >
              {/* Section Navigation Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-700 truncate max-w-xs">
                      {activeBookTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Section {chunks.length > 0 ? chunkIndex + 1 : 0} of {chunks.length}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      ~{formatDuration(sectionSeconds)}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900 mt-1">
                    {currentChunk?.heading ?? 'No section loaded'}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleChangeSection(chunkIndex - 1)}
                    disabled={chunkIndex <= 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    Prev
                  </button>
                  <select
                    aria-label="Jump to section"
                    value={chunkIndex}
                    onChange={(e) => handleChangeSection(Number(e.target.value))}
                    className="max-w-[180px] px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                  >
                    {chunks.map((c, idx) => (
                      <option key={c.id} value={idx}>
                        {c.pageOrSection} — {c.heading.slice(0, 28)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleChangeSection(chunkIndex + 1)}
                    disabled={chunkIndex >= chunks.length - 1}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Clickable "Punch & Jump" Sentences */}
              {loadingBook ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Loading book sections from local device storage...
                </div>
              ) : segments.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Select or import a PDF or EPUB in the 20-Pillar Vault below to listen offline.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {/* E Ink Paper Surface, Typography & Color E Ink 4-Color Highlighter Bar */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    {/* 4-Color E Ink Highlighter */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                        <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
                        Highlight Pen:
                      </span>
                      {(
                        [
                          { id: 'yellow', swatch: 'bg-yellow-300 border-yellow-500', label: 'Yellow' },
                          { id: 'pink', swatch: 'bg-pink-300 border-pink-500', label: 'Pink' },
                          { id: 'blue', swatch: 'bg-sky-300 border-sky-500', label: 'Blue' },
                          { id: 'green', swatch: 'bg-emerald-300 border-emerald-500', label: 'Green' },
                        ] as const
                      ).map((pen) => (
                        <button
                          key={pen.id}
                          type="button"
                          onClick={() =>
                            setActivePen((prev) => (prev === pen.id ? null : pen.id))
                          }
                          title={`Toggle ${pen.label} highlight pen (click any sentence to highlight/unhighlight)`}
                          aria-label={`${pen.label} highlighter`}
                          className={`w-5 h-5 rounded-full border-2 cursor-pointer transition-transform ${
                            pen.swatch
                          } ${activePen === pen.id ? 'scale-125 ring-2 ring-slate-900 ring-offset-1' : 'opacity-75 hover:opacity-100'}`}
                        />
                      ))}
                      {activePen && (
                        <button
                          type="button"
                          onClick={() => setActivePen(null)}
                          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline cursor-pointer ml-1"
                        >
                          Done
                        </button>
                      )}
                      {sectionHighlightCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setHighlightsOnly((v) => !v)}
                          className={`ml-1 px-2 py-0.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                            highlightsOnly
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          Highlights ({sectionHighlightCount})
                        </button>
                      )}
                    </div>

                    {/* E Ink Surface Theme + Font Sizing */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'standard', label: 'Clean' },
                            { id: 'eink', label: 'E Ink' },
                            { id: 'warm', label: 'Frontlight' },
                            { id: 'night', label: 'Night' },
                          ] as const
                        ).map((surf) => (
                          <button
                            key={surf.id}
                            type="button"
                            onClick={() => setReaderSurface(surf.id)}
                            className={`px-2 py-1 text-[11px] font-medium rounded-md border cursor-pointer ${
                              readerSurface === surf.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {surf.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                        <button
                          type="button"
                          disabled={fontSizeIdx <= 0}
                          onClick={() => setFontSizeIdx((i) => Math.max(0, i - 1))}
                          aria-label="Decrease text size"
                          className="px-2 py-1 text-[11px] font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-400 disabled:opacity-40 cursor-pointer"
                        >
                          A-
                        </button>
                        <button
                          type="button"
                          disabled={fontSizeIdx >= 3}
                          onClick={() => setFontSizeIdx((i) => Math.min(3, i + 1))}
                          aria-label="Increase text size"
                          className="px-2 py-1 text-[11px] font-mono font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:border-slate-400 disabled:opacity-40 cursor-pointer"
                        >
                          A+
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-400">
                    <span>
                      {activePen
                        ? `Highlight pen (${activePen}) active — click any sentence to mark or clear`
                        : 'Click any sentence to jump narration straight to that line (live word sync & auto page-turn active)'}
                    </span>
                    {isPlaying && activeWord && (
                      <span className="font-mono text-sky-700">
                        Speaking: &ldquo;{activeWord.wordText}&rdquo;
                      </span>
                    )}
                  </div>

                  {(() => {
                    const sizeClass = [
                      'text-[15px]',
                      'text-[17px]',
                      'text-[19px]',
                      'text-[22px]',
                    ][fontSizeIdx];

                    const surfaceBox =
                      readerSurface === 'night'
                        ? 'bg-slate-950 border-slate-800 text-slate-100'
                        : readerSurface === 'warm'
                        ? 'bg-amber-50/75 border-amber-200/80 text-stone-900'
                        : readerSurface === 'eink'
                        ? 'bg-[#f4f3ee] border-stone-300 text-stone-950 font-serif'
                        : 'bg-white border-slate-100 text-slate-800';

                    const highlightClasses: Record<HighlightColor, string> =
                      readerSurface === 'night'
                        ? {
                            yellow: 'bg-yellow-500/25 ring-1 ring-yellow-500/40',
                            pink: 'bg-pink-500/25 ring-1 ring-pink-500/40',
                            blue: 'bg-sky-500/25 ring-1 ring-sky-500/40',
                            green: 'bg-emerald-500/25 ring-1 ring-emerald-500/40',
                          }
                        : {
                            yellow: 'bg-yellow-100/90 ring-1 ring-yellow-300/80',
                            pink: 'bg-pink-100/80 ring-1 ring-pink-300/80',
                            blue: 'bg-sky-100/80 ring-1 ring-sky-300/80',
                            green: 'bg-emerald-100/80 ring-1 ring-emerald-300/80',
                          };

                    if (focusMode) {
                      return (
                        <div
                          className={`p-6 md:p-8 rounded-2xl border space-y-4 transition-colors ${surfaceBox}`}
                        >
                          {segments
                            .slice(
                              Math.max(0, activeSentenceIdx - 1),
                              Math.min(segments.length, activeSentenceIdx + 2)
                            )
                            .map((seg) => {
                              const isActive = seg.index === activeSentenceIdx;
                              const hl = currentSectionHighlights[seg.index];
                              return (
                                <button
                                  key={seg.index}
                                  type="button"
                                  onClick={() => handleSentenceJump(seg.index)}
                                  className={`w-full text-left block transition-all cursor-pointer rounded-xl px-4 py-3 ${
                                    hl ? highlightClasses[hl] : ''
                                  } ${
                                    isActive
                                      ? 'text-xl md:text-2xl leading-relaxed font-medium'
                                      : 'text-base leading-relaxed opacity-45 hover:opacity-80'
                                  }`}
                                >
                                  {renderHighlightedSentence(seg.original, seg.index)}
                                </button>
                              );
                            })}
                        </div>
                      );
                    }

                    return (
                      <div
                        className={`p-3 md:p-4 rounded-2xl border space-y-1.5 leading-relaxed transition-colors ${sizeClass} ${surfaceBox}`}
                      >
                        {visibleSegments.map((seg) => {
                          const isActive = seg.index === activeSentenceIdx;
                          const hl = currentSectionHighlights[seg.index];
                          const hasManualTone =
                            currentSectionToneOverrides[seg.index] &&
                            currentSectionToneOverrides[seg.index] !== 'auto';
                          const activeClass =
                            readerSurface === 'night'
                              ? 'bg-sky-900/50 text-white ring-1 ring-sky-500/50 font-medium'
                              : 'bg-sky-50 text-slate-950 ring-1 ring-sky-300 font-medium';
                          return (
                            <button
                              key={seg.index}
                              type="button"
                              onClick={() => handleSentenceJump(seg.index)}
                              className={`w-full text-left px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer block ${
                                hl
                                  ? highlightClasses[hl]
                                  : isActive
                                  ? activeClass
                                  : readerSurface === 'night'
                                  ? 'hover:bg-slate-900'
                                  : 'hover:bg-black/[0.03]'
                              } ${isActive && hl ? 'ring-2 ring-sky-600 font-medium' : ''}`}
                            >
                              <span className="font-mono text-[11px] opacity-50 mr-2.5 tabular-nums">
                                {String(seg.index + 1).padStart(2, '0')}
                              </span>
                              <span>
                                {renderHighlightedSentence(seg.original, seg.index)}
                              </span>
                              {hasManualTone && (
                                <span className="ml-2 font-mono text-[11px] text-sky-600">
                                  [{currentSectionToneOverrides[seg.index]}]
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Live Voice & Pacing Controls + Reading Tone Override */}
              {showPipeline && activeSegment && (
                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800">
                      Voice &amp; Pacing Controls (Sentence {activeSegment.index + 1})
                    </span>
                    <div className="font-mono text-[11px] text-slate-500 flex flex-wrap items-center gap-2 tabular-nums">
                      <span>Tone: {activeSegment.tone}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Rate: {(speed * activeSegment.rateMultiplier).toFixed(2)}x
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Pitch: {activeSegment.pitch.toFixed(2)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Pause: {activeSegment.pauseAfterMs}ms</span>
                    </div>
                  </div>

                  {/* Per-Sentence Tone Adjustment */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-medium text-slate-600">
                      Reading Tone for This Line:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'auto', label: 'Auto' },
                          { id: 'soft', label: 'Soft / Whisper' },
                          { id: 'emphatic', label: 'Emphatic' },
                          { id: 'slow', label: 'Slow & Careful' },
                        ] as const
                      ).map((opt) => {
                        const current =
                          currentSectionToneOverrides[activeSegment.index] ?? 'auto';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              handleSetSentenceTone(activeSegment.index, opt.id)
                            }
                            className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                              current === opt.id
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-medium text-slate-500 mb-1">
                      Cleaned &amp; Normalized Spoken Script
                    </div>
                    <p className="text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg p-3 leading-relaxed">
                      {activeSegment.spoken}
                    </p>
                  </div>

                  {activeSegment.transformations.length > 0 && (
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 mb-1">
                        Applied Normalizations &amp; Disambiguations
                      </div>
                      <div className="text-xs text-slate-700 font-mono flex flex-wrap gap-x-4 gap-y-1">
                        {activeSegment.transformations.map((t, i) => (
                          <span key={i}>{t}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Human-in-the-Loop Custom Pronunciation Editor */}
            {showPronunciationPanel && (
              <div className="lg:col-span-5 p-5 md:p-6 bg-slate-50/50 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Human-in-the-Loop Pronunciation Dictionary
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Fix obscure encyclopedia terms, world religion names, or
                      author pronunciations. Rules apply offline across both the
                      Audiobook Reader and Voice Workbench, and travel in your
                      Vault Backup.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetRules}
                    title="Restore default reference pronunciations"
                    className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Add Rule Form */}
                <div className="p-3.5 bg-white border border-slate-200 rounded-xl space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="pron-written"
                        className="block text-[11px] font-medium text-slate-500 mb-1"
                      >
                        Written Word
                      </label>
                      <input
                        id="pron-written"
                        type="text"
                        value={newWritten}
                        onChange={(e) => setNewWritten(e.target.value)}
                        placeholder="e.g. Upanishads"
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pron-spoken"
                        className="block text-[11px] font-medium text-slate-500 mb-1"
                      >
                        Spoken Phonetic Spelling
                      </label>
                      <input
                        id="pron-spoken"
                        type="text"
                        value={newSpoken}
                        onChange={(e) => setNewSpoken(e.target.value)}
                        placeholder="e.g. Oo-pah-nee-shahds"
                        className="w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newIsRegex}
                        onChange={(e) => setNewIsRegex(e.target.checked)}
                        className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                      />
                      <span>Regex pattern (Balabolka-style)</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Optional note (e.g. World Religions)"
                      className="flex-1 px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => newSpoken.trim() && handleTestPronunciation(newSpoken.trim())}
                      disabled={!newSpoken.trim()}
                      className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={handleAddRule}
                      disabled={!newWritten.trim() || !newSpoken.trim()}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                </div>

                {/* Rule List */}
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                  {rules.map((rule) => (
                    <div
                      key={rule.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900">
                          {rule.isRegex ? `/${rule.written}/` : rule.written}{' '}
                          <span className="text-slate-400 font-normal">→</span>{' '}
                          <span className="font-mono text-sky-700">
                            {rule.spoken}
                          </span>
                        </div>
                        {(rule.note || rule.isRegex) && (
                          <div className="text-[11px] text-slate-500 truncate">
                            {rule.isRegex ? 'Regex rule' : ''}
                            {rule.isRegex && rule.note ? ' · ' : ''}
                            {rule.note ?? ''}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTestPronunciation(rule.spoken)}
                          aria-label={`Hear pronunciation of ${rule.written}`}
                          className="p-1.5 text-slate-500 hover:text-sky-600 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          aria-label={`Delete rule for ${rule.written}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
