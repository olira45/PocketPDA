import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Camera,
  Check,
  Copy,
  FileDown,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  RotateCw,
  ScanText,
  Sparkles,
  SwitchCamera,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  CaptureResolution,
  FileFolder,
  NavModule,
  NoteItem,
  RefreshRateTarget,
  StoredFileItem,
} from '../types/pda';
import {
  buildCameraConstraints,
  REFRESH_RATE_SPECS,
  RESOLUTION_SPECS,
} from '../lib/performanceEngine';
import {
  buildWordDocx,
  processScanImage,
  runOfflineOCR,
  type ScanFilterMode,
  triggerBlobDownload,
} from '../lib/docScanner';
import {formatBytes} from '../lib/db';
import {playSuccessSound, playTapSound} from '../lib/haptics';
import {startReadingTextAloud} from '../lib/screenReader';

interface ScannerModuleProps {
  folders: FileFolder[];
  files: StoredFileItem[];
  resolution: CaptureResolution;
  refreshRateTarget: RefreshRateTarget;
  soundEnabled: boolean;
  onChangeResolution: (res: CaptureResolution) => void;
  onChangeRefreshRate: (hz: RefreshRateTarget) => void;
  onSaveFolder: (folder: FileFolder) => void;
  onSaveFile: (file: StoredFileItem) => void;
  onSaveNote: (note: NoteItem) => void;
  onNavigate: (module: NavModule, opts?: {itemId?: string; folderId?: string | null}) => void;
}

const SCAN_FOLDER_NAME = 'Scanned Notes';

