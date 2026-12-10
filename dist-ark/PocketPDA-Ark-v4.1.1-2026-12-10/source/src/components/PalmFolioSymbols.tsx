// PalmFolioSymbols.tsx
// Hand-inked vector emblems for the 6 recurring symbols across Books I–III

import React from 'react';
import { CORE_SYMBOLS, type SymbolId } from './palmFolioData';

interface SymbolIconProps {
  id: SymbolId;
  size?: number;
  showMark?: boolean;
  glow?: boolean;
  className?: string;
}

export const FolioSymbolIcon: React.FC<SymbolIconProps> = ({
  id,
  size = 36,
  showMark = true,
  glow = false,
  className = '',
}) => {
  const sym = CORE_SYMBOLS[id];
  const strokeColor = glow ? '#a855f7' : 'currentColor';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{
        width: size,
        height: size,
        filter: glow ? 'drop-shadow(0 0 6px rgba(168,85,247,0.75))' : undefined,
      }}
      aria-label={sym.name.en}
    >
      <svg
        viewBox="0 0 48 48"
        width={size}
        height={size}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {id === 'lantern' && (
          <>
            <path d="M18 10h12" />
            <path d="M21 10a3 3 0 0 1 6 0" />
            <path d="M15 15h18l-2 19H17l-2-19Z" />
            <path d="M13 34h22" />
            <path d="M17 38h14" />
            <path d="M24 20c2.2 2.5 3 4.3 3 6a3 3 0 1 1-6 0c0-1.7.8-3.5 3-6Z" fill="currentColor" fillOpacity="0.22" />
          </>
        )}

        {id === 'anchor' && (
          <>
            <circle cx="24" cy="11" r="3.5" />
            <path d="M24 14.5V37" />
            <path d="M17 20h14" />
            <path d="M11 28c1.5 6.5 6.5 10 13 10s11.5-3.5 13-10" />
            <path d="M9 30l2-2 3 2" />
            <path d="M39 30l-2-2-3 2" />
          </>
        )}

        {id === 'hourglass' && (
          <>
            <path d="M14 9h20" />
            <path d="M14 39h20" />
            <path d="M16 9c0 8 8 11 8 15s-8 7-8 15" />
            <path d="M32 9c0 8-8 11-8 15s8 7 8 15" />
            <path d="M19 35h10l-5-5-5 5Z" fill="currentColor" fillOpacity="0.25" />
            <path d="M24 24v4" strokeDasharray="1.5 2.5" />
          </>
        )}

        {id === 'scale' && (
          <>
            <path d="M24 9v29" />
            <path d="M16 38h16" />
            <path d="M11 16h26" />
            <path d="M11 16l-4 11h8l-4-11Z" />
            <path d="M37 16l-4 11h8l-4-11Z" />
            <path d="M7 27a4 3 0 0 0 8 0" />
            <path d="M33 27a4 3 0 0 0 8 0" />
          </>
        )}

        {id === 'compass' && (
          <>
            <circle cx="24" cy="24" r="15" />
            <circle cx="24" cy="24" r="2.2" fill="currentColor" />
            <polygon points="24,11 27.5,24 24,21 20.5,24" fill="currentColor" fillOpacity="0.3" />
            <polygon points="24,37 27.5,24 24,27 20.5,24" />
            <path d="M24 6v3M24 39v3M6 24h3M39 24h3" />
          </>
        )}

        {id === 'olive' && (
          <>
            <path d="M11 36C18 28 27 20 38 11" />
            <ellipse cx="18" cy="25" rx="4.5" ry="2.2" transform="rotate(-35 18 25)" fill="currentColor" fillOpacity="0.18" />
            <ellipse cx="26" cy="28" rx="4.5" ry="2.2" transform="rotate(15 26 28)" fill="currentColor" fillOpacity="0.18" />
            <ellipse cx="25" cy="18" rx="4.5" ry="2.2" transform="rotate(-45 25 18)" fill="currentColor" fillOpacity="0.18" />
            <ellipse cx="33" cy="21" rx="4.5" ry="2.2" transform="rotate(10 33 21)" fill="currentColor" fillOpacity="0.18" />
            <circle cx="20" cy="31" r="2" fill="currentColor" />
            <circle cx="31" cy="15" r="2" fill="currentColor" />
          </>
        )}
      </svg>

      {showMark && (
        <span
          className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border border-[#8c6d46] bg-[#faf3e3] font-serif text-[9px] font-black text-[#3b2a1a] shadow-sm"
          title={`${sym.latinWord} (${sym.latinMark})`}
        >
          {sym.latinMark}
        </span>
      )}
    </div>
  );
};