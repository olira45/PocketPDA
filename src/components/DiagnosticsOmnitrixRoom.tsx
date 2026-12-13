import { Native64BitEngineStrip } from './Native64BitEngineStrip';
import React, { useState } from 'react';
import { getOmnitrixResolution, setOmnitrixOverride } from '../lib/omnitrix-modality';
import { getMountainParitySummary } from '../lib/app-registry';
import { sharedAudioBus64 } from '../lib/engine-64bit';
import type { BusAuditRecord, OSModality } from '../lib/tinpet-os';

const DIAL_CORES: readonly { id: OSModality; label: string; sub: string; nation: string }[] = [
  { id: 'POCKET_PDA', label: '1) Mobile App', sub: '6 tools • Thumb HUD', nation: 'Water' },
  { id: 'POCKET_STATION_DOCK', label: '2) Web Dock', sub: '8 tools • Desktop/SD', nation: 'Air' },
  { id: 'SHIELD_TV_10FT', label: '3) Shield TV', sub: '10-Ft Leanback • D-Pad', nation: 'Earth' },
  { id: 'CAR_DESK', label: '4) Audi Q5 OS', sub: '4 tools • Physical MMI Rotary', nation: 'Fire' },
];

export interface DiagnosticsOmnitrixRoomProps {
  readonly auditEntries: readonly BusAuditRecord[];
  readonly onModalityChanged: (next: OSModality) => void;
  readonly onClose: () => void;
  readonly onOpenSystemCheck?: () => void;
  readonly children?: React.ReactNode;
}

export const DiagnosticsOmnitrixRoom: React.FC<DiagnosticsOmnitrixRoomProps> = ({
  auditEntries,
  onModalityChanged,
  onClose,
  onOpenSystemCheck,
  children,
}) => {
  const [res, setRes] = useState(() => getOmnitrixResolution());
  const [pin, setPin] = useState(res.pinnedAcrossRestarts);
  const parity = getMountainParitySummary();

  const engageCore = (modality: OSModality | null) => {
    const next = setOmnitrixOverride(modality, pin);
    setRes(next);
    sharedAudioBus64.setModality(next.effectiveModality);
    onModalityChanged(next.effectiveModality);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-slate-950 p-4 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div>
          <h2 className="text-base font-bold text-emerald-300">System Diagnostics &amp; Omnitrix 4-OS Core</h2>
          <p className="text-xs text-slate-400">
            Native: {res.nativeHardware} • Active: {res.effectiveModality}
            {res.overrideActive ? ' (Override)' : ' (Auto-Sense)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
        >
          Close Vault
        </button>
      </div>

      {/* 4-OS Omnitrix Transformation Dial */}
      <div className="grid grid-cols-2 gap-2">
        {DIAL_CORES.map((core) => {
          const active = res.effectiveModality === core.id;
          return (
            <button
              key={core.id}
              type="button"
              onClick={() => engageCore(core.id)}
              className={`rounded-xl border p-3 text-left transition ${
                active
                  ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200 shadow-md shadow-emerald-500/10'
                  : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold">{core.label}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                  {core.nation}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] opacity-75">{core.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => engageCore(null)}
          className="rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-1.5 font-semibold text-amber-200 hover:bg-amber-950/70"
        >
          Revert to Auto-Sense Native Hardware
        </button>
        <label className="flex items-center gap-2 text-slate-300">
          <input
            type="checkbox"
            checked={pin}
            onChange={(e) => setPin(e.target.checked)}
          />
          Pin Override Across Restarts
        </label>
      </div>

      {onOpenSystemCheck && (
        <button
          type="button"
          onClick={onOpenSystemCheck}
          className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-800"
        >
          Run Full System Check Diagnostic
        </button>
      )}

      {/* Embedded Multi-Target Hardware & Modality Probes */}
      {children && <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">{children}</div>}

      {/* Mark 5.2.0 Registry Summary & Live Slot 0 Audit Ring */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
        <div className="font-bold text-slate-200">
          Mountain Parity: {parity.totalRooms} Rooms ({parity.spatialRooms} Spatial · {parity.protectedSurfaces} Protected) • {parity.totalCartridges} Cartridges
        </div>
        <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-emerald-300/90">
          <span>Water(APK): {parity.nations.waterMobile}</span>
          <span>Air(Dock): {parity.nations.airWebDock}</span>
          <span>Earth(TV): {parity.nations.earthShieldTv}</span>
          <span>Fire(Car): {parity.nations.fireCarDesk}</span>
          <span>Bus: {parity.tinpetBusRooms}</span>
        </div>
        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[11px] text-slate-400">
          {auditEntries.length === 0 ? (
            <div className="italic opacity-70">No TinpetBus dispatches logged yet in this session.</div>
          ) : (
            auditEntries.slice(-10).reverse().map((entry) => (
              <div key={entry.traceId}>
                [{entry.modality}] {entry.address} ({entry.riskTier}) • {entry.ok ? 'OK' : entry.errorCode} • {entry.latencyMs}ms
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
