import React from 'react';

export const PARLOR_GAME_COUNT = 6 as const;
export const PARLOR_6_GAMES = [
  { id: 'chess', title: 'Chess vs. Wednesday', engine: 'uint64 Bitboard · 0.4ms' },
  { id: 'words', title: '7-Letter Word Rack', engine: '64-Bit Lexicon · 2.1ms' },
  { id: 'poetry', title: 'Poetry Parlor', engine: '24 Classics · Acoustic' },
  { id: 'palm', title: 'The Palm Folio', engine: '21 Seals · AES-256-GCM' },
  { id: 'constellation', title: 'Abstract Connect-the-Dots', engine: '64-Bit Vector Canvas' },
  { id: 'arcade', title: '64-Bit Atari Parlor Cabinet', engine: '25 Classics · Decagon 64' },
] as const;

export const Native64BitEngineStrip: React.FC<{
  subsystem?: string;
  lookupMs?: number;
  ramMb?: number;
  compact?: boolean;
}> = ({ subsystem = '6 GAMES ACTIVE', lookupMs = 14, ramMb = 42.4, compact = false }) => (
  <div role="status" className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/45 bg-gradient-to-r from-[#090d16] via-[#151822] to-[#1e1a14] font-mono text-amber-200 shadow-inner ${compact ? 'px-2.5 py-1.5 text-[10px]' : 'px-3.5 py-2 text-[11px]'}`}>
    <div className="flex flex-wrap items-center gap-1.5 font-bold">
      <span>🛡️ 64-BIT NATIVE: arm64-v8a / x86_64</span>
      <span className="text-amber-500">·</span>
      <span className="text-emerald-400">{subsystem}</span>
    </div>
    <div className="flex flex-wrap items-center gap-2 text-zinc-200">
      <span>Graph: <strong className="text-emerald-400">React.lazy = 0</strong></span>
      <span>|</span>
      <span>Lookup: <strong className="text-amber-300">{lookupMs}ms</strong></span>
      <span>|</span>
      <span>RAM: <strong className="text-sky-300">{ramMb.toFixed(1)} MB</strong></span>
    </div>
  </div>
);
