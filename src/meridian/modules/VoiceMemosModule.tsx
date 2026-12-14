import React, {useEffect, useRef, useState} from 'react';
import {Download, Mic, Square, Trash2} from 'lucide-react';
import type {VoiceMemoItem} from '../types/pda';

export interface VoiceMemoAutoRecordTrigger {
  id: number;
  title?: string;
}

interface VoiceMemosModuleProps {
  memos: VoiceMemoItem[];
  onSaveMemo: (memo: VoiceMemoItem) => void;
  onDeleteMemo: (id: string) => void;
  autoRecordTrigger?: VoiceMemoAutoRecordTrigger | null;
}

export const VoiceMemosModule: React.FC<VoiceMemosModuleProps> = ({
  memos,
  onSaveMemo,
  onDeleteMemo,
  autoRecordTrigger,
}) => {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const titleDraftRef = useRef('');
  const handledTriggerIdRef = useRef<number | null>(null);

  useEffect(() => {
    titleDraftRef.current = titleDraft;
  }, [titleDraft]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement>(null);

  const cleanupAudio = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => cleanupAudio();
  }, []);

  const drawWaveform = (analyser: AnalyserNode) => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bufferLen = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLen);

    const render = () => {
      rafRef.current = requestAnimationFrame(render);
      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const bars = 48;
      const barWidth = canvas.width / bars;
      ctx.fillStyle = '#3B82F6';

      for (let i = 0; i < bars; i++) {
        const v = dataArray[Math.floor((i / bars) * bufferLen)] / 255;
        const h = Math.max(4, v * (canvas.height - 8));
        const x = i * barWidth + 2;
        const y = (canvas.height - h) / 2;
        ctx.fillRect(x, y, Math.max(2, barWidth - 4), h);
      }
    };
    render();
  };

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg('Audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      drawWaveform(analyser);

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      elapsedRef.current = 0;
      setElapsedSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, {type: mimeType});
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          const now = Date.now();
          onSaveMemo({
            id: `vm-${now}`,
            title:
              titleDraftRef.current.trim() ||
              `Voice Memo · ${new Date(now).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`,
            durationSec: Math.max(1, elapsedRef.current),
            mimeType,
            audioDataUrl: dataUrl,
            notes: '',
            createdAt: now,
          });
          setTitleDraft('');
          titleDraftRef.current = '';
        };
        reader.readAsDataURL(blob);
        cleanupAudio();
      };

      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);
      }, 1000);
    } catch {
      setErrorMsg('Microphone permission was denied or no microphone was detected.');
      cleanupAudio();
    }
  };

  const stopRecording = () => {
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupAudio();
    }
  };

  useEffect(() => {
    if (!autoRecordTrigger || handledTriggerIdRef.current === autoRecordTrigger.id) return;
    handledTriggerIdRef.current = autoRecordTrigger.id;
    if (autoRecordTrigger.title) {
      setTitleDraft(autoRecordTrigger.title);
      titleDraftRef.current = autoRecordTrigger.title;
    }
    if (!recording) {
      startRecording();
    }
  }, [autoRecordTrigger]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleDownload = (memo: VoiceMemoItem) => {
    const ext = memo.mimeType.includes('mp4') ? 'm4a' : 'webm';
    const a = document.createElement('a');
    a.href = memo.audioDataUrl;
    a.download = `${memo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Recorder Deck */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 flex-1">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Offline Voice Recorder
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record spoken notes, reminders, and ideas directly into local IndexedDB storage.
            </p>
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="Optional memo title before recording..."
              className="mt-2 h-9 w-full max-w-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-4">
            <div className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {formatDuration(elapsedSec)}
            </div>
            {recording ? (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="h-4 w-4 fill-white" />
                Stop & Save
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Mic className="h-4 w-4" />
                Record Memo
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
          <canvas
            ref={waveCanvasRef}
            width={720}
            height={64}
            className="h-14 w-full block"
          />
        </div>

        {errorMsg && (
          <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
            {errorMsg}
          </p>
        )}
      </section>

      {/* Recorded Library */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800/80">
        {memos.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No voice memos recorded yet. Tap Record Memo above to capture your first audio note.
          </div>
        ) : (
          memos.map((memo) => (
            <div key={memo.id} className="p-4 lg:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <input
                    type="text"
                    value={memo.title}
                    onChange={(e) => onSaveMemo({...memo, title: e.target.value})}
                    className="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-white focus:outline-none"
                  />
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {new Date(memo.createdAt).toLocaleString()} · {formatDuration(memo.durationSec)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDownload(memo)}
                    aria-label={`Download ${memo.title}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMemo(memo.id)}
                    aria-label={`Delete ${memo.title}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <audio controls src={memo.audioDataUrl} className="w-full h-10" />

              <input
                type="text"
                value={memo.notes}
                onChange={(e) => onSaveMemo({...memo, notes: e.target.value})}
                placeholder="Add transcript or quick context note..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
              />
            </div>
          ))
        )}
      </section>
    </div>
  );
};
