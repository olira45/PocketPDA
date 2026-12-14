import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ControlProfile } from '../lib/app-registry';
import { sampleControlProfile, sharedAudioBus64, type StickSample } from '../lib/engine-64bit';
import { triggerDoorKnockHapticAndSpring } from '../lib/door-physics-asmr';

export type ParlorShaderMode = 'CRT' | 'GBA_LCD' | 'RAW_16BIT';

export interface DecagonAtariDeckProps {
  readonly profile: ControlProfile;
  readonly difficultyA: boolean;
  readonly crtEnabled: boolean;
  readonly shaderMode?: ParlorShaderMode;
  readonly paused?: boolean;
  readonly onInputChange: (sample: StickSample, actionPressed: boolean) => void;
  readonly onSelectGame: () => void;
  readonly onResetGame: () => void;
  readonly onToggleDifficulty: () => void;
  readonly onToggleCrt: () => void;
  readonly onCycleShader?: () => void;
  readonly onTogglePause?: () => void;
}

export const DecagonAtariDeck: React.FC<DecagonAtariDeckProps> = ({
  profile,
  difficultyA,
  crtEnabled,
  shaderMode,
  paused,
  onInputChange,
  onSelectGame,
  onResetGame,
  onToggleDifficulty,
  onToggleCrt,
  onCycleShader,
  onTogglePause,
}) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPtrId = useRef<number | null>(null);
  const actionPtrId = useRef<number | null>(null);
  const bBtnPtrId = useRef<number | null>(null);
  const sampleRef = useRef<StickSample>(sampleControlProfile(0, 0, profile));
  const actionRef = useRef<boolean>(false);

  const [sample, setSample] = useState<StickSample>(() => sampleRef.current);
  const [actionDown, setActionDown] = useState(false);
  const [bDown, setBDown] = useState(false);
  const [deckMode, setDeckMode] = useState<'DPAD_16BIT' | 'DECAGON_STICK'>('DPAD_16BIT');
  const [activeDpadDir, setActiveDpadDir] = useState<'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | null>(null);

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

  const triggerDpadVector = useCallback(
    (dir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | null) => {
      setActiveDpadDir(dir);
      if (!dir) {
        emit(sampleControlProfile(0, 0, profile), actionRef.current);
        return;
      }
      triggerDoorKnockHapticAndSpring('SOFT_TICK');
      sharedAudioBus64.unlock();
      let rx = 0;
      let ry = 0;
      if ((profile as string) === 'ISOMETRIC_4WAY') {
        // Diagonal pyramid alignment for Q*bert on Cross D-Pad
        if (dir === 'UP') { rx = 0.72; ry = -0.72; }
        else if (dir === 'RIGHT') { rx = 0.72; ry = 0.72; }
        else if (dir === 'LEFT') { rx = -0.72; ry = -0.72; }
        else if (dir === 'DOWN') { rx = -0.72; ry = 0.72; }
      } else {
        if (dir === 'UP') ry = -1;
        else if (dir === 'DOWN') ry = 1;
        else if (dir === 'LEFT') rx = -1;
        else if (dir === 'RIGHT') rx = 1;
      }
      emit(sampleControlProfile(rx, ry, profile, sampleRef.current.eightWay), actionRef.current);
    },
    [emit, profile],
  );

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.max(24, rect.width / 2 - 8);
      let rawX = (clientX - cx) / radius;
      let rawY = (clientY - cy) / radius;
      const dist = Math.hypot(rawX, rawY);
      if (dist > 1) {
        rawX /= dist;
        rawY /= dist;
      }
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

  const releaseBButton = useCallback(() => {
    bBtnPtrId.current = null;
    setBDown(false);
    if (activeDpadDir === null) {
      emit(sampleControlProfile(0, 0, profile), actionRef.current);
    }
  }, [activeDpadDir, emit, profile]);

  useEffect(() => {
    const onBlur = () => {
      stickPtrId.current = null;
      actionPtrId.current = null;
      bBtnPtrId.current = null;
      setBDown(false);
      setActiveDpadDir(null);
      emit(sampleControlProfile(0, 0, profile), false);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [emit, profile]);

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

  const shaderLabel = shaderMode
    ? shaderMode === 'GBA_LCD'
      ? 'GBA LCD'
      : shaderMode === 'RAW_16BIT'
        ? '16-BIT'
        : 'CRT ON'
    : crtEnabled
      ? 'CRT ON'
      : 'CRT OFF';

  const dpadBtnClass = (dir: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT') =>
    `flex items-center justify-center border text-sm font-black select-none touch-none transition-transform ${
      activeDpadDir === dir
        ? 'scale-95 border-amber-400 bg-amber-500/30 text-amber-200 shadow-inner'
        : 'border-zinc-600/80 bg-gradient-to-b from-zinc-700 to-zinc-900 text-zinc-100 shadow-md'
    }`;

  return (
    <div
      className="select-none rounded-2xl border border-amber-500/40 bg-gradient-to-b from-[#151926] to-[#090c13] px-3 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
    >
      {/* Clean Arcade Console Strip + D-Pad / Analog Toggle */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/10 bg-black/55 px-2 py-1.5 text-[10px] font-extrabold tracking-wider text-amber-200">
        <div className="inline-flex rounded-lg border border-zinc-700 bg-zinc-900 p-0.5">
          <button
            type="button"
            onClick={() => {
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              setDeckMode('DPAD_16BIT');
              setActiveDpadDir(null);
              emit(sampleControlProfile(0, 0, profile), false);
            }}
            className={`rounded-md px-2 py-1 text-[10px] font-black transition ${
              deckMode === 'DPAD_16BIT' ? 'bg-amber-500 text-slate-950' : 'text-zinc-300 hover:text-white'
            }`}
          >
            D-PAD
          </button>
          <button
            type="button"
            onClick={() => {
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              setDeckMode('DECAGON_STICK');
              setActiveDpadDir(null);
              emit(sampleControlProfile(0, 0, profile), false);
            }}
            className={`rounded-md px-2 py-1 text-[10px] font-black transition ${
              deckMode === 'DECAGON_STICK' ? 'bg-amber-500 text-slate-950' : 'text-zinc-300 hover:text-white'
            }`}
          >
            ANALOG
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              if (onCycleShader) onCycleShader();
              else onToggleCrt();
            }}
            className="rounded-lg border border-sky-500/40 bg-sky-950/60 px-2 py-1 text-sky-200 hover:bg-sky-900/70"
          >
            {shaderLabel}
          </button>
          <button
            type="button"
            onClick={() => { triggerDoorKnockHapticAndSpring('SOFT_TICK'); onToggleDifficulty(); }}
            className={`rounded-lg border px-2 py-1 transition ${
              difficultyA
                ? 'border-zinc-700 bg-zinc-800/90 text-zinc-200 hover:bg-zinc-700'
                : 'border-rose-500/60 bg-rose-950/60 text-rose-200 hover:bg-rose-900/70'
            }`}
          >
            {difficultyA ? 'DIFF A' : 'DIFF B'}
          </button>
          <button
            type="button"
            onClick={() => { triggerDoorKnockHapticAndSpring('SOFT_TICK'); onSelectGame(); }}
            className="rounded-lg border border-zinc-700 bg-zinc-800/90 px-2 py-1 hover:bg-zinc-700"
          >
            NEXT GAME
          </button>
          <button
            type="button"
            onClick={() => { triggerDoorKnockHapticAndSpring('SOFT_TICK'); onResetGame(); }}
            className="rounded-lg border border-zinc-700 bg-zinc-800/90 px-2 py-1 hover:bg-zinc-700"
          >
            RESET
          </button>
        </div>
      </div>

      {/* Left Controller (D-Pad OR Analog Stick) + Center SELECT/START Bridge + Right B / A Buttons */}
      <div className="flex items-center justify-between gap-1 px-1">
        {deckMode === 'DPAD_16BIT' ? (
          <div
            className="grid grid-cols-3 grid-rows-3 gap-1 p-1 rounded-2xl bg-black/40 border border-white/5 shrink-0"
            style={{ width: '120px', height: '120px' }}
            aria-label="16-Bit Handheld Cross D-Pad"
          >
            <div />
            <button
              type="button"
              aria-label="D-Pad Up"
              onPointerDown={(e) => {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                triggerDpadVector('UP');
              }}
              onPointerUp={() => triggerDpadVector(null)}
              onPointerCancel={() => triggerDpadVector(null)}
              onLostPointerCapture={() => triggerDpadVector(null)}
              className={`${dpadBtnClass('UP')} rounded-t-xl rounded-b-sm`}
            >
              ▲
            </button>
            <div />

            <button
              type="button"
              aria-label="D-Pad Left"
              onPointerDown={(e) => {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                triggerDpadVector('LEFT');
              }}
              onPointerUp={() => triggerDpadVector(null)}
              onPointerCancel={() => triggerDpadVector(null)}
              onLostPointerCapture={() => triggerDpadVector(null)}
              className={`${dpadBtnClass('LEFT')} rounded-l-xl rounded-r-sm`}
            >
              ◀
            </button>
            <div className="flex items-center justify-center rounded bg-zinc-900 border border-zinc-800">
              <div className="h-3 w-3 rounded-full bg-zinc-800 shadow-inner" />
            </div>
            <button
              type="button"
              aria-label="D-Pad Right"
              onPointerDown={(e) => {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                triggerDpadVector('RIGHT');
              }}
              onPointerUp={() => triggerDpadVector(null)}
              onPointerCancel={() => triggerDpadVector(null)}
              onLostPointerCapture={() => triggerDpadVector(null)}
              className={`${dpadBtnClass('RIGHT')} rounded-r-xl rounded-l-sm`}
            >
              ▶
            </button>

            <div />
            <button
              type="button"
              aria-label="D-Pad Down"
              onPointerDown={(e) => {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
                triggerDpadVector('DOWN');
              }}
              onPointerUp={() => triggerDpadVector(null)}
              onPointerCancel={() => triggerDpadVector(null)}
              onLostPointerCapture={() => triggerDpadVector(null)}
              className={`${dpadBtnClass('DOWN')} rounded-b-xl rounded-t-sm`}
            >
              ▼
            </button>
            <div />
          </div>
        ) : (
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              sharedAudioBus64.unlock();
              if (stickPtrId.current !== null) return;
              stickPtrId.current = e.pointerId;
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (stickPtrId.current === e.pointerId) updateStickFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={releaseStick}
            onPointerCancel={releaseStick}
            onLostPointerCapture={releaseStick}
            className="relative h-[120px] w-[120px] shrink-0 cursor-grab touch-none"
            aria-label="Virtual analog thumbstick"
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
        )}

        {/* Center Bridge: Handheld SELECT & START Pill Buttons */}
        <div className="flex flex-col items-center justify-center gap-3 px-1">
          <button
            type="button"
            aria-label="Select Button"
            onClick={() => {
              sharedAudioBus64.unlock();
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              onSelectGame();
            }}
            className="flex flex-col items-center gap-1 group"
          >
            <span className="h-3 w-11 -rotate-12 rounded-full border border-zinc-500 bg-gradient-to-b from-zinc-600 to-zinc-800 shadow-md active:scale-95 group-hover:border-amber-400" />
            <span className="text-[8px] font-black tracking-[0.18em] text-zinc-300">SELECT</span>
          </button>

          <button
            type="button"
            aria-label={paused ? 'Resume Button' : 'Start Pause Button'}
            onClick={() => {
              sharedAudioBus64.unlock();
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              if (onTogglePause) {
                onTogglePause();
              } else {
                onResetGame();
              }
              emit(sampleRef.current, true);
              window.setTimeout(() => emit(sampleRef.current, false), 140);
            }}
            className="flex flex-col items-center gap-1 group"
          >
            <span className={`h-3 w-11 -rotate-12 rounded-full border shadow-md active:scale-95 ${
              paused
                ? 'border-emerald-300 bg-gradient-to-b from-emerald-400 to-emerald-600'
                : 'border-amber-400/70 bg-gradient-to-b from-amber-500 to-amber-700 group-hover:border-amber-200'
            }`} />
            <span className="text-[8px] font-black tracking-[0.18em] text-amber-200">{paused ? 'RESUME' : 'START'}</span>
          </button>
        </div>

        {/* Angled SNES / GBA Tactile B + A Action Cluster */}
        <div className="flex items-center gap-2.5 pr-0.5 shrink-0">
          <button
            type="button"
            aria-label="B Secondary / Back-Step Button"
            onPointerDown={(e) => {
              sharedAudioBus64.unlock();
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              if (bBtnPtrId.current !== null) return;
              bBtnPtrId.current = e.pointerId;
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              setBDown(true);
              emit(sampleControlProfile(0, 1, profile, sampleRef.current.eightWay), actionRef.current);
            }}
            onPointerUp={releaseBButton}
            onPointerCancel={releaseBButton}
            onLostPointerCapture={releaseBButton}
            className={`flex h-12 w-12 translate-y-3 touch-none items-center justify-center rounded-full border-2 text-sm font-black text-amber-50 shadow-lg transition-transform ${
              bDown
                ? 'scale-95 border-amber-200 bg-amber-500'
                : 'border-amber-300/80 bg-gradient-to-br from-amber-500 to-amber-800'
            }`}
          >
            B
          </button>

          <button
            type="button"
            aria-label="A Primary Action Button"
            onPointerDown={(e) => {
              sharedAudioBus64.unlock();
              triggerDoorKnockHapticAndSpring('SOFT_TICK');
              if (actionPtrId.current !== null) return;
              actionPtrId.current = e.pointerId;
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
              emit(sampleRef.current, true);
            }}
            onPointerUp={releaseAction}
            onPointerCancel={releaseAction}
            onLostPointerCapture={releaseAction}
            className={`flex h-14 w-14 -translate-y-2 touch-none flex-col items-center justify-center rounded-full border-2 text-white shadow-xl transition-transform ${
              actionDown
                ? 'scale-95 border-red-200 bg-red-500'
                : 'border-red-300/80 bg-gradient-to-br from-red-500 to-red-800'
            }`}
          >
            <span className="text-sm font-black leading-none">A</span>
            <span className="text-[7px] font-bold tracking-widest opacity-85">ACTION</span>
          </button>
        </div>
      </div>
    </div>
  );
};
