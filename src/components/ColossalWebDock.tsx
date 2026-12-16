/**
 * ============================================================================
 * DEDICATED 1080P DESKTOP WORKSPACE — MARK VII ("NOSTALGIA" v7.0.0)
 * Target: src/components/ColossalWebDock.tsx
 * Active when OSModality === 'POCKET_STATION_DOCK'
 * - Windows-98-meets-webOS Bottom Taskbar ([❖ Start] + Open Room Tabs + Tray)
 * - Left Navigation Rail (220px): Unified Rooms + Four-Faces Switcher
 * - Center Main Stage (1fr): All PocketPDA & Meridian Utility Belt Rooms
 * - Right Context Drawer (320px, collapsible): Wednesday Golden Orb & Veronica
 * ============================================================================
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Calendar,
  Car,
  CheckCircle2,
  CloudSun,
  Cpu,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  HardDrive,
  Layers,
  Lock,
  Monitor,
  Navigation,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  Tv,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { AlexandriaStudioModal } from './AlexandriaStudioModal';
import CalculatorModal from './CalculatorModal';
import { SiliconHardwareLab } from './SiliconHardwareLab';
import { TouchstoneExhibitionView } from './TouchstoneExhibitionView';
import { DualScreenTutorDesk } from './DualScreenTutorDesk';
import { UnifiedGpsMap } from './UnifiedGpsMap';
import WednesdayParlor from './WednesdayParlor';
import NewHopeLearningHub from './NewHopeLearningHub';
import { loadPDASnapshot, savePDASnapshot } from '../meridian/lib/db';
import type { PDADataSnapshot } from '../meridian/types/pda';
import { VaultModule } from '../meridian/modules/VaultModule';
import { LedgerModule } from '../meridian/modules/LedgerModule';
import { SketchpadModule } from '../meridian/modules/SketchpadModule';
import { FilesModule } from '../meridian/modules/FilesModule';
import { ToolboxModule } from '../meridian/modules/ToolboxModule';
import { AUDI_Q5_VEHICLE_PROFILE } from '../lib/audi-q5-profile';
import {
  DIRECT_TO_GOD_PRAYERS,
  getCanonTotalVerses,
  loadBibleProgress,
} from '../lib/bible-prayer';
import {
  APP_VERSION,
  loadEducationStage,
  loadPdaStore,
  savePdaStore,
  toLocalDateIso,
  type PdaStore,
  type PdaTask,
} from '../lib/pda-db';
import {
  getTinpetRuntimeSnapshot,
  subscribeTinpetRuntime,
  switchTinpetModality,
  type TinpetRuntimeSnapshot,
} from '../lib/tinpet-runtime';
import type { OSModality } from '../lib/tinpet-os';
import { useI18n } from '../lib/i18n';
import { GoldenOrbCompanion, type OrbVisualState } from './GoldenOrbCompanion';
import {
  CHRISTIAN_LITURGY_HOURS,
  LEARNER_TIER_LABELS,
  SOLAR_PRAYER_WINDOWS,
  WEDNESDAY_IDENTITY,
  isSundaySabbath,
  type LearnerTier,
} from '../lib/wednesday-identity';
import {
  composeBlueLabelPlate,
  executeVeronicaProtocol,
  normalizeOfflineTranscript,
  searchBlueLabelNodes,
  spinGoldenOrb,
  type BlueLabelNode,
  type StewardSessionContext,
  type VeronicaChannelProviders,
} from '../lib/wednesday-veronica';
import {
  sharedGentlemanVoice,
  type GentlemanVoiceProfile,
} from '../lib/voice-service-v61';
import {
  formatLastSyncedLabel,
  loadCachedWeatherSync,
  loadSavedWeatherLocation,
  refreshWeatherSnapshot,
  type WeatherSnapshot,
} from '../lib/weather-service';

type WebTabId =
  | 'overview'
  | 'tutor'
  | 'study'
  | 'tasks'
  | 'library'
  | 'chapel'
  | 'maps'
  | 'alexandria'
  | 'pedagogy'
  | 'games'
  | 'vault'
  | 'ledger'
  | 'sketch'
  | 'files'
  | 'toolbox'
  | 'hardware'
  | 'calculator';

const WEB_ROOM_META: Readonly<Record<WebTabId, { readonly label: string; readonly Icon: typeof Monitor }>> = {
  overview: { label: 'Overview', Icon: Monitor },
  tutor: { label: 'Tutor Desk', Icon: GraduationCap },
  study: { label: 'Scripture & Study', Icon: BookOpen },
  tasks: { label: 'Schedule & Tasks', Icon: Calendar },
  library: { label: '40-Book Vault', Icon: HardDrive },
  chapel: { label: 'Chapel & Stillness', Icon: Sparkles },
  maps: { label: 'GPS Maps', Icon: Navigation },
  alexandria: { label: 'Alexandria 20', Icon: Layers },
  pedagogy: { label: 'New Hope Studio', Icon: Sparkles },
  games: { label: 'Game Parlor', Icon: Gamepad2 },
  vault: { label: 'AES-256 Vault', Icon: Lock },
  ledger: { label: 'Finance Ledger', Icon: Wallet },
  sketch: { label: '4-Paper Ink', Icon: Pencil },
  files: { label: 'File Cabinet', Icon: FolderOpen },
  toolbox: { label: 'Toolbox', Icon: Wrench },
  hardware: { label: 'Silicon Lab', Icon: Cpu },
  calculator: { label: 'Calculator', Icon: Calculator },
};

interface OfflineBookItem {
  readonly filename: string;
  readonly title: string;
  readonly format: string;
  readonly category: 'vehicle-manual' | 'library-book';
  readonly path: string;
}

export const ColossalWebDock: React.FC = () => {
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [tab, setTab] = useState<WebTabId>('overview');
  const [exhibitionOpen, setExhibitionOpen] = useState(false);
  const [openTabs, setOpenTabs] = useState<WebTabId[]>(['overview']);
  const [startMenuOpen, setStartMenuOpen] = useState(false);
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  );
  const [meridianSnap, setMeridianSnap] = useState<PDADataSnapshot | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [pdaStore, setPdaStore] = useState<PdaStore>(() => loadPdaStore());
  const [weatherSnap, setWeatherSnap] = useState<WeatherSnapshot | null>(() => loadCachedWeatherSync());
  const [weatherSyncing, setWeatherSyncing] = useState(false);
  const [prayerIdx, setPrayerIdx] = useState(0);
  const [books, setBooks] = useState<readonly OfflineBookItem[]>([]);
  const [wednesdayInput, setWednesdayInput] = useState('');
  const i18n = useI18n();
  void i18n;
  const [activeTier, setActiveTier] = useState<LearnerTier>('UNDERGRAD_TRADE');
  const [guestMode, setGuestMode] = useState(false);
  const [orbState, setOrbState] = useState<OrbVisualState>('IDLE');
  const [voiceProfile, setVoiceProfile] = useState<GentlemanVoiceProfile>(
    () => sharedGentlemanVoice.getProfile(),
  );
  const [sliceNodes, setSliceNodes] = useState<readonly BlueLabelNode[]>([]);
  const [wednesdayOutput, setWednesdayOutput] = useState(
    isSundaySabbath()
      ? 'Peaceful Sunday, brother. The House is set to Sabbath pace.'
      : WEDNESDAY_IDENTITY.houseGreetingAcronym + '.',
  );

  useEffect(() => {
    fetch('/packs/vertical-slice-sample.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.nodes)) setSliceNodes(data.nodes);
      })
      .catch(() => undefined);
  }, []);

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
    void (async () => {
      try {
        const res = await fetch('./books/books-manifest.json', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { items?: OfflineBookItem[] };
          if (!cancelled && data?.items?.length) {
            setBooks(data.items);
            return;
          }
        }
      } catch {}
      try {
        const catRes = await fetch('./packs/books-catalog.json', { cache: 'no-store' });
        if (catRes.ok) {
          const catData = (await catRes.json()) as {
            books?: Array<{ slugFile: string; title: string; author: string }>;
          };
          if (!cancelled && catData?.books?.length) {
            setBooks(
              catData.books.map((b) => ({
                filename: b.slugFile,
                title: `${b.title}${b.author ? ` — ${b.author}` : ''}`,
                format: 'epub',
                category: 'library-book' as const,
                path: `./books/${b.slugFile}`,
              })),
            );
          }
        }
      } catch {}
    })();

    void loadPDASnapshot().then((s) => {
      if (!cancelled) setMeridianSnap(s);
    }).catch(() => {});

    const clockId = window.setInterval(() => {
      setNowTime(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    }, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(clockId);
      unsub();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const openWebRoom = (nextTab: WebTabId) => {
    setStartMenuOpen(false);
    setTab(nextTab);
    setOpenTabs((prev) => (prev.includes(nextTab) ? prev : [...prev, nextTab]));
  };

  const closeWebRoomTab = (targetTab: WebTabId) => {
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t !== targetTab);
      if (next.length === 0) {
        setTab('overview');
        return ['overview'];
      }
      if (tab === targetTab) setTab(next[next.length - 1]);
      return next;
    });
  };

  const updateMeridianSnap = (updater: (prev: PDADataSnapshot) => PDADataSnapshot) => {
    setMeridianSnap((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void savePDASnapshot(next);
      return next;
    });
  };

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
      notes: 'Created from Colossal Web Dock (v6.1.3)',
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

  const buildSessionCtx = (): StewardSessionContext => ({
    modality: 'POCKET_STATION_DOCK',
    gear: 'LESSON',
    activeTier,
    guestMode,
    speedMph: 0,
  });

  const buildVeronicaProviders = (): VeronicaChannelProviders => ({
    queryScriptureAndWwjd: async (q) => {
      if (!/(pray|bible|verse|god|lord|peace|scripture|sunday|sabbath|house)/i.test(q)) return null;
      const p = DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length];
      return {
        channelId: '1_SCRIPTURE_ANCHOR',
        roomName: 'Chapel & Holy Bible',
        score: 0.85,
        oneSentenceInsight: p ? `${p.title}: ${p.prayerText}` : `66-book Bible vault ready (${totalCanonVerses} verses).`,
        citation: p?.scriptureAnchor ?? 'Revelation 21:5',
      };
    },
    queryPersonalLibrary86: async (q) => {
      const match = books.find((b) => b.title.toLowerCase().includes(q.toLowerCase()) || b.filename.toLowerCase().includes(q.toLowerCase()));
      if (!match) return null;
      return {
        channelId: '2_PERSONAL_LIBRARY_86',
        roomName: 'Pocket Library',
        score: 0.8,
        oneSentenceInsight: `Matched local volume "${match.title}" in the offline shelf`,
        citation: match.filename,
      };
    },
    queryLexiconAndBlueLabel: async (q, tier, gm) => {
      const hit = searchBlueLabelNodes(q, sliceNodes, gm);
      if (!hit) return null;
      return {
        channelId: '3_LEXICON_BLUE_LABEL',
        roomName: 'Blue Label Vault',
        score: Math.min(1, hit.score / 4),
        oneSentenceInsight: composeBlueLabelPlate(hit.node, { ...buildSessionCtx(), activeTier: tier, guestMode: gm }),
        citation: hit.node.id,
      };
    },
    queryTodayScheduleLedger: async () => {
      const openTasks = pdaStore.tasks.filter((t) => !t.completed);
      if (openTasks.length === 0) return null;
      return {
        channelId: '4_TODAY_LEDGER',
        roomName: 'Command Ledger',
        score: 0.55,
        oneSentenceInsight: `You have ${openTasks.length} open tasks today, led by "${openTasks[0]?.title}"`,
      };
    },
    queryStillnessAndFormation: async () => ({
      channelId: '5_STILLNESS_FORMATION',
      roomName: 'Stillness Studio',
      score: isSundaySabbath() ? 0.75 : 0.3,
      oneSentenceInsight: isSundaySabbath()
        ? 'Sunday Sabbath pacing is active across the House'
        : 'Stillness Studio stands ready for quiet focus and unhurried prayer',
    }),
    queryAudiQ5AndGazetteer: async (q) => {
      if (/(audi|q5|oil|tire|vin|ea888|car)/i.test(q)) {
        const v = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;
        return {
          channelId: '6_AUDI_Q5_GAZETTEER',
          roomName: 'Audi Q5 Garage',
          score: 0.92,
          oneSentenceInsight: `2013 Audi Q5 (${AUDI_Q5_VEHICLE_PROFILE.vin}) uses ${v.oilSpec} (${v.oilCapacityQuarts}) and ${v.tirePsiFront}F/${v.tirePsiRear}R PSI`,
        };
      }
      if (weatherSnap && /(weather|rain|temp|memphis|parkway)/i.test(q)) {
        return {
          channelId: '6_AUDI_Q5_GAZETTEER',
          roomName: 'Mid-South Weather',
          score: 0.88,
          oneSentenceInsight: `${weatherSnap.location.name} is ${Math.round(weatherSnap.current.tempF)}°F (${weatherSnap.current.conditionLabel})`,
        };
      }
      return null;
    },
    queryContinuityCursor: async () => ({
      channelId: '7_CONTINUITY_CURSOR',
      roomName: 'Continuity Vault',
      score: 0.25,
      oneSentenceInsight: `Air Workstation is anchored on the ${tab} room at ${LEARNER_TIER_LABELS[activeTier].short} scale`,
    }),
    auditTinpetReadOnly: () => undefined,
  });

  const handleDeployVeronica = async (promptText: string) => {
    setDrawerOpen(true);
    setOrbState('VERONICA');
    const result = await executeVeronicaProtocol(promptText, buildVeronicaProviders(), buildSessionCtx());
    setWednesdayOutput(result.spokenBriefing);
    setOrbState('SPEAKING');
    await sharedGentlemanVoice.speakGentleman(result.spokenBriefing, {
      isVeronica: true,
      leadStem: 'VERONICA_CHIME',
    });
    setOrbState('IDLE');
  };

  const handleSpinOrb = async () => {
    setOrbState('THINKING');
    const spin = spinGoldenOrb(sliceNodes, buildSessionCtx());
    if (!spin) {
      setWednesdayOutput('Add your Wonder & Thesis cards to public/packs/vertical-slice-sample.json to spin the Golden Orb.');
      setOrbState('IDLE');
      return;
    }
    setWednesdayOutput(spin.spokenText);
    setOrbState('SPEAKING');
    await sharedGentlemanVoice.speakGentleman(spin.spokenText, { leadStem: 'RIGHT_AWAY' });
    setOrbState('IDLE');
  };

  const toggleVoiceProfile = () => {
    const next: GentlemanVoiceProfile =
      voiceProfile === 'BRITISH_STEWARD' ? 'AMERICAN_EDUCATOR' : 'BRITISH_STEWARD';
    sharedGentlemanVoice.setProfile(next);
    setVoiceProfile(next);
  };

  useEffect(() => {
    const onVeronicaHotkey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        void handleDeployVeronica(wednesdayInput || 'full house briefing');
      }
    };
    window.addEventListener('keydown', onVeronicaHotkey);
    return () => window.removeEventListener('keydown', onVeronicaHotkey);
  }, [wednesdayInput, activeTier, guestMode, sliceNodes, books, pdaStore, weatherSnap]);

  const handleWednesdaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = wednesdayInput.trim();
    if (!raw) return;
    setWednesdayInput('');

    const { explicitVeronicaTrigger, explicitWonderTrigger, tierOverride } =
      normalizeOfflineTranscript(raw);

    if (explicitVeronicaTrigger) {
      await handleDeployVeronica(raw);
      return;
    }
    if (explicitWonderTrigger) {
      await handleSpinOrb();
      return;
    }

    setOrbState('THINKING');
    const nodeHit = searchBlueLabelNodes(raw, sliceNodes, guestMode);
    if (nodeHit) {
      const plated = composeBlueLabelPlate(nodeHit.node, buildSessionCtx(), tierOverride);
      setWednesdayOutput(plated);
      setOrbState('SPEAKING');
      await sharedGentlemanVoice.speakGentleman(plated, { leadStem: 'PULL_LEDGER' });
      setOrbState('IDLE');
      return;
    }

    const q = raw.toLowerCase();
    const openTasks = pdaStore.tasks.filter((t) => !t.completed);
    let reply = '';
    if (q.includes('weather') || q.includes('rain') || q.includes('temp')) {
      reply = weatherSnap
        ? `${weatherSnap.location.name}: ${Math.round(weatherSnap.current.tempF)}°F (${weatherSnap.current.conditionLabel}), H ${Math.round(weatherSnap.current.highF)}° / L ${Math.round(weatherSnap.current.lowF)}°.`
        : 'Parkway Village fallback cached: 58°F Clear Sky. Click Sync Weather when online.';
    } else if (q.includes('audi') || q.includes('q5') || q.includes('oil') || q.includes('tire') || q.includes('vin')) {
      const v = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;
      reply = `2013 Audi Q5 (${AUDI_Q5_VEHICLE_PROFILE.vin}): Oil ${v.oilSpec} (${v.oilCapacityQuarts}), Tire PSI ${v.tirePsiFront}F/${v.tirePsiRear}R, Lug Torque ${v.lugTorqueFtLbs} ft-lbs, Fuel ${v.fuelOctane}.`;
    } else if (!guestMode && (q.includes('task') || q.includes('today') || q.includes('schedule'))) {
      reply =
        openTasks.length > 0
          ? `You have ${openTasks.length} open tasks. Top priority: "${openTasks[0]?.title}".`
          : 'All Pocket PDA tasks are checked off.';
    } else if (q.includes('pray') || q.includes('bible') || q.includes('verse')) {
      const p = DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length];
      reply = `${p?.title ?? 'Prayer'} (${p?.scriptureAnchor ?? 'Revelation 21:5'}): ${p?.prayerText ?? ''}`;
    } else {
      await handleDeployVeronica(raw);
      return;
    }

    setWednesdayOutput(reply);
    setOrbState('SPEAKING');
    await sharedGentlemanVoice.speakGentleman(reply, { leadStem: 'RIGHT_AWAY' });
    setOrbState('IDLE');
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
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-lg border border-[#e0a23b]/50 bg-[#1e2923] px-2.5 py-1 text-xs font-black tracking-wider text-[#e0a23b]">
            MARK VII.3 DESKTOP OS · v{APP_VERSION}
          </span>
          <div className="hidden items-center gap-1 lg:flex">
            {(
              [
                ['overview', 'Overview'],
                ['tutor', 'Tutor Desk'],
                ['library', 'Read & Listen'],
                ['tasks', 'Plan & Life'],
                ['pedagogy', 'Study & Grow'],
                ['games', 'Games & Play'],
              ] as const
            ).map(([tKey, tLabel]) => (
              <button
                key={tKey}
                type="button"
                data-testid={`dock-top-tab-${tKey}`}
                onClick={() => openWebRoom(tKey)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  tab === tKey
                    ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]'
                    : 'border-[#27362f] bg-[#0b100e] text-[#c7d0c9] hover:border-[#45695a] hover:text-white'
                }`}
              >
                {tLabel}
              </button>
            ))}
          </div>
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
                ['tutor', 'Tutor Desk (Dual-Screen)', GraduationCap],
                ['library', `Read & Listen (${books.length || 40})`, HardDrive],
                ['study', 'Notes & Scripture', BookOpen],
                ['pedagogy', 'Study & Grow (New Hope)', Sparkles],
                ['tasks', 'Plan & Life (Schedule)', Calendar],
                ['games', 'Games & Play', Gamepad2],
                ['chapel', 'Chapel & Stillness', Sparkles],
                ['maps', 'GPS & Radar Maps', Navigation],
                ['alexandria', 'Alexandria 20 Pillars', Layers],
                ['vault', 'AES-256 Vault', Lock],
                ['ledger', 'Finance Ledger', Wallet],
                ['hardware', 'Silicon Lab', Cpu],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => openWebRoom(id)}
                className={`flex w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-left text-xs font-bold ${
                  tab === id
                    ? 'border-[#e0a23b] bg-[#1d2b25] text-[#e0a23b]'
                    : 'border-transparent text-[#d6d3c4] hover:bg-[#16221d]'
                }`}
              >
                <Icon size={14} />
                <span className="truncate">{label}</span>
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

          {tab === 'tutor' && <DualScreenTutorDesk />}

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
                40-Book Offline Library Vault ({filteredBooks.length} Books)
              </h2>
              {filteredBooks.length === 0 ? (
                <p className="rounded-xl border border-[#27362f] bg-[#111a16] p-4 text-sm text-[#a8b5ae]">
                  Loading local offline library catalog…
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {filteredBooks.map((b) => (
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

          {tab === 'chapel' && (
            <div className="space-y-4 dark:text-[#eef3ef]">
              <h2 className="text-xl font-black text-[#e0a23b]">Chapel &amp; Stillness Studio</h2>
              <p className="text-xs text-[#a8b5ae]">
                Direct-to-God liturgy anchored in Christ. Hardware diagnostics &amp; Omnitrix remain locked inside Settings.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] dark:bg-[#0b100e] p-4 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#e0a23b]">
                    4-Part Christian Liturgy of the Hours
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {CHRISTIAN_LITURGY_HOURS.map((hour) => (
                      <span key={hour} className="rounded-lg border border-[#45695a] bg-[#16221d] px-2.5 py-1 text-xs font-semibold text-[#8fd0b0]">
                        {hour}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[#27362f] bg-[#111a16] dark:bg-[#0b100e] p-4 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#8fd0b0]">
                    5 Daily Solar Prayer Windows (Unmixed)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SOLAR_PRAYER_WINDOWS.map((win) => (
                      <span key={win} className="rounded-lg border border-[#2f4239] bg-[#0b100e] px-2.5 py-1 text-xs font-semibold text-[#d2ddd7]">
                        {win}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-[#27362f] bg-[#111a16] p-4 space-y-2">
                <p className="text-xs font-bold text-[#e0a23b]">
                  {DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length]?.title ?? 'Direct-to-God Prayer'}
                </p>
                <p className="text-xs leading-relaxed text-[#d9e4de]">
                  {DIRECT_TO_GOD_PRAYERS[prayerIdx % DIRECT_TO_GOD_PRAYERS.length]?.prayerText ?? ''}
                </p>
                <button
                  type="button"
                  onClick={() => setPrayerIdx((i) => i + 1)}
                  className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1 text-xs font-bold text-[#8fd0b0]"
                >
                  Next Direct Prayer
                </button>
              </div>
            </div>
          )}
          {tab === 'maps' && (
            <div className="h-[72vh] min-h-[420px]">
              <UnifiedGpsMap className="h-full" />
            </div>
          )}

          {tab === 'alexandria' && (
            <AlexandriaStudioModal
              onLaunchTool={(t) => {
                if (t === 'dictionary' || t === 'bible' || t === 'learning') openWebRoom('study');
                else if (t === 'office') openWebRoom('files');
              }}
            />
          )}

          {tab === 'games' && (
            <WednesdayParlor
              activeGame="launcher"
              onSaveToNotes={(title, body) => {
                const now = Date.now();
                setPdaStore((prev) => {
                  const next = {
                    ...prev,
                    notes: [
                      {
                        id: `web-parlor-${now}`,
                        title,
                        body,
                        kind: 'note' as const,
                        date: todayIso,
                        pinned: false,
                        tags: ['parlor'],
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...prev.notes,
                    ],
                  };
                  savePdaStore(next);
                  return next;
                });
              }}
            />
          )}

          {tab === 'vault' && meridianSnap && (
            <VaultModule
              vaultBundle={meridianSnap.vaultBundle}
              onSaveVaultBundle={(bundle) => updateMeridianSnap((s) => ({ ...s, vaultBundle: bundle }))}
            />
          )}

          {tab === 'ledger' && meridianSnap && (
            <LedgerModule
              expenses={meridianSnap.expenses}
              currencySymbol={meridianSnap.preferences.currencySymbol}
              monthlyBudget={meridianSnap.preferences.monthlyBudget}
              onSaveExpense={(ex) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  expenses: [ex, ...s.expenses.filter((x) => x.id !== ex.id)],
                }))
              }
              onDeleteExpense={(id) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  expenses: s.expenses.filter((x) => x.id !== id),
                }))
              }
            />
          )}

          {tab === 'sketch' && meridianSnap && (
            <SketchpadModule
              sketches={meridianSnap.sketches}
              onSaveSketch={(sk) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  sketches: [sk, ...s.sketches.filter((x) => x.id !== sk.id)],
                }))
              }
              onDeleteSketch={(id) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  sketches: s.sketches.filter((x) => x.id !== id),
                }))
              }
            />
          )}

          {tab === 'files' && meridianSnap && (
            <FilesModule
              folders={meridianSnap.folders}
              files={meridianSnap.files}
              onSaveFolder={(fld) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  folders: [fld, ...s.folders.filter((x) => x.id !== fld.id)],
                }))
              }
              onDeleteFolder={(id) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  folders: s.folders.filter((x) => x.id !== id),
                }))
              }
              onSaveFile={(fil) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  files: [fil, ...s.files.filter((x) => x.id !== fil.id)],
                }))
              }
              onDeleteFile={(id) =>
                updateMeridianSnap((s) => ({
                  ...s,
                  files: s.files.filter((x) => x.id !== id),
                }))
              }
              onSaveToNotes={(title, content) => {
                const now = Date.now();
                setPdaStore((prev) => {
                  const next = {
                    ...prev,
                    notes: [
                      {
                        id: `web-file-${now}`,
                        title,
                        body: content,
                        kind: 'note' as const,
                        date: todayIso,
                        pinned: false,
                        tags: ['files'],
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...prev.notes,
                    ],
                  };
                  savePdaStore(next);
                  return next;
                });
              }}
            />
          )}

          {tab === 'toolbox' && <ToolboxModule commandTrigger={null} />}

          {tab === 'hardware' && (
            <SiliconHardwareLab
              initialTab="midi"
              onPreviewExhibition={() => setExhibitionOpen(true)}
            />
          )}

          {tab === 'pedagogy' && (
            <NewHopeLearningHub
              educationStage={loadEducationStage()}
              onBack={() => openWebRoom('overview')}
            />
          )}

          {tab === 'calculator' && (
            <CalculatorModal
              onClose={() => openWebRoom('overview')}
              onAskWednesday={(prompt) => {
                window.dispatchEvent(new CustomEvent('pocket-wednesday-action', { detail: { type: 'ask', prompt } }));
              }}
              onPostToNotes={(title, body) => {
                const now = Date.now();
                setPdaStore((prev) => {
                  const next = {
                    ...prev,
                    notes: [
                      {
                        id: `web-calc-${now}`,
                        title,
                        body,
                        kind: 'note' as const,
                        date: todayIso,
                        pinned: false,
                        tags: ['calculator'],
                        createdAt: now,
                        updatedAt: now,
                      },
                      ...prev.notes,
                    ],
                  };
                  savePdaStore(next);
                  return next;
                });
              }}
            />
          )}
        </main>

        {exhibitionOpen && (
          <TouchstoneExhibitionView onExit={() => setExhibitionOpen(false)} />
        )}

        {/* RIGHT CONTEXT DRAWER (320px, collapsible) */}
        {drawerOpen && (
          <aside className="hidden w-[320px] flex-col justify-between gap-4 border-l border-[#26352e] bg-[#101815] dark:bg-[#0b100e] p-4 lg:flex">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <GoldenOrbCompanion
                  state={orbState}
                  sizePx={52}
                  onActivate={() => void handleDeployVeronica(wednesdayInput || 'house briefing')}
                  onSpinWonder={() => void handleSpinOrb()}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <select
                  aria-label="Desk Learner Tier"
                  value={activeTier}
                  onChange={(e) => setActiveTier(e.target.value as LearnerTier)}
                  className="flex-1 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2 py-1 text-[11px] text-[#e7efe9]"
                >
                  {(Object.keys(LEARNER_TIER_LABELS) as LearnerTier[]).map((tierKey) => (
                    <option key={tierKey} value={tierKey}>
                      {LEARNER_TIER_LABELS[tierKey].short} · {LEARNER_TIER_LABELS[tierKey].roleTitle}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setGuestMode((g) => !g)}
                  className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                    guestMode
                      ? 'border-[#22c55e] bg-[#142c1d] text-[#86efac]'
                      : 'border-[#2f4239] bg-[#0b100e] text-[#a8b5ae]'
                  }`}
                >
                  {guestMode ? 'Guest: ON' : 'Guest: OFF'}
                </button>
              </div>

              <div className="flex items-center justify-between text-[10px] text-[#8fd0b0]">
                <span>Voice: {voiceProfile === 'BRITISH_STEWARD' ? 'British Steward' : 'American Educator'}</span>
                <button
                  type="button"
                  onClick={toggleVoiceProfile}
                  className="rounded border border-[#2f4239] px-2 py-0.5 text-[10px] hover:border-[#e0a23b]"
                >
                  Switch
                </button>
              </div>

              <div className="max-h-[210px] overflow-y-auto rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-xs leading-relaxed">
                {wednesdayOutput}
              </div>

              <form onSubmit={(e) => void handleWednesdaySubmit(e)} className="space-y-1.5">
                <div className="flex gap-1.5">
                  <input
                    value={wednesdayInput}
                    onChange={(e) => setWednesdayInput(e.target.value)}
                    placeholder="Ask steward, set a plate, or summon Veronica..."
                    className="flex-1 rounded-lg border border-[#2f4239] bg-[#0b100e] px-2.5 py-1.5 text-xs outline-none focus:border-[#e0a23b]"
                  />
                  <button
                    type="submit"
                    className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-bold text-[#8fd0b0]"
                  >
                    Ask
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeployVeronica(wednesdayInput || 'full counsel')}
                  className="w-full rounded-lg border border-[#e0a23b]/50 bg-[#e0a23b]/10 px-2.5 py-1 text-[11px] font-bold text-[#e0a23b] hover:bg-[#e0a23b]/20"
                >
                  Deploy Veronica (Ctrl+Shift+V)
                </button>
              </form>
            </div>

            <div className="space-y-2 border-t border-[#26352e] pt-3">
              {guestMode ? (
                <div className="rounded-lg border border-[#22c55e]/40 bg-[#142c1d]/60 p-2.5 text-[11px] text-[#86efac]">
                  Guest Mode Active — Private Tasks, Notes &amp; Formation Logs Sealed.
                </div>
              ) : (
                <>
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
                </>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* WINDOWS-98 MEETS webOS BOTTOM START MENU + TASKBAR */}
      {startMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/35"
          onClick={() => setStartMenuOpen(false)}
        >
          <div
            data-testid="webos-start-menu"
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-11 left-2 w-[min(92vw,340px)] rounded-xl border-2 border-[#3a5248] bg-[#0b1318] p-2.5 text-xs text-slate-100 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="font-black tracking-wider text-[#e0a23b]">❖ MARK VII.3 START</span>
              <span className="text-[10px] text-[#8fd0b0]">v{APP_VERSION} Offline OS</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(WEB_ROOM_META) as WebTabId[]).map((roomId) => {
                const meta = WEB_ROOM_META[roomId];
                return (
                  <button
                    key={roomId}
                    type="button"
                    onClick={() => openWebRoom(roomId)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-bold ${
                      tab === roomId
                        ? 'border-[#e0a23b] bg-[#1b2b24] text-[#e0a23b]'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <meta.Icon size={13} className="shrink-0 text-[#8fd0b0]" />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <footer className="relative z-40 flex h-10 items-center justify-between gap-2 border-t-2 border-[#2a3f36] bg-[#0a1216] px-2 text-xs text-slate-100">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            data-testid="webos-start-button"
            onClick={() => setStartMenuOpen((o) => !o)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 px-3 py-1 text-xs font-black tracking-wide transition ${
              startMenuOpen
                ? 'border-[#e0a23b] bg-[#e0a23b] text-slate-950'
                : 'border-[#45695a] bg-[#162721] text-[#e0a23b] hover:bg-[#1e352d]'
            }`}
          >
            <span>❖ Start</span>
          </button>

          {openTabs.map((tId) => {
            const meta = WEB_ROOM_META[tId];
            const active = tab === tId;
            return (
              <div
                key={tId}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                  active
                    ? 'border-[#e0a23b] bg-[#1d2d26] text-white'
                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTab(tId)}
                  className="inline-flex items-center gap-1.5"
                >
                  <meta.Icon size={12} />
                  <span>{meta.label}</span>
                </button>
                {openTabs.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Close ${meta.label}`}
                    onClick={() => closeWebRoomTab(tId)}
                    className="ml-0.5 rounded p-0.5 text-slate-400 hover:bg-white/15 hover:text-white"
                  >
                    <X size={10} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* System Tray */}
        <div className="flex shrink-0 items-center gap-2 border-l border-white/15 pl-2.5 text-[11px]">
          <span className="hidden text-[#8fd0b0] sm:inline">40-Book Vault</span>
          <button
            type="button"
            onClick={() => void switchTinpetModality('POCKET_PDA')}
            className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-[#8fd0b0] hover:bg-white/15"
          >
            PDA
          </button>
          <button
            type="button"
            onClick={() => void switchTinpetModality('CAR_DESK')}
            className="rounded border border-[#e0a23b]/40 bg-[#241c10] px-2 py-0.5 text-[10px] font-bold text-[#e0a23b] hover:bg-[#332714]"
          >
            Audi
          </button>
          <span className="font-mono font-bold text-slate-200">{nowTime}</span>
        </div>
      </footer>
    </div>
  );
};
