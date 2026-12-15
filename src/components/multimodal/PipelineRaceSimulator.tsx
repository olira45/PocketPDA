import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Hand, CheckCircle2, Clock } from 'lucide-react';

interface StageDef {
  id: string;
  label: string;
  startMs: number;
  endMs: number;
  detail: string;
}

const CHAINED_STAGES: StageDef[] = [
  {
    id: 'stt',
    label: '1. Speech-to-Text',
    startMs: 0,
    endMs: 1400,
    detail: 'Transcribing voice audio into text',
  },
  {
    id: 'vision',
    label: '2. Vision Captioner',
    startMs: 1400,
    endMs: 3700,
    detail: 'Converting photo frame into prose description',
  },
  {
    id: 'local-index',
    label: '3. Local Index & Term Matching',
    startMs: 3700,
    endMs: 6300,
    detail: 'Reading both descriptions & drafting text reply',
  },
  {
    id: 'tts',
    label: '4. Text-to-Speech',
    startMs: 6300,
    endMs: 7800,
    detail: 'Synthesizing audio waveform from text',
  },
];

const NATIVE_STAGES: StageDef[] = [
  {
    id: 'ingest',
    label: '1. Streaming Ingestion',
    startMs: 0,
    endMs: 110,
    detail: 'Continuous 1–2 FPS frames + live audio stream',
  },
  {
    id: 'unified',
    label: '2. Unified Embedding Space',
    startMs: 110,
    endMs: 210,
    detail: 'Tone & pipe geometry processed in one model',
  },
  {
    id: 'direct-audio',
    label: '3. Direct Audio Output',
    startMs: 210,
    endMs: 280,
    detail: 'Outputs audio tokens directly—no text detour',
  },
];

const TOTAL_RACE_MS = 7800;

export function PipelineRaceSimulator() {
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [interruptedAtMs, setInterruptedAtMs] = useState<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const startWallRef = useRef<number>(0);

  const stopLoop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopLoop();
  }, []);

  const startRace = () => {
    stopLoop();
    setInterruptedAtMs(null);
    setElapsedMs(0);
    setRunning(true);
    startWallRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(TOTAL_RACE_MS, now - startWallRef.current);
      setElapsedMs(dt);
      if (dt < TOTAL_RACE_MS) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setRunning(false);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const resetRace = () => {
    stopLoop();
    setRunning(false);
    setElapsedMs(0);
    setInterruptedAtMs(null);
  };

  const handleInterrupt = () => {
    if (elapsedMs < 280) return;
    setInterruptedAtMs(elapsedMs);
  };

  const nativeDone = elapsedMs >= 280;
  const chainedDone = elapsedMs >= TOTAL_RACE_MS;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="text-xs font-medium text-slate-500 mb-1">
            Architecture Comparison · Live Latency Simulation
          </div>
          <h3 className="text-xl font-semibold text-slate-900">
            Chained Pipeline vs. Native Multimodality
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Prompt: &ldquo;Hey, what is this leaking part called?&rdquo; — run
            both pipelines side by side, then try interrupting mid-sentence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={startRace}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {running ? 'Restart Race' : 'Run Comparison'}
          </button>
          <button
            onClick={handleInterrupt}
            disabled={!nativeDone}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg hover:bg-amber-100 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Hand className="w-3.5 h-3.5" aria-hidden="true" />
            Interrupt (&ldquo;No, the one on the left&rdquo;)
          </button>
          <button
            onClick={resetRace}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>
        </div>
      </div>

      {/* Live Stopwatch Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono tabular-nums">
        <span className="text-slate-600">
          Elapsed Time:{' '}
          <strong className="text-slate-900 text-sm">
            {(elapsedMs / 1000).toFixed(2)}s
          </strong>
        </span>
        <span className="text-slate-500">
          Human conversational turn average: ~0.30s (300 ms)
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Legacy Chained Pipeline */}
        <div className="border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  Legacy Chained Pipeline
                </h4>
                <p className="text-xs text-slate-500">
                  4 separate models handing off text sequentially
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-amber-800 tabular-nums shrink-0">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {chainedDone ? '7.80s total' : `${(elapsedMs / 1000).toFixed(2)}s`}
              </span>
            </div>

            <div className="space-y-3">
              {CHAINED_STAGES.map((st) => {
                const progress =
                  elapsedMs <= st.startMs
                    ? 0
                    : elapsedMs >= st.endMs
                      ? 100
                      : ((elapsedMs - st.startMs) / (st.endMs - st.startMs)) * 100;
                const active = elapsedMs > st.startMs && elapsedMs < st.endMs;
                const done = elapsedMs >= st.endMs;
                return (
                  <div key={st.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span
                        className={
                          active || done
                            ? 'font-medium text-slate-900'
                            : 'text-slate-500'
                        }
                      >
                        {st.label}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {((st.endMs - st.startMs) / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${progress}%` }}
                        className={`h-full rounded-full ${
                          done ? 'bg-amber-600' : 'bg-amber-400'
                        }`}
                      />
                    </div>
                    <div className="text-[11px] text-slate-500">{st.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
            {interruptedAtMs !== null ? (
              <span className="text-amber-800 font-medium">
                Interrupt queued: Cannot pivot mid-stream—must discard queued
                pipeline steps and restart all 4 stages from scratch.
              </span>
            ) : chainedDone ? (
              <span>
                First audio delivered at 7.80s—feels noticeably robotic and
                disconnected from live motion.
              </span>
            ) : (
              <span>Waiting on serial handoffs between isolated models.</span>
            )}
          </div>
        </div>

        {/* Native Multimodal Model */}
        <div className="border border-sky-200 bg-sky-50/25 rounded-xl p-5 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-base font-semibold text-slate-900">
                  Native Multimodal Model
                </h4>
                <p className="text-xs text-slate-500">
                  Single unified engine processing audio, video, and text together
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-mono font-medium text-emerald-700 tabular-nums shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                {nativeDone
                  ? '0.28s ready'
                  : `${Math.round(elapsedMs)} ms`}
              </span>
            </div>

            <div className="space-y-3">
              {NATIVE_STAGES.map((st) => {
                const progress =
                  elapsedMs <= st.startMs
                    ? 0
                    : elapsedMs >= st.endMs
                      ? 100
                      : ((elapsedMs - st.startMs) / (st.endMs - st.startMs)) * 100;
                const done = elapsedMs >= st.endMs;
                return (
                  <div key={st.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-900">
                        {st.label}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {st.endMs - st.startMs} ms
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200/70 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${progress}%` }}
                        className={`h-full rounded-full ${
                          done ? 'bg-emerald-600' : 'bg-sky-500'
                        }`}
                      />
                    </div>
                    <div className="text-[11px] text-slate-600">{st.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-sky-100 text-xs">
            {interruptedAtMs !== null ? (
              <span className="text-emerald-800 font-medium">
                Interrupted cleanly at {(interruptedAtMs / 1000).toFixed(2)}s:
                Audio buffer flushed in &lt;120ms and redirected immediately to
                &ldquo;the pipe on the left.&rdquo;
              </span>
            ) : nativeDone ? (
              <span className="text-emerald-800 font-medium">
                Speaking back in 280ms—matching natural human conversation speed
                while continuing to watch incoming frames.
              </span>
            ) : (
              <span className="text-slate-600">
                Ready to process audio &amp; video inside one shared embedding
                space.
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
