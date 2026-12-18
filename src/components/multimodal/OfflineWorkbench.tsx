import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Monitor,
  SwitchCamera,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  ImagePlus,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Square,
  ShieldCheck,
} from 'lucide-react';
import {
  OfflineAssistantMode,
  OfflineAssistantResponse,
  runOfflineAssistant,
} from '../../lib/multimodal/offlineAssistant';
import {
  OfflineAudiobookSpeaker,
  buildProsodySegments,
  loadPronunciationRules,
} from '../../lib/multimodal/audiobookSpeechEngine';

type VisionSource = 'camera' | 'screen';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const ASSISTANT_MODES: Array<{
  id: OfflineAssistantMode;
  label: string;
  description: string;
}> = [
  {
    id: 'understand',
    label: 'Understand From My Books',
    description:
      'Pulls multi-pillar context from your local PDFs/EPUBs and speaks back a clear synthesis.',
  },
  {
    id: 'mirror',
    label: 'Check My Explanation',
    description:
      'Explain an idea out loud—reflects back what came across and checks gaps against your books.',
  },
  {
    id: 'concordance',
    label: 'Concordance (KWIC)',
    description:
      'Scans every locally indexed page and displays every occurrence of a word in context.',
  },
];

interface OfflineWorkbenchProps {
  vaultBookCount: number;
  selectedExternalQuery?: { query: string; nonce: number } | null;
}

