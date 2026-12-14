import React from 'react';

export const WednesdayCommandDeck: React.FC<{
  onSaveNote: (title: string, body: string) => void;
  onDeployVeronica: (prompt: string) => void;
}> = ({ onDeployVeronica }) => (
  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px]">
    <button
      type="button"
      onClick={() => onDeployVeronica('Spin the Golden Orb')}
      className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 font-bold text-slate-950 shadow-sm hover:bg-amber-400"
    >
      ✦ Spin the Golden Orb (100 Wonders)
    </button>
    <button
      type="button"
      onClick={() => onDeployVeronica('Audi Q5 Torsen 40:60 Quattro and K03 150k RPM turbo physics')}
      className="rounded-full border border-current/25 px-2.5 py-1 font-semibold hover:bg-black/5"
    >
      Q5 Physics Brief
    </button>
    <button
      type="button"
      onClick={() => onDeployVeronica('GPS 38 microseconds relativity and ZUPT dead reckoning')}
      className="rounded-full border border-current/25 px-2.5 py-1 font-semibold hover:bg-black/5"
    >
      PNT &amp; ZUPT Check
    </button>
  </div>
);
