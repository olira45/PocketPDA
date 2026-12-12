/**
 * ============================================================================
 * TABLET / IPAD 2-COLUMN AUTO-SPLIT SHELL — MARK VI ("COLOSSAL" v6.0.0)
 * Target: src/components/TabletSplitFrame.tsx
 * Automatically expands SpatialRoomShell into a 32% Left Context Rail +
 * 68% Right Active Room Pane on TABLET form factors while keeping all 21
 * rooms untouched and rendering zero wrapper overhead on PHONE / DESKTOP / TV.
 * ============================================================================
 */
import React, { useMemo, useState } from 'react';
import { Car, CheckCircle2, CloudSun, Monitor, Sparkles, Tv } from 'lucide-react';
import { useDisplayProfile } from '../lib/display-engine';
import { loadPdaStore, savePdaStore, type PdaStore } from '../lib/pda-db';
import { usePerfSnapshot } from '../lib/perf-monitor';
import { useTheme } from '../lib/theme';
import { switchTinpetModality } from '../lib/tinpet-runtime';
import { loadCachedWeatherSync } from '../lib/weather-service';
import { summonWednesdayDrawer } from '../lib/wednesday-desk';

export interface TabletSplitFrameProps {
  readonly title: string;
  readonly breadcrumbs: string[];
  readonly isGameRoom: boolean;
  readonly hideWednesdaySummon: boolean;
  readonly children: React.ReactNode;
}

export const TabletSplitFrame: React.FC<TabletSplitFrameProps> = ({
  title,
  breadcrumbs,
  isGameRoom,
  hideWednesdaySummon,
  children,
}) => {
  const display = useDisplayProfile();
  const perf = usePerfSnapshot();
  const { isDark } = useTheme();
  const [store, setStore] = useState<PdaStore>(() => loadPdaStore());
  const weather = useMemo(() => loadCachedWeatherSync(), []);

  // Zero overhead on Phone, Desktop Web, Car OS, and TV
  if (display.formFactor !== 'TABLET' || display.modality !== 'POCKET_PDA') {
    return <>{children}</>;
  }

  const openTasks = store.tasks.filter((t) => !t.completed).slice(0, 5);

  const toggleTask = (id: string) => {
    setStore((prev) => {
      const now = Date.now();
      const next: PdaStore = {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, completed: !t.completed, completedAt: !t.completed ? now : null, updatedAt: now } : t,
        ),
      };
      savePdaStore(next);
      return next;
    });
  };

  return (
    <div
      data-testid="colossal-tablet-split"
      className="grid min-h-0 flex-1 grid-cols-[minmax(240px,32%)_minmax(0,1fr)] overflow-hidden"
    >
      {/* 32% LEFT CONTEXT RAIL */}
      <aside
        className={`flex min-h-0 flex-col justify-between gap-4 overflow-y-auto border-r p-4 ${
          isDark
            ? 'border-white/12 bg-[#121c17] text-[#e6e4d8]'
            : 'border-[#dcd7c5] bg-[#f1eee4] text-[#263e37]'
        }`}
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-current/12 bg-black/5 p-3">
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">
              {breadcrumbs.join(' / ') || 'Pocket PDA'}
            </p>
            <p className="mt-1 text-sm font-extrabold">{title}</p>
            <p className="mt-1 text-[11px] opacity-70">
              Tablet Split · {display.renderTier.toUpperCase()} · {perf.hzTier}Hz
            </p>
          </div>

          <div className="rounded-xl border border-current/12 bg-black/5 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="inline-flex items-center gap-1.5">
                <CloudSun size={14} />
                {weather?.location.name ?? 'Parkway Village'}
              </span>
              <span>{weather ? `${Math.round(weather.current.tempF)}°F` : '58°F'}</span>
            </div>
            <p className="mt-1 text-[11px] opacity-75">
              {weather?.current.conditionLabel ?? 'Clear Sky (Offline Ready)'}
            </p>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">
              Today&apos;s Open Tasks ({openTasks.length})
            </p>
            {openTasks.length === 0 ? (
              <p className="text-xs opacity-65">All tasks completed.</p>
            ) : (
              openTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTask(t.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-current/12 bg-black/5 px-2.5 py-2 text-left text-xs"
                >
                  <span className="truncate font-semibold">{t.title}</span>
                  <CheckCircle2 size={14} className="shrink-0 opacity-50" />
                </button>
              ))
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-current/12 pt-3">
          {!hideWednesdaySummon && (
            <button
              type="button"
              onClick={() =>
                summonWednesdayDrawer({
                  roomTitle: title,
                  mode: isGameRoom ? 'nudge' : 'ask',
                })
              }
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#45695a]/50 bg-[#45695a]/15 px-3 py-2 text-xs font-bold"
            >
              <Sparkles size={14} />
              <span>Ask Wednesday</span>
            </button>
          )}
          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => void switchTinpetModality('CAR_DESK')}
              className="flex flex-col items-center gap-1 rounded-lg border border-current/15 py-1.5"
            >
              <Car size={13} /> Car OS
            </button>
            <button
              type="button"
              onClick={() => void switchTinpetModality('POCKET_STATION_DOCK')}
              className="flex flex-col items-center gap-1 rounded-lg border border-current/15 py-1.5"
            >
              <Monitor size={13} /> Web OS
            </button>
            <button
              type="button"
              onClick={() => void switchTinpetModality('SHIELD_TV_10FT')}
              className="flex flex-col items-center gap-1 rounded-lg border border-current/15 py-1.5"
            >
              <Tv size={13} /> TV OS
            </button>
          </div>
        </div>
      </aside>

      {/* 68% RIGHT ACTIVE ROOM PANE */}
      <div className="colossal-panel flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
    </div>
  );
};