export const ScannerModule: React.FC<ScannerModuleProps> = ({
  folders,
  files,
  resolution,
  refreshRateTarget,
  soundEnabled,
  onChangeResolution,
  onChangeRefreshRate,
  onSaveFolder,
  onSaveFile,
  onSaveNote,
  onNavigate,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [liveTrackInfo, setLiveTrackInfo] = useState<string | null>(null);

  // Captured photo + filter state
  const [rawCaptureUrl, setRawCaptureUrl] = useState<string | null>(null);
  const [processedPhotoUrl, setProcessedPhotoUrl] = useState<string | null>(null);
  const [photoDims, setPhotoDims] = useState<{width: number; height: number} | null>(null);
  const [filterMode, setFilterMode] = useState<ScanFilterMode>('crisp');
  const [rotationDeg, setRotationDeg] = useState(0);

  // OCR & extracted document state
  const [docTitle, setDocTitle] = useState(() => {
    const d = new Date();
    return `Class Notes ${d.toLocaleDateString([], {month: 'short', day: 'numeric'})}`;
  });
  const [extractedText, setExtractedText] = useState('');
  const [ocrProgress, setOcrProgress] = useState<{active: boolean; pct: number; label: string}>({
    active: false,
    pct: 0,
    label: '',
  });
  const [ocrConfidence, setOcrConfidence] = useState<number | null>(null);
  const [ocrError, setOcrError] = useState<string | null>(null);

  // Feedback banners
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savedSummary, setSavedSummary] = useState<{
    photoId: string;
    docxId: string;
    noteId: string;
    folderId: string;
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setLiveTrackInfo(null);
  }, []);

  const startCamera = useCallback(
    async (
      res: CaptureResolution = resolution,
      hz: RefreshRateTarget = refreshRateTarget,
      facing: 'environment' | 'user' = facingMode,
    ) => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera is not available in this browser. Use "Upload Photo" to scan any image of notes.',
        );
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia(
          buildCameraConstraints(res, hz, facing),
        );
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings?.();
        if (settings?.width && settings?.height) {
          const fps = settings.frameRate ? `${Math.round(settings.frameRate)}fps` : '';
          setLiveTrackInfo(`${settings.width}×${settings.height}${fps ? ` · ${fps}` : ''}`);
        }
        setCameraActive(true);
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was declined. Allow camera access or tap "Upload Photo" to scan an existing picture.'
            : 'Could not open camera on this device. Tap "Upload Photo" to scan any saved note picture.';
        setCameraError(msg);
      }
    },
    [facingMode, refreshRateTarget, resolution, stopCamera],
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Reconfigure active camera stream immediately when user switches 480p/720p/1080p or 60/90/120Hz
  const handleSelectResolution = (nextRes: CaptureResolution) => {
    playTapSound(soundEnabled);
    onChangeResolution(nextRes);
    if (cameraActive) {
      void startCamera(nextRes, refreshRateTarget, facingMode);
    }
  };

  const handleSelectRefreshRate = (nextHz: RefreshRateTarget) => {
    playTapSound(soundEnabled);
    onChangeRefreshRate(nextHz);
    if (cameraActive) {
      void startCamera(resolution, nextHz, facingMode);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    playTapSound(soundEnabled);
    if (cameraActive) {
      void startCamera(resolution, refreshRateTarget, nextFacing);
    }
  };

  const runOcrOnImage = useCallback(async (imgUrl: string) => {
    setOcrError(null);
    setOcrConfidence(null);
    setOcrProgress({active: true, pct: 8, label: 'Preparing offline OCR...'});
    try {
      const res = await runOfflineOCR(imgUrl, (pct, label) => {
        setOcrProgress({active: true, pct, label});
      });
      setExtractedText(res.text);
      setOcrConfidence(res.confidence);
      setOcrProgress({active: false, pct: 100, label: ''});
      if (!res.text) {
        setOcrError(
          'No clear wording detected yet. Try switching to High-Contrast B&W, rotating if sideways, or retaking closer with good lighting.',
        );
      }
    } catch (err) {
      setOcrProgress({active: false, pct: 0, label: ''});
      setOcrError(
        err instanceof Error
          ? `Offline OCR error: ${err.message}`
          : 'Could not extract wording from this image.',
      );
    }
  }, []);

  // Re-apply visual filter / rotation whenever user adjusts filter or rotation
  useEffect(() => {
    if (!rawCaptureUrl) return;
    let active = true;
    processScanImage(rawCaptureUrl, {
      filter: filterMode,
      rotationDeg,
      resolution,
    }).then((out) => {
      if (!active) return;
      setProcessedPhotoUrl(out.dataUrl);
      setPhotoDims({width: out.width, height: out.height});
    });
    return () => {
      active = false;
    };
  }, [rawCaptureUrl, filterMode, rotationDeg, resolution]);

  const beginScanFromDataUrl = useCallback(
    async (sourceUrl: string) => {
      setSavedSummary(null);
      setRawCaptureUrl(sourceUrl);
      setRotationDeg(0);
      setFilterMode('crisp');
      const processed = await processScanImage(sourceUrl, {
        filter: 'crisp',
        rotationDeg: 0,
        resolution,
      });
      setProcessedPhotoUrl(processed.dataUrl);
      setPhotoDims({width: processed.width, height: processed.height});
      await runOcrOnImage(processed.dataUrl);
    },
    [resolution, runOcrOnImage],
  );

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    playTapSound(soundEnabled);

    const spec = RESOLUTION_SPECS[resolution] ?? RESOLUTION_SPECS['1080p'];
    const targetLong = Math.max(spec.width, spec.height);
    const scale = Math.min(1, targetLong / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.round(video.videoWidth * scale));
    const h = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const capturedUrl = canvas.toDataURL('image/jpeg', 0.92);

    stopCamera();
    await beginScanFromDataUrl(capturedUrl);
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (baseName) setDocTitle(baseName);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        stopCamera();
        void beginScanFromDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopyText = async () => {
    if (!extractedText.trim()) return;
    try {
      await navigator.clipboard.writeText(extractedText);
      setCopiedNotice(true);
      playTapSound(soundEnabled);
      window.setTimeout(() => setCopiedNotice(false), 1800);
    } catch {
      // Fallback copy
      const ta = document.createElement('textarea');
      ta.value = extractedText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 1800);
    }
  };

  const handleDownloadWordOnly = async () => {
    const cleanName = (docTitle.trim() || 'scanned-notes')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const {blob} = await buildWordDocx(
      docTitle.trim() || 'Scanned Notes',
      extractedText.trim() || '(No wording extracted — refer to original scanned photo.)',
      `Scanned with Meridian PDA (${resolution}) · ${new Date().toLocaleString()}`,
    );
    triggerBlobDownload(`${cleanName || 'scanned-notes'}.docx`, blob);
    playSuccessSound(soundEnabled);
  };

  const ensureScanFolderId = (): string => {
    const existing = folders.find(
      (f) => f.name.toLowerCase() === SCAN_FOLDER_NAME.toLowerCase(),
    );
    if (existing) return existing.id;
    const newFolder: FileFolder = {
      id: `fld-scans-${Date.now()}`,
      name: SCAN_FOLDER_NAME,
      parentId: null,
      createdAt: Date.now(),
    };
    onSaveFolder(newFolder);
    return newFolder.id;
  };

  /**
   * Saves BOTH:
   * 1) The original visual photo (so diagrams/sketches/margin notes are preserved)
   * 2) A real Microsoft Word (.docx) document with all extracted wording
   * 3) An editable Note in the Notes app for immediate copying, editing, and study
   */
  const handleSaveDualBundle = async () => {
    if (!processedPhotoUrl) return;
    setSavingAll(true);
    try {
      const now = Date.now();
      const folderId = ensureScanFolderId();
      const title = docTitle.trim() || `Scanned Notes ${new Date().toLocaleDateString()}`;
      const slug =
        title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'scanned-notes';

      // 1. Save Original Scanned Photo to Files & Reader
      const photoId = `fil-scan-img-${now}`;
      const photoByteEstimate = Math.round((processedPhotoUrl.length * 3) / 4);
      const photoFile: StoredFileItem = {
        id: photoId,
        name: `${slug}-photo.jpg`,
        folderId,
        mimeType: 'image/jpeg',
        sizeBytes: photoByteEstimate,
        dataUrl: processedPhotoUrl,
        textPreview: extractedText.slice(0, 100000),
        notes: `Original scanned page (${photoDims ? `${photoDims.width}×${photoDims.height}` : resolution}). Paired with ${slug}.docx.`,
        createdAt: now,
        updatedAt: now,
      };
      onSaveFile(photoFile);

      // 2. Build & Save Real Microsoft Word (.docx) Document to Files & Reader
      const docxId = `fil-scan-docx-${now + 1}`;
      const docxResult = await buildWordDocx(
        title,
        extractedText.trim() || '(No wording extracted — see paired original photo.)',
        `Scanned with Meridian PDA · Original photo: ${photoFile.name} · ${new Date().toLocaleString()}`,
      );
      const wordFile: StoredFileItem = {
        id: docxId,
        name: `${slug}.docx`,
        folderId,
        mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        sizeBytes: docxResult.sizeBytes,
        dataUrl: docxResult.dataUrl,
        textPreview: extractedText.trim(),
        notes: `Extracted Word document paired with original photo (${photoFile.name}).`,
        createdAt: now + 1,
        updatedAt: now + 1,
      };
      onSaveFile(wordFile);

      // 3. Save Editable Note into Notes App
      const noteId = `note-scan-${now + 2}`;
      const noteContent = [
        extractedText.trim() || '(Tap Files -> Scanned Notes to view the original captured photo.)',
        '',
        '---',
        `Original Scan Photo: ${photoFile.name} (Files / ${SCAN_FOLDER_NAME})`,
        `Word Document: ${wordFile.name} (Files / ${SCAN_FOLDER_NAME})`,
      ].join('\n');

      onSaveNote({
        id: noteId,
        title,
        content: noteContent,
        folder: 'Reference',
        tags: ['scanned', 'class-notes'],
        pinned: false,
        createdAt: now + 2,
        updatedAt: now + 2,
      });

      setSavedSummary({photoId, docxId, noteId, folderId});
      playSuccessSound(soundEnabled);
    } finally {
      setSavingAll(false);
    }
  };

  const recentScans = useMemo(() => {
    const scanFolder = folders.find(
      (f) => f.name.toLowerCase() === SCAN_FOLDER_NAME.toLowerCase(),
    );
    return files
      .filter((f) => (scanFolder ? f.folderId === scanFolder.id : f.id.includes('scan')))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 6);
  }, [files, folders]);

  const handleResetScan = () => {
    setRawCaptureUrl(null);
    setProcessedPhotoUrl(null);
    setPhotoDims(null);
    setExtractedText('');
    setOcrConfidence(null);
    setOcrError(null);
    setSavedSummary(null);
  };

  return (
    <div className="space-y-5">
      {/* Top Camera Quality & Capture Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ScanText className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            Offline Document &amp; Notes Scanner
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Keeps the original photo AND extracts editable wording into Word (.docx) &amp; Notes — 100% offline, zero AI.
          </p>
        </div>

        {/* 480p / 720p / 1080p & 60Hz / 90Hz / Max Hz Selectors */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 rounded-lg"
            role="group"
            aria-label="Scanner resolution"
          >
            {(['480p', '720p', '1080p'] as CaptureResolution[]).map((res) => (
              <button
                key={res}
                type="button"
                onClick={() => handleSelectResolution(res)}
                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                  resolution === res
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {res}
              </button>
            ))}
          </div>

          <div
            className="flex items-center border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5 rounded-lg"
            role="group"
            aria-label="Camera frame rate"
          >
            {REFRESH_RATE_SPECS.map((spec) => (
              <button
                key={spec.hz}
                type="button"
                onClick={() => handleSelectRefreshRate(spec.hz)}
                title={spec.subtitle}
                className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors cursor-pointer ${
                  refreshRateTarget === spec.hz
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                {spec.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stage 1: Capture Viewfinder OR Photo Upload */}
      {!processedPhotoUrl ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
          <div className="relative bg-slate-950 aspect-[4/3] sm:aspect-[16/9] max-h-[460px] w-full flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />

            {/* Precision Document Corner Framing Guides when camera is live */}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-6 sm:inset-10">
                <span className="absolute top-0 left-0 h-8 w-8 border-t-2 border-l-2 border-cyan-400" />
                <span className="absolute top-0 right-0 h-8 w-8 border-t-2 border-r-2 border-cyan-400" />
                <span className="absolute bottom-0 left-0 h-8 w-8 border-b-2 border-l-2 border-cyan-400" />
                <span className="absolute bottom-0 right-0 h-8 w-8 border-b-2 border-r-2 border-cyan-400" />
                {liveTrackInfo && (
                  <span className="absolute top-2 right-2 bg-black/65 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                    {liveTrackInfo}
                  </span>
                )}
              </div>
            )}

            {!cameraActive && (
              <div className="p-8 text-center max-w-md space-y-4">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                  <Camera className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Scan Class Notes, Pages &amp; Handouts
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    Snap a picture of your friend&apos;s notes or upload any photo. Meridian keeps the full picture for diagrams and pulls out all the wording into editable text &amp; Word (.docx).
                  </p>
                </div>

                {cameraError && (
                  <div className="rounded-xl bg-amber-950/60 border border-amber-700/50 px-3.5 py-2.5 text-xs text-amber-200">
                    {cameraError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 transition-colors cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    Open {resolution} Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    Upload Photo
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Camera Shutter Bar */}
          {cameraActive && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-4 py-3">
              <button
                type="button"
                onClick={handleFlipCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <SwitchCamera className="h-4 w-4" />
                Flip Camera
              </button>

              <button
                type="button"
                onClick={() => void handleCaptureFrame()}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-cyan-500 shadow-sm cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Capture &amp; Extract Text
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleUploadPhoto}
            className="hidden"
          />
        </div>
      ) : (
        /* Stage 2: Dual-Output Workspace (Original Picture + Extracted Text / Word .docx) */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Output 1: Original Scanned Photo */}
          <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  1. Original Picture
                </span>
                {photoDims && (
                  <span className="font-mono text-[11px] text-slate-400">
                    {photoDims.width}×{photoDims.height}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                  title="Rotate 90°"
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Rotate
                </button>
                <button
                  type="button"
                  onClick={handleResetScan}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  New Scan
                </button>
              </div>
            </div>

            <div className="bg-slate-100 dark:bg-slate-950 p-3 flex items-center justify-center min-h-[260px] max-h-[420px] overflow-auto">
              <img
                src={processedPhotoUrl}
                alt="Scanned page preview"
                className="max-h-[390px] w-auto object-contain rounded-lg shadow-sm"
              />
            </div>

            {/* Image Enhancement Filter Strip */}
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 px-4 py-2.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    {id: 'original', label: 'Original Color'},
                    {id: 'crisp', label: 'Crisp Scan'},
                    {id: 'bw', label: 'High-Contrast B&W'},
                  ] as Array<{id: ScanFilterMode; label: string}>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      setFilterMode(f.id);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      filterMode === f.id
                        ? 'bg-slate-900 dark:bg-slate-700 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={ocrProgress.active}
                onClick={() => processedPhotoUrl && void runOcrOnImage(processedPhotoUrl)}
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${ocrProgress.active ? 'animate-spin' : ''}`} />
                Re-Read Text
              </button>
            </div>
          </section>

          {/* Output 2: Extracted Editable Text + Word (.docx) Export */}
          <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  2. Extracted Wording (Editable &amp; Word .docx)
                </span>
                {ocrConfidence !== null && !ocrProgress.active && (
                  <span className="font-mono text-[11px] text-slate-400">
                    {ocrConfidence}% clarity
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  disabled={!extractedText.trim()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  {copiedNotice ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Text
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={!extractedText.trim()}
                  onClick={() => startReadingTextAloud(docTitle || 'Scanned Notes', extractedText)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Read Aloud
                </button>
              </div>
            </div>

            <div className="p-4 flex-1 flex flex-col gap-3">
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="Document title (e.g. Biology Chapter 4 Notes)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-display text-sm font-semibold text-slate-900 dark:text-white focus:border-cyan-500 focus:outline-none"
              />

              {ocrProgress.active && (
                <div className="rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/70 dark:bg-cyan-950/30 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-cyan-800 dark:text-cyan-200">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {ocrProgress.label}
                    </span>
                    <span className="font-mono tabular-nums">{ocrProgress.pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-cyan-200/70 dark:bg-cyan-900 overflow-hidden">
                    <div
                      className="h-full bg-cyan-600 transition-all duration-200"
                      style={{width: `${ocrProgress.pct}%`}}
                    />
                  </div>
                </div>
              )}

              {ocrError && (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  {ocrError}
                </div>
              )}

              <textarea
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                placeholder="Extracted wording appears here so you can edit, copy, paste, or save as a Word (.docx) document..."
                className="flex-1 min-h-[220px] w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-none"
              />

              {/* Dual-Output Save Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={savingAll || ocrProgress.active}
                  onClick={() => void handleSaveDualBundle()}
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 cursor-pointer"
                >
                  {savingAll ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Save Photo + Word (.docx) + Note
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadWordOnly()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FileDown className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Download Word (.docx)
                </button>
              </div>

              {savedSummary && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                  <span className="font-medium">
                    Saved original photo, Word (.docx) file, and editable Note!
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('files', {
                          folderId: savedSummary.folderId,
                          itemId: savedSummary.docxId,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-white font-medium hover:bg-emerald-700 cursor-pointer"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Open Word Doc
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('notes', {itemId: savedSummary.noteId})}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/50 px-2.5 py-1 font-medium hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                    >
                      Open Note
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Recent Scanned Files Strip */}
      {recentScans.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Scanned Photos &amp; Word Docs
            </h3>
            <button
              type="button"
              onClick={() => {
                const scanFolder = folders.find(
                  (f) => f.name.toLowerCase() === SCAN_FOLDER_NAME.toLowerCase(),
                );
                onNavigate('files', {folderId: scanFolder?.id ?? null});
              }}
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Open Folder
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentScans.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() =>
                  onNavigate('files', {folderId: file.folderId, itemId: file.id})
                }
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-2.5 text-left hover:border-cyan-500/60 transition-colors cursor-pointer"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                  {file.mimeType.startsWith('image/') ? (
                    <ImageIcon className="h-5 w-5" />
                  ) : (
                    <FileText className="h-5 w-5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {file.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {formatBytes(file.sizeBytes)} · {new Date(file.updatedAt).toLocaleDateString()}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
