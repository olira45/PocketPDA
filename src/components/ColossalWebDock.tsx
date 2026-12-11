/**
 * ============================================================================
 * DEDICATED 1080P 3-ZONE WEB WORKSPACE — MARK VI ("COLOSSAL" v6.0.0)
 * Target: src/components/ColossalWebDock.tsx
 * Active when OSModality === 'POCKET_STATION_DOCK'
 * - Left Navigation Rail (220px): Four-Faces Switcher + Ctrl/Cmd+K Quick Search
 * - Center Main Stage (1fr): Study/Scripture, Tasks/Calendar, Weather & 85-File Vault
 * - Right Context Drawer (320px, collapsible): Today Timeline, Wednesday & Live Telemetry
 * ============================================================================
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Car,
  CheckCircle2,
  CloudSun,
  HardDrive,
  Monitor,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Tv,
  Wrench,
} from 'lucide-react';
import { AUDI_Q5_VEHICLE_PROFILE } from '../lib/audi-q5-profile';
import {
  DIRECT_TO_GOD_PRAYERS,
  getCanonTotalVerses,
  loadBibleProgress,
} from '../lib/bible-prayer';
import {
  setRenderTierOverride,
  useDisplayProfile,
  type RenderTierOverride,
} from '../lib/display-engine';
import {
  loadPdaStore,
  savePdaStore,
  toLocalDateIso,
  type PdaStore,
  type PdaTask,
} from '../lib/pda-db';
import { measureNetworkPing, usePerfSnapshot } from '../lib/perf-monitor';
import {
  getTinpetRuntimeSnapshot,
  subscribeTinpetRuntime,
  switchTinpetModality,
  type TinpetRuntimeSnapshot,
} from '../lib/tinpet-runtime';
import type { OSModality } from '../lib/tinpet-os';
import {
  formatLastSyncedLabel,
  loadCachedWeatherSync,
  loadSavedWeatherLocation,
  refreshWeatherSnapshot,
  type WeatherSnapshot,
} from '../lib/weather-service';

type WebTabId = 'overview' | 'study' | 'tasks' | 'library' | 'telemetry';

interface OfflineBookItem {
  readonly filename: string;
  readonly title: string;
  readonly format: string;
  readonly category: 'vehicle-manual' | 'library-book';
  readonly path: string;
}

export const ColossalWebDock: React.FC = () => {
  const display = useDisplayProfile();
  const perf = usePerfSnapshot();
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [tab, setTab] = useState<WebTabId>('overview');
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [pdaStore, setPdaStore] = useState<PdaStore>(() => loadPdaStore());
  const [weatherSnap, setWeatherSnap] = useState<WeatherSnapshot | null>(() => loadCachedWeatherSync());
  const [weatherSyncing, setWeatherSyncing] = useState(false);
  const [prayerIdx, setPrayerIdx] = useState(0);
  const [books, setBooks] = useState<readonly OfflineBookItem[]>([]);
  const [wednesdayInput, setWednesdayInput] = useState('');
  const [wednesdayOutput, setWednesdayOutput] = useState(
    'Colossal Web Dock online. Ask about tasks, Parkway Village weather, Scripture, or Audi Q5 vitals.',
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const bibleProgress = useMemo(() => loadBibleProgress(), []);
  const totalCanonVerses = useMemo(() => getCanonTotalVerses(bibleProgress), [bibleProgress]);
  const todayIso = useMemo(() => toLocalDateIso(), []);

  useEffect(() => {
    const unsub = subscribeTinpetRuntime(setSnap);
    const onStorage = () => setPdaStore(loadPdaStore());
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('keydown', onKey);

    let cancelled = false;
    void fetch('./books/books-manifest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: OfflineBookItem[] } | null) => {
        if (!cancelled && data?.items?.length) setBooks(data.items);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsub();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const toggleTask = (id: string) => {
    setPdaStore((prev) => {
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

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const now = Date.now();
    const created: PdaTask = {
      id: `web-task-${now}`,
      title: trimmed,
      notes: 'Created from Colossal Web Dock (v6.0.0)',
      dueDate: todayIso,
      dueTime: '',
      priority: 'medium',
      completed: false,
      layer: 'task',
      createdAt: now,
      updatedAt: now,
    };
    setPdaStore((prev) => {
      const next: PdaStore = { ...prev, tasks: [created, ...prev.tasks] };
      savePdaStore(next);
      return next;
    });
    setNewTaskTitle('');
  };

  const syncWeather = async () => {
    if (weatherSyncing) return;
    setWeatherSyncing(true);
    try {
      await refreshWeatherSnapshot(loadSavedWeatherLocation());
      const fresh = loadCachedWeatherSync();
      if (fresh) setWeatherSnap(fresh);
    } catch {
      // Keep cached weather offline
    } finally {
      setWeatherSyncing(false);
    }
  };

  const handleWednesdaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = wednesdayInput.trim().toLowerCase();
    if (!q) return;
    const openTasks = pdaStore.tasks.filter((t) => !t.completed);
    if (q.includes('weather') || q.includes('rain') || q.includes('temp')) {
      setWednesdayOutput(
        weatherSnap
          ? `${weatherSnap.location.name}: ${Math.round(weatherSnap.current.tempF)}°F (${weatherSnap.current.conditionLabel}), H ${Math.round(weatherSnap.current.highF)}° / L ${Math.round(weatherSnap.current.lowF)}°.`
          : 'Parkway Village fallback cached: 58°F Clear Sky. Click Sync Weather when online.',
      );
    } else if (q.includes('audi') || q.includes('q5') || q.includes('oil') || q.includes('tire') || q.includes('vin')) {
      const v = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;
      setWednesdayOutput(
        `2013 Audi Q5 (${AUDI_Q5_VEHICLE_PROFILE.vin}): Oil ${v.oilSpec} (${v.oilCapacityQuarts}), Tire PSI ${v.tirePsiFront}F/${v.tirePsiRear}R, Lug Torque ${v.lugTorqueFtLbs} ft-lbs, Fuel ${v.fuelOctane}.`,
      );
    } else if (q.includes('task') || q.includes('today') || q.includes('schedule')) {
      setWednesdayOutput(
        openTasks.length > 0
          ? `You have ${openTasks.length} open tasks. Top priority: "${openTasks[0]?.title}".`
          : 'All Pocket PDA tasks are checked off.',
      );
    } else if (q.includes('pray') || q.includes('bible') || q.includes('verse')) {
      const p = DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length];
      setWednesdayOutput(`${p?.title ?? 'Prayer'} (${p?.scriptureAnchor ?? 'Revelation 21:5'}): ${p?.prayerText ?? ''}`);
    } else {
      setWednesdayOutput(
        `Offline Colossal Brain ready (${display.renderTier.toUpperCase()} · ${perf.hzTier}Hz · 0ms local). Open tasks: ${openTasks.length}. Indexed library books: ${books.length}.`,
      );
    }
    setWednesdayInput('');
  };

  const qLower = query.trim().toLowerCase();
  const filteredTasks = useMemo(
    () =>
      qLower
        ? pdaStore.tasks.filter((t) => t.title.toLowerCase().includes(qLower))
        : pdaStore.tasks,
    [pdaStore.tasks, qLower],
  );
  const filteredBooks = useMemo(
    () =>
      qLower
        ? books.filter((b) => b.title.toLowerCase().includes(qLower))
        : books,
    [books, qLower],
  );

  const activePrayer = DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length] ?? DIRECT_TO_GOD_PRAYERS[0];
  const vitals = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;

  return (
    <div
      data-testid="colossal-web-dock"
      className="colossal-root fixed inset-0 z-50 bg-[#0d1411] text-[#f3f1e7]"
    >
      {/* TOP BAR */}
      <header className="flex items-center justify-between gap-3 border-b border-[#26352e] bg-[#111a16] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <span className="rounded-lg border border-[#e0a23b]/50 bg-[#1e2923] px-2.5 py-1 text-xs font-black tracking-wider text-[#e0a23b]">
            COLOSSAL WEB OS · v6.0.0
          </span>
          <span className="hidden text-xs text-[#8fd0b0] sm:inline">
            One Mountain, Four Faces · {display.formFactor} · {display.renderTier.toUpperCase()} · {perf.hzTier}Hz · {perf.currentFps}FPS
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative hidden md:block">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[#8fd0b0]" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Quick Search (Ctrl+K)..."
              className="w-56 rounded-lg border border-[#2f4239] bg-[#0b100e] py-1.5 pr-3 pl-8 text-xs text-[#f3f1e7] outline-none focus:border-[#e0a23b]"
            />
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#33463d] bg-[#16221d] px-2.5 py-1.5 text-xs font-bold text-[#8fd0b0]"
          >
            {drawerOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            <span className="hidden sm:inline">Context</span>
          </button>
        </div>
      </header>

      {/* 3-ZONE BODY: LEFT RAIL (220px) + CENTER STAGE (1fr) + COLLAPSIBLE RIGHT DRAWER (320px) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)_auto]">
        {/* LEFT NAVIGATION RAIL */}
        <aside className="hidden flex-col justify-between border-r border-[#26352e] bg-[#101815] p-3 md:flex">
          <div className="space-y-1">
            <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
              Workspace Views
            </p>
            {(
              [
                ['overview', 'Command Overview', Monitor],
                ['study', 'Scripture & Prayer', BookOpen],
                ['tasks', 'Tasks & Schedule', Calendar],
                ['library', `Offline Vault (${books.length})`, HardDrive],
                ['telemetry', 'Display & Sync', Sparkles],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold ${
                  tab === id
                    ? 'border-[#e0a23b] bg-[#1d2b25] text-[#e0a23b]'
                    : 'border-transparent text-[#d6d3c4] hover:bg-[#16221d]'
                }`}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-[#26352e] pt-3">
            <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
              Switch OS Face
            </p>
            {(
              [
                ['POCKET_PDA', 'Phone / Tablet PDA', Smartphone],
                ['CAR_DESK', 'Audi Q5 Car OS', Car],
                ['SHIELD_TV_10FT', 'Shield TV 10-Ft', Tv],
                ['POCKET_STATION_DOCK', 'Web Desktop OS', Monitor],
              ] as [OSModality, string, typeof Monitor][]
            ).map(([mod, label, Icon]) => (
              <button
                key={mod}
                type="button"
                onClick={() => void switchTinpetModality(mod)}
                className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-bold ${
                  snap.modality === mod
                    ? 'border-[#8fd0b0] bg-[#172821] text-[#8fd0b0]'
                    : 'border-[#27362f] bg-[#0b100e] text-[#a8b5ae] hover:text-white'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </aside>

        {/* CENTER MAIN STAGE */}
        <main className="min-h-0 overflow-y-auto p-4">
          {tab === 'overview' && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <section className="rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">
                    Scripture &amp; Direct Prayer
                  </p>
                  <span className="text-xs text-[#8fd0b0]">
                    Canon: {bibleProgress.currentVerse.toLocaleString()} / {totalCanonVerses.toLocaleString()}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-black">{activePrayer?.title}</h2>
                <p className="text-xs font-bold text-[#8fd0b0]">{activePrayer?.scriptureAnchor}</p>
                <p className="mt-3 rounded-xl border border-[#27362f] bg-[#0b100e] p-4 text-sm leading-relaxed">
                  {activePrayer?.prayerText}
                </p>
                <button
                  type="button"
                  onClick={() => setPrayerIdx((i) => (i + 1) % DIRECT_TO_GOD_PRAYERS.length)}
                  className="mt-3 rounded-xl border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-bold text-[#8fd0b0]"
                >
                  Next Direct Prayer
                </button>
              </section>

              <section className="rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">
                    Morning Sync Weather
                  </p>
                  <button
                    type="button"
                    onClick={() => void syncWeather()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#45695a] bg-[#16221d] px-2.5 py-1 text-xs font-bold text-[#8fd0b0]"
                  >
                    <RefreshCw size={12} className={weatherSyncing ? 'animate-spin' : ''} />
                    <span>{weatherSyncing ? 'Syncing' : 'Sync'}</span>
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <p className="text-3xl font-black">
                      {weatherSnap ? `${Math.round(weatherSnap.current.tempF)}°F` : '58°F'}
                    </p>
                    <p className="text-sm font-bold text-[#8fd0b0]">
                      {weatherSnap?.current.conditionLabel ?? 'Clear Sky · Parkway Village'}
                    </p>
                    <p className="mt-1 text-xs text-[#a8b5ae]">
                      {weatherSnap ? formatLastSyncedLabel(weatherSnap.syncedAt) : 'Cached Offline Fallback'}
                    </p>
                  </div>
                  <CloudSun size={44} className="text-[#e0a23b]" />
                </div>
              </section>

              <section className="rounded-2xl border border-[#33463d] bg-[#111a16] p-5 xl:col-span-2">
                <div className="flex items-center gap-2 text-[#e0a23b]">
                  <Wrench size={16} />
                  <h3 className="text-sm font-extrabold uppercase tracking-wider">
                    2013 Audi Q5 2.0T Premium Plus · VIN {AUDI_Q5_VEHICLE_PROFILE.vin}
                  </h3>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Oil: {vitals.oilSpec}</div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Tires: {vitals.tirePsiFront}F / {vitals.tirePsiRear}R PSI</div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Lug Torque: {vitals.lugTorqueFtLbs} ft-lbs</div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Fuel: {vitals.fuelOctane}</div>
                </div>
              </section>
            </div>
          )}

          {tab === 'study' && (
            <div className="space-y-3">
              <h2 className="text-xl font-black text-[#e0a23b]">Direct-to-God Prayers &amp; Scripture Anchors</h2>
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {DIRECT_TO_GOD_PRAYERS.map((p) => (
                  <article key={p.id} className="rounded-2xl border border-[#33463d] bg-[#111a16] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      {p.category} · {p.scriptureAnchor}
                    </p>
                    <h3 className="mt-1 text-base font-extrabold">{p.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#d6d3c4]">{p.prayerText}</p>
                  </article>
                ))}
              </div>
            </div>
          )}

          {tab === 'tasks' && (
            <div className="space-y-4">
              <form onSubmit={addTask} className="flex gap-2">
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a synced task across Web, Phone & Audi Q5..."
                  className="flex-1 rounded-xl border border-[#33463d] bg-[#111a16] px-4 py-2.5 text-sm outline-none focus:border-[#e0a23b]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#e0a23b] bg-[#22322b] px-4 py-2.5 text-xs font-bold text-[#e0a23b]"
                >
                  <Plus size={15} /> Add Task
                </button>
              </form>
              <div className="space-y-2">
                {filteredTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-[#27362f] bg-[#111a16] px-4 py-3 text-left"
                  >
                    <div>
                      <p className="text-[11px] font-bold text-[#8fd0b0]">{t.dueDate || todayIso}</p>
                      <p className={`text-sm font-bold ${t.completed ? 'line-through opacity-55' : ''}`}>{t.title}</p>
                    </div>
                    <CheckCircle2 size={18} className={t.completed ? 'text-[#8fd0b0]' : 'text-white/25'} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'library' && (
            <div className="space-y-3">
              <h2 className="text-xl font-black text-[#e0a23b]">
                Offline SD Library Vault ({filteredBooks.length} Files)
              </h2>
              {filteredBooks.length === 0 ? (
                <p className="rounded-xl border border-[#27362f] bg-[#111a16] p-4 text-sm text-[#a8b5ae]">
                  No local `/books/books-manifest.json` mounted on this cloud session. Run `boot-car-os.sh` off your SD card drop to stream all 85 local books at 0ms.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredBooks.slice(0, 40).map((b) => (
                    <a
                      key={b.filename}
                      href={b.path}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-[#27362f] bg-[#111a16] px-3.5 py-2.5 text-xs hover:border-[#e0a23b]"
                    >
                      <span className="truncate font-semibold">{b.title}</span>
                      <span className="ml-2 shrink-0 uppercase text-[10px] text-[#8fd0b0]">{b.format}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'telemetry' && (
            <div className="space-y-4">
              <h2 className="text-xl font-black text-[#e0a23b]">Colossal Hardware &amp; Resolution Engine</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] p-3.5 text-xs">
                  <p className="text-[#8fd0b0]">Form Factor</p>
                  <p className="mt-1 text-base font-black">{display.formFactor}</p>
                </div>
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] p-3.5 text-xs">
                  <p className="text-[#8fd0b0]">Render Tier</p>
                  <p className="mt-1 text-base font-black uppercase">{display.renderTier}</p>
                </div>
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] p-3.5 text-xs">
                  <p className="text-[#8fd0b0]">Refresh / FPS</p>
                  <p className="mt-1 text-base font-black">{perf.hzTier}Hz · {perf.currentFps} FPS</p>
                </div>
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] p-3.5 text-xs">
                  <p className="text-[#8fd0b0]">Latency</p>
                  <p className="mt-1 text-base font-black">0ms Local / {perf.networkPingMs ?? '—'}ms</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(['auto', '1080p', '720p', '480p'] as RenderTierOverride[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setRenderTierOverride(tier)}
                    className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase ${
                      display.renderTierOverride === tier
                        ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]'
                        : 'border-[#27362f] bg-[#111a16]'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void measureNetworkPing()}
                  className="rounded-xl border border-[#45695a] bg-[#16221d] px-4 py-2 text-xs font-bold text-[#8fd0b0]"
                >
                  Ping Sync Vault
                </button>
              </div>
            </div>
          )}
        </main>

        {/* RIGHT CONTEXT DRAWER (320px, collapsible) */}
        {drawerOpen && (
          <aside className="hidden w-[320px] flex-col justify-between gap-4 border-l border-[#26352e] bg-[#101815] p-4 lg:flex">
            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                Ask W.E.D.N.E.S.D.A.Y. Sidekick
              </p>
              <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-xs leading-relaxed">
                {wednesdayOutput}
              </div>
              <form onSubmit={handleWednesdaySubmit} className="flex gap-1.5">
                <input
                  value={wednesdayInput}
                  onChange={(e) => setWednesdayInput(e.target.value)}
                  placeholder="Ask tasks, weather, Audi Q5..."
                  className="flex-1 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2.5 py-1.5 text-xs outline-none focus:border-[#e0a23b]"
                />
                <button
                  type="submit"
                  className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-bold text-[#8fd0b0]"
                >
                  Ask
                </button>
              </form>
            </div>

            <div className="space-y-2 border-t border-[#26352e] pt-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                Open Tasks ({pdaStore.tasks.filter((t) => !t.completed).length})
              </p>
              <div className="space-y-1.5">
                {pdaStore.tasks
                  .filter((t) => !t.completed)
                  .slice(0, 4)
                  .map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTask(t.id)}
                      className="block w-full truncate rounded-lg border border-[#27362f] bg-[#0b100e] px-2.5 py-2 text-left text-xs hover:border-[#e0a23b]"
                    >
                      {t.title}
                    </button>
                  ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* COMPACT MOBILE/TABLET FOOTER BAR FOR WEB DOCK */}
      <footer className="flex items-center justify-between border-t border-[#26352e] bg-[#111a16] px-4 py-1.5 text-[11px] text-[#a8b5ae]">
        <span>AES-256-GCM Zero-Knowledge Sync Ready · Local 0ms</span>
        <div className="flex items-center gap-2 md:hidden">
          <button type="button" onClick={() => void switchTinpetModality('POCKET_PDA')} className="rounded border border-[#45695a] px-2 py-0.5 text-[#8fd0b0]">
            PDA
          </button>
          <button type="button" onClick={() => void switchTinpetModality('CAR_DESK')} className="rounded border border-[#e0a23b] px-2 py-0.5 text-[#e0a23b]">
            Car OS
          </button>
        </div>
      </footer>
    </div>
  );
};
