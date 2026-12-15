// PalmFolioTools.tsx
// Nine custom-built tactile instruments — one dedicated tool per Palm Folio trial

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Flame,
  Radio,
  RotateCcw,
  RotateCw,
  Scale,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { FolioSymbolIcon } from './PalmFolioSymbols';
import {
  buildMorseSequence,
  folioAudio,
  MORSE_TABLE,
  REVERSE_MORSE_TABLE,
} from './palmFolioAudio';
import {
  PROGRESSIVE_RATCHET_START,
  PROGRESSIVE_RATCHET_STEP,
  TRIAL1_CIPHERTEXT,
  TRIAL1_PLAINTEXT,
  type FolioLang,
  type SymbolId,
  type TrialToolId,
} from './palmFolioData';

export interface ToolProps {
  tool: TrialToolId;
  lang: FolioLang;
  solved: boolean;
  onSolve: () => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const copy = (lang: FolioLang, en: string, es: string, fr: string) =>
  lang === 'es' ? es : lang === 'fr' ? fr : en;

/* ============================================================================
 * REUSABLE TOUCH-SAFE MORSE TAPPER (Supports Press-Hold + Dual Dit/Dah Mode)
 * ========================================================================== */
const MorseTapperPad: React.FC<{
  lang: FolioLang;
  targetWord: string;
  onWordComplete: () => void;
}> = ({ lang, targetWord, onWordComplete }) => {
  const [dualPaddle, setDualPaddle] = useState(false);
  const [currentSymbols, setCurrentSymbols] = useState('');
  const [typedLetters, setTypedLetters] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const downTimeRef = useRef<number>(0);

  useEffect(() => () => folioAudio.stopLiveTone(), []);

  const nextTargetIndex = typedLetters.length;
  const expectedChar = targetWord[nextTargetIndex] || '';
  const expectedCode = expectedChar ? MORSE_TABLE[expectedChar] : '';

  const commitSymbol = (sym: '.' | '-') => {
    const nextBuf = currentSymbols + sym;
    const decoded = REVERSE_MORSE_TABLE[nextBuf];

    if (expectedCode && nextBuf === expectedCode) {
      const nextWord = typedLetters + expectedChar;
      setTypedLetters(nextWord);
      setCurrentSymbols('');
      setStatusMsg(`✓ ${expectedChar}`);
      if (nextWord === targetWord) {
        folioAudio.playUnlockChime();
        onWordComplete();
      }
      return;
    }

    if (expectedCode && !expectedCode.startsWith(nextBuf)) {
      setStatusMsg(
        copy(
          lang,
          `Off rhythm (${nextBuf}) — expected ${expectedChar} (${expectedCode}). Buffer cleared.`,
          `Ritmo distinto (${nextBuf}) — se esperaba ${expectedChar} (${expectedCode}).`,
          `Rythme différent (${nextBuf}) — attendu ${expectedChar} (${expectedCode}).`
        )
      );
      setCurrentSymbols('');
      return;
    }

    setCurrentSymbols(nextBuf);
    if (decoded) setStatusMsg(`${nextBuf} ...`);
  };

  const handleKeyDown = (e: React.PointerEvent) => {
    e.preventDefault();
    downTimeRef.current = performance.now();
    folioAudio.startLiveTone(640);
  };

  const handleKeyUp = (e: React.PointerEvent) => {
    e.preventDefault();
    folioAudio.stopLiveTone();
    if (!downTimeRef.current) return;
    const heldMs = performance.now() - downTimeRef.current;
    downTimeRef.current = 0;
    commitSymbol(heldMs >= 220 ? '-' : '.');
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-[#8c6d46]/40 bg-[#f6ebd3] p-3 text-[#2c1f14]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold">
          {copy(lang, 'Transmit Reply:', 'Transmitir Respuesta:', 'Transmettre :')}{' '}
          <span className="font-mono tracking-widest text-[#8b4513]">{targetWord}</span>
        </div>
        <button
          type="button"
          onClick={() => setDualPaddle(v => !v)}
          className="rounded-full border border-[#8c6d46]/40 bg-white/70 px-2.5 py-0.5 text-[10px] font-bold hover:bg-white"
        >
          {dualPaddle
            ? copy(lang, 'Switch to Single Key', 'Cambiar a Llave Única', 'Clé Unique')
            : copy(lang, 'Dual Dit / Dah Paddles', 'Paletas Dit / Dah', 'Palettes Dit / Dah')}
        </button>
      </div>

      {/* Progress slots */}
      <div className="flex items-center justify-center gap-1.5">
        {targetWord.split('').map((ch, i) => {
          const done = i < typedLetters.length;
          const active = i === typedLetters.length;
          return (
            <div
              key={`${ch}-${i}`}
              className={`flex h-10 w-10 flex-col items-center justify-center rounded-lg border font-mono text-sm font-black transition ${
                done
                  ? 'border-[#45695a] bg-[#45695a] text-white'
                  : active
                  ? 'border-[#b88635] bg-white ring-2 ring-[#b88635]/40'
                  : 'border-[#8c6d46]/30 bg-white/50 opacity-60'
              }`}
            >
              <span>{done ? ch : active ? '?' : '·'}</span>
              <span className="text-[9px] font-normal opacity-80">{MORSE_TABLE[ch]}</span>
            </div>
          );
        })}
      </div>

      {/* Live dit/dah buffer */}
      <div className="flex items-center justify-between rounded-lg bg-[#2b2118] px-3 py-1.5 font-mono text-xs text-amber-200">
        <span>
          {copy(lang, 'Buffer:', 'Pulso:', 'Tampon:')}{' '}
          <strong className="tracking-[0.25em] text-white">{currentSymbols || '—'}</strong>
        </span>
        <button
          type="button"
          onClick={() => setCurrentSymbols('')}
          className="text-[10px] text-amber-300/80 underline hover:text-white"
        >
          {copy(lang, 'Clear', 'Limpiar', 'Effacer')}
        </button>
      </div>

      {!dualPaddle ? (
        <button
          type="button"
          onPointerDown={handleKeyDown}
          onPointerUp={handleKeyUp}
          onPointerCancel={() => {
            folioAudio.stopLiveTone();
            downTimeRef.current = 0;
          }}
          style={{ touchAction: 'none' }}
          className="flex w-full select-none flex-col items-center justify-center gap-1 rounded-xl border-2 border-[#7c5c33] bg-gradient-to-b from-[#d8a74a] to-[#a97626] py-4 text-white shadow-md active:translate-y-0.5 active:shadow-inner"
        >
          <span className="text-sm font-black tracking-wide">
            {copy(lang, 'PRESS BRASS TELEGRAPH KEY', 'PULSAR LLAVE DE TELÉGRAFO', 'APPUYER SUR LA CLÉ MORSE')}
          </span>
          <span className="text-[11px] opacity-90">
            {copy(
              lang,
              'Quick tap (< 0.22s) = · Dit  |  Hold (≥ 0.22s) = — Dah',
              'Toque rápido = · Dit  |  Mantener = — Dah',
              'Bref = · Dit  |  Long = — Dah'
            )}
          </span>
        </button>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              folioAudio.playMorsePulse(105, false);
              commitSymbol('.');
            }}
            className="rounded-xl border-2 border-[#7c5c33] bg-gradient-to-b from-[#d8a74a] to-[#b88635] py-3.5 text-sm font-black text-white shadow active:translate-y-0.5"
          >
            · DIT ({copy(lang, 'Short', 'Corto', 'Court')})
          </button>
          <button
            type="button"
            onClick={() => {
              folioAudio.playMorsePulse(105, true);
              commitSymbol('-');
            }}
            className="rounded-xl border-2 border-[#5b4120] bg-gradient-to-b from-[#9c6f27] to-[#74511a] py-3.5 text-sm font-black text-white shadow active:translate-y-0.5"
          >
            — DAH ({copy(lang, 'Long', 'Largo', 'Long')})
          </button>
        </div>
      )}

      {statusMsg && <p className="text-center text-[11px] font-semibold text-[#5b4120]">{statusMsg}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 1 — THE BRASS CIPHER WHEEL (Progressive Per-Letter Ratchet, Zero Spoiler)
 * ========================================================================== */
const Tool1CipherWheel: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [shift, setShift] = useState(((PROGRESSIVE_RATCHET_START % 26) + 26) % 26);
  const [focusedPos, setFocusedPos] = useState(0);
  const [answer, setAnswer] = useState(solved ? TRIAL1_PLAINTEXT : '');
  const [err, setErr] = useState('');
  const wheelSvgRef = useRef<SVGSVGElement | null>(null);
  const wheelDragAngleRef = useRef<number | null>(null);

  const cipherTokens = useMemo(() => {
    let pos = 0;
    return TRIAL1_CIPHERTEXT.split('').map((ch, rawIdx) => {
      if (ch === ' ') {
        return { ch, rawIdx, letterPos: -1, requiredShift: 0 };
      }
      const requiredShift = (((PROGRESSIVE_RATCHET_START + pos * PROGRESSIVE_RATCHET_STEP) % 26) + 26) % 26;
      const token = { ch, rawIdx, letterPos: pos, requiredShift };
      pos += 1;
      return token;
    });
  }, []);

  const rotateWheel = (delta: number) => {
    const nextShift = (((shift + delta) % 26) + 26) % 26;
    folioAudio.playClick(380 + nextShift * 8);
    setShift(nextShift);
  };

  const checkAnswer = () => {
    const norm = answer.trim().toUpperCase().replace(/\s+/g, ' ');
    if (norm === TRIAL1_PLAINTEXT) {
      setErr('');
      folioAudio.playUnlockChime();
      onSolve();
    } else {
      setErr(
        copy(
          lang,
          'Remember the ratchet: start at -3 for letter #1 (V), then turn +1 notch (-4, -5, -6...) for each new letter.',
          'Recuerda el trinquete: empieza en -3 para la letra #1 (V) y avanza +1 muesca (-4, -5, -6...) por cada letra. Ingresa la frase clásica en inglés.',
          'N’oubliez pas le cliquet : commencez à -3 pour la 1re lettre (V), puis avancez de +1 cran (-4, -5, -6...) par lettre. Saisissez la devise en anglais.'
        )
      );
    }
  };

  const alignedAtA = ALPHABET[(26 - shift) % 26];

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#1c1917] shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-[#8c6d46]/25 pb-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e5230]">
            {copy(lang, 'Margin Sketch #1 · Progressive Ratchet', 'Boceto #1 · Trinquete Progresivo', 'Croquis #1 · Cliquet Progressif')}
          </p>
          <p className="font-mono text-base font-black tracking-widest text-[#1c1917]">{TRIAL1_CIPHERTEXT}</p>
          <p className="text-[10px] font-semibold text-[#5b4120]">
            {copy(
              lang,
              'Rule: Letter #1 = -3, then +1 notch per letter (-4, -5, -6...)',
              'Regla: Letra #1 = -3, luego +1 muesca por letra (-4, -5, -6...)',
              'Règle : Lettre #1 = -3, puis +1 cran par lettre (-4, -5, -6...)'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-[#8c6d46]/30 bg-white/80 px-2.5 py-1.5">
          <FolioSymbolIcon id="lantern" size={30} showMark />
          <div className="text-[10px] leading-tight">
            <div className="font-bold">LUX (L)</div>
            <div className="opacity-80">{copy(lang, 'Honest Inquiry', 'Indagación', 'Quête')}</div>
          </div>
        </div>
      </div>

      {/* Per-letter notched inspection strip (never auto-reveals plaintext) */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {cipherTokens.map(tok =>
          tok.letterPos === -1 ? (
            <span key={tok.rawIdx} className="w-3" aria-hidden="true" />
          ) : (
            <button
              key={tok.rawIdx}
              type="button"
              onClick={() => {
                setFocusedPos(tok.letterPos);
                folioAudio.playClick(420 + tok.letterPos * 20);
              }}
              className={`flex flex-col items-center rounded-lg border px-2 py-1 font-mono transition ${
                focusedPos === tok.letterPos
                  ? 'border-[#b88635] bg-[#fff8e7] ring-2 ring-[#b88635]/40'
                  : 'border-[#8c6d46]/30 bg-white/75 hover:bg-white'
              }`}
            >
              <span className="text-[9px] font-bold text-[#6e5230]">#{tok.letterPos + 1}</span>
              <span className="text-sm font-black text-[#1c1917]">{tok.ch}</span>
              <span className="text-[9px] font-bold text-[#8b4513]">-{tok.requiredShift}</span>
            </button>
          )
        )}
      </div>

      {/* Rotary SVG Wheel — Smooth Touch-Rotatable Outer & Inner Plaintext Ring */}
      <div className="flex flex-col items-center gap-2">
        <svg
          ref={wheelSvgRef}
          viewBox="0 0 240 240"
          className="h-56 w-56 cursor-grab select-none active:cursor-grabbing"
          style={{ touchAction: 'none' }}
          onPointerDown={e => {
            const svg = wheelSvgRef.current;
            if (!svg) return;
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
            const r = svg.getBoundingClientRect();
            wheelDragAngleRef.current = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
          }}
          onPointerMove={e => {
            if (wheelDragAngleRef.current === null || !wheelSvgRef.current) return;
            const r = wheelSvgRef.current.getBoundingClientRect();
            const cur = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
            let delta = cur - wheelDragAngleRef.current;
            if (delta > 180) delta -= 360;
            if (delta < -180) delta += 360;
            const notchDeg = 360 / 26;
            if (Math.abs(delta) >= notchDeg * 0.72) {
              const steps = Math.round(delta / notchDeg);
              if (steps !== 0) {
                rotateWheel(steps);
                wheelDragAngleRef.current = cur;
              }
            }
          }}
          onPointerUp={() => { wheelDragAngleRef.current = null; }}
          onPointerCancel={() => { wheelDragAngleRef.current = null; }}
          onLostPointerCapture={() => { wheelDragAngleRef.current = null; }}
        >
          <circle cx="120" cy="120" r="112" fill="#e9d8b4" stroke="#7c5c33" strokeWidth="3" />
          <circle cx="120" cy="120" r="78" fill="#d3a44a" stroke="#5b4120" strokeWidth="2.5" />

          {ALPHABET.map((ch, i) => {
            const angle = (i * 360) / 26 - 90;
            const rad = (angle * Math.PI) / 180;
            const x1 = 120 + Math.cos(rad) * 78;
            const y1 = 120 + Math.sin(rad) * 78;
            const x2 = 120 + Math.cos(rad) * 84;
            const y2 = 120 + Math.sin(rad) * 84;
            return (
              <line
                key={`tick-${ch}`}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#7c5c33"
                strokeWidth="1.2"
                strokeOpacity="0.65"
              />
            );
          })}

          {ALPHABET.map((ch, i) => {
            const angle = (i * 360) / 26 - 90;
            const rad = (angle * Math.PI) / 180;
            const x = 120 + Math.cos(rad) * 96;
            const y = 120 + Math.sin(rad) * 96;
            return (
              <text
                key={`outer-${ch}`}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="10"
                fontWeight="800"
                fill="#1c1917"
              >
                {ch}
              </text>
            );
          })}

          {ALPHABET.map((ch, i) => {
            const slotIdx = (i + shift) % 26;
            const angle = (slotIdx * 360) / 26 - 90;
            const rad = (angle * Math.PI) / 180;
            const x = 120 + Math.cos(rad) * 61;
            const y = 120 + Math.sin(rad) * 61;
            return (
              <text
                key={`inner-${ch}`}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="9.5"
                fontWeight="900"
                fill="#1c1917"
              >
                {ch}
              </text>
            );
          })}

          <circle cx="120" cy="120" r="35" fill="#2b2118" stroke="#e9d8b4" strokeWidth="2" />
          <text x="120" y="113" textAnchor="middle" fontSize="8.5" fill="#e9d8b4" fontWeight="700">
            NOTCH
          </text>
          <text x="120" y="131" textAnchor="middle" fontSize="16" fill="#fbbf24" fontWeight="900">
            -{shift}
          </text>
        </svg>

        <p className="text-[11px] font-semibold text-[#5b4120]">
          {copy(
            lang,
            'Read OUTER cipher letter → INNER upright plain letter directly below it.',
            'Lee la letra cifrada EXTERIOR → letra plana INTERIOR recta justo debajo.',
            'Lisez la lettre chiffrée EXTÉRIEURE → lettre claire INTÉRIEURE droite dessous.'
          )}
        </p>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => rotateWheel(-1)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#8c6d46] bg-white px-3 py-1.5 text-xs font-bold text-[#1c1917] hover:bg-amber-50"
          >
            <RotateCcw size={13} /> -1
          </button>
          <span
            data-testid="cipher-wheel-gear-readout"
            className="rounded-lg border border-[#8c6d46]/40 bg-[#2b2118] px-3 py-1.5 font-mono text-xs font-bold text-amber-200"
          >
            NOTCH -{shift} · A→{alignedAtA}
          </span>
          <button
            type="button"
            onClick={() => rotateWheel(1)}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#8c6d46] bg-white px-3 py-1.5 text-xs font-bold text-[#1c1917] hover:bg-amber-50"
          >
            +1 <RotateCw size={13} />
          </button>
        </div>
      </div>

      {!solved && (
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            value={answer}
            onChange={e => setAnswer(e.target.value)}
            placeholder={copy(lang, 'Decoded words (4 + 5)...', 'Clave inglés (4 + 5)...', 'Mots anglais (4 + 5)...')}
            className="min-w-0 flex-1 rounded-xl border border-[#8c6d46]/50 bg-white px-3 py-2 font-mono text-xs uppercase text-[#1c1917] focus:outline-none focus:ring-2 focus:ring-[#b88635] sm:text-sm"
          />
          <button
            type="button"
            onClick={checkAnswer}
            className="min-h-[40px] rounded-xl bg-[#b88635] px-4 py-2 text-xs font-black text-white shadow hover:bg-[#9c6f27]"
          >
            {copy(lang, 'Unseal', 'Abrir', 'Désceller')}
          </button>
        </div>
      )}
      {err && <p className="text-xs font-semibold text-rose-800">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 2 — DUAL-FILTER FIELD MAGNIFIER (Red Acetate + UV Lantern)
 * ========================================================================== */
const Tool2DualLens: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [filterMode, setFilterMode] = useState<'red' | 'uv'>('red');
  const [lensPos, setLensPos] = useState({ x: 210, y: 120 });
  const [motto, setMotto] = useState(solved ? 'TRUTH SHINES' : '');
  const [err, setErr] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const updateLensFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 420;
    const y = ((clientY - rect.top) / rect.height) * 240;
    setLensPos({
      x: Math.max(46, Math.min(374, x)),
      y: Math.max(46, Math.min(194, y)),
    });
  };

  const checkMotto = () => {
    const norm = motto.trim().toUpperCase().replace(/\s+/g, ' ');
    if (norm === 'TRUTH SHINES') {
      setErr('');
      folioAudio.playUnlockChime();
      onSolve();
    } else {
      setErr(
        copy(
          lang,
          'Sweep Red Acetate over the upper-left red ink, then UV Lantern over the lower-right margin.',
          'Pasa el Acetato Rojo arriba a la izquierda y la Luz UV abajo a la derecha.',
          'Passez le Filtre Rouge en haut à gauche puis la Lampe UV en bas à droite.'
        )
      );
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold">
          {copy(lang, 'Drag lens across parchment:', 'Desliza la lupa sobre el folio:', 'Glissez la loupe :')}
        </span>
        <div className="inline-flex rounded-xl border border-[#8c6d46]/40 bg-white/80 p-0.5">
          <button
            type="button"
            onClick={() => {
              folioAudio.playClick(460);
              setFilterMode('red');
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              filterMode === 'red' ? 'bg-rose-600 text-white' : 'text-[#2b2118]/75'
            }`}
          >
            <Eye size={12} /> {copy(lang, 'Red Acetate', 'Acetato Rojo', 'Filtre Rouge')}
          </button>
          <button
            type="button"
            onClick={() => {
              folioAudio.playClick(610);
              setFilterMode('uv');
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              filterMode === 'uv' ? 'bg-purple-700 text-white' : 'text-[#2b2118]/75'
            }`}
          >
            <Sparkles size={12} /> {copy(lang, 'UV Lantern', 'Linterna UV', 'Lampe UV')}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border-2 border-[#7c5c33] shadow-inner">
        <svg
          ref={svgRef}
          viewBox="0 0 420 240"
          className="h-56 w-full cursor-grab active:cursor-grabbing select-none"
          style={{ touchAction: 'none' }}
          onPointerDown={e => {
            draggingRef.current = true;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            updateLensFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={e => {
            if (draggingRef.current) updateLensFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          <defs>
            <clipPath id="folio-lens-clip">
              <circle cx={lensPos.x} cy={lensPos.y} r="52" />
            </clipPath>
          </defs>

          <rect width="420" height="240" fill="#f3e5c8" />
          <path d="M18 35 H402 M18 195 H402" stroke="#d5be92" strokeDasharray="4 4" />

          <text x="26" y="30" fontSize="10" fill="#8b6f47" fontStyle="italic">
            Folio II · Optics of Attention
          </text>
          <text x="24" y="160" fontSize="11" fill="#9a7d52" opacity="0.65">
            “Loud crimson blinds the hurried eye...”
          </text>

          <text x="115" y="95" textAnchor="middle" fontSize="28" fontWeight="900" fill="#0f5e6e" letterSpacing="3">
            TRUTH
          </text>
          <g stroke="#dc2626" strokeWidth="3.2" opacity="0.92">
            <path d="M35 72 Q80 110 120 72 T205 78" fill="none" />
            <path d="M35 86 Q75 62 115 95 T205 90" fill="none" />
            <path d="M35 102 Q85 74 130 104 T205 100" fill="none" />
            <text x="115" y="95" textAnchor="middle" fontSize="29" fontWeight="900" fill="#ef4444" stroke="none">
              PANIC NOISE
            </text>
          </g>

          <g clipPath="url(#folio-lens-clip)">
            {filterMode === 'red' ? (
              <>
                <rect width="420" height="240" fill="#fda4af" />
                <text
                  x="115"
                  y="95"
                  textAnchor="middle"
                  fontSize="28"
                  fontWeight="900"
                  fill="#0b3b44"
                  letterSpacing="3"
                >
                  TRUTH
                </text>
                <text x="115" y="118" textAnchor="middle" fontSize="10" fill="#4c0519" fontWeight="700">
                  WORD #1 REVEALED
                </text>
              </>
            ) : (
              <>
                <rect width="420" height="240" fill="#1e1035" />
                <text
                  x="305"
                  y="165"
                  textAnchor="middle"
                  fontSize="26"
                  fontWeight="900"
                  fill="#e879f9"
                  letterSpacing="3"
                >
                  SHINES
                </text>
                <text x="305" y="185" textAnchor="middle" fontSize="10" fill="#c4b5fd" fontWeight="700">
                  WORD #2 · ANCHOR (A)
                </text>
                <g transform="translate(352, 102) scale(0.85)" stroke="#a855f7" strokeWidth="2.4" fill="none">
                  <circle cx="24" cy="11" r="3.5" />
                  <path d="M24 14.5V37M17 20h14M11 28c1.5 6.5 6.5 10 13 10s11.5-3.5 13-10" />
                </g>
              </>
            )}
          </g>

          <circle cx={lensPos.x} cy={lensPos.y} r="52" fill="none" stroke="#b45309" strokeWidth="5" />
          <circle cx={lensPos.x} cy={lensPos.y} r="55" fill="none" stroke="#5b4120" strokeWidth="1.5" />
        </svg>
      </div>

      {!solved && (
        <div className="flex gap-2">
          <input
            type="text"
            value={motto}
            onChange={e => setMotto(e.target.value)}
            placeholder={copy(lang, 'Enter 2-word motto...', 'Escribe el lema...', 'Saisir la devise...')}
            className="flex-1 rounded-xl border border-[#8c6d46]/50 bg-white px-3 py-2 font-mono text-sm uppercase"
          />
          <button
            type="button"
            onClick={checkMotto}
            className="rounded-xl bg-[#b88635] px-4 py-2 text-xs font-black text-white shadow hover:bg-[#9c6f27]"
          >
            {copy(lang, 'Unseal', 'Abrir', 'Désceller')}
          </button>
        </div>
      )}
      {err && <p className="text-xs font-semibold text-rose-700">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 3 — SHUTTER LAMP & BRASS MORSE KEY
 * ========================================================================== */
const Tool3MorseLampKey: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [lampLit, setLampLit] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [decodedInput, setDecodedInput] = useState(solved ? 'SEE' : '');
  const [beaconSolved, setBeaconSolved] = useState(solved);
  const [err, setErr] = useState('');
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  const playBeacon = () => {
    clearTimers();
    setPlaying(true);
    const steps = buildMorseSequence('SEE', 135);
    let elapsed = 0;

    steps.forEach(step => {
      const startTimer = window.setTimeout(() => {
        if (step.type === 'gap') {
          setLampLit(false);
        } else {
          setLampLit(true);
          folioAudio.playMorsePulse(135, step.type === 'dah', 680);
        }
      }, elapsed);
      timersRef.current.push(startTimer);
      elapsed += step.durationMs;
    });

    const endTimer = window.setTimeout(() => {
      setLampLit(false);
      setPlaying(false);
    }, elapsed + 50);
    timersRef.current.push(endTimer);
  };

  const checkBeacon = () => {
    if (decodedInput.trim().toUpperCase() === 'SEE') {
      setBeaconSolved(true);
      setErr('');
      folioAudio.playClick(580);
    } else {
      setErr(copy(lang, 'Hint: S = · · ·  |  E = ·', 'Pista: S = · · ·  |  E = ·', 'Indice : S = · · ·  |  E = ·'));
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8c6d46]/25 bg-white/70 p-2.5 text-xs">
        <div className="font-mono">
          <strong>E</strong> · &nbsp;|&nbsp; <strong>T</strong> — &nbsp;|&nbsp; <strong>I</strong> ·· &nbsp;|&nbsp;{' '}
          <strong>M</strong> —— &nbsp;|&nbsp; <strong>S</strong> ···
        </div>
        <div className="flex items-center gap-1.5">
          <FolioSymbolIcon id="hourglass" size={26} showMark />
          <span className="text-[10px] font-bold">TEMPUS (T)</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#241b13] p-3 text-amber-100">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-full border-2 transition-all duration-75 ${
              lampLit
                ? 'border-amber-200 bg-amber-300 text-amber-950 shadow-[0_0_24px_rgba(251,191,36,0.95)]'
                : 'border-amber-900/60 bg-stone-800 text-amber-500/40'
            }`}
          >
            <Flame size={22} />
          </div>
          <div className="text-xs">
            <div className="font-bold text-amber-200">
              {copy(lang, 'Step 1: Decode Beacon', 'Paso 1: Descifra el Faro', 'Étape 1 : Décoder le Phare')}
            </div>
            <div className="opacity-75">
              {playing
                ? copy(lang, 'Flashing signal...', 'Emitiendo señal...', 'Signal en cours...')
                : copy(lang, '3 letters (S ···, E ·)', '3 letras (S ···, E ·)', '3 lettres (S ···, E ·)')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={playBeacon}
          className="inline-flex items-center gap-1 rounded-lg bg-[#b88635] px-3 py-2 text-xs font-black text-white hover:bg-[#9c6f27]"
        >
          <Volume2 size={14} /> {copy(lang, 'Flash', 'Destello', 'Émettre')}
        </button>
      </div>

      {!beaconSolved ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={decodedInput}
            onChange={e => setDecodedInput(e.target.value)}
            placeholder={copy(lang, 'Type 3-letter beacon...', 'Escribe las 3 letras...', '3 lettres...')}
            className="flex-1 rounded-xl border border-[#8c6d46]/50 bg-white px-3 py-2 font-mono text-sm uppercase"
          />
          <button
            type="button"
            onClick={checkBeacon}
            className="rounded-xl bg-[#45695a] px-4 py-2 text-xs font-black text-white"
          >
            {copy(lang, 'Verify', 'Verificar', 'Valider')}
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#45695a]">
            <CheckCircle2 size={14} />{' '}
            {copy(
              lang,
              'Beacon decoded (SEE)! Now tap back TIME on the Brass Key:',
              '¡Faro descifrado (SEE)! Ahora pulsa TIME en la Llave Morse:',
              'Phare décodé (SEE) ! Frappez maintenant TIME sur la clé :'
            )}
          </div>
          {!solved && <MorseTapperPad lang={lang} targetWord="TIME" onWordComplete={onSolve} />}
        </div>
      )}

      {err && <p className="text-xs font-semibold text-rose-700">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 4 — 5×5 POLYBIUS KNOCK-GRID COMPASS
 * ========================================================================== */
const POLYBIUS_ROWS = [
  ['A', 'B', 'C', 'D', 'E'],
  ['F', 'G', 'H', 'I/J', 'K'],
  ['L', 'M', 'N', 'O', 'P'],
  ['Q', 'R', 'S', 'T', 'U'],
  ['V', 'W', 'X', 'Y', 'Z'],
];

const KNOCK_TARGETS: Array<{ r: number; c: number; letter: string }> = [
  { r: 1, c: 3, letter: 'C' },
  { r: 1, c: 1, letter: 'A' },
  { r: 4, c: 2, letter: 'R' },
  { r: 1, c: 5, letter: 'E' },
];

const Tool4PolybiusGrid: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [cursor, setCursor] = useState({ r: 1, c: 1 });
  const [activeSlot, setActiveSlot] = useState(0);
  const [slots, setSlots] = useState<string[]>(solved ? ['C', 'A', 'R', 'E'] : ['', '', '', '']);
  const [knockVisual, setKnockVisual] = useState('');
  const timersRef = useRef<number[]>([]);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const playSignalKnocks = (idx: number) => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setActiveSlot(idx);

    const { r, c } = KNOCK_TARGETS[idx];
    setKnockVisual(`Signal ${idx + 1}: `);
    let delay = 0;

    for (let i = 0; i < r; i++) {
      timersRef.current.push(
        window.setTimeout(() => {
          folioAudio.playKnock();
          setKnockVisual(v => v + '● ');
        }, delay)
      );
      delay += 260;
    }

    delay += 380;
    timersRef.current.push(
      window.setTimeout(() => setKnockVisual(v => v + ' /  '), delay - 120)
    );

    for (let j = 0; j < c; j++) {
      timersRef.current.push(
        window.setTimeout(() => {
          folioAudio.playKnock();
          setKnockVisual(v => v + '● ');
        }, delay)
      );
      delay += 260;
    }
  };

  const stampCell = (r: number, c: number, ch: string) => {
    setCursor({ r, c });
    folioAudio.playClick(500);
    if (solved) return;

    const clean = ch === 'I/J' ? 'I' : ch;
    const next = [...slots];
    next[activeSlot] = clean;
    setSlots(next);

    if (next.join('') === 'CARE') {
      folioAudio.playUnlockChime();
      onSolve();
    } else if (activeSlot < 3) {
      setActiveSlot(activeSlot + 1);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-4 gap-1.5">
          {KNOCK_TARGETS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => playSignalKnocks(idx)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                activeSlot === idx
                  ? 'border-[#0f766e] bg-[#0f766e] text-white'
                  : 'border-[#8c6d46]/40 bg-white hover:bg-amber-50'
              }`}
            >
              <Volume2 size={12} /> #{idx + 1}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <FolioSymbolIcon id="scale" size={26} showMark />
          <span className="text-[10px] font-bold">IUSTITIA (I)</span>
        </div>
      </div>

      {knockVisual && (
        <div className="rounded-lg bg-[#2b2118] px-3 py-1.5 font-mono text-xs text-amber-200">
          {knockVisual}
        </div>
      )}

      <div className="mx-auto max-w-xs space-y-1">
        <div className="grid grid-cols-6 gap-1 text-center font-mono text-[10px] font-bold opacity-65">
          <div />
          {[1, 2, 3, 4, 5].map(c => (
            <div key={c}>C{c}</div>
          ))}
        </div>
        {POLYBIUS_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-6 gap-1">
            <div className="flex items-center justify-center font-mono text-[10px] font-bold opacity-65">
              R{rIdx + 1}
            </div>
            {row.map((ch, cIdx) => {
              const r = rIdx + 1;
              const c = cIdx + 1;
              const isTarget = cursor.r === r && cursor.c === c;
              const inCrosshair = cursor.r === r || cursor.c === c;
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => stampCell(r, c, ch)}
                  className={`flex h-9 items-center justify-center rounded-lg border font-mono text-xs font-black transition ${
                    isTarget
                      ? 'border-[#b88635] bg-[#b88635] text-white shadow'
                      : inCrosshair
                      ? 'border-[#8c6d46]/50 bg-amber-200/60'
                      : 'border-[#8c6d46]/30 bg-white/80 hover:bg-amber-50'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 pt-1">
        {slots.map((val, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveSlot(idx)}
            className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 font-mono text-base font-black ${
              activeSlot === idx
                ? 'border-[#0f766e] bg-white ring-2 ring-[#0f766e]/30'
                : 'border-[#8c6d46]/40 bg-white/75'
            }`}
          >
            {val || '_'}
          </button>
        ))}
      </div>
      <p className="text-center text-[11px] opacity-75">
        {copy(
          lang,
          'Tap #1–#4 to hear & see the wall knocks (Row / Column), then tap the matching stone tile.',
          'Pulsa #1–#4 para oír y ver los golpes (Fila / Columna) y toca la casilla.',
          'Touchez #1–#4 pour entendre les coups (Ligne / Colonne), puis touchez la case.'
        )}
      </p>
    </div>
  );
};

/* ============================================================================
 * TRIAL 5 — PHILOSOPHER'S TWO-PAN BALANCE SCALE (Pure Symbolism)
 * ========================================================================== */
interface Medallion {
  id: string;
  weight: number;
  isVice: boolean;
  symbol?: SymbolId;
  label: { en: string; es: string; fr: string };
}

const MEDALLIONS: Medallion[] = [
  { id: 'lantern', weight: 2, isVice: false, symbol: 'lantern', label: { en: 'Lantern (2)', es: 'Linterna (2)', fr: 'Lanterne (2)' } },
  { id: 'anchor', weight: 3, isVice: false, symbol: 'anchor', label: { en: 'Anchor (3)', es: 'Ancla (3)', fr: 'Ancre (3)' } },
  { id: 'scale', weight: 4, isVice: false, symbol: 'scale', label: { en: 'Scale (4)', es: 'Balanza (4)', fr: 'Balance (4)' } },
  { id: 'olive', weight: 5, isVice: false, symbol: 'olive', label: { en: 'Olive (5)', es: 'Olivo (5)', fr: 'Olivier (5)' } },
  { id: 'pride', weight: 6, isVice: true, label: { en: 'Pride (6)', es: 'Orgullo (6)', fr: 'Orgueil (6)' } },
  { id: 'fury', weight: 7, isVice: true, label: { en: 'Fury (7)', es: 'Furia (7)', fr: 'Fureur (7)' } },
];

const Tool5BalanceScale: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [round, setRound] = useState<1 | 2>(solved ? 2 : 1);
  const [selectedIds, setSelectedIds] = useState<string[]>(solved ? ['lantern', 'olive'] : []);
  const [warning, setWarning] = useState('');

  const leftBurden =
    round === 1
      ? { total: 8, parts: copy(lang, 'Greed (5) + Apathy (3)', 'Avaricia (5) + Apatía (3)', 'Avidité (5) + Apathie (3)') }
      : { total: 7, parts: copy(lang, 'Haste (4) + Doubt (3)', 'Prisa (4) + Duda (3)', 'Hâte (4) + Doute (3)') };

  const pickedMedallions = selectedIds.map(id => MEDALLIONS.find(m => m.id === id)!).filter(Boolean);
  const rightTotal = pickedMedallions.reduce((sum, m) => sum + m.weight, 0);
  const hasVice = pickedMedallions.some(m => m.isVice);
  const balanced = !hasVice && rightTotal === leftBurden.total;

  const tiltDeg = hasVice ? 18 : Math.max(-18, Math.min(18, (rightTotal - leftBurden.total) * 4));

  const toggleMedallion = (m: Medallion) => {
    if (solved) return;
    folioAudio.playClick(m.isVice ? 210 : 480);

    if (selectedIds.includes(m.id)) {
      setSelectedIds(ids => ids.filter(id => id !== m.id));
      setWarning('');
      return;
    }
    if (selectedIds.length >= 2) {
      setWarning(copy(lang, 'Max 2 medallions on the pan—tap one to remove.', 'Máximo 2 medallones en el plato.', '2 médaillons maximum.'));
      return;
    }

    const next = [...selectedIds, m.id];
    setSelectedIds(next);

    if (m.isVice) {
      setWarning(
        copy(
          lang,
          'Vice cannot balance vice! Red medallions poison the beam.',
          '¡Un vicio no equilibra otro vicio! Evita los medallones rojos.',
          'Un vice ne compense jamais un vice !'
        )
      );
      return;
    }
    setWarning('');

    const sum = next.reduce((acc, id) => acc + (MEDALLIONS.find(x => x.id === id)?.weight || 0), 0);
    const vicePresent = next.some(id => MEDALLIONS.find(x => x.id === id)?.isVice);

    if (!vicePresent && sum === leftBurden.total) {
      if (round === 1) {
        folioAudio.playClick(660);
        window.setTimeout(() => {
          setRound(2);
          setSelectedIds([]);
        }, 650);
      } else {
        folioAudio.playUnlockChime();
        onSolve();
      }
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="inline-flex items-center gap-1.5">
          <Scale size={14} className="text-[#0f766e]" />
          {copy(lang, `Equilibrium Test ${round} / 2`, `Prueba de Equilibrio ${round} / 2`, `Équilibre ${round} / 2`)}
        </span>
        <div className="flex items-center gap-1.5">
          <FolioSymbolIcon id="compass" size={24} showMark />
          <span className="text-[10px]">VIA (V)</span>
        </div>
      </div>

      <svg viewBox="0 0 360 155" className="mx-auto h-36 w-full max-w-sm">
        <rect x="135" y="138" width="90" height="10" rx="4" fill="#5b4120" />
        <rect x="175" y="34" width="10" height="104" fill="#7c5c33" />
        <polygon points="180,22 174,34 186,34" fill={balanced ? '#16a34a' : '#dc2626'} />

        <g
          style={{
            transform: `rotate(${tiltDeg}deg)`,
            transformOrigin: '180px 42px',
            transition: 'transform 260ms cubic-bezier(.22,1,.36,1)',
          }}
        >
          <rect x="54" y="39" width="252" height="6" rx="3" fill="#b88635" stroke="#5b4120" strokeWidth="1.5" />
          <line x1="68" y1="45" x2="52" y2="96" stroke="#7c5c33" strokeWidth="1.5" />
          <line x1="68" y1="45" x2="84" y2="96" stroke="#7c5c33" strokeWidth="1.5" />
          <path d="M40 96 Q68 114 96 96 Z" fill="#8c6d46" />
          <text x="68" y="88" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2b2118">
            {leftBurden.total}
          </text>

          <line x1="292" y1="45" x2="276" y2="96" stroke="#7c5c33" strokeWidth="1.5" />
          <line x1="292" y1="45" x2="308" y2="96" stroke="#7c5c33" strokeWidth="1.5" />
          <path d="M264 96 Q292 114 320 96 Z" fill={balanced ? '#45695a' : '#b88635'} />
          <text x="292" y="88" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2b2118">
            {rightTotal}
          </text>
        </g>
      </svg>

      <div className="flex items-center justify-between rounded-lg bg-white/75 px-3 py-1.5 text-xs">
        <span>
          <strong>{copy(lang, 'Left Burden:', 'Carga Izq.:', 'Fardeau :')}</strong> {leftBurden.parts} ={' '}
          <strong>{leftBurden.total}</strong>
        </span>
        <span className={balanced ? 'font-bold text-emerald-700' : 'font-semibold opacity-75'}>
          {balanced ? '⚖ Balanced!' : `${rightTotal} / ${leftBurden.total}`}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {MEDALLIONS.map(m => {
          const active = selectedIds.includes(m.id);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => toggleMedallion(m)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[11px] font-bold transition ${
                m.isVice
                  ? active
                    ? 'border-rose-700 bg-rose-600 text-white'
                    : 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100'
                  : active
                  ? 'border-[#45695a] bg-[#45695a] text-white shadow'
                  : 'border-[#8c6d46]/40 bg-white hover:bg-amber-50'
              }`}
            >
              {m.symbol ? (
                <FolioSymbolIcon id={m.symbol} size={22} showMark={false} />
              ) : (
                <Zap size={18} />
              )}
              <span>{m.label[lang]}</span>
            </button>
          );
        })}
      </div>

      {warning && <p className="text-center text-xs font-semibold text-rose-700">{warning}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 6 — FIELD RADIO TUNER & LIVE MORSE KEY
 * ========================================================================== */
const Tool6RadioMorse: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [freq, setFreq] = useState(96.4);
  const [radioOn, setRadioOn] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [heardInput, setHeardInput] = useState(solved ? 'PEACE' : '');
  const [heardSolved, setHeardSolved] = useState(solved);
  const [flashDot, setFlashDot] = useState(false);
  const [err, setErr] = useState('');

  const targetFreq = 104.2;
  const dist = Math.abs(freq - targetFreq);
  const clarity = Math.max(0, 1 - dist / 4.5);
  const lockedOn = dist <= 0.3;

  useEffect(() => {
    if (!radioOn) {
      folioAudio.stopRadioStatic();
      return;
    }
    folioAudio.startRadioStatic();
    folioAudio.updateRadioClarity(clarity);
  }, [radioOn, clarity]);

  useEffect(() => () => folioAudio.stopRadioStatic(), []);

  useEffect(() => {
    if (!radioOn) return;
    let cancelled = false;
    const unitMs = fastMode ? 85 : 145;
    const steps = buildMorseSequence('PEACE', unitMs);
    let idx = 0;
    let timer = 0;

    const tick = () => {
      if (cancelled) return;
      const step = steps[idx];
      if (!step) {
        idx = 0;
        timer = window.setTimeout(tick, 900);
        return;
      }

      if (step.type !== 'gap') {
        setFlashDot(true);
        if (clarity > 0.35) {
          folioAudio.playMorsePulse(unitMs, step.type === 'dah', 720);
        }
      } else {
        setFlashDot(false);
      }

      idx += 1;
      timer = window.setTimeout(tick, step.durationMs);
    };

    tick();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setFlashDot(false);
    };
  }, [radioOn, fastMode, clarity > 0.35]);

  const checkBroadcast = () => {
    if (heardInput.trim().toUpperCase() === 'PEACE') {
      setHeardSolved(true);
      setRadioOn(false);
      setErr('');
      folioAudio.playClick(600);
    } else {
      setErr(copy(lang, 'Tune right onto 104.2 MHz and listen for P ·——·  E ·  A ·—  C —·—·  E ·', 'Sintoniza 104.2 MHz para oír PEACE.', 'Réglez sur 104.2 MHz pour entendre PEACE.'));
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="rounded-xl bg-[#241b13] p-3 text-amber-100 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setRadioOn(v => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-black ${
              radioOn ? 'bg-emerald-600 text-white' : 'bg-[#b88635] text-white'
            }`}
          >
            <Radio size={14} />{' '}
            {radioOn
              ? copy(lang, 'Receiver ON', 'Radio ENCENDIDA', 'Radio ALLUMÉE')
              : copy(lang, 'Power On Receiver', 'Encender Radio', 'Allumer la Radio')}
          </button>

          <button
            type="button"
            onClick={() => setFastMode(v => !v)}
            className="rounded-lg border border-amber-500/40 px-2.5 py-1 text-[10px] font-bold text-amber-200"
          >
            {fastMode
              ? copy(lang, 'Cadence: Operator', 'Cadencia: Operador', 'Cadence : Opérateur')
              : copy(lang, 'Cadence: Learner', 'Cadencia: Aprendiz', 'Cadence : Apprenti')}
          </button>
        </div>

        <div className="flex items-center justify-between font-mono">
          <span className="text-lg font-black text-amber-300">{freq.toFixed(1)} MHz</span>
          <div className="flex items-center gap-2">
            <span
              className={`h-3 w-3 rounded-full ${
                flashDot && clarity > 0.35 ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-stone-700'
              }`}
            />
            <span className="text-xs">
              {lockedOn
                ? copy(lang, 'CARRIER LOCKED', 'SEÑAL CLARA', 'SIGNAL CLAIR')
                : copy(lang, `Signal ${Math.round(clarity * 100)}%`, `Señal ${Math.round(clarity * 100)}%`, `Signal ${Math.round(clarity * 100)}%`)}
            </span>
          </div>
        </div>

        <input
          type="range"
          min={88.0}
          max={108.0}
          step={0.1}
          value={freq}
          onChange={e => setFreq(Number(e.target.value))}
          style={{ touchAction: 'none' }}
          className="w-full accent-amber-400"
        />

        <div className="flex items-center justify-between text-[10px] opacity-70">
          <span>88.0 MHz</span>
          <span>Target ≈ 104.2 MHz</span>
          <span>108.0 MHz</span>
        </div>
      </div>

      {!heardSolved ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={heardInput}
              onChange={e => setHeardInput(e.target.value)}
              placeholder={copy(lang, 'Enter decoded broadcast...', 'Escribe transmisión...', 'Mot reçu...')}
              className="flex-1 rounded-xl border border-[#8c6d46]/50 bg-white px-3 py-2 font-mono text-sm uppercase"
            />
            <button
              type="button"
              onClick={checkBroadcast}
              className="rounded-xl bg-[#45695a] px-4 py-2 text-xs font-black text-white"
            >
              {copy(lang, 'Log Signal', 'Registrar', 'Valider')}
            </button>
          </div>
          {err && <p className="text-xs font-semibold text-rose-700">{err}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#45695a]">
            <span>✓ PEACE {copy(lang, 'logged! Reply with HOPE:', 'registrada! Responde HOPE:', 'reçu ! Répondez HOPE :')}</span>
            <FolioSymbolIcon id="olive" size={24} showMark />
          </div>
          {!solved && <MorseTapperPad lang={lang} targetWord="HOPE" onWordComplete={onSolve} />}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * TRIAL 7 — FIVE-RING WOODEN CRYPTEX (Unlabeled Symbol Memory)
 * ========================================================================== */
const CRYPTEX_SEQUENCE: SymbolId[] = ['compass', 'scale', 'hourglass', 'anchor', 'lantern'];
const ALL_SYMBOLS: SymbolId[] = ['lantern', 'anchor', 'hourglass', 'scale', 'compass', 'olive'];

const Tool7CryptexRings: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [rings, setRings] = useState<number[]>(solved ? [21, 8, 19, 0, 11] : [0, 0, 0, 0, 0]);
  const [sixthSeal, setSixthSeal] = useState<SymbolId | null>(solved ? 'olive' : null);
  const [err, setErr] = useState('');

  const spinRing = (ringIdx: number, delta: number) => {
    if (solved) return;
    folioAudio.playClick(340 + ringIdx * 45);
    setRings(prev => prev.map((val, idx) => (idx === ringIdx ? (val + delta + 26) % 26 : val)));
  };

  const currentWord = rings.map(idx => ALPHABET[idx]).join('');

  const checkCryptex = () => {
    if (currentWord === 'VITAL' && sixthSeal === 'olive') {
      setErr('');
      folioAudio.playUnlockChime();
      onSolve();
    } else if (currentWord !== 'VITAL') {
      setErr(
        copy(
          lang,
          'Translate each unlabeled symbol above into its Latin mark from Books I–II (Compendium is open if needed).',
          'Traduce cada símbolo sin etiqueta a su marca latina (puedes abrir el Compendio).',
          'Traduisez chaque symbole muet en son initiale latine (voir Compendium si besoin).'
        )
      );
    } else {
      setErr(
        copy(
          lang,
          'The 5 rings align to VITAL! Now select the missing 6th Seal on the brass cap.',
          '¡Los 5 anillos marcan VITAL! Ahora elige el 6.º Sello faltante en la tapa.',
          'Les 5 anneaux forment VITAL ! Choisissez le 6e Sceau manquant.'
        )
      );
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <p className="text-center text-xs font-bold opacity-80">
        {copy(lang, 'Unlabeled Margin Seal Sequence:', 'Secuencia sin Etiquetas:', 'Séquence Sans Étiquette :')}
      </p>

      <div className="grid grid-cols-5 gap-1.5">
        {CRYPTEX_SEQUENCE.map((symId, idx) => (
          <div key={symId} className="flex flex-col items-center gap-1.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#8c6d46]/40 bg-white/80">
              <FolioSymbolIcon id={symId} size={28} showMark={false} />
            </div>

            <div className="flex w-full flex-col items-center overflow-hidden rounded-xl border-2 border-[#7c5c33] bg-[#d6b676]">
              <button
                type="button"
                onClick={() => spinRing(idx, -1)}
                className="w-full bg-[#b88635]/40 py-1 text-[10px] font-black hover:bg-[#b88635]/70"
              >
                ▲
              </button>
              <div className="w-full bg-[#2b2118] py-2 text-center font-mono text-lg font-black text-amber-200">
                {ALPHABET[rings[idx]]}
              </div>
              <button
                type="button"
                onClick={() => spinRing(idx, 1)}
                className="w-full bg-[#b88635]/40 py-1 text-[10px] font-black hover:bg-[#b88635]/70"
              >
                ▼
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-1.5 rounded-xl border border-[#8c6d46]/30 bg-white/70 p-2.5">
        <p className="text-center text-[11px] font-bold">
          {copy(lang, 'Brass End-Cap · Select the Missing 6th Virtue:', 'Tapa de Latón · Elige la 6.ª Virtud Faltante:', 'Capuchon · 6e Vertu Manquante :')}
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {ALL_SYMBOLS.map(symId => (
            <button
              key={symId}
              type="button"
              onClick={() => {
                folioAudio.playClick(520);
                setSixthSeal(symId);
              }}
              className={`flex items-center justify-center rounded-lg border p-2 transition ${
                sixthSeal === symId
                  ? 'border-[#6d28d9] bg-purple-100 ring-2 ring-[#6d28d9]'
                  : 'border-[#8c6d46]/30 bg-white hover:bg-amber-50'
              }`}
            >
              <FolioSymbolIcon id={symId} size={24} showMark={false} />
            </button>
          ))}
        </div>
      </div>

      {!solved && (
        <button
          type="button"
          onClick={checkCryptex}
          className="w-full rounded-xl bg-[#6d28d9] py-2.5 text-xs font-black text-white shadow hover:bg-[#5b21b6]"
        >
          {copy(lang, 'Pull Brass Locking Pin', 'Tirar del Pasador de Latón', 'Tirer la Goupille de Laiton')}
        </button>
      )}
      {err && <p className="text-center text-xs font-semibold text-rose-700">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 8 — ROTATING CARDAN STENCIL GRILLE (4x4 Non-Colliding Orbits)
 * ========================================================================== */
const CARDAN_GRID: string[][] = [
  ['HOARD', 'SECRET', 'HIDE', 'CHASE'],
  ['SERVE', 'GOLD', 'EMPTY', 'PRAISE'],
  ['YOUR', 'LAMP', 'OTHERS', 'ALONE'],
  ['AWAY', 'FAST', 'IN', 'LOVE'],
];

const BASE_HOLES = new Set(['0-0', '0-1', '1-1', '2-3']);

function rotateCoord(r: number, c: number, deg: number): [number, number] {
  if (deg === 90) return [c, 3 - r];
  if (deg === 180) return [3 - r, 3 - c];
  if (deg === 270) return [3 - c, r];
  return [r, c];
}

const COMPASS_MARKS: Array<{ deg: 0 | 90 | 180 | 270; symbol: SymbolId; dir: string }> = [
  { deg: 0, symbol: 'anchor', dir: '0° N' },
  { deg: 90, symbol: 'lantern', dir: '90° E' },
  { deg: 180, symbol: 'olive', dir: '180° S' },
  { deg: 270, symbol: 'compass', dir: '270° W' },
];

const Tool8CardanGrille: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [deg, setDeg] = useState<0 | 90 | 180 | 270>(solved ? 180 : 0);
  const [err, setErr] = useState('');

  const openCells = useMemo(() => {
    const set = new Set<string>();
    BASE_HOLES.forEach(key => {
      const [r, c] = key.split('-').map(Number);
      const [nr, nc] = rotateCoord(r, c, deg);
      set.add(`${nr}-${nc}`);
    });
    return set;
  }, [deg]);

  const revealedPhrase = useMemo(() => {
    const words: string[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (openCells.has(`${r}-${c}`)) words.push(CARDAN_GRID[r][c]);
      }
    }
    return words.join(' ');
  }, [openCells]);

  const rotate90 = () => {
    folioAudio.playClick(450);
    setErr('');
    setDeg(d => (((d + 90) % 360) as 0 | 90 | 180 | 270));
  };

  const stampGrille = () => {
    if (deg === 180) {
      setErr('');
      folioAudio.playUnlockChime();
      onSolve();
    } else {
      setErr(
        copy(
          lang,
          `"${revealedPhrase}" is a hollow trap. Align the stencil to Active Peace (Olive Branch, 180°).`,
          `«${revealedPhrase}» es una trampa hueca. Alinea con la Paz Activa (Olivo, 180°).`,
          `« ${revealedPhrase} » est un mirage. Alignez sur la Paix Active (Olivier, 180°).`
        )
      );
    }
  };

  const activeMark = COMPASS_MARKS.find(m => m.deg === deg)!;

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#8c6d46]/40 bg-white px-3 py-1.5 text-xs font-bold">
          <FolioSymbolIcon id={activeMark.symbol} size={22} showMark={false} />
          <span>{activeMark.dir}</span>
        </div>

        <button
          type="button"
          onClick={rotate90}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#b88635] px-3 py-2 text-xs font-black text-white shadow hover:bg-[#9c6f27]"
        >
          <RotateCw size={14} /> {copy(lang, 'Rotate Stencil +90°', 'Girar Plantilla +90°', 'Tourner +90°')}
        </button>
      </div>

      <div className="relative mx-auto max-w-sm rounded-2xl border-4 border-[#5b4120] bg-[#3b2a1a] p-2.5 shadow-inner">
        <div className="grid grid-cols-4 gap-1.5">
          {CARDAN_GRID.map((row, r) =>
            row.map((word, c) => {
              const isWindow = openCells.has(`${r}-${c}`);
              return (
                <div
                  key={`${r}-${c}`}
                  className={`flex h-12 items-center justify-center rounded-lg border font-mono text-[10px] font-black tracking-tight transition-all duration-200 ${
                    isWindow
                      ? 'border-amber-300 bg-[#fef3c7] text-[#2b2118] shadow-[0_0_12px_rgba(251,191,36,0.65)] scale-[1.03]'
                      : 'border-[#5b4120] bg-[#2a1d12] text-amber-100/20'
                  }`}
                >
                  {word}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="rounded-xl bg-[#2b2118] px-3 py-2 text-center font-mono text-xs font-bold tracking-wider text-amber-200">
        {revealedPhrase}
      </div>

      {!solved && (
        <button
          type="button"
          onClick={stampGrille}
          className="w-full rounded-xl bg-[#6d28d9] py-2.5 text-xs font-black text-white shadow hover:bg-[#5b21b6]"
        >
          {copy(lang, 'Stamp Maxim Seal', 'Sellar Máxima', 'Sceller la Maxime')}
        </button>
      )}
      {err && <p className="text-center text-xs font-semibold text-rose-700">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * TRIAL 9 — THREE-BOOK TRIPTYCH DESK (Grand Finale)
 * ========================================================================== */
const Tool9TriptychDesk: React.FC<{ lang: FolioLang; solved: boolean; onSolve: () => void }> = ({
  lang,
  solved,
  onSolve,
}) => {
  const [uvOn, setUvOn] = useState(solved);
  const [leftOffset, setLeftOffset] = useState(solved ? 0 : -24);
  const [rightOffset, setRightOffset] = useState(solved ? 0 : 28);
  const [pillars, setPillars] = useState<[SymbolId | null, SymbolId | null, SymbolId | null]>(
    solved ? ['lantern', 'scale', 'olive'] : [null, null, null]
  );
  const [activePillarSlot, setActivePillarSlot] = useState<0 | 1 | 2>(0);
  const [finalPulseInput, setFinalPulseInput] = useState(solved ? 'AGAPE' : '');
  const [pulsing, setPulsing] = useState(false);
  const [err, setErr] = useState('');
  const timersRef = useRef<number[]>([]);

  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);

  const booksAligned = uvOn && leftOffset === 0 && rightOffset === 0;
  const pillarsComplete =
    pillars[0] === 'lantern' && pillars[1] === 'scale' && pillars[2] === 'olive';

  const playFinalHeartbeat = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    setPulsing(true);
    const steps = buildMorseSequence('AGAPE', 135);
    let elapsed = 0;

    steps.forEach(step => {
      timersRef.current.push(
        window.setTimeout(() => {
          if (step.type !== 'gap') {
            folioAudio.playMorsePulse(135, step.type === 'dah', 587.33);
          }
        }, elapsed)
      );
      elapsed += step.durationMs;
    });

    timersRef.current.push(window.setTimeout(() => setPulsing(false), elapsed + 60));
  };

  const checkFinale = () => {
    if (!booksAligned) {
      setErr(copy(lang, 'Turn on UV Light and align Book I & Book III to 0.', 'Enciende Luz UV y alinea Libros I y III a 0.', 'Allumez les UV et alignez Livres I et III sur 0.'));
      return;
    }
    if (!pillarsComplete) {
      setErr(copy(lang, 'Place the 3 Book Pillars: I=Lantern, II=Scale, III=Olive Branch.', 'Coloca los 3 Pilares: I=Linterna, II=Balanza, III=Olivo.', 'Placez les 3 Piliers : I=Lanterne, II=Balance, III=Olivier.'));
      return;
    }
    if (finalPulseInput.trim().toUpperCase() === 'AGAPE') {
      setErr('');
      folioAudio.playUnlockChime();
      onSolve();
    } else {
      setErr(copy(lang, 'Decode the unified Morse pulse: ·—  ——·  ·—  ·——·  ·', 'Descifra el pulso final: ·—  ——·  ·—  ·——·  ·', 'Décodez le signal : ·—  ——·  ·—  ·——·  ·'));
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#8c6d46]/40 bg-[#faf3e3] p-4 text-[#2b2118]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold">
          {copy(lang, 'Phase 1 · Unite Books I, II & III', 'Fase 1 · Unir Libros I, II y III', 'Phase 1 · Réunir I, II & III')}
        </span>
        <button
          type="button"
          onClick={() => {
            folioAudio.playClick(620);
            setUvOn(v => !v);
          }}
          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-black ${
            uvOn ? 'bg-purple-700 text-white shadow-[0_0_12px_rgba(168,85,247,0.6)]' : 'border border-[#8c6d46]/40 bg-white'
          }`}
        >
          <Sparkles size={13} /> {uvOn ? 'UV ON' : 'UV OFF'}
        </button>
      </div>

      <div
        className={`overflow-hidden rounded-xl border-2 p-2 transition-colors ${
          uvOn ? 'border-purple-500 bg-[#1a102c]' : 'border-[#7c5c33] bg-[#e9d8b4]'
        }`}
      >
        <svg viewBox="0 0 360 120" className="h-32 w-full">
          <g transform={`translate(0, ${leftOffset})`}>
            <rect x="8" y="20" width="110" height="80" rx="6" fill={uvOn ? '#2a1a4a' : '#f7ebd2'} stroke="#8c6d46" />
            <text x="20" y="36" fontSize="9" fontWeight="800" fill={uvOn ? '#d8b4fe' : '#5b4120'}>
              BOOK I
            </text>
            {uvOn && (
              <path d="M118 35 A 38 38 0 0 0 118 85" fill="none" stroke="#e879f9" strokeWidth="3" />
            )}
          </g>

          <g>
            <rect x="125" y="20" width="110" height="80" rx="6" fill={uvOn ? '#2a1a4a' : '#f7ebd2'} stroke="#8c6d46" />
            <text x="180" y="36" textAnchor="middle" fontSize="9" fontWeight="800" fill={uvOn ? '#d8b4fe' : '#5b4120'}>
              BOOK II
            </text>
            {uvOn && (
              <>
                <circle cx="180" cy="60" r="25" fill="none" stroke="#c084fc" strokeWidth="2.5" strokeDasharray="4 3" />
                <line x1="125" y1="35" x2="158" y2="60" stroke="#e879f9" strokeWidth="2.5" />
                <line x1="125" y1="85" x2="158" y2="60" stroke="#e879f9" strokeWidth="2.5" />
                <line x1="235" y1="35" x2="202" y2="60" stroke="#e879f9" strokeWidth="2.5" />
                <line x1="235" y1="85" x2="202" y2="60" stroke="#e879f9" strokeWidth="2.5" />
              </>
            )}
          </g>

          <g transform={`translate(0, ${rightOffset})`}>
            <rect x="242" y="20" width="110" height="80" rx="6" fill={uvOn ? '#2a1a4a' : '#f7ebd2'} stroke="#8c6d46" />
            <text x="340" y="36" textAnchor="end" fontSize="9" fontWeight="800" fill={uvOn ? '#d8b4fe' : '#5b4120'}>
              BOOK III
            </text>
            {uvOn && (
              <path d="M242 35 A 38 38 0 0 1 242 85" fill="none" stroke="#e879f9" strokeWidth="3" />
            )}
          </g>
        </svg>

        <div className="mt-1 grid grid-cols-2 gap-3 text-[11px] font-bold">
          <label className="flex flex-col gap-1 text-center">
            <span className={uvOn ? 'text-purple-200' : ''}>Book I Align: {leftOffset}</span>
            <input
              type="range"
              min={-30}
              max={30}
              step={2}
              value={leftOffset}
              onChange={e => setLeftOffset(Number(e.target.value))}
              style={{ touchAction: 'none' }}
              className="accent-purple-500"
            />
          </label>
          <label className="flex flex-col gap-1 text-center">
            <span className={uvOn ? 'text-purple-200' : ''}>Book III Align: {rightOffset}</span>
            <input
              type="range"
              min={-30}
              max={30}
              step={2}
              value={rightOffset}
              onChange={e => setRightOffset(Number(e.target.value))}
              style={{ touchAction: 'none' }}
              className="accent-purple-500"
            />
          </label>
        </div>
      </div>

      <div className="space-y-1.5 rounded-xl border border-[#8c6d46]/30 bg-white/75 p-2.5">
        <p className="text-xs font-bold">
          {copy(lang, 'Phase 2 · Slot Each Book’s Core Pillar', 'Fase 2 · Coloca el Pilar de Cada Libro', 'Phase 2 · Piliers des 3 Livres')}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {(['Book I · Sight', 'Book II · Weight', 'Book III · Purpose'] as const).map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setActivePillarSlot(idx as 0 | 1 | 2)}
              className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[10px] font-bold ${
                activePillarSlot === idx
                  ? 'border-[#6d28d9] bg-purple-50 ring-2 ring-[#6d28d9]/30'
                  : 'border-[#8c6d46]/30 bg-white'
              }`}
            >
              <span>{label}</span>
              {pillars[idx] ? (
                <FolioSymbolIcon id={pillars[idx]!} size={24} showMark={false} />
              ) : (
                <span className="py-1 opacity-40">[ ? ]</span>
              )}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-6 gap-1 pt-1">
          {ALL_SYMBOLS.map(symId => (
            <button
              key={symId}
              type="button"
              onClick={() => {
                if (solved) return;
                folioAudio.playClick(500);
                setPillars(prev => {
                  const copyArr = [...prev] as [SymbolId | null, SymbolId | null, SymbolId | null];
                  copyArr[activePillarSlot] = symId;
                  return copyArr;
                });
              }}
              className="flex items-center justify-center rounded-lg border border-[#8c6d46]/30 bg-white p-1.5 hover:bg-amber-50"
            >
              <FolioSymbolIcon id={symId} size={20} showMark={false} />
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2 rounded-xl bg-[#241b13] p-3 text-amber-100">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs">
            <div className="font-bold text-amber-200">
              {copy(lang, 'Phase 3 · Final Morse Seal', 'Fase 3 · Sello Morse Final', 'Phase 3 · Signal Final')}
            </div>
            <div className="font-mono text-[11px] opacity-80">·—  &nbsp;——·  &nbsp;·—  &nbsp;·——·  &nbsp;·</div>
          </div>
          <button
            type="button"
            disabled={!booksAligned}
            onClick={playFinalHeartbeat}
            className="inline-flex items-center gap-1 rounded-lg bg-[#6d28d9] px-3 py-1.5 text-xs font-black text-white disabled:opacity-40"
          >
            <Volume2 size={13} /> {pulsing ? '...' : copy(lang, 'Pulse Seal', 'Emitir', 'Émettre')}
          </button>
        </div>

        {!solved && (
          <div className="flex gap-2">
            <input
              type="text"
              value={finalPulseInput}
              onChange={e => setFinalPulseInput(e.target.value)}
              placeholder={copy(lang, 'Enter 5-letter final truth...', 'Palabra final (5 letras)...', 'Mot final (5 lettres)...')}
              className="flex-1 rounded-xl border border-amber-500/40 bg-white px-3 py-2 font-mono text-sm uppercase text-[#2b2118]"
            />
            <button
              type="button"
              onClick={checkFinale}
              className="rounded-xl bg-[#b88635] px-4 py-2 text-xs font-black text-white hover:bg-[#9c6f27]"
            >
              {copy(lang, 'Complete Trilogy', 'Completar Trilogía', 'Sceller')}
            </button>
          </div>
        )}
      </div>
      {err && <p className="text-center text-xs font-semibold text-rose-700">{err}</p>}
    </div>
  );
};

/* ============================================================================
 * DISPATCHER
 * ========================================================================== */
export const PalmFolioToolRenderer: React.FC<ToolProps> = ({ tool, lang, solved, onSolve }) => {
  switch (tool) {
    case 'cipher_wheel':
      return <Tool1CipherWheel lang={lang} solved={solved} onSolve={onSolve} />;
    case 'dual_lens':
      return <Tool2DualLens lang={lang} solved={solved} onSolve={onSolve} />;
    case 'morse_lamp_key':
      return <Tool3MorseLampKey lang={lang} solved={solved} onSolve={onSolve} />;
    case 'polybius_grid':
      return <Tool4PolybiusGrid lang={lang} solved={solved} onSolve={onSolve} />;
    case 'balance_scale':
      return <Tool5BalanceScale lang={lang} solved={solved} onSolve={onSolve} />;
    case 'radio_morse':
      return <Tool6RadioMorse lang={lang} solved={solved} onSolve={onSolve} />;
    case 'cryptex_rings':
      return <Tool7CryptexRings lang={lang} solved={solved} onSolve={onSolve} />;
    case 'cardan_grille':
      return <Tool8CardanGrille lang={lang} solved={solved} onSolve={onSolve} />;
    case 'triptych_desk':
      return <Tool9TriptychDesk lang={lang} solved={solved} onSolve={onSolve} />;
  }
};