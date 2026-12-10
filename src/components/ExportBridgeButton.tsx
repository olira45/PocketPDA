import React, { useState } from 'react';
import { Share2 } from 'lucide-react';
import type { GeminiDriveFormat } from '../lib/export-bridge';

interface ExportBridgeButtonProps {
  label?: string;
  compact?: boolean;
  onSelectFormat: (format: GeminiDriveFormat) => void;
}

export const ExportBridgeButton: React.FC<ExportBridgeButtonProps> = ({
  label = 'Export for Gemini / Drive',
  compact = false,
  onSelectFormat,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        data-testid="button-export-gemini-drive"
        onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1.5 rounded-full border border-[#45695a]/45 bg-[#45695a]/10 font-semibold text-[#2d4d40] transition hover:bg-[#45695a]/20 dark:text-[#b7d6c6] ${
          compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'
        }`}
      >
        <Share2 size={compact ? 12 : 13} />
        <span>{label}</span>
      </button>

      {open && (
        <div
          className="absolute right-0 z-[75] mt-1.5 w-52 rounded-2xl border border-[#8c6d46]/35 bg-[#fffdf7] p-1.5 text-xs text-[#263e37] shadow-xl dark:border-white/20 dark:bg-[#1b2923] dark:text-[#e6e4d8]"
        >
          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider opacity-65">
            Pick File Format
          </p>
          {(
            [
              ['md', '.md · Markdown (Gemini)'],
              ['txt', '.txt · Plain Text'],
              ['csv', '.csv · Spreadsheet'],
            ] as const
          ).map(([fmt, title]) => (
            <button
              key={fmt}
              type="button"
              onClick={() => {
                setOpen(false);
                onSelectFormat(fmt);
              }}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[11px] font-semibold hover:bg-[#45695a]/15"
            >
              <span>{title}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
