import { useState } from 'react';
import { CornerDownLeft, Delete } from 'lucide-react';

const ALPHA_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const SYM_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['@', '#', '$', '%', '&', '-', '+', '(', ')'],
  ['!', '"', "'", ':', ';', '/', '?'],
];

interface PixiKeyboardDockProps {
  onClose: () => void;
}

function insertIntoActiveInput(text: string): void {
  const el = document.activeElement;
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const nextValue =
    text === 'BACKSPACE'
      ? start !== end
        ? el.value.slice(0, start) + el.value.slice(end)
        : el.value.slice(0, Math.max(0, start - 1)) + el.value.slice(end)
      : el.value.slice(0, start) + text + el.value.slice(end);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, nextValue);
  } else {
    el.value = nextValue;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const cursor = text === 'BACKSPACE' ? (start !== end ? start : Math.max(0, start - 1)) : start + text.length;
  try {
    el.setSelectionRange(cursor, cursor);
  } catch {
    // Some input types do not support selection range
  }
}

export function PixiKeyboardDock({ onClose }: PixiKeyboardDockProps) {
  const [shift, setShift] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const rows = symbols ? SYM_ROWS : ALPHA_ROWS;

  const handleKey = (key: string) => {
    const out = !symbols && shift ? key.toUpperCase() : key;
    insertIntoActiveInput(out);
    if (shift && !symbols) setShift(false);
  };

  return (
    <div
      className="mx-auto w-full max-w-2xl rounded-t-3xl border border-b-0 border-white/15 bg-[#0c0f15] px-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 shadow-2xl"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="mb-2 flex items-center justify-between px-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
          PalmPDA Thumb Keyboard
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[10px] font-medium text-emerald-300 hover:underline"
        >
          Hide
        </button>
      </div>

      <div className="space-y-1.5">
        {rows.map((row, idx) => (
          <div key={idx} className="flex justify-center gap-1">
            {idx === 2 && !symbols && (
              <button
                type="button"
                onClick={() => setShift((s) => !s)}
                className={`flex h-9 min-w-[40px] items-center justify-center rounded-lg border text-[11px] font-semibold transition active:scale-95 ${
                  shift
                    ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200'
                    : 'border-white/10 bg-[#1a202c] text-white/75'
                }`}
              >
                ⇧
              </button>
            )}
            {row.map((key) => {
              const label = !symbols && shift ? key.toUpperCase() : key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKey(key)}
                  className="flex h-9 min-w-[28px] flex-1 items-center justify-center rounded-lg border border-white/10 bg-[#1d2330] text-xs font-medium text-white shadow-sm transition hover:bg-[#283142] active:scale-95"
                >
                  {label}
                </button>
              );
            })}
            {idx === 2 && (
              <button
                type="button"
                onClick={() => insertIntoActiveInput('BACKSPACE')}
                aria-label="Backspace"
                className="flex h-9 min-w-[40px] items-center justify-center rounded-lg border border-white/10 bg-[#1a202c] text-white/75 transition hover:bg-[#283142] active:scale-95"
              >
                <Delete size={14} />
              </button>
            )}
          </div>
        ))}

        <div className="flex justify-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() => setSymbols((s) => !s)}
            className={`flex h-9 w-16 items-center justify-center rounded-lg border text-[11px] font-semibold transition active:scale-95 ${
              symbols
                ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200'
                : 'border-white/10 bg-[#1a202c] text-white/75'
            }`}
          >
            {symbols ? 'ABC' : '123'}
          </button>
          <button
            type="button"
            onClick={() => insertIntoActiveInput(' ')}
            className="flex h-9 flex-1 items-center justify-center rounded-lg border border-white/10 bg-[#1d2330] text-[11px] font-medium text-white/70 transition hover:bg-[#283142] active:scale-95"
          >
            space
          </button>
          <button
            type="button"
            onClick={() => insertIntoActiveInput('\n')}
            aria-label="Enter"
            className="flex h-9 w-14 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/20 text-emerald-200 transition hover:bg-emerald-500/30 active:scale-95"
          >
            <CornerDownLeft size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