export function OfflineWorkbench({
  vaultBookCount,
  selectedExternalQuery,
}: OfflineWorkbenchProps) {
  const [assistantMode, setAssistantMode] =
    useState<OfflineAssistantMode>('understand');
  const [visionSource, setVisionSource] = useState<VisionSource>('camera');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [streamActive, setStreamActive] = useState(false);
  const [frozenImageUrl, setFrozenImageUrl] = useState<string | null>(null);
  const [visualLabel, setVisualLabel] = useState<string>('');
  const [visionError, setVisionError] = useState<string | null>(null);

  // Voice & Prompt State (100% On-Device)
  const [promptInput, setPromptInput] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>(
    []
  );
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [showPipeline, setShowPipeline] = useState(false);
  const [response, setResponse] = useState<OfflineAssistantResponse | null>(
    null
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speakerRef = useRef<OfflineAudiobookSpeaker | null>(null);

  useEffect(() => {
    speakerRef.current = new OfflineAudiobookSpeaker();
    return () => {
      speakerRef.current?.stop();
    };
  }, []);

  // Load device-installed speech synthesis voices locally
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis
        .getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith('en'));
      setAvailableVoices(voices);
      if (!selectedVoiceName && voices.length > 0) {
        const localVoice = voices.find((v) => v.localService) ?? voices[0];
        setSelectedVoiceName(localVoice.name);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [selectedVoiceName]);

  // Allow pasting a phone/desktop screenshot directly via Ctrl+V / Cmd+V
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const blob = items[i].getAsFile();
          if (!blob) continue;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result !== 'string') return;
            stopVideoStream();
            setVisionSource('screen');
            setFrozenImageUrl(reader.result);
            setVisualLabel('Pasted Phone / Screen Capture');
            setVisionError(null);
          };
          reader.readAsDataURL(blob);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // Trigger query when user clicks a pillar or example from below
  useEffect(() => {
    if (!selectedExternalQuery?.query) return;
    setPromptInput(selectedExternalQuery.query);
    executeOfflineQuery(selectedExternalQuery.query, assistantMode);
  }, [selectedExternalQuery]);

  const stopVideoStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
  };

  useEffect(() => {
    return () => {
      stopVideoStream();
      recognitionRef.current?.stop();
    };
  }, []);

  const stopSpeaking = () => {
    speakerRef.current?.stop();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  const speakLocally = (text: string) => {
    if (!speakerRef.current) return;
    const customRules = loadPronunciationRules();
    const segments = buildProsodySegments(text, 'nonfiction', customRules);
    if (segments.length === 0) return;
    setIsSpeaking(true);
    speakerRef.current.speakSegments(segments, 0, {
      voiceName: selectedVoiceName,
      baseRate: 1.02,
      onSegmentStart: () => setIsSpeaking(true),
      onComplete: () => setIsSpeaking(false),
      onStop: () => setIsSpeaking(false),
    });
  };

  const startVisionFeed = async (
    target: VisionSource,
    facing: 'environment' | 'user' = facingMode
  ) => {
    stopVideoStream();
    setFrozenImageUrl(null);
    setVisionError(null);
    setVisionSource(target);

    try {
      if (target === 'screen') {
        if (
          navigator.mediaDevices &&
          typeof navigator.mediaDevices.getDisplayMedia === 'function'
        ) {
          const displayStream = await navigator.mediaDevices.getDisplayMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
          streamRef.current = displayStream;
          displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
            stopVideoStream();
          });
          if (videoRef.current) {
            videoRef.current.srcObject = displayStream;
            await videoRef.current.play().catch(() => {});
          }
          setStreamActive(true);
          setVisualLabel('Live Device Screen View');
        } else {
          setVisionError(
            'Live OS screen capture is restricted on this mobile browser—tap "Load Screenshot" below or paste an image to inspect what is on your phone completely offline.'
          );
        }
      } else {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = camStream;
        if (videoRef.current) {
          videoRef.current.srcObject = camStream;
          await videoRef.current.play().catch(() => {});
        }
        setStreamActive(true);
        setVisualLabel(
          facing === 'environment' ? 'Real-World Rear Camera' : 'Front Camera'
        );
      }
    } catch {
      setVisionError(
        target === 'screen'
          ? 'Screen view was closed or is unavailable here. Tap "Load Screenshot" to inspect any saved image offline.'
          : 'Live preview is unavailable on this device or permission was declined. Tap "Take Photo" to snap with your native camera or load a photo offline.'
      );
    }
  };

  const handleFlipCamera = async () => {
    const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextFacing);
    if (streamActive && visionSource === 'camera') {
      await startVisionFeed('camera', nextFacing);
    }
  };

  const handleFreezeFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', 0.85);
    stopVideoStream();
    setFrozenImageUrl(url);
    setVisualLabel(
      visionSource === 'screen'
        ? 'Frozen Screen Capture'
        : 'Frozen Camera Frame'
    );
  };

  const handleUploadLocalImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      stopVideoStream();
      setFrozenImageUrl(reader.result);
      setVisualLabel(file.name);
      setVisionError(null);
    };
    reader.readAsDataURL(file);
  };

  const executeOfflineQuery = async (
    text: string,
    mode: OfflineAssistantMode
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    stopSpeaking();
    setRunning(true);
    try {
      const result = await runOfflineAssistant(
        trimmed,
        mode,
        visualLabel || null
      );
      setResponse(result);
      if (autoSpeak) {
        speakLocally(result.spokenSummary);
      }
    } finally {
      setRunning(false);
    }
  };

  const toggleVoiceCapture = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    // Interrupt current voice playback immediately when user starts talking
    stopSpeaking();

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVisionError(
        'On-device speech recognition is not exposed by this browser—type your question or explanation below and I will still answer and speak back locally.'
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.continuous = false;
    recognitionRef.current = rec;
    setIsListening(true);

    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript ?? '';
      if (spoken) {
        setPromptInput(spoken);
        executeOfflineQuery(spoken, assistantMode);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4 min-w-0 overflow-x-hidden">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-slate-900">
              Offline Sounding Board
            </h3>
            <button
              type="button"
              aria-label="Toggle workbench tips"
              aria-expanded={showPipeline}
              onClick={() => setShowPipeline((p) => !p)}
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition-colors cursor-pointer ${
                showPipeline
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-slate-500'
              }`}
            >
              ?
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {vaultBookCount} saved book{vaultBookCount === 1 ? '' : 's'} · 100% on-device
          </p>
        </div>

        {/* Voice Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {availableVoices.length > 0 && (
            <select
              aria-label="Local device voice"
              value={selectedVoiceName}
              onChange={(e) => setSelectedVoiceName(e.target.value)}
              className="max-w-[180px] truncate px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800"
            >
              {availableVoices.map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} {v.localService ? '(Local)' : ''}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setAutoSpeak((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoSpeak
                ? 'bg-sky-50 border-sky-300 text-sky-900'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Auto-Speak: {autoSpeak ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {showPipeline && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-slate-700">
          <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>
            Every lookup, explanation check, camera preview, and voice readback executes strictly on your device with zero internet calls.
          </span>
        </div>
      )}

      {/* 3 On-Device Assistant Focus Modes */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {ASSISTANT_MODES.map((m) => {
          const active = assistantMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              title={m.description}
              onClick={() => setAssistantMode(m.id)}
              className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'border-sky-600 bg-sky-50/60 text-slate-900'
                  : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-slate-300'
              }`}
            >
              <div className="text-xs font-semibold text-slate-900">
                {m.label}
              </div>
              {showPipeline && (
                <div className="text-[11px] text-slate-600 leading-snug mt-0.5">
                  {m.description}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Two-Zone Offline Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch min-w-0">
        {/* Left Zone: Dual Visual Mode (Real-World Camera vs Phone / Screen View) */}
        <div className="lg:col-span-6 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div
              role="tablist"
              aria-label="Offline visual source"
              className="grid w-full grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl sm:inline-flex sm:w-auto sm:items-center"
            >
              <button
                role="tab"
                aria-selected={visionSource === 'camera'}
                type="button"
                onClick={() => {
                  setVisionSource('camera');
                  setVisionError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors cursor-pointer text-center ${
                  visionSource === 'camera'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Real-World Camera
              </button>
              <button
                role="tab"
                aria-selected={visionSource === 'screen'}
                type="button"
                onClick={() => {
                  setVisionSource('screen');
                  setVisionError(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded-lg transition-colors cursor-pointer text-center ${
                  visionSource === 'screen'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                Phone / Screen View
              </button>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              {visionSource === 'camera' && (
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SwitchCamera className="w-3.5 h-3.5" aria-hidden="true" />
                  {facingMode === 'environment' ? 'Rear' : 'Front'}
                </button>
              )}
              <button
                type="button"
                data-testid="workbench-take-photo-btn"
                onClick={() => nativeCameraInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  visionSource === 'camera' && visionError
                    ? 'bg-emerald-600 text-white border border-emerald-700 shadow-sm hover:bg-emerald-700'
                    : 'text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                Take Photo
              </button>
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-800 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                Load Screenshot
              </button>
              <input
                ref={nativeCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleUploadLocalImage}
                className="hidden"
              />
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadLocalImage}
                className="hidden"
              />
            </div>
          </div>

          {/* Local Camera / Screen Stage */}
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-900 flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-contain ${
                streamActive ? 'block' : 'hidden'
              }`}
            />
            {frozenImageUrl && (
              <img
                src={frozenImageUrl}
                alt={visualLabel || 'Captured local image'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            )}
            <canvas ref={canvasRef} className="hidden" />

            {!streamActive && !frozenImageUrl && (
              <div className="text-center px-6 py-8 max-w-sm space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 mx-auto flex items-center justify-center text-slate-300">
                  {visionSource === 'screen' ? (
                    <Monitor className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Camera className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                <h4 className="text-base font-semibold text-white">
                  {visionSource === 'screen'
                    ? 'Offline Phone / Screen Reference View'
                    : 'Offline Real-World Camera View'}
                </h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {visionSource === 'screen'
                    ? 'Open a local live screen preview, load a phone screenshot, or paste (Ctrl+V) to keep what you are reading in view while querying your offline books.'
                    : 'Take a photo or open your device camera locally with zero internet to scan pages, notes, or diagrams offline.'}
                </p>
                {visionSource === 'camera' && visionError && (
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => nativeCameraInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold shadow hover:bg-emerald-400 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" aria-hidden="true" />
                      Take Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold hover:bg-white/25 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      Choose Photo
                    </button>
                  </div>
                )}
              </div>
            )}

            {(streamActive || frozenImageUrl) && (
              <div className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-slate-950/75 text-white text-xs font-mono">
                {visualLabel || 'Local Viewport'} · Offline Only
              </div>
            )}
          </div>

          {/* Viewport Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex flex-wrap items-center gap-2">
              {!streamActive ? (
                visionSource === 'camera' && visionError ? (
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    Take Photo
                  </button>
                ) : (
                <button
                  type="button"
                  onClick={() => startVisionFeed(visionSource)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {visionSource === 'screen' ? (
                    <>
                      <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                      Start Screen View
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                      Start Camera
                    </>
                  )}
                </button>
                )
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleFreezeFrame}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Freeze Frame
                  </button>
                  <button
                    type="button"
                    onClick={stopVideoStream}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
                    Stop Feed
                  </button>
                </>
              )}
              {frozenImageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setFrozenImageUrl(null);
                    setVisualLabel('');
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Clear Frame
                </button>
              )}
            </div>

            <span className="text-[11px] text-slate-500">
              No video leaves your device
            </span>
          </div>

          {visionError && (
            <div className="p-3 bg-slate-100 border border-slate-200 rounded-xl flex items-start gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
              <span>{visionError}</span>
            </div>
          )}
        </div>

        {/* Right Zone: On-Device Sounding Board Input + Local Book Synthesis / Mirror / Concordance */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-4 border border-slate-200 rounded-xl p-5 bg-slate-50/40">
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                executeOfflineQuery(promptInput, assistantMode);
              }}
              className="space-y-3"
            >
              <label
                htmlFor="offline-assistant-input"
                className="block text-xs font-medium text-slate-700"
              >
                {assistantMode === 'mirror'
                  ? 'Explain the idea in your own words (speak or type)—I will reflect back what came across and check it against your books:'
                  : assistantMode === 'concordance'
                    ? 'Enter a word or phrase to see every Key-Word-In-Context occurrence across your offline library:'
                    : 'Ask about what you are looking at (speak or type) to pull directly from your local reference books:'}
              </label>
              <textarea
                id="offline-assistant-input"
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder={
                  assistantMode === 'mirror'
                    ? 'Example: "From what I understand, a thesaurus is different from a dictionary because you start with an idea and look for the word..."'
                    : assistantMode === 'concordance'
                      ? 'Example: "etymology" or "collocation" or any word in your PDFs...'
                      : 'Example: "What is the difference between a lexicon, a glossary, and a dictionary?"'
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600/30 focus:border-sky-600 resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleVoiceCapture}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isListening
                        ? 'bg-red-600 border-red-600 text-white'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                        Listening...
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        Speak Input
                      </>
                    )}
                  </button>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={stopSpeaking}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                      Interrupt Voice
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={running || !promptInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {assistantMode === 'mirror'
                    ? 'Check My Explanation'
                    : assistantMode === 'concordance'
                      ? 'Run Concordance'
                      : 'Search & Speak'}
                </button>
              </div>
            </form>

            {/* Quick Local Starter Prompts */}
            {!response && (
              <div className="space-y-2 pt-2">
                <div className="text-[11px] font-medium text-slate-500">
                  Try an instant offline query right now:
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    'How is a lexicon different from a dictionary and a glossary?',
                    'What is a florilegium versus an anthology?',
                    'Explain how a concordance works',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setPromptInput(q);
                        executeOfflineQuery(q, assistantMode);
                      }}
                      className="text-left text-xs px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-700 hover:border-sky-400 hover:text-slate-900 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Local On-Device Response Area */}
            {response && (
              <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
                <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900">
                      {response.headline}
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500 tabular-nums">
                      <span>{response.latencyMs} ms local</span>
                      <button
                        type="button"
                        onClick={() =>
                          isSpeaking
                            ? stopSpeaking()
                            : speakLocally(response.spokenSummary)
                        }
                        className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-sans font-medium cursor-pointer"
                      >
                        {isSpeaking ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                            Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Speak
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Mirror Mode Structured Breakdown */}
                  {response.reflectionPoints ? (
                    <div className="space-y-3 text-xs">
                      <div className="p-3 bg-sky-50/70 border border-sky-200 rounded-lg text-slate-800 leading-relaxed">
                        <div className="font-semibold text-sky-950 mb-1">
                          What came across clearly
                        </div>
                        {response.reflectionPoints.whatCameAcross}
                      </div>

                      {response.reflectionPoints.verifiedTerms.length > 0 && (
                        <div className="flex items-start gap-2 text-slate-700">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <strong className="text-slate-900">
                              Matched in your books:{' '}
                            </strong>
                            {response.reflectionPoints.verifiedTerms.join(', ')}
                          </div>
                        </div>
                      )}

                      {response.reflectionPoints.conceptsToExploreNext.length >
                        0 && (
                        <div className="flex items-start gap-2 text-slate-700">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <div>
                            <strong className="text-slate-900">
                              Related concepts in your reference text you didn&apos;t mention yet:{' '}
                            </strong>
                            {response.reflectionPoints.conceptsToExploreNext.join(
                              ', '
                            )}
                          </div>
                        </div>
                      )}

                      {response.reflectionPoints.wordingSuggestions.length >
                        0 && (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-slate-700">
                          <div className="font-semibold text-slate-900">
                            Dictionary / Thesaurus Nuance
                          </div>
                          {response.reflectionPoints.wordingSuggestions.map(
                            (w, i) => (
                              <p key={i}>{w}</p>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {response.spokenSummary}
                    </p>
                  )}
                </div>

                {/* Concordance KWIC Rows */}
                {response.concordanceHits.length > 0 && (
                  <div className="space-y-2">
                    {response.concordanceHits.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 bg-white border border-slate-200 rounded-lg text-xs space-y-1"
                      >
                        <div className="text-[11px] font-mono text-slate-500">
                          {c.bookTitle} · {c.pillarLabel} · {c.pageOrSection}
                        </div>
                        <div className="text-slate-700 font-mono leading-relaxed">
                          <span>{c.leftContext}</span>
                          <mark className="bg-sky-100 text-sky-950 font-semibold px-1 rounded">
                            {c.keyword}
                          </mark>
                          <span>{c.rightContext}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Cited Local Passages */}
                {response.sourceHits.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Cited Local Sources
                    </div>
                    {response.sourceHits.slice(0, 4).map((hit) => (
                      <div
                        key={hit.chunk.id}
                        className="p-3 bg-white border border-slate-200 rounded-lg space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-800">
                            {hit.chunk.bookTitle} · {hit.chunk.heading}
                          </span>
                          <span className="font-mono shrink-0">
                            {hit.chunk.pageOrSection}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {hit.chunk.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
            Strictly offline architecture: your books, questions, and voice stay
            on this device.
          </div>
        </div>
      </div>
    </div>
  );
}
