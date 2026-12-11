import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ControlProfile } from '../lib/app-registry';
import { sampleControlProfile, sharedAudioBus64, type StickSample } from '../lib/engine-64bit';

export interface DecagonAtariDeckProps {
  readonly profile: ControlProfile;
  readonly difficultyA: boolean;
  readonly crtEnabled: boolean;
  readonly onInputChange: (sample: StickSample, actionPressed: boolean) => void;
  readonly onSelectGame: () => void;
  readonly onResetGame: () => void;
  readonly onToggleDifficulty: () => void;
  readonly onToggleCrt: () => void;
}

export const DecagonAtariDeck: React.FC<DecagonAtariDeckProps> = ({
  profile,
  difficultyA,
  crtEnabled,
  onInputChange,
  onSelectGame,
  onResetGame,
  onToggleDifficulty,
  onToggleCrt,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPtrId = useRef<number | null>(null);
  const actionPtrId = useRef<number | null>(null);
  const sampleRef = useRef<StickSample>(sampleControlProfile(0, 0, profile));
  const actionRef = useRef<boolean>(false);

  const [sample, setSample] = useState<StickSample>(() => sampleRef.current);
  const [actionDown, setActionDown] = useState(false);

  const emit = useCallback(
    (nextSample: StickSample, nextAction: boolean) => {
      sampleRef.current = nextSample;
      actionRef.current = nextAction;
      setSample(nextSample);
      setActionDown(nextAction);
      onInputChange(nextSample, nextAction);
    },
    [onInputChange],
  );

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.max(24, rect.width / 2 - 8);
      const rawX = (clientX - cx) / radius;
      const rawY = (clientY - cy) / radius;
      const next = sampleControlProfile(rawX, rawY, profile, sampleRef.current.eightWay);
      emit(next, actionRef.current);
    },
    [emit, profile],
  );

  const releaseStick = useCallback(() => {
    stickPtrId.current = null;
    emit(sampleControlProfile(0, 0, profile), actionRef.current);
  }, [emit, profile]);

  const releaseAction = useCallback(() => {
    actionPtrId.current = null;
    emit(sampleRef.current, false);
  }, [emit]);

  useEffect(() => {
    const onBlur = () => {
      stickPtrId.current = null;
      actionPtrId.current = null;
      emit(sampleControlProfile(0, 0, profile), false);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [emit, profile]);

  // Build 10 decagon edge segments for cosine-weighted illumination (36 deg each)
  const edges = Array.from({ length: 10 }, (_, i) => {
    const a0 = ((i - 0.5) * Math.PI * 2) / 10;
    const a1 = ((i + 0.5) * Math.PI * 2) / 10;
    const r = 56;
    const x1 = 64 + r * Math.cos(a0);
    const y1 = 64 + r * Math.sin(a0);
    const x2 = 64 + r * Math.cos(a1);
    const y2 = 64 + r * Math.sin(a1);
    const w = sample.decagonWeights[i] ?? 0;
    return { i, x1, y1, x2, y2, w };
  });

  return (
    <div
      className="select-none rounded-2xl border border-amber-500/30 bg-slate-950/95 px-3 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      {/* Slim Recessed Atari Console Switches */}
      <div className="mb-3 flex items-center justify-between gap-1.5 rounded-lg bg-slate-900/90 px-2 py-1 text-[10px] font-bold tracking-wider text-amber-200">
        <button type="button" onClick={onSelectGame} className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700">
          SELECT
        </button>
        <button type="button" onClick={onResetGame} className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700">
          RESET
        </button>
        <button type="button" onClick={onToggleDifficulty} className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700">
          DIFF {difficultyA ? 'A' : 'B'}
        </button>
        <button type="button" onClick={onToggleCrt} className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700">
          CRT {crtEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Left 10-Sided Decagon Analog Stick + Right Red Action Button */}
      <div className="flex items-center justify-between px-2">
        <div
          ref={stickRef}
          onPointerDown={(e) => {
            sharedAudioBus64.unlock();
            if (stickPtrId.current !== null) return;
            stickPtrId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic pointer capture errors
            }
            updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (stickPtrId.current === e.pointerId) updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={releaseStick}
          onPointerCancel={releaseStick}
          onLostPointerCapture={releaseStick}
          className="relative h-32 w-32 cursor-grab touch-none"
          aria-label="Atari 10-sided decagon analog stick"
        >
          <svg viewBox="0 0 128 128" className="h-full w-full">
            <circle cx={64} cy={64} r={46} fill="#0f172a" stroke="#1e293b" strokeWidth={2} />
            {edges.map((ed) => (
              <line
                key={ed.i}
                x1={ed.x1}
                y1={ed.y1}
                x2={ed.x2}
                y2={ed.y2}
                stroke={ed.w > 0.05 ? `rgba(249, 115, 22, ${0.35 + ed.w * 0.65})` : '#334155'}
                strokeWidth={ed.w > 0.05 ? 5 : 3}
                strokeLinecap="round"
              />
            ))}
            <circle
              cx={64 + sample.dx * 22}
              cy={64 + sample.dy * 22}
              r={18}
              fill="#1e293b"
              stroke="#f97316"
              strokeWidth={3}
            />
            <circle cx={64 + sample.dx * 22} cy={64 + sample.dy * 22} r={7} fill="#f97316" opacity={0.85} />
          </svg>
        </div>

        <button
          type="button"
          onPointerDown={(e) => {
            sharedAudioBus64.unlock();
            if (actionPtrId.current !== null) return;
            actionPtrId.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic pointer capture errors
            }
            emit(sampleRef.current, true);
          }}
          onPointerUp={releaseAction}
          onPointerCancel={releaseAction}
          onLostPointerCapture={releaseAction}
          className={`flex h-24 w-24 touch-none items-center justify-center rounded-full border-4 text-xs font-black tracking-widest text-white shadow-lg transition-transform ${
            actionDown
              ? 'scale-95 border-red-300 bg-red-500'
              : 'border-red-700 bg-red-600'
          }`}
        >
          ACTION
        </button>
      </div>
    </div>
  );
};
