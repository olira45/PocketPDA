import { useRef, useState } from 'react';
import { Eye, EyeOff, RotateCcw, RotateCw, Volume2, VolumeX } from 'lucide-react';
import type { CipherMethod } from '../lib/wednesday-hermetic-game';
import { atbashCipher, caesarCipher } from '../lib/wednesday-hermetic-game';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface BrassDecoderWheelProps {
  cipherMethod: CipherMethod;
  cipherLabel: string;
  shift: number;
  onShiftChange: (next: number) => void;
}

export function BrassDecoderWheel({
  cipherMethod,
  cipherLabel,
  shift,
  onShiftChange,
}: BrassDecoderWheelProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragAngleRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [showClue, setShowClue] = useState(false);
  const [muted, setMuted] = useState(false);

  const normShift = ((shift % 26) + 26) % 26;

  const triggerDetent = () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
      if (!muted && typeof window !== 'undefined') {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          audioCtxRef.current ||= new Ctx();
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') void ctx.resume();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(520, ctx.currentTime);
          gain.gain.setValueAtTime(0.035, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.032);
        }
      }
    } catch {}
  };

  const stepShift = (delta: number) => {
    triggerDetent();
    onShiftChange(((normShift + delta) % 26 + 26) % 26);
  };

  const stepSelect = (delta: number) => {
    triggerDetent();
    setSelectedIdx(i => ((i + delta) % 26 + 26) % 26);
  };

  const angleFromPointer = (clientX: number, clientY: number): number => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    return (Math.atan2(clientY - (rect.top + rect.height / 2), clientX - (rect.left + rect.width / 2)) * 180) / Math.PI;
  };

  const handleWheelDown = (clientX: number, clientY: number) => {
    if (cipherMethod !== 'caesar-3') return;
    dragAngleRef.current = angleFromPointer(clientX, clientY);
  };

  const handleWheelMove = (clientX: number, clientY: number) => {
    if (cipherMethod !== 'caesar-3' || dragAngleRef.current === null) return;
    const cur = angleFromPointer(clientX, clientY);
    let delta = cur - dragAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const stepDeg = 360 / 26;
    if (Math.abs(delta) >= stepDeg * 0.72) {
      const steps = Math.round(delta / stepDeg);
      if (steps !== 0) {
        stepShift(steps);
        dragAngleRef.current = cur;
      }
    }
  };

  const selectedOuterChar = ALPHABET[selectedIdx] || 'A';
  const alignedInnerChar =
    cipherMethod === 'atbash'
      ? atbashCipher(selectedOuterChar)
      : cipherMethod === 'a1z26'
        ? selectedOuterChar
        : caesarCipher(selectedOuterChar, -normShift);
  const mirrorIdx = 25 - selectedIdx;

  return (
    <div className="surface-locked-ink space-y-2.5 rounded-xl border border-[#8c6d46]/40 bg-[#f5ebd2] p-3 text-[#1f2f28]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#5b411d]">
          Tactile Brass Decoder Wheel
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted(m => !m)}
            aria-label={muted ? 'Unmute wheel ticks' : 'Mute wheel ticks'}
            className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#5b411d]"
          >
            {muted ? <VolumeX size={10} /> : <Volume2 size={10} />}
          </button>
          <button
            type="button"
            onClick={() => setShowClue(c => !c)}
            className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-0.5 text-[10px] font-bold text-[#5b411d]"
          >
            {showClue ? <EyeOff size={10} /> : <Eye size={10} />} {showClue ? 'Hide Margin Clue' : 'Show Margin Clue'}
          </button>
        </div>
      </div>

      {showClue && (
        <div className="rounded-lg border border-[#8c6d46]/30 bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#5b411d]">
          Margin Clue: {cipherLabel}
        </div>
      )}

      <div className="grid items-center gap-3 sm:grid-cols-[220px_1fr]">
        <div className="flex flex-col items-center gap-1.5">
          <svg
            ref={svgRef}
            viewBox="0 0 260 260"
            tabIndex={0}
            aria-label="Brass decoder wheel"
            onKeyDown={e => {
              if (cipherMethod === 'caesar-3') {
                if (e.key === 'ArrowLeft') { e.preventDefault(); stepShift(-1); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); stepShift(1); }
              } else {
                if (e.key === 'ArrowLeft') { e.preventDefault(); stepSelect(-1); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); stepSelect(1); }
              }
            }}
            onMouseDown={e => handleWheelDown(e.clientX, e.clientY)}
            onMouseMove={e => handleWheelMove(e.clientX, e.clientY)}
            onMouseUp={() => { dragAngleRef.current = null; }}
            onMouseLeave={() => { dragAngleRef.current = null; }}
            onTouchStart={e => { const t0 = e.touches[0]; if (t0) handleWheelDown(t0.clientX, t0.clientY); }}
            onTouchMove={e => { const t0 = e.touches[0]; if (t0) handleWheelMove(t0.clientX, t0.clientY); }}
            onTouchEnd={() => { dragAngleRef.current = null; }}
            className="h-52 w-52 touch-none select-none outline-none"
          >
            <circle cx="130" cy="130" r="122" fill="#d9ba73" stroke="#6d5025" strokeWidth="3" />
            <circle cx="130" cy="130" r="95" fill="#f3e5c0" stroke="#7c5d2f" strokeWidth="2" />
            <g
              style={{
                transformOrigin: '130px 130px',
                transform: `rotate(${cipherMethod === 'caesar-3' ? -(normShift * 360) / 26 : 0}deg)`,
                transition: dragAngleRef.current ? 'none' : 'transform 160ms ease-out',
              }}
            >
              <circle cx="130" cy="130" r="92" fill="#e7cf96" stroke="#7c5d2f" strokeWidth="1.5" />
              <circle cx="130" cy="130" r="62" fill="#263e37" stroke="#b88635" strokeWidth="2.5" />
              {ALPHABET.map((ch, idx) => {
                const ang = ((idx * 360) / 26 - 90) * (Math.PI / 180);
                const x = 130 + 78 * Math.cos(ang);
                const y = 130 + 78 * Math.sin(ang);
                const label = cipherMethod === 'a1z26' ? String(idx + 1) : ch;
                const isSpot =
                  (cipherMethod === 'atbash' && idx === mirrorIdx) ||
                  (cipherMethod !== 'atbash' && idx === ((selectedIdx - normShift) % 26 + 26) % 26);
                return (
                  <g
                    key={`in-${idx}`}
                    onClick={() => { triggerDetent(); setSelectedIdx(cipherMethod === 'caesar-3' ? (idx + normShift) % 26 : idx); }}
                    className="cursor-pointer"
                  >
                    <circle cx={x} cy={y} r="9" fill={isSpot ? '#45695a' : 'transparent'} />
                    <text x={x} y={y + 3.5} textAnchor="middle" fontSize={cipherMethod === 'a1z26' ? '8.5' : '10'} fontWeight="700" fill={isSpot ? '#ffffff' : '#2a1e0e'}>
                      {label}
                    </text>
                  </g>
                );
              })}
            </g>

            {cipherMethod === 'atbash' && (() => {
              const a1 = ((selectedIdx * 360) / 26 - 90) * (Math.PI / 180);
              const a2 = ((mirrorIdx * 360) / 26 - 90) * (Math.PI / 180);
              return (
                <line
                  x1={130 + 98 * Math.cos(a1)} y1={130 + 98 * Math.sin(a1)}
                  x2={130 + 78 * Math.cos(a2)} y2={130 + 78 * Math.sin(a2)}
                  stroke="#9e3f32" strokeWidth="2" strokeDasharray="4 3"
                />
              );
            })()}

            {ALPHABET.map((ch, idx) => {
              const ang = ((idx * 360) / 26 - 90) * (Math.PI / 180);
              const x = 130 + 109 * Math.cos(ang);
              const y = 130 + 109 * Math.sin(ang);
              const isSel = idx === selectedIdx;
              return (
                <g key={`out-${ch}`} onClick={() => { triggerDetent(); setSelectedIdx(idx); }} className="cursor-pointer">
                  <circle cx={x} cy={y} r="9.5" fill={isSel ? '#b88635' : 'transparent'} />
                  <text x={x} y={y + 3.5} textAnchor="middle" fontSize="10.5" fontWeight="800" fill={isSel ? '#ffffff' : '#23190b'}>
                    {ch}
                  </text>
                </g>
              );
            })}

            <text x="130" y="122" textAnchor="middle" fontSize="10" fontWeight="700" fill="#d9ba73">
              {cipherMethod === 'caesar-3' ? `OFFSET ${normShift}` : cipherMethod === 'atbash' ? 'MIRROR' : `#${selectedIdx + 1}`}
            </text>
            <text x="130" y="143" textAnchor="middle" fontSize="16" fontWeight="800" fill="#ffffff">
              {cipherMethod === 'a1z26' ? `${selectedIdx + 1}→${selectedOuterChar}` : `${selectedOuterChar}→${alignedInnerChar}`}
            </text>
          </svg>

          {cipherMethod === 'caesar-3' && (
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => stepShift(-1)} className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#1f2f28]">
                <RotateCcw size={11} /> -1
              </button>
              <span className="font-mono text-[11px] font-bold text-[#5b411d]">Ring Offset: {normShift}</span>
              <button type="button" onClick={() => stepShift(1)} className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#1f2f28]">
                +1 <RotateCw size={11} />
              </button>
            </div>
          )}
        </div>

        {/* Earned Single-Letter Alignment Inspector (Zero Bulk Spoiler) */}
        <div className="space-y-2 text-xs">
          <div className="font-bold text-[#4a3a26]">
            {cipherMethod === 'caesar-3'
              ? 'Turn the brass inner ring until the ciphertext letters align to spell real words—read each letter off the wheel and type the answer below:'
              : cipherMethod === 'atbash'
                ? 'Tap any outer cipher letter to trace its single mirror partner across the brass ring:'
                : 'Tap any number on the inner brass dial to read its letter:'}
          </div>
          <div className="rounded-xl border border-[#8c6d46]/35 bg-white/85 p-3 text-center">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#6f5327]">
              Active Ring Alignment
            </div>
            <div className="mt-1 font-mono text-xl font-extrabold text-[#1f2f28]">
              {cipherMethod === 'a1z26'
                ? `#${selectedIdx + 1}  →  ${selectedOuterChar}`
                : `${selectedOuterChar}  →  ${alignedInnerChar}`}
            </div>
            <p className="mt-1 text-[11px] text-[#4a3a26]">
              Tap letters around the outer brass ring (or use ← / → keys) to inspect pairings one letter at a time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
