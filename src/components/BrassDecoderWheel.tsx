import { useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw, RotateCw } from 'lucide-react';
import type { CipherMethod } from '../lib/wednesday-hermetic-game';
import { caesarCipher, atbashCipher } from '../lib/wednesday-hermetic-game';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface BrassDecoderWheelProps {
  cipherMethod: CipherMethod;
  cipherLabel: string;
  ciphertext: string;
  shift: number;
  onShiftChange: (next: number) => void;
  onLockInDecoded: (decoded: string) => void;
  disabled?: boolean;
}

export function BrassDecoderWheel({
  cipherMethod,
  cipherLabel,
  ciphertext,
  shift,
  onShiftChange,
  onLockInDecoded,
  disabled = false,
}: BrassDecoderWheelProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const dragAngleRef = useRef<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [showClue, setShowClue] = useState(false);

  const normShift = ((shift % 26) + 26) % 26;

  const angleFromPointer = (clientX: number, clientY: number): number => {
    const svg = svgRef.current;
    if (!svg) return 0;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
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
    if (Math.abs(delta) >= stepDeg * 0.7) {
      const steps = Math.round(delta / stepDeg);
      if (steps !== 0) {
        onShiftChange(((normShift + steps) % 26 + 26) % 26);
        dragAngleRef.current = cur;
      }
    }
  };

  const handleWheelEnd = () => {
    dragAngleRef.current = null;
  };

  // Live morphed preview across ciphertext
  const liveMorphPairs = useMemo(() => {
    if (cipherMethod === 'a1z26') {
      return ciphertext.split(/\s*\/\s*/).flatMap((wordBlock, wIdx, arr) => {
        const nums = wordBlock.split(/[-\s]+/).filter(Boolean).map(tok => {
          const n = parseInt(tok, 10);
          const out = n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '?';
          return { raw: tok, decoded: out };
        });
        return wIdx < arr.length - 1 ? [...nums, { raw: '/', decoded: ' ' }] : nums;
      });
    }
    return Array.from(ciphertext).map(ch => {
      if (!/[A-Za-z]/.test(ch)) return { raw: ch, decoded: ch };
      if (cipherMethod === 'atbash') return { raw: ch, decoded: atbashCipher(ch) };
      return { raw: ch, decoded: caesarCipher(ch, -normShift) };
    });
  }, [cipherMethod, ciphertext, normShift]);

  const liveDecodedPhrase = useMemo(() => {
    if (cipherMethod === 'a1z26') {
      return liveMorphPairs.map(p => p.decoded).join('').replace(/\s+/g, ' ').trim();
    }
    return liveMorphPairs.map(p => p.decoded).join('');
  }, [cipherMethod, liveMorphPairs]);

  const selectedCipherChar = ALPHABET[selectedIdx] || 'A';
  const selectedPlainChar =
    cipherMethod === 'atbash'
      ? atbashCipher(selectedCipherChar)
      : cipherMethod === 'a1z26'
        ? selectedCipherChar
        : caesarCipher(selectedCipherChar, -normShift);
  const mirrorIdx = 25 - selectedIdx;

  return (
    <div className="surface-locked-ink space-y-2.5 rounded-xl border border-[#8c6d46]/40 bg-[#f5ebd2] p-3 text-[#1f2f28]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#5b411d]">
          Tactile Brass Decoder Wheel
        </div>
        <button
          type="button"
          onClick={() => setShowClue(c => !c)}
          className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/80 px-2.5 py-0.5 text-[10px] font-bold text-[#5b411d]"
        >
          {showClue ? <EyeOff size={10} /> : <Eye size={10} />} {showClue ? 'Hide Margin Clue' : 'Show Margin Clue'}
        </button>
      </div>

      {showClue && (
        <div className="rounded-lg border border-[#8c6d46]/30 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#5b411d]">
          Margin Clue: {cipherLabel}
        </div>
      )}

      <div className="grid items-center gap-3 sm:grid-cols-[220px_1fr]">
        {/* Concentric Interactive SVG Brass Rings */}
        <div className="flex flex-col items-center gap-1.5">
          <svg
            ref={svgRef}
            viewBox="0 0 260 260"
            tabIndex={0}
            aria-label="Brass decoder wheel"
            onKeyDown={e => {
              if (cipherMethod === 'caesar-3') {
                if (e.key === 'ArrowLeft') { e.preventDefault(); onShiftChange((normShift + 25) % 26); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); onShiftChange((normShift + 1) % 26); }
              } else {
                if (e.key === 'ArrowLeft') { e.preventDefault(); setSelectedIdx(i => (i + 25) % 26); }
                else if (e.key === 'ArrowRight') { e.preventDefault(); setSelectedIdx(i => (i + 1) % 26); }
              }
            }}
            onMouseDown={e => handleWheelDown(e.clientX, e.clientY)}
            onMouseMove={e => handleWheelMove(e.clientX, e.clientY)}
            onMouseUp={handleWheelEnd}
            onMouseLeave={handleWheelEnd}
            onTouchStart={e => { const t0 = e.touches[0]; if (t0) handleWheelDown(t0.clientX, t0.clientY); }}
            onTouchMove={e => { const t0 = e.touches[0]; if (t0) handleWheelMove(t0.clientX, t0.clientY); }}
            onTouchEnd={handleWheelEnd}
            className="h-52 w-52 touch-none select-none outline-none"
          >
            {/* Outer Fixed Brass Ring */}
            <circle cx="130" cy="130" r="122" fill="#d9ba73" stroke="#6d5025" strokeWidth="3" />
            <circle cx="130" cy="130" r="95" fill="#f3e5c0" stroke="#7c5d2f" strokeWidth="2" />
            {/* Inner Rotating Brass Ring */}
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
                const r = 78;
                const x = 130 + r * Math.cos(ang);
                const y = 130 + r * Math.sin(ang);
                const label = cipherMethod === 'a1z26' ? String(idx + 1) : ch;
                const isSpot =
                  (cipherMethod === 'atbash' && idx === mirrorIdx) ||
                  (cipherMethod !== 'atbash' && idx === ((selectedIdx - normShift) % 26 + 26) % 26);
                return (
                  <g key={`in-${idx}`} onClick={() => setSelectedIdx(cipherMethod === 'caesar-3' ? (idx + normShift) % 26 : idx)} className="cursor-pointer">
                    <circle cx={x} cy={y} r="9" fill={isSpot ? '#45695a' : 'transparent'} />
                    <text
                      x={x}
                      y={y + 3.5}
                      textAnchor="middle"
                      fontSize={cipherMethod === 'a1z26' ? '8.5' : '10'}
                      fontWeight="700"
                      fill={isSpot ? '#ffffff' : '#2a1e0e'}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Atbash Mirror Chord */}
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

            {/* Outer Ring Letters */}
            {ALPHABET.map((ch, idx) => {
              const ang = ((idx * 360) / 26 - 90) * (Math.PI / 180);
              const r = 109;
              const x = 130 + r * Math.cos(ang);
              const y = 130 + r * Math.sin(ang);
              const isSel = idx === selectedIdx;
              return (
                <g key={`out-${ch}`} onClick={() => setSelectedIdx(idx)} className="cursor-pointer">
                  <circle cx={x} cy={y} r="9.5" fill={isSel ? '#b88635' : 'transparent'} />
                  <text
                    x={x}
                    y={y + 3.5}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="800"
                    fill={isSel ? '#ffffff' : '#23190b'}
                  >
                    {ch}
                  </text>
                </g>
              );
            })}

            {/* Center Hub Readout */}
            <text x="130" y="122" textAnchor="middle" fontSize="10" fontWeight="700" fill="#d9ba73">
              {cipherMethod === 'caesar-3' ? `SHIFT -${normShift}` : cipherMethod === 'atbash' ? 'MIRROR' : `#${selectedIdx + 1}`}
            </text>
            <text x="130" y="143" textAnchor="middle" fontSize="16" fontWeight="800" fill="#ffffff">
              {cipherMethod === 'a1z26' ? `${selectedIdx + 1}→${selectedCipherChar}` : `${selectedCipherChar}→${selectedPlainChar}`}
            </text>
          </svg>

          {cipherMethod === 'caesar-3' && (
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => onShiftChange((normShift + 25) % 26)} className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#1f2f28]">
                <RotateCcw size={11} /> -1
              </button>
              <span className="font-mono text-[11px] font-bold text-[#5b411d]">Shift {normShift}</span>
              <button type="button" onClick={() => onShiftChange((normShift + 1) % 26)} className="inline-flex items-center gap-1 rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-1 text-[10px] font-bold text-[#1f2f28]">
                +1 <RotateCw size={11} />
              </button>
            </div>
          )}
        </div>

        {/* Live Letter-Morph Preview Strip */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-[#4a3a26]">
            {cipherMethod === 'caesar-3'
              ? 'Drag the brass ring or tap -1 / +1 until the ciphertext morphs into real English words:'
              : cipherMethod === 'atbash'
                ? 'Tap any outer letter to trace its mirror partner across the brass ring:'
                : 'Each number maps 1–26 on the inner brass dial:'}
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg border border-[#8c6d46]/35 bg-white/85 p-2 font-mono">
            {liveMorphPairs.map((pair, i) => (
              <div key={i} className="flex min-w-[18px] flex-col items-center rounded bg-[#f5ebd2] px-1 py-0.5 text-[11px]">
                <span className="text-[9px] font-bold text-[#6f5327]">{pair.raw === ' ' ? '·' : pair.raw}</span>
                <span className="font-extrabold text-[#1f2f28]">{pair.decoded === ' ' ? '·' : pair.decoded}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/85 px-2.5 py-1.5 text-xs">
            <span className="font-mono font-bold text-[#1f2f28]">{liveDecodedPhrase}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => onLockInDecoded(liveDecodedPhrase)}
                className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white"
              >
                <Check size={12} /> Lock In Decoded Phrase
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
