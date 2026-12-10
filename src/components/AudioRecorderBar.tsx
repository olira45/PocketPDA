import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Trash2 } from 'lucide-react';
import { saveNoteMediaBlob, useResolvedMediaUrl } from '../lib/media-vault';
import { prepareNativeAudioCapture } from '../lib/platform-bridge';
import { stopListening, stopSpeaking } from '../lib/voice-service';

interface AudioRecorderBarProps {
  audioDataUrl?: string;
  inkTimestamps?: number[];
  isDark: boolean;
  onAudioChange: (nextAudioDataUrl?: string) => void;
  onRecordingTick?: (isRecording: boolean, elapsedMs: number) => void;
}

export function formatAudioMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function AudioRecorderBar({
  audioDataUrl,
  inkTimestamps = [],
  isDark,
  onAudioChange,
  onRecordingTick,
}: AudioRecorderBarProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playMs, setPlayMs] = useState(0);
  const [status, setStatus] = useState('');
  const resolvedAudioUrl = useResolvedMediaUrl(audioDataUrl);

  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const startAtRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
        try {
          mediaRecRef.current.stop();
        } catch {}
      }
      streamRef.current?.getTracks().forEach(t => t.stop());
    };
  }, []);

  async function startRecording() {
    setStatus('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatus('Audio recording is unavailable on this browser.');
      return;
    }
    try {
      // Stop any active TTS utterance and allow Android audio focus to settle before opening the mic
      if(mediaRecRef.current&&(mediaRecRef.current.state==='recording'||mediaRecRef.current.state==='paused')){try{mediaRecRef.current.stop();}catch{}}
      mediaRecRef.current=null;streamRef.current?.getTracks().forEach(t=>t.stop());streamRef.current=null;stopSpeaking();stopListening();
      prepareNativeAudioCapture();
      await new Promise<void>(r=>window.setTimeout(r,220));
      let stream:MediaStream;
      try{stream=await navigator.mediaDevices.getUserMedia({audio:true});}
      catch(e1){const ei=`${(e1 as Error)?.name||''} ${(e1 as Error)?.message||''}`;if(/NotReadable|Abort|audio source|TrackStart/i.test(ei)){await new Promise<void>(r=>window.setTimeout(r,250));stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});}else throw e1;}
      streamRef.current=stream;
      const mimeType=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(t=>{try{return typeof MediaRecorder.isTypeSupported==='function'&&MediaRecorder.isTypeSupported(t);}catch{return false;}})||'';
      let rec:MediaRecorder;try{rec=mimeType?new MediaRecorder(stream,{mimeType}):new MediaRecorder(stream);}catch{rec=new MediaRecorder(stream);}
      chunksRef.current = [];
      rec.ondataavailable = ev => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        void saveNoteMediaBlob('audio', blob)
          .then(ref => {
            if (ref) onAudioChange(ref);
          })
          .catch(() => {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onAudioChange(reader.result);
              }
            };
            reader.readAsDataURL(blob);
          });
        setRecording(false);
        onRecordingTick?.(false, 0);
      };
      mediaRecRef.current = rec;
      startAtRef.current = Date.now();
      setElapsedMs(0);
      setRecording(true);
      onRecordingTick?.(true, 0);
      rec.start(250);
      timerRef.current = window.setInterval(() => {
        const ms = Date.now() - startAtRef.current;
        setElapsedMs(ms);
        onRecordingTick?.(true, ms);
      }, 250);
    } catch (err) {
      if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null; }
      streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null; mediaRecRef.current = null;
      setRecording(false); onRecordingTick?.(false, 0);
      const msg = (err as Error)?.message || '';
      if (/denied|permission|notallowed/i.test(msg)) {
        setStatus('Microphone permission was denied. Enable Microphone access for Pocket PDA in device settings and try again.');
      } else if (/notfound|device/i.test(msg)) {
        setStatus('No active microphone was detected for lecture recording.');
      } else {
        setStatus(msg || 'Microphone capture could not start.');
      }
    }
  }

  function stopRecording() {
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
  }

  function togglePlayback() {
    const el = audioElRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play();
      setPlaying(true);
    }
  }

  function seekToMs(ms: number) {
    const el = audioElRef.current;
    if (!el || !audioDataUrl) return;
    const sec = Math.max(0, ms / 1000);
    if (el.readyState === 0) {
      pendingSeekRef.current = sec;
    } else {
      try { el.currentTime = sec; } catch {}
    }
    setPlayMs(ms);
    if (el.paused) {
      void el.play().catch(() => {});
      setPlaying(true);
    }
  }

  // Show up to 6 distinct ink stroke timestamps so a student can jump right to handwriting moments
  const distinctMarkers = Array.from(
    new Set(
      inkTimestamps
        .filter(ms => typeof ms === 'number' && ms >= 0)
        .map(ms => Math.floor(ms / 3000) * 3000)
    )
  ).slice(0, 6);

  return (
    <div
      className={`rounded-xl border p-2.5 text-xs ${
        isDark ? 'border-white/10 bg-[#1a221d] text-[#d8e3db]' : 'border-[#45695a]/20 bg-[#f6fbf8] text-[#284035]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          Lecture Audio + Ink Sync
          {recording ? ` • REC ${formatAudioMs(elapsedMs)}` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-1 rounded-lg bg-[#45695a] px-2.5 py-1 font-semibold text-white hover:bg-[#38574a]"
            >
              <Mic className="h-3.5 w-3.5" />
              {audioDataUrl ? 'Re-record' : 'Record Lecture'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white"
            >
              <Square className="h-3 w-3" />
              Stop ({formatAudioMs(elapsedMs)})
            </button>
          )}
          {audioDataUrl && !recording && (
            <>
              <button
                type="button"
                onClick={togglePlayback}
                className="inline-flex items-center gap-1 rounded-lg border border-[#45695a]/30 bg-white text-[#1f2f28] dark:bg-[#1e2d26] dark:text-[#e6e4d8] px-2.5 py-1 font-semibold text-[#2b4439]"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? formatAudioMs(playMs) : 'Play'}
              </button>
              <button
                type="button"
                aria-label="Remove recorded audio"
                onClick={() => {
                  onAudioChange(undefined);
                  onRecordingTick?.(false, 0);
                  setPlaying(false);
                  setPlayMs(0);
                }}
                className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {resolvedAudioUrl && (
        <audio
          ref={audioElRef}
          src={resolvedAudioUrl}
          preload="metadata"
          onLoadedMetadata={e => {
            if (pendingSeekRef.current !== null) {
              try { e.currentTarget.currentTime = pendingSeekRef.current; } catch {}
              pendingSeekRef.current = null;
            }
          }}
          onTimeUpdate={e => setPlayMs(Math.round(e.currentTarget.currentTime * 1000))}
          onEnded={() => setPlaying(false)}
          className="hidden"
        />
      )}

      {distinctMarkers.length > 0 && audioDataUrl && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="opacity-75">Ink markers:</span>
          {distinctMarkers.map(ms => (
            <button
              key={ms}
              type="button"
              onClick={() => seekToMs(ms)}
              className="rounded-md bg-[#45695a]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#36594d] hover:bg-[#45695a]/25 dark:text-[#b7d6c6]"
            >
              @{formatAudioMs(ms)}
            </button>
          ))}
        </div>
      )}

      {recording && (
        <p className="mt-1.5 text-[11px] opacity-80">
          Write on the ink pad below while recording—every stroke captures an audio timestamp automatically.
        </p>
      )}
      {status && <p className="mt-1.5 text-[11px] text-rose-500">{status}</p>}
    </div>
  );
}
