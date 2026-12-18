/**
 * ============================================================================
 * CAR OS ("CAR_DESK") — MARK VI ("COLOSSAL" v6.1.0-beta) ENGINE-WIRED COCKPIT
 * Target: src/components/CarDeskCockpit.tsx
 * Vehicle: 2013 Audi Q5 2.0T Premium Plus (WA1LFAFP6DA093851, B8.5 MMI 3G+)
 * Wired Engines:
 *  - Live Morning Sync Weather (weather-service.ts) + Real Sunset Night Dimmer
 *  - Persistent Today & Calendar (pda-db.ts -> loadPdaStore / savePdaStore)
 *  - Playable 64-Bit Atari Car Arcade (CarArcadeCanvas + FixedTimestepLoop)
 *  - 85-File Offline Library Manifest + 2013 Audi Q5 Roadside Vital Strip
 * ============================================================================
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Car,
  CheckCircle2,
  CloudSun,
  Disc3,
  FileText,
  HardDrive,
  Lock,
  Menu,
  Mic,
  Monitor,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  RotateCw,
  Settings,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Wrench,
} from 'lucide-react';
import { AUDI_Q5_VEHICLE_PROFILE, type MmiSoftkeyCorner } from '../lib/audi-q5-profile';
import {
  Elm327BluetoothClient,
  isWebBluetoothSupported,
  type ObdLiveTelemetry,
} from '../lib/pixelbook-hardware';
import { DIRECT_TO_GOD_PRAYERS, getCanonTotalVerses, loadBibleProgress } from '../lib/bible-prayer';
import {
  setCabinNightOverride,
  setRenderTierOverride,
  setSunsetMinutes,
  useDisplayProfile,
  type CabinNightOverride,
  type RenderTierOverride,
} from '../lib/display-engine';
import { MmiFocusEngine, type MmiScopeMode } from '../lib/mmi-focus-engine';
import {
  loadPdaStore,
  savePdaStore,
  toLocalDateIso,
  type PdaEvent,
  type PdaStore,
  type PdaTask,
} from '../lib/pda-db';
import { measureNetworkPing, usePerfSnapshot } from '../lib/perf-monitor';
import {
  ensureTinpetBooted,
  getTinpetRuntimeSnapshot,
  subscribeTinpetRuntime,
  switchTinpetModality,
  type TinpetRuntimeSnapshot,
} from '../lib/tinpet-runtime';
import type { OSModality } from '../lib/tinpet-os';
import * as voiceService from '../lib/voice-service';
import {
  describeWmoCode,
  formatLastSyncedLabel,
  loadCachedWeatherSync,
  loadSavedWeatherLocation,
  refreshWeatherSnapshot,
  type WeatherSnapshot,
} from '../lib/weather-service';
import {
  CAR_ARCADE_GAMES,
  CarArcadeCanvas,
  loadCarArcadeHighScores,
  type CarArcadeHandle,
} from './CarArcadeCanvas';
import { readZipArchive } from '../lib/zip-suite';
import { UnifiedGpsMap } from './UnifiedGpsMap';

interface CarAudiobookEntry {
  readonly id: string;
  readonly slugFile: string;
  readonly title: string;
  readonly author: string;
  readonly totalPages: number;
  readonly chapters?: number;
}

interface CarAudiobookChapter {
  readonly title: string;
  readonly text: string;
}

async function loadCarEpubChapters(slugFile: string): Promise<CarAudiobookChapter[]> {
  if (!slugFile) return [];
  const res = await fetch(`./books/${slugFile}`, { cache: 'no-store' });
  if (!res.ok) return [];
  const bytes = new Uint8Array(await res.arrayBuffer());
  const entries = await readZipArchive(bytes);
  const htmlEntries = entries
    .filter((e) => !e.isDir && /\.(xhtml|html|htm)$/i.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));
  const preferred = htmlEntries.filter((e) => !/(^|\/)(nav|toc|cover)\b/i.test(e.name));
  const chosen = preferred.length > 0 ? preferred : htmlEntries;
  const parser = new DOMParser();
  const chapters: CarAudiobookChapter[] = [];
  for (let i = 0; i < chosen.length; i++) {
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(chosen[i].bytes);
    const doc = parser.parseFromString(raw, 'text/html');
    const heading =
      doc.querySelector('h1, h2, h3, title')?.textContent?.replace(/\s+/g, ' ').trim() ||
      `Chapter ${chapters.length + 1}`;
    const bodyText = (doc.body?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (bodyText.length < 40) continue;
    chapters.push({
      title: heading.slice(0, 72),
      text: bodyText.slice(0, 4000),
    });
  }
  return chapters;
}

function speakCarVoice(text: string, rate = 1.0): void {
  try {
    if (typeof voiceService.speakUtterance === 'function') {
      voiceService.speakUtterance({
        text,
        rate,
        preferMale: true,
      } as Parameters<typeof voiceService.speakUtterance>[0]);
      return;
    }
  } catch {
    // Fallback below
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  }
}

function stopCarVoice(): void {
  const svc = voiceService as unknown as { stopAllSpeech?: () => void; stopSpeech?: () => void };
  if (typeof svc.stopAllSpeech === 'function') svc.stopAllSpeech();
  else if (typeof svc.stopSpeech === 'function') svc.stopSpeech();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function parseIsoTimeLabel(iso: string, fallback = '4:48 PM'): { label: string; minutes: number | null } {
  if (!iso) return { label: fallback, minutes: null };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { label: fallback, minutes: null };
  const minutes = d.getHours() * 60 + d.getMinutes();
  const label = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return { label, minutes };
}

export type CarViewId =
  | 'dashboard'
  | 'today'
  | 'calendar'
  | 'wednesday'
  | 'weather'
  | 'bible_library'
  | 'media'
  | 'arcade'
  | 'settings';

interface OfflineBookItem {
  readonly filename: string;
  readonly title: string;
  readonly format: string;
  readonly sizeBytes: number;
  readonly category: 'vehicle-manual' | 'library-book';
  readonly path: string;
}

interface CarWeatherDisplay {
  readonly locationLabel: string;
  readonly tempF: number;
  readonly feelsLikeF: number;
  readonly highF: number;
  readonly lowF: number;
  readonly condition: string;
  readonly sunsetTime: string;
  readonly wind: string;
  readonly humidity: string;
  readonly visibility: string;
  readonly barometer: string;
  readonly aqi: string;
  readonly uvIndex: string;
  readonly fetchedAtLabel: string;
  readonly hourly: readonly { readonly hour: string; readonly tempF: number; readonly label: string }[];
  readonly sevenDay: readonly { readonly day: string; readonly highF: number; readonly lowF: number; readonly label: string; readonly precip: string }[];
}

const DEFAULT_CAR_WEATHER: CarWeatherDisplay = {
  locationLabel: 'Parkway Village, Memphis, TN',
  tempF: 58,
  feelsLikeF: 50,
  highF: 62,
  lowF: 35,
  condition: 'Clear Sky',
  sunsetTime: '4:48 PM',
  wind: 'N 7 MPH',
  humidity: '38%',
  visibility: '10.0 mi',
  barometer: '30.12 inHg',
  aqi: '34 (Good)',
  uvIndex: '2',
  fetchedAtLabel: 'Offline Fallback',
  hourly: [
    { hour: '3 PM', tempF: 58, label: 'Clear' },
    { hour: '4 PM', tempF: 55, label: 'Clear' },
    { hour: '5 PM', tempF: 50, label: 'Sunset' },
    { hour: '6 PM', tempF: 46, label: 'Cool' },
    { hour: '7 PM', tempF: 43, label: 'Cool' },
    { hour: '8 PM', tempF: 41, label: 'Clear' },
  ],
  sevenDay: [
    { day: 'Today', highF: 62, lowF: 35, label: 'Sunny', precip: '0%' },
    { day: 'Tomorrow', highF: 59, lowF: 34, label: 'Sunny', precip: '0%' },
    { day: 'Day 3', highF: 54, lowF: 38, label: 'Partly Cloudy', precip: '10%' },
    { day: 'Day 4', highF: 51, lowF: 32, label: 'Sunny', precip: '0%' },
    { day: 'Day 5', highF: 56, lowF: 36, label: 'Mostly Sunny', precip: '0%' },
    { day: 'Day 6', highF: 58, lowF: 40, label: 'Passing Clouds', precip: '10%' },
    { day: 'Day 7', highF: 52, lowF: 33, label: 'Clear & Crisp', precip: '0%' },
  ],
};

function mapWeatherSnapshotToDisplay(snap: WeatherSnapshot | null): CarWeatherDisplay {
  if (!snap) return DEFAULT_CAR_WEATHER;
  const sunset = parseIsoTimeLabel(snap.current.sunsetIso, DEFAULT_CAR_WEATHER.sunsetTime);
  if (sunset.minutes !== null) {
    setSunsetMinutes(sunset.minutes);
  }
  const loc = snap.location;
  const locLabel = [loc.name, (loc as { admin1?: string }).admin1].filter(Boolean).join(', ') || DEFAULT_CAR_WEATHER.locationLabel;

  return {
    locationLabel: locLabel,
    tempF: Math.round(snap.current.tempF),
    feelsLikeF: Math.round(snap.current.feelsLikeF),
    highF: Math.round(snap.current.highF),
    lowF: Math.round(snap.current.lowF),
    condition: snap.current.conditionLabel || 'Clear',
    sunsetTime: sunset.label,
    wind: `${snap.current.windCompass} ${Math.round(snap.current.windMph)} MPH`,
    humidity: `${Math.round(snap.current.humidityPct)}%`,
    visibility: `${snap.current.visibilityMiles.toFixed(1)} mi`,
    barometer: `${snap.current.pressureInHg.toFixed(2)} inHg`,
    aqi: snap.airQuality.usAqi !== null ? `${snap.airQuality.usAqi} (${snap.airQuality.aqiCategory})` : 'N/A',
    uvIndex: snap.airQuality.uvIndex !== null ? String(Math.round(snap.airQuality.uvIndex)) : '—',
    fetchedAtLabel: formatLastSyncedLabel(snap.syncedAt),
    hourly:
      snap.hourly.length > 0
        ? (() => {
            const nowMs = Date.now();
            const upcoming = snap.hourly.filter((h) => {
              const t = Date.parse(h.timeIso);
              return Number.isNaN(t) || t >= nowMs - 3600_000;
            });
            const slice = (upcoming.length >= 6 ? upcoming : snap.hourly).slice(0, 6);
            return slice.map((h) => ({
              hour: h.hourLabel,
              tempF: Math.round(h.tempF),
              label: describeWmoCode(h.wmoCode).label,
            }));
          })()
        : DEFAULT_CAR_WEATHER.hourly,
    sevenDay:
      snap.daily.length > 0
        ? snap.daily.slice(0, 7).map((d) => ({
            day: d.dayLabel,
            highF: Math.round(d.highF),
            lowF: Math.round(d.lowF),
            label: d.conditionLabel,
            precip: `${Math.round(d.precipProbMaxPct)}%`,
          }))
        : DEFAULT_CAR_WEATHER.sevenDay,
  };
}

const FALLBACK_OFFLINE_BOOKS: readonly OfflineBookItem[] = [
  {
    filename: '00-2013-audi-q5-premium-plus-vin.pdf',
    title: '2013 Audi Q5 2.0T Premium Plus — VIN & Hardware Manual',
    format: 'pdf',
    sizeBytes: 152000,
    category: 'vehicle-manual',
    path: './books/00-2013-audi-q5-premium-plus-vin.pdf',
  },
];

const SOFTKEY_MAP: Readonly<Record<CarViewId, Record<MmiSoftkeyCorner, { label: string; target: string }>>> = {
  dashboard: {
    TL: { label: 'NAV / MAP', target: 'weather' },
    TR: { label: 'CALENDAR', target: 'calendar' },
    BL: { label: 'WEDNESDAY', target: 'wednesday' },
    BR: { label: 'ARCADE', target: 'arcade' },
  },
  today: {
    TL: { label: 'DASHBOARD', target: 'dashboard' },
    TR: { label: 'ADD TASK', target: '__add_task__' },
    BL: { label: 'CALENDAR', target: 'calendar' },
    BR: { label: 'BACK', target: '__back__' },
  },
  calendar: {
    TL: { label: 'TODAY', target: 'today' },
    TR: { label: 'ADD EVENT', target: '__add_task__' },
    BL: { label: 'LOCK GRID', target: '__capture__' },
    BR: { label: 'BACK', target: '__back__' },
  },
  wednesday: {
    TL: { label: 'SPEAK PTT', target: '__ptt__' },
    TR: { label: 'WEATHER', target: 'weather' },
    BL: { label: 'BIBLE', target: 'bible_library' },
    BR: { label: 'BACK', target: '__back__' },
  },
  weather: {
    TL: { label: 'SYNC NOW', target: '__weather_sync__' },
    TR: { label: 'HOURLY LOCK', target: '__capture__' },
    BL: { label: 'WEDNESDAY', target: 'wednesday' },
    BR: { label: 'BACK', target: '__back__' },
  },
  bible_library: {
    TL: { label: 'LISTEN', target: '__bible_listen__' },
    TR: { label: 'SPEED', target: '__bible_speed__' },
    BL: { label: 'SHELF LOCK', target: '__capture__' },
    BR: { label: 'BACK', target: '__back__' },
  },
  media: {
    TL: { label: 'PLAY/PAUSE', target: '__media_play__' },
    TR: { label: 'NEXT TRACK', target: '__media_next__' },
    BL: { label: 'SHUFFLE', target: '__media_shuffle__' },
    BR: { label: 'BACK', target: '__back__' },
  },
  arcade: {
    TL: { label: 'SELECT GAME', target: '__arcade_next__' },
    TR: { label: 'RESET', target: '__arcade_reset__' },
    BL: { label: 'DIFF / PARK', target: '__toggle_park__' },
    BR: { label: 'QUIT', target: '__back__' },
  },
  settings: {
    TL: { label: 'NIGHT MODE', target: '__toggle_night__' },
    TR: { label: 'PHONE PDA', target: '__exit_car__' },
    BL: { label: 'MEDIA DECK', target: 'media' },
    BR: { label: 'BACK', target: '__back__' },
  },
};

export interface CarDeskCockpitProps {
  readonly onOpenDiagnosticsVault?: () => void;
  readonly onOpenObdLab?: () => void;
}

export const CarDeskCockpit: React.FC<CarDeskCockpitProps> = ({
  onOpenDiagnosticsVault,
  onOpenObdLab,
}) => {
  const display = useDisplayProfile();
  const perf = usePerfSnapshot();
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [view, setView] = useState<CarViewId>('dashboard');
  const [, setHistory] = useState<CarViewId[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>('tile-today');
  const [mmiMode, setMmiMode] = useState<MmiScopeMode>('CARD_HOPPING');
  const [showMmiSim, setShowMmiSim] = useState<boolean>(true);

  // Real Persistent Pocket PDA Store (Tasks & Calendar Events)
  const [pdaStore, setPdaStore] = useState<PdaStore>(() => loadPdaStore());
  const todayIso = useMemo(() => toLocalDateIso(), []);
  const nowDate = useMemo(() => new Date(), []);
  const [selectedDay, setSelectedDay] = useState<number>(() => nowDate.getDate());
  const currentYear = nowDate.getFullYear();
  const currentMonthIdx = nowDate.getMonth();
  const daysInMonth = useMemo(() => new Date(currentYear, currentMonthIdx + 1, 0).getDate(), [currentYear, currentMonthIdx]);
  const monthTitle = useMemo(
    () => nowDate.toLocaleDateString([], { month: 'long', year: 'numeric' }),
    [nowDate],
  );

  // Vehicle Speed & 3-Sample Park-Lock Hysteresis
  const [simulatedSpeedMph, setSimulatedSpeedMph] = useState<number>(0);
  const [isParked, setIsParked] = useState<boolean>(true);
  const speedSamplesRef = useRef<number[]>([0, 0, 0]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Wednesday, Bible & 85-File Offline Library State
  const [pttActive, setPttActive] = useState(false);
  const [wednesdayReply, setWednesdayReply] = useState(
    'Behold, I am making all things new. Monitoring Sabbath pacing, tasks, and Parkway Village road conditions.',
  );
  const [bibleRate, setBibleRate] = useState<0.7 | 1.0 | 1.2>(1.0);
  const [activePrayerIdx, setActivePrayerIdx] = useState<number>(0);
  const bibleProgress = useMemo(() => loadBibleProgress(), []);
  const canonTotalVerses = useMemo(() => getCanonTotalVerses(bibleProgress), [bibleProgress]);
  const activePrayer = DIRECT_TO_GOD_PRAYERS[activePrayerIdx % DIRECT_TO_GOD_PRAYERS.length] ?? DIRECT_TO_GOD_PRAYERS[0];
  const [voiceDucking, setVoiceDucking] = useState(true);
  const [obdTelemetry, setObdTelemetry] = useState<ObdLiveTelemetry | null>(null);
  const [obdErr, setObdErr] = useState('');
  const obdClientRef = useRef<Elm327BluetoothClient | null>(null);

  useEffect(() => {
    return () => {
      void obdClientRef.current?.disconnect();
    };
  }, []);

  const toggleCarObd = async () => {
    if (obdTelemetry?.connected && obdClientRef.current) {
      obdClientRef.current.disconnect();
      setObdTelemetry((prev) => (prev ? { ...prev, connected: false } : null));
      return;
    }
    setObdErr('');
    try {
      if (!obdClientRef.current) {
        obdClientRef.current = new Elm327BluetoothClient();
      }
      await obdClientRef.current.connect((t) => setObdTelemetry(t));
    } catch (err) {
      setObdErr(err instanceof Error ? err.message : 'BLE ELM327 connect cancelled or unavailable.');
    }
  };
  const [offlineBooks, setOfflineBooks] = useState<readonly OfflineBookItem[]>(FALLBACK_OFFLINE_BOOKS);
  const [postShiftQuiet, setPostShiftQuiet] = useState<boolean>(() => {
    try {
      return localStorage.getItem('car_desk_post_shift_quiet_v1') === '1';
    } catch {
      return false;
    }
  });
  const togglePostShiftQuiet = () => {
    const next = !postShiftQuiet;
    setPostShiftQuiet(next);
    try {
      localStorage.setItem('car_desk_post_shift_quiet_v1', next ? '1' : '0');
    } catch {}
    if (next) {
      setCabinNightOverride('on');
      speakCarVoice('Post-shift quiet decompression active. Take a slow breath; uninvited trivia is silenced.', 0.88);
    } else {
      setCabinNightOverride('auto');
    }
  };
  const [selectedBookIdx, setSelectedBookIdx] = useState<number>(0);
  const [readerOpen, setReaderOpen] = useState<boolean>(false);

  // Real Live Weather + Morning Sync Cache
  const [weather, setWeather] = useState<CarWeatherDisplay>(() =>
    mapWeatherSnapshotToDisplay(loadCachedWeatherSync()),
  );
  const [weatherSyncing, setWeatherSyncing] = useState(false);
  const [hourlyIndex, setHourlyIndex] = useState(0);

  // Media / Bluetooth / Offline Audiobook Player State
  const [mediaPlaying, setMediaPlaying] = useState(true);
  const [mediaSource, setMediaSource] = useState<'BLUETOOTH' | 'SD_LOCAL' | 'SCRIPTURE' | 'WEDNESDAY' | 'AUDIOBOOK'>('BLUETOOTH');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);
  const [audiobookCatalog, setAudiobookCatalog] = useState<CarAudiobookEntry[]>([]);
  const [audiobookIdx, setAudiobookIdx] = useState(0);
  const [audiobookChapters, setAudiobookChapters] = useState<CarAudiobookChapter[]>([]);
  const [audiobookChapterIdx, setAudiobookChapterIdx] = useState(0);
  const [audiobookLoading, setAudiobookLoading] = useState(false);
  const [audiobookError, setAudiobookError] = useState('');

  useEffect(() => {
    if (mediaSource !== 'AUDIOBOOK' && view !== 'media') return;
    if (audiobookCatalog.length > 0) return;
    void fetch('./packs/books-catalog.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { books?: CarAudiobookEntry[] } | null) => {
        if (d?.books?.length) setAudiobookCatalog(d.books);
      })
      .catch(() => {});
  }, [mediaSource, view, audiobookCatalog.length]);

  const activeAudiobook = audiobookCatalog[audiobookIdx] ?? null;
  const activeAudiobookChapter = audiobookChapters[audiobookChapterIdx] ?? null;

  useEffect(() => {
    if (mediaSource !== 'AUDIOBOOK' || !activeAudiobook?.slugFile) return;
    let cancelled = false;
    setAudiobookLoading(true);
    setAudiobookError('');
    setAudiobookChapters([]);
    setAudiobookChapterIdx(0);
    stopCarVoice();
    void loadCarEpubChapters(activeAudiobook.slugFile)
      .then((chs) => {
        if (cancelled) return;
        setAudiobookChapters(chs);
        if (chs.length === 0) {
          setAudiobookError('No readable chapter text found in this offline EPUB.');
        }
      })
      .catch(() => {
        if (!cancelled) setAudiobookError('Could not load this offline EPUB.');
      })
      .finally(() => {
        if (!cancelled) setAudiobookLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mediaSource, activeAudiobook?.slugFile]);

  // Real Playable 64-Bit Car Arcade State (Isolated CAR_DESK High Scores)
  const [arcadeGameIdx, setArcadeGameIdx] = useState(0);
  const [arcadeDifficultyB, setArcadeDifficultyB] = useState(false);
  const [arcadeScore, setArcadeScore] = useState(0);
  const [arcadeHighScore, setArcadeHighScore] = useState(() => {
    const scores = loadCarArcadeHighScores();
    return scores[CAR_ARCADE_GAMES[0].id] ?? 0;
  });
  const arcadeRef = useRef<CarArcadeHandle | null>(null);

  const engineRef = useRef<MmiFocusEngine | null>(null);
  const viewRef = useRef<CarViewId>(view);
  viewRef.current = view;

  const activeTasks = useMemo<readonly PdaTask[]>(() => {
    const sorted = [...pdaStore.tasks].sort((a, b) => Number(a.completed) - Number(b.completed));
    return sorted.slice(0, 12);
  }, [pdaStore.tasks]);

  const selectedDateIso = useMemo(() => {
    const m = String(currentMonthIdx + 1).padStart(2, '0');
    const d = String(selectedDay).padStart(2, '0');
    return `${currentYear}-${m}-${d}`;
  }, [currentYear, currentMonthIdx, selectedDay]);

  const eventsOnSelectedDay = useMemo<readonly PdaEvent[]>(
    () => pdaStore.events.filter((e) => e.date === selectedDateIso),
    [pdaStore.events, selectedDateIso],
  );

  const tasksOnSelectedDay = useMemo<readonly PdaTask[]>(
    () => pdaStore.tasks.filter((t) => t.dueDate === selectedDateIso),
    [pdaStore.tasks, selectedDateIso],
  );

  const focusRings = useMemo<Record<CarViewId, readonly string[]>>(
    () => ({
      dashboard: [
        'tile-today',
        'tile-calendar',
        'tile-wednesday',
        'tile-weather',
        'tile-bible',
        'tile-media',
        'tile-settings',
      ],
      today: [...activeTasks.map((t) => `task:${t.id}`), 'today-add-task', 'today-sabbath'],
      calendar: ['cal-add-reminder'],
      wednesday: ['wed-ptt', 'wed-chip-devotional', 'wed-chip-audio', 'wed-chip-radar', 'wed-chip-arcade'],
      weather: ['weather-sync', 'weather-lock-hourly'],
      bible_library: ['bible-listen', 'bible-prayer', 'bible-library-shelf'],
      media: ['media-shuffle', 'media-prev', 'media-play', 'media-next', 'media-repeat'],
      arcade: ['arcade-select-game', 'arcade-diff-toggle', 'arcade-park-sim'],
      settings: ['set-tier', 'set-night', 'set-ducking', 'set-exit-pda', 'set-omnitrix'],
    }),
    [activeTasks],
  );
  const focusRingsRef = useRef(focusRings);
  focusRingsRef.current = focusRings;

  const toggleRealTask = useCallback((taskId: string) => {
    setPdaStore((prev) => {
      const now = Date.now();
      const next: PdaStore = {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? { ...t, completed: !t.completed, completedAt: !t.completed ? now : null, updatedAt: now }
            : t,
        ),
      };
      savePdaStore(next);
      return next;
    });
  }, []);

  const quickAddCarTask = useCallback(
    (targetIso: string) => {
      const now = Date.now();
      const newTask: PdaTask = {
        id: `car-task-${now}`,
        title: `Audi Q5 Road Check (${targetIso})`,
        notes: 'Created from CAR_DESK Mark VI Colossal',
        dueDate: targetIso,
        dueTime: '17:00',
        priority: 'medium',
        completed: false,
        layer: 'task',
        createdAt: now,
        updatedAt: now,
      };
      setPdaStore((prev) => {
        const next: PdaStore = { ...prev, tasks: [newTask, ...prev.tasks] };
        savePdaStore(next);
        return next;
      });
      speakCarVoice('Added road check task and queued for zero-knowledge sync.');
    },
    [],
  );

  const syncLiveWeather = useCallback(async () => {
    if (weatherSyncing) return;
    setWeatherSyncing(true);
    try {
      const loc = loadSavedWeatherLocation();
      await refreshWeatherSnapshot(loc);
      const fresh = loadCachedWeatherSync();
      if (fresh) {
        setWeather(mapWeatherSnapshotToDisplay(fresh));
      }
    } catch {
      // Keep cached weather on offline dead-zones
    } finally {
      setWeatherSyncing(false);
    }
  }, [weatherSyncing]);

  const pushSpeedSample = useCallback((mph: number, immediateDeskOverride = false) => {
    setSimulatedSpeedMph(mph);
    const windowSize = AUDI_Q5_VEHICLE_PROFILE.safety.parkLockHysteresisSamples;
    const nextSamples = immediateDeskOverride
      ? Array.from({ length: windowSize }, () => mph)
      : [...speedSamplesRef.current.slice(-(windowSize - 1)), mph];
    speedSamplesRef.current = nextSamples;

    const allAboveSuspend = nextSamples.every((s) => s > AUDI_Q5_VEHICLE_PROFILE.safety.parkLockSuspendMph);
    const allBelowUnlock = nextSamples.every((s) => s < AUDI_Q5_VEHICLE_PROFILE.safety.parkLockUnlockMaxMph);
    if (allAboveSuspend) setIsParked(false);
    else if (allBelowUnlock) setIsParked(true);
  }, []);

  useEffect(() => {
    void ensureTinpetBooted().then(() => setSnap(getTinpetRuntimeSnapshot()));
    const unsub = subscribeTinpetRuntime(setSnap);
    const onNet = () => setIsOnline(navigator.onLine);
    const onStorage = () => setPdaStore(loadPdaStore());
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    window.addEventListener('storage', onStorage);

    // Load SD books-manifest.json or fallback to 40-book offline packs/books-catalog.json
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('./books/books-manifest.json', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { items?: OfflineBookItem[] };
          if (!cancelled && data?.items?.length) {
            const sorted = [...data.items].sort((a, b) => {
              if (a.category === 'vehicle-manual' && b.category !== 'vehicle-manual') return -1;
              if (b.category === 'vehicle-manual' && a.category !== 'vehicle-manual') return 1;
              return a.title.localeCompare(b.title);
            });
            setOfflineBooks(sorted);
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
            setOfflineBooks(
              catData.books.map((b) => ({
                filename: b.slugFile,
                title: `${b.title}${b.author ? ` — ${b.author}` : ''}`,
                format: 'epub',
                sizeBytes: 0,
                category: 'library-book' as const,
                path: `./books/${b.slugFile}`,
              })),
            );
          }
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
      unsub();
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (view === 'arcade' && !isParked) {
      setView('dashboard');
      engineRef.current?.setMode('CARD_HOPPING');
      setMmiMode('CARD_HOPPING');
      speakCarVoice('Vehicle in motion. Cabin Arcade suspended for driving safety.');
    }
  }, [isParked, view]);

  useEffect(() => {
    if (view !== 'wednesday' && pttActive) {
      setPttActive(false);
      stopCarVoice();
    }
  }, [view, pttActive]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.playbackState = mediaPlaying ? 'playing' : 'paused';
    try {
      ms.setActionHandler('play', () => setMediaPlaying(true));
      ms.setActionHandler('pause', () => setMediaPlaying(false));
      ms.setActionHandler('nexttrack', () => setTrackIndex((i) => (i + 1) % 3));
      ms.setActionHandler('previoustrack', () => setTrackIndex((i) => (i + 2) % 3));
    } catch {
      // Ignore unsupported handlers
    }
  }, [mediaPlaying]);

  const navigateTo = useCallback(
    (next: CarViewId) => {
      if (next === 'arcade' && !isParked) {
        speakCarVoice('Park Lock active. Come to a full stop before opening Car Arcade.');
        return;
      }
      setReaderOpen(false);
      setHistory((prev) => [...prev, viewRef.current]);
      setView(next);
      const nextRing = focusRingsRef.current[next];
      setFocusedId(nextRing[0] ?? null);
      const nextMode: MmiScopeMode = next === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING';
      engineRef.current?.setMode(nextMode);
      setMmiMode(nextMode);
    },
    [isParked],
  );

  const navigateBack = useCallback(() => {
    if (readerOpen) {
      setReaderOpen(false);
      return;
    }
    setHistory((prev) => {
      if (prev.length === 0) {
        setView('dashboard');
        return prev;
      }
      const copy = [...prev];
      const last = copy.pop() ?? 'dashboard';
      setView(last);
      setFocusedId(focusRingsRef.current[last][0] ?? null);
      engineRef.current?.setMode(last === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING');
      setMmiMode(last === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING');
      return copy;
    });
  }, [readerOpen]);

  const jumpMenu = useCallback(() => {
    setReaderOpen(false);
    setHistory([]);
    setView('dashboard');
    setFocusedId(focusRingsRef.current.dashboard[0] ?? null);
    engineRef.current?.setMode('CARD_HOPPING');
    setMmiMode('CARD_HOPPING');
  }, []);

  const triggerPtt = useCallback(() => {
    const next = !pttActive;
    setPttActive(next);
    if (next) {
      if (voiceDucking && mediaPlaying) setMediaPlaying(false);
      const openTasks = pdaStore.tasks.filter((t) => !t.completed).length;
      const msg = `${weather.locationLabel} is ${weather.tempF} degrees and ${weather.condition}. Sunset is ${weather.sunsetTime}. You have ${openTasks} open tasks in your Pocket PDA vault.`;
      setWednesdayReply(msg);
      speakCarVoice(msg);
    } else {
      stopCarVoice();
    }
  }, [pttActive, voiceDucking, mediaPlaying, pdaStore.tasks, weather]);

  const cycleNightOverride = useCallback(() => {
    const order: readonly CabinNightOverride[] = ['auto', 'on', 'off'];
    const idx = order.indexOf(display.cabinNightOverride);
    setCabinNightOverride(order[(idx + 1) % order.length] ?? 'auto');
  }, [display.cabinNightOverride]);

  const handleActivateFocus = useCallback(
    (id: string) => {
      if (id === 'tile-today') return navigateTo('today');
      if (id === 'tile-calendar') return navigateTo('calendar');
      if (id === 'tile-wednesday') return navigateTo('wednesday');
      if (id === 'tile-weather') return navigateTo('weather');
      if (id === 'tile-bible') return navigateTo('bible_library');
      if (id === 'tile-media') return navigateTo('media');
      if (id === 'tile-settings') return navigateTo('settings');
      if (id.startsWith('task:')) {
        toggleRealTask(id.slice(5));
        return;
      }
      if (id === 'today-add-task') return quickAddCarTask(todayIso);
      if (id === 'cal-add-reminder') return quickAddCarTask(selectedDateIso);
      if (id === 'wed-ptt') return triggerPtt();
      if (id === 'wed-chip-radar') return navigateTo('weather');
      if (id === 'wed-chip-arcade') return navigateTo('arcade');
      if (id === 'wed-chip-devotional' || id === 'bible-prayer') {
        const nextIdx = (activePrayerIdx + 1) % DIRECT_TO_GOD_PRAYERS.length;
        setActivePrayerIdx(nextIdx);
        const p = DIRECT_TO_GOD_PRAYERS[nextIdx] ?? DIRECT_TO_GOD_PRAYERS[0];
        if (p) {
          setWednesdayReply(`${p.title} (${p.scriptureAnchor}): ${p.prayerText}`);
          speakCarVoice(`${p.title}. ${p.prayerText}`, bibleRate);
        }
        return;
      }
      if (id === 'wed-chip-audio' || id === 'bible-listen') {
        speakCarVoice('Revelation chapter 21 verse 5. Behold, I am making all things new.', bibleRate);
        return;
      }
      if (id === 'bible-library-shelf') {
        setReaderOpen((r) => !r);
        return;
      }
      if (id === 'weather-sync') {
        void syncLiveWeather();
        return;
      }
      if (id === 'weather-lock-hourly') {
        engineRef.current?.setMode('WIDGET_CAPTURE');
        setMmiMode('WIDGET_CAPTURE');
        return;
      }
      if (id === 'media-play') return setMediaPlaying((p) => !p);
      if (id === 'media-next') return setTrackIndex((i) => (i + 1) % 3);
      if (id === 'media-prev') return setTrackIndex((i) => (i + 2) % 3);
      if (id === 'media-shuffle') return setShuffleOn((s) => !s);
      if (id === 'media-repeat') return setRepeatOn((r) => !r);
      if (id === 'set-night') return cycleNightOverride();
      if (id === 'set-ducking') return setVoiceDucking((d) => !d);
      if (id === 'set-exit-pda') return void switchTinpetModality('POCKET_PDA');
      if (id === 'set-omnitrix') return onOpenDiagnosticsVault?.();
    },
    [
      navigateTo,
      toggleRealTask,
      quickAddCarTask,
      todayIso,
      selectedDateIso,
      triggerPtt,
      bibleRate,
      activePrayerIdx,
      syncLiveWeather,
      cycleNightOverride,
      onOpenDiagnosticsVault,
    ],
  );

  const handleSoftkey = useCallback(
    (corner: MmiSoftkeyCorner) => {
      const target = SOFTKEY_MAP[viewRef.current][corner].target;
      if (target === '__back__') return navigateBack();
      if (target === '__ptt__') return triggerPtt();
      if (target === '__toggle_night__') return cycleNightOverride();
      if (target === '__weather_sync__') {
        void syncLiveWeather();
        return;
      }
      if (target === '__add_task__') {
        quickAddCarTask(viewRef.current === 'calendar' ? selectedDateIso : todayIso);
        return;
      }
      if (target === '__capture__') {
        const nextMode = mmiMode === 'WIDGET_CAPTURE' ? 'CARD_HOPPING' : 'WIDGET_CAPTURE';
        engineRef.current?.setMode(nextMode);
        setMmiMode(nextMode);
        return;
      }
      if (target === '__bible_listen__') {
        speakCarVoice('And he who was seated on the throne said, Behold, I am making all things new.', bibleRate);
        return;
      }
      if (target === '__bible_speed__') {
        setBibleRate((r) => (r === 0.7 ? 1.0 : r === 1.0 ? 1.2 : 0.7));
        return;
      }
      if (target === '__media_play__') return setMediaPlaying((p) => !p);
      if (target === '__media_next__') return setTrackIndex((i) => (i + 1) % 3);
      if (target === '__media_shuffle__') return setShuffleOn((s) => !s);
      if (target === '__arcade_next__') {
        setArcadeGameIdx((i) => (i + 1) % CAR_ARCADE_GAMES.length);
        return;
      }
      if (target === '__arcade_reset__') {
        arcadeRef.current?.resetGame();
        return;
      }
      if (target === '__toggle_park__') {
        pushSpeedSample(simulatedSpeedMph === 0 ? 45 : 0, true);
        return;
      }
      if (target === '__exit_car__') {
        void switchTinpetModality('POCKET_PDA');
        return;
      }
      if (
        target === 'dashboard' ||
        target === 'today' ||
        target === 'calendar' ||
        target === 'wednesday' ||
        target === 'weather' ||
        target === 'bible_library' ||
        target === 'media' ||
        target === 'arcade' ||
        target === 'settings'
      ) {
        navigateTo(target);
      }
    },
    [
      navigateBack,
      navigateTo,
      triggerPtt,
      cycleNightOverride,
      syncLiveWeather,
      quickAddCarTask,
      selectedDateIso,
      todayIso,
      mmiMode,
      bibleRate,
      pushSpeedSample,
      simulatedSpeedMph,
    ],
  );

  useEffect(() => {
    const engine = new MmiFocusEngine({
      getFocusRing: () => focusRingsRef.current[viewRef.current],
      onFocusChange: setFocusedId,
      onActivateFocus: handleActivateFocus,
      onSoftkey: handleSoftkey,
      onBack: navigateBack,
      onMenu: jumpMenu,
      onWidgetStep: (delta) => {
        if (viewRef.current === 'calendar') {
          setSelectedDay((d) => Math.max(1, Math.min(daysInMonth, d + delta)));
        } else if (viewRef.current === 'weather') {
          setHourlyIndex((i) => (i + delta + weather.hourly.length) % weather.hourly.length);
        } else if (viewRef.current === 'bible_library') {
          setSelectedBookIdx((i) => {
            const len = Math.max(1, offlineBooks.length);
            return (i + delta + len) % len;
          });
        }
      },
      onWidgetActivate: () => {
        if (viewRef.current === 'bible_library') {
          setReaderOpen((r) => !r);
          return;
        }
        engineRef.current?.setMode('CARD_HOPPING');
        setMmiMode('CARD_HOPPING');
      },
      arcadeBridge: {
        steerDelta: (delta) => arcadeRef.current?.steerDelta(delta),
        fireAction: () => arcadeRef.current?.fireAction(),
        exitArcade: navigateBack,
      },
    });
    engineRef.current = engine;
    const onKey = (e: KeyboardEvent) => engine.handleKeyDown(e);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      engine.destroy();
    };
  }, [handleActivateFocus, handleSoftkey, navigateBack, jumpMenu, daysInMonth, weather.hourly.length, offlineBooks.length]);

  const tracks = useMemo(
    () => [
      { title: 'All Things New (Acoustic Reflection)', artist: 'Praise & Scripture Collective', time: '1:42 / 4:15' },
      { title: 'Revelation 21:5 — Audio Devotional', artist: 'Pocket PDA Voice', time: '0:45 / 2:18' },
      { title: 'Psalm 23 — Evening Reflection', artist: 'Offline Scripture Audio', time: '1:10 / 3:05' },
    ],
    [],
  );
  const currentTrack = tracks[trackIndex] ?? tracks[0];
  const selectedBook = offlineBooks[selectedBookIdx] ?? offlineBooks[0];
  const activeArcadeGame = CAR_ARCADE_GAMES[arcadeGameIdx] ?? CAR_ARCADE_GAMES[0];
  const cornerConfig = SOFTKEY_MAP[view];
  const vitals = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;
  const nextPendingTask = activeTasks.find((t) => !t.completed);
  const effectiveArcadeDpr = Math.min(display.targetCanvasDpr, perf.canvasDprCap);
  const [liveClock, setLiveClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveClock(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const focusCls = (id: string) =>
    focusedId === id
      ? 'ring-2 ring-[#e0a23b] border-[#e0a23b] bg-[#1a2822]'
      : 'border-[#33463d] bg-[#111a16]';

  return (
    <div
      data-testid="car-desk-cockpit"
      data-post-shift-quiet={postShiftQuiet ? 'true' : 'false'}
      className={`fixed inset-0 z-[90] flex flex-col overflow-hidden bg-[#060908] text-[#f3f1e7] select-none ${
        postShiftQuiet ? 'brightness-90' : ''
      }`}
      onWheel={(e) => engineRef.current?.handleWheel(e.nativeEvent)}
    >
      {/* TOP MMI CHROME HEADER + TL / TR SOFTKEYS (SINGLE COMPACT 40PX ROW) */}
      <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[#27362f] bg-gradient-to-b from-[#17211d] to-[#101815] px-2.5 sm:px-3">
        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TL' })}
          className="shrink-0 rounded-t-md border border-b-2 border-[#394b43] border-b-[#e0a23b] bg-[#16221d] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-[#f3d08a] shadow-inner transition hover:bg-[#1e2e27]"
        >
          [TL: {cornerConfig.TL.label}]
        </button>

        <div className="flex min-w-0 items-center justify-center gap-2 overflow-hidden text-xs font-bold whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5 text-[#e0a23b]">
            <Car size={14} className="shrink-0" />
            <span>2013 AUDI Q5</span>
          </span>
          <span className="text-[#a8b5ae]">· {weather.tempF}°F</span>
          <span className="text-[#8fd0b0]">· {simulatedSpeedMph} MPH</span>
          <button
            type="button"
            onClick={togglePostShiftQuiet}
            title={postShiftQuiet ? 'Post-Shift Quiet ON' : 'Post-Shift Quiet'}
            className={`hidden items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold transition sm:inline-flex ${
              postShiftQuiet
                ? 'border border-emerald-400/50 bg-emerald-950/60 text-emerald-200'
                : 'border border-white/15 bg-[#1a2822] text-[#a8b5ae] hover:text-white'
            }`}
          >
            <Moon size={10} /> {postShiftQuiet ? 'Quiet ON' : 'Quiet'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TR' })}
          className="shrink-0 rounded-t-md border border-b-2 border-[#394b43] border-b-[#e0a23b] bg-[#16221d] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-[#f3d08a] shadow-inner transition hover:bg-[#1e2e27]"
        >
          [TR: {cornerConfig.TR.label}]
        </button>
      </header>

      {/* MIDDLE VIEWPORT WITH LEFT CURVED AMBER MMI SCROLL-ARC ACCENT */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <svg
          aria-hidden="true"
          viewBox="0 0 18 220"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-2 left-0.5 z-10 h-[calc(100%-16px)] w-3 opacity-80"
        >
          <path
            d="M 14 6 Q 2 110 14 214"
            fill="none"
            stroke="#e0a23b"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeOpacity="0.8"
          />
          <circle cx="8" cy="110" r="2.5" fill="#e0a23b" />
        </svg>

        {postShiftQuiet && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-emerald-900/50 bg-[#0d1512] px-5 py-1 text-[11px] text-emerald-200">
            <span>
              <strong>Reading the Room:</strong> Post-Shift Quiet Active — dimmed cabin contrast.
            </span>
            <button
              type="button"
              onClick={() =>
                speakCarVoice(
                  'Be still, and know that I am God. Breathe in slowly for four seconds, hold softly, and exhale.',
                  0.84
                )
              }
              className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-100 hover:bg-emerald-500/25"
            >
              Play Calm Stillness
            </button>
          </div>
        )}

        {/* MAIN PROPORTIONAL FULL-BLEED VIEWPORT */}
        <main className="min-h-0 flex-1 overflow-y-auto p-2.5 pl-4 sm:p-3 sm:pl-5">
        {view === 'dashboard' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            {/* LEFT 45% (5 cols): Real-Picture OSM Dark / Offline Vector GPS Map */}
            <section className="flex min-h-[200px] flex-col overflow-hidden rounded-2xl md:col-span-5 md:h-full md:min-h-0">
              <UnifiedGpsMap
                compact
                onSpeedUpdate={(mph) => pushSpeedSample(mph)}
              />
            </section>

            {/* RIGHT 55% (7 cols): Scroll-Safe Modular Cockpit (Zero Overlap on 865x359) */}
            <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5 md:col-span-7">
              <div className="grid shrink-0 grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('today')}
                  className={`flex min-h-0 flex-col justify-between rounded-2xl border p-3 text-left transition sm:p-3.5 ${focusCls('tile-today')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                    Today ({pdaStore.tasks.filter((t) => !t.completed).length} Open)
                  </p>
                  <div className="mt-1">
                    <p className="text-sm font-extrabold sm:text-base">Schedule &amp; Tasks</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#a8b5ae]">
                      {nextPendingTask ? `Next: ${nextPendingTask.title}` : 'All tasks completed'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('calendar')}
                  className={`flex min-h-0 flex-col justify-between rounded-2xl border p-3 text-left transition sm:p-3.5 ${focusCls('tile-calendar')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Calendar</p>
                  <div className="mt-1">
                    <p className="text-sm font-extrabold sm:text-base">{monthTitle.split(' ')[0]} {selectedDay}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#a8b5ae]">
                      {pdaStore.events.length} synced events
                    </p>
                  </div>
                </button>
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('wednesday')}
                  className={`flex min-h-0 flex-col justify-between rounded-2xl border p-3 text-left transition sm:p-3.5 ${focusCls('tile-wednesday')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">Ask W.E.D.N.E.S.D.A.Y.</p>
                  <div className="mt-1">
                    <p className="text-sm font-extrabold sm:text-base">Voice Co-Pilot</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#a8b5ae]">Push dial for live brief</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('weather')}
                  className={`flex min-h-0 flex-col justify-between rounded-2xl border p-3 text-left transition sm:p-3.5 ${focusCls('tile-weather')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Weather</p>
                  <div className="mt-1">
                    <p className="truncate text-sm font-extrabold sm:text-base">{weather.tempF}°F · {weather.condition}</p>
                    <p className="mt-0.5 truncate text-[11px] text-[#a8b5ae]">
                      H {weather.highF}° · L {weather.lowF}° · {weather.fetchedAtLabel}
                    </p>
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigateTo('bible_library')}
                className={`shrink-0 rounded-2xl border p-3 text-left transition sm:p-3.5 ${focusCls('tile-bible')}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                    Holy Bible · Rev 21:5 &amp; {offlineBooks.length >= 40 ? '40-Book Offline Library' : `${offlineBooks.length}-Book Library`}
                  </span>
                  <span className="shrink-0 text-[11px] font-bold text-[#8fd0b0]">Audio {bibleRate}x</span>
                </div>
                <p className="mt-1 text-sm font-extrabold sm:text-base">“Behold, I am making all things new.”</p>
              </button>

              <div className="grid shrink-0 grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('media')}
                  className={`col-span-9 flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left ${focusCls('tile-media')}`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      {mediaSource} · {mediaPlaying ? 'Playing' : 'Paused'}
                    </p>
                    <p className="truncate text-xs font-extrabold sm:text-sm">{currentTrack.title}</p>
                  </div>
                  <span className="ml-2 shrink-0 text-[11px] text-[#a8b5ae]">{currentTrack.time}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className={`col-span-3 flex items-center justify-center gap-1 rounded-2xl border px-2.5 py-2.5 text-xs font-bold ${focusCls('tile-settings')}`}
                >
                  <Settings size={15} />
                  <span>Settings</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {view === 'today' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#e0a23b]">Today&apos;s Live Pocket PDA Tasks</h2>
                <button
                  type="button"
                  onClick={() => quickAddCarTask(todayIso)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold ${focusCls('today-add-task')}`}
                >
                  <Plus size={14} /> Add Road Task
                </button>
              </div>
              {activeTasks.length === 0 ? (
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-5 text-sm text-[#a8b5ae]">
                  No tasks saved yet. Press [TR: ADD TASK] to create a synced task from the Q5.
                </div>
              ) : (
                activeTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleRealTask(t.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left ${focusCls(`task:${t.id}`)}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#8fd0b0]">
                        {t.dueDate || todayIso} {t.dueTime ? `· ${t.dueTime}` : ''} · {t.priority.toUpperCase()}
                      </p>
                      <p className={`truncate text-base font-bold ${t.completed ? 'line-through opacity-60' : ''}`}>
                        {t.title}
                      </p>
                    </div>
                    <CheckCircle2 size={22} className={t.completed ? 'shrink-0 text-[#8fd0b0]' : 'shrink-0 text-white/25'} />
                  </button>
                ))
              )}
            </section>
            <section className="flex min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">Sabbath Pacing</p>
                <p className="mt-2 text-3xl font-black">{weather.sunsetTime}</p>
                <p className="mt-1 text-xs text-[#a8b5ae]">Live Sunset · Auto Cabin Dimmer Armed</p>
              </div>
              <div className={`rounded-xl border p-4 ${focusCls('today-sabbath')}`}>
                <p className="text-xs font-bold text-[#8fd0b0]">Persistent Sync Active</p>
                <p className="mt-1 text-sm">
                  {pdaStore.tasks.length} tasks · {pdaStore.events.length} events stored locally
                </p>
              </div>
            </section>
          </div>
        )}

        {view === 'calendar' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#e0a23b]">{monthTitle}</h2>
                <span className="text-xs font-bold text-[#8fd0b0]">
                  {mmiMode === 'WIDGET_CAPTURE' ? 'GRID LOCKED (Rotary moves day)' : 'Press [BL: LOCK GRID]'}
                </span>
              </div>
              <div className="mt-4 grid flex-1 grid-cols-7 gap-2 text-center">
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const iso = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const hasItems =
                    pdaStore.events.some((e) => e.date === iso) ||
                    pdaStore.tasks.some((t) => t.dueDate === iso);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`relative flex items-center justify-center rounded-xl border text-base font-bold ${
                        selectedDay === day
                          ? 'border-[#e0a23b] bg-[#2a3b33] text-[#e0a23b]'
                          : 'border-[#27362f] bg-[#0b100e] text-[#d6d3c4]'
                      }`}
                    >
                      <span>{day}</span>
                      {hasItems && <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-[#8fd0b0]" />}
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-4">
              <div className="min-h-0 flex-1 overflow-y-auto">
                <p className="text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">Date Inspector</p>
                <h3 className="mt-1 text-2xl font-black text-[#e0a23b]">{selectedDateIso}</h3>
                <div className="mt-3 space-y-2 text-xs">
                  {eventsOnSelectedDay.map((ev) => (
                    <div key={ev.id} className="rounded-lg border border-[#27362f] bg-[#0b100e] p-2.5">
                      <p className="font-bold text-[#8fd0b0]">{ev.startTime || 'All Day'}</p>
                      <p className="font-semibold text-[#f3f1e7]">{ev.title}</p>
                    </div>
                  ))}
                  {tasksOnSelectedDay.map((t) => (
                    <div key={t.id} className="rounded-lg border border-[#27362f] bg-[#0b100e] p-2.5">
                      <p className="font-bold text-[#e0a23b]">TASK · {t.dueTime || 'Anytime'}</p>
                      <p className="font-semibold text-[#f3f1e7]">{t.title}</p>
                    </div>
                  ))}
                  {eventsOnSelectedDay.length === 0 && tasksOnSelectedDay.length === 0 && (
                    <p className="text-sm text-[#a8b5ae]">No items scheduled for this day. Press [TR: ADD EVENT] to add one.</p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => quickAddCarTask(selectedDateIso)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${focusCls('cal-add-reminder')}`}
              >
                + Add Task for {selectedDateIso}
              </button>
            </section>
          </div>
        )}

        {view === 'wednesday' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 text-center md:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">
                Ask W.E.D.N.E.S.D.A.Y. · Voice Co-Pilot
              </p>
              <button
                type="button"
                onClick={triggerPtt}
                className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 transition sm:h-28 sm:w-28 ${
                  pttActive
                    ? 'border-[#8fd0b0] bg-[#1d3b2e] shadow-[0_0_32px_rgba(143,208,176,0.35)]'
                    : 'border-[#45695a] bg-[#0b100e]'
                }`}
              >
                <Mic size={40} className="text-[#8fd0b0]" />
              </button>
              <p className="text-xs text-[#a8b5ae]">
                {pttActive ? 'Speaking live brief... Push center dial to stop' : 'Push Center Dial or [TL: SPEAK PTT]'}
              </p>
            </section>
            <section className="flex min-h-0 flex-1 flex-col justify-between gap-3 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-7">
              <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-[#27362f] bg-[#0b100e] p-3.5 sm:p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Co-Pilot Brief</p>
                <p className="mt-2 text-base font-semibold leading-relaxed sm:text-lg">{wednesdayReply}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['wed-chip-devotional', 'wed-chip-audio', 'wed-chip-radar', 'wed-chip-arcade'] as const).map(
                  (chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleActivateFocus(chip)}
                      className={`rounded-xl border px-3 py-3 text-xs font-bold ${focusCls(chip)}`}
                    >
                      {chip.replace('wed-chip-', '').toUpperCase()}
                    </button>
                  ),
                )}
              </div>
            </section>
          </div>
        )}

        {view === 'weather' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-5">
              <div className="flex shrink-0 items-start justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">{weather.locationLabel}</p>
                  <h2 className="mt-0.5 text-3xl font-black">{weather.tempF}°F</h2>
                  <p className="text-sm font-bold text-[#8fd0b0]">{weather.condition}</p>
                </div>
                <CloudSun size={38} className="shrink-0 text-[#e0a23b]" />
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-1.5 text-xs">
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">Wind: {weather.wind}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">Humidity: {weather.humidity}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">Barometer: {weather.barometer}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">AQI: {weather.aqi}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">Visibility: {weather.visibility}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2">Sunset: {weather.sunsetTime}</div>
              </div>
              <div className="mt-auto flex shrink-0 items-center justify-between gap-2 pt-1">
                <p className="truncate text-xs text-[#a8b5ae]">Morning Sync: {weather.fetchedAtLabel}</p>
                <button
                  type="button"
                  onClick={() => void syncLiveWeather()}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${focusCls('weather-sync')}`}
                >
                  <RefreshCw size={13} className={weatherSyncing ? 'animate-spin' : ''} />
                  <span>{weatherSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
              </div>
            </section>
            <section className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-7">
              <div className="grid shrink-0 grid-cols-3 gap-1.5 text-xs sm:grid-cols-6">
                {weather.hourly.map((h, idx) => (
                  <div
                    key={h.hour}
                    className={`rounded-xl border p-2 text-center ${
                      hourlyIndex === idx ? 'border-[#e0a23b] bg-[#1d2d26]' : 'border-[#27362f] bg-[#0b100e]'
                    }`}
                  >
                    <p className="font-bold">{h.hour}</p>
                    <p className="text-base font-black text-[#e0a23b]">{h.tempF}°</p>
                    <p className="truncate text-[10px] text-[#a8b5ae]">{h.label}</p>
                  </div>
                ))}
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                {weather.sevenDay.map((d) => (
                  <div
                    key={d.day}
                    className="flex shrink-0 items-center justify-between rounded-xl border border-[#27362f] bg-[#0b100e] px-3 py-1.5 text-xs"
                  >
                    <span className="font-bold">{d.day}</span>
                    <span>{d.highF}° / {d.lowF}° · {d.label}</span>
                    <span className="text-[#8fd0b0]">{d.precip}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {view === 'bible_library' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-6">
              <div className="flex shrink-0 items-center justify-between">
                <h2 className="text-base font-extrabold text-[#e0a23b] sm:text-lg">Holy Bible Car Audio Reader</h2>
                <span className="text-xs font-bold text-[#8fd0b0]">Speed: {bibleRate}x</span>
              </div>
              <blockquote className="shrink-0 rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-base font-bold leading-snug sm:text-lg">
                “And he who was seated on the throne said, ‘Behold, I am making all things new.’”
                <span className="mt-1.5 block text-xs font-semibold text-[#8fd0b0]">— Revelation 21:5</span>
              </blockquote>
              <div className="shrink-0 rounded-xl border border-[#e0a23b]/40 bg-[#171f1b] p-3 text-xs sm:text-sm">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                  <span>{activePrayer?.title ?? 'Prayer of the Day'} ({activePrayer?.scriptureAnchor ?? 'Rev 21:5'})</span>
                  <span className="text-[#8fd0b0]">Canon {bibleProgress.currentVerse.toLocaleString()} / {canonTotalVerses.toLocaleString()}</span>
                </div>
                <p className="mt-1">{activePrayer?.prayerText}</p>
              </div>
              <div className="mt-auto flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleActivateFocus('bible-listen')}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm ${focusCls('bible-listen')}`}
                >
                  <BookOpen size={15} />
                  <span>Listen ({bibleRate}x)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleActivateFocus('bible-prayer')}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold sm:text-sm ${focusCls('bible-prayer')}`}
                >
                  <span>Speak Prayer</span>
                </button>
              </div>
            </section>

            <section className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-6">
              <div className="rounded-xl border border-[#e0a23b]/40 bg-[#171f1b] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                  <Wrench size={13} />
                  <span>2013 Audi Q5 Roadside Vitals · VIN {AUDI_Q5_VEHICLE_PROFILE.vin}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-xs text-[#f3f1e7]">
                  <span>Oil: {vitals.oilSpec}</span>
                  <span>Tire PSI: {vitals.tirePsiFront}F / {vitals.tirePsiRear}R</span>
                  <span>Lug Torque: {vitals.lugTorqueFtLbs} ft-lbs</span>
                  <span>Fuel: {vitals.fuelOctane}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#8fd0b0]">
                  <HardDrive size={14} />
                  SD Offline Library ({offlineBooks.length} Indexed)
                </span>
                <span className="text-[11px] text-[#a8b5ae]">
                  {mmiMode === 'WIDGET_CAPTURE' ? 'SHELF LOCKED (Rotary browses)' : 'Press [BL: SHELF LOCK]'}
                </span>
              </div>

              {readerOpen && selectedBook ? (
                <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-xl border border-[#e0a23b] bg-[#0b100e] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-bold text-[#e0a23b]">{selectedBook.title}</span>
                    <button
                      type="button"
                      onClick={() => setReaderOpen(false)}
                      className="rounded border border-white/20 px-2 py-0.5 text-[10px]"
                    >
                      Close Reader
                    </button>
                  </div>
                  <iframe
                    title={selectedBook.title}
                    src={selectedBook.path}
                    className="min-h-0 flex-1 rounded-lg bg-white"
                  />
                </div>
              ) : (
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {offlineBooks.map((book, idx) => (
                    <button
                      key={book.filename}
                      type="button"
                      onClick={() => {
                        setSelectedBookIdx(idx);
                        setReaderOpen(true);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs ${
                        selectedBookIdx === idx
                          ? 'border-[#e0a23b] bg-[#1a2822] text-[#f3f1e7]'
                          : 'border-[#27362f] bg-[#0b100e] text-[#d6d3c4]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2 truncate">
                        <FileText size={14} className="shrink-0 text-[#8fd0b0]" />
                        <span className="truncate font-semibold">{book.title}</span>
                      </span>
                      <span className="ml-2 shrink-0 uppercase text-[10px] text-[#8fd0b0]">
                        {book.category === 'vehicle-manual' ? 'Q5 PIN' : book.format}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {view === 'media' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 text-center md:col-span-5">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[#45695a] bg-[#0b100e] sm:h-24 sm:w-24">
                <Disc3 size={42} className={mediaPlaying ? 'animate-spin text-[#e0a23b]' : 'text-[#8fd0b0]'} />
              </div>
              <p className="mt-2.5 text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">
                {mediaSource} · {mediaPlaying ? 'ACTIVE' : 'PAUSED'}
              </p>
              {mediaSource === 'AUDIOBOOK' ? (
                <>
                  <h2 className="mt-1 line-clamp-2 text-base font-black sm:text-lg">
                    {activeAudiobook?.title || 'Offline Audiobooks'}
                  </h2>
                  <p className="text-xs text-[#a8b5ae]">
                    {activeAudiobook?.author || '40-Book Vault'}
                    {audiobookChapters.length > 0
                      ? ` · Ch ${audiobookChapterIdx + 1}/${audiobookChapters.length}`
                      : ''}
                  </p>
                  <p className="mt-1.5 line-clamp-2 max-w-xs text-[11px] text-[#8fd0b0]/90">
                    {audiobookLoading
                      ? 'Loading EPUB chapters offline…'
                      : audiobookError || activeAudiobookChapter?.title || 'Select a book and press Play'}
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-1 text-lg font-black">{currentTrack.title}</h2>
                  <p className="text-xs text-[#a8b5ae] sm:text-sm">{currentTrack.artist} · {currentTrack.time}</p>
                </>
              )}
            </section>
            <section className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-7">
              <h3 className="text-base font-extrabold text-[#e0a23b] sm:text-lg">
                {mediaSource === 'AUDIOBOOK' ? 'Offline Audiobook Narration' : 'Bluetooth Audio & SD Media Controls'}
              </h3>

              {mediaSource === 'AUDIOBOOK' ? (
                <div className="space-y-2.5">
                  <select
                    aria-label="Select offline audiobook"
                    value={audiobookIdx}
                    onChange={(e) => {
                      stopCarVoice();
                      setMediaPlaying(false);
                      setAudiobookIdx(Number(e.target.value));
                    }}
                    className="w-full rounded-xl border border-[#33463d] bg-[#0b100e] px-3 py-2 text-xs font-semibold text-[#e6e4d8] outline-none focus:border-[#e0a23b]"
                  >
                    {audiobookCatalog.length === 0 ? (
                      <option value={0}>Loading catalog…</option>
                    ) : (
                      audiobookCatalog.map((b, idx) => (
                        <option key={b.id} value={idx}>
                          {b.title} — {b.author}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      aria-label="Previous chapter"
                      disabled={audiobookChapters.length === 0 || audiobookChapterIdx === 0}
                      onClick={() => {
                        const prevIdx = Math.max(0, audiobookChapterIdx - 1);
                        setAudiobookChapterIdx(prevIdx);
                        stopCarVoice();
                        if (mediaPlaying && audiobookChapters[prevIdx]) {
                          speakCarVoice(`${audiobookChapters[prevIdx].title}. ${audiobookChapters[prevIdx].text}`, 0.96);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#33463d] px-3.5 py-2.5 text-xs font-bold disabled:opacity-40"
                    >
                      <SkipBack size={16} /> Prev Ch
                    </button>
                    <button
                      type="button"
                      disabled={!activeAudiobookChapter || audiobookLoading}
                      onClick={() => {
                        if (mediaPlaying) {
                          stopCarVoice();
                          setMediaPlaying(false);
                        } else if (activeAudiobookChapter) {
                          speakCarVoice(`${activeAudiobookChapter.title}. ${activeAudiobookChapter.text}`, 0.96);
                          setMediaPlaying(true);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#8fd0b0] bg-[#1c352b] px-6 py-2.5 text-xs font-extrabold disabled:opacity-40"
                    >
                      {mediaPlaying ? <Pause size={18} /> : <Play size={18} />}
                      {mediaPlaying ? 'Stop' : 'Play'}
                    </button>
                    <button
                      type="button"
                      aria-label="Next chapter"
                      disabled={audiobookChapters.length === 0 || audiobookChapterIdx >= audiobookChapters.length - 1}
                      onClick={() => {
                        const nextIdx = Math.min(audiobookChapters.length - 1, audiobookChapterIdx + 1);
                        setAudiobookChapterIdx(nextIdx);
                        stopCarVoice();
                        if (mediaPlaying && audiobookChapters[nextIdx]) {
                          speakCarVoice(`${audiobookChapters[nextIdx].title}. ${audiobookChapters[nextIdx].text}`, 0.96);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#33463d] px-3.5 py-2.5 text-xs font-bold disabled:opacity-40"
                    >
                      Next Ch <SkipForward size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button type="button" onClick={() => setShuffleOn((s) => !s)} className={`rounded-xl border p-4 ${shuffleOn ? 'border-[#e0a23b] bg-[#22322b]' : 'border-[#33463d]'}`}>
                    <Shuffle size={20} />
                  </button>
                  <button type="button" onClick={() => setTrackIndex((i) => (i + 2) % 3)} className="rounded-xl border border-[#33463d] p-4">
                    <SkipBack size={20} />
                  </button>
                  <button type="button" onClick={() => setMediaPlaying((p) => !p)} className="rounded-xl border border-[#8fd0b0] bg-[#1c352b] px-8 py-4">
                    {mediaPlaying ? <Pause size={24} /> : <Play size={24} />}
                  </button>
                  <button type="button" onClick={() => setTrackIndex((i) => (i + 1) % 3)} className="rounded-xl border border-[#33463d] p-4">
                    <SkipForward size={20} />
                  </button>
                  <button type="button" onClick={() => setRepeatOn((r) => !r)} className={`rounded-xl border p-4 ${repeatOn ? 'border-[#e0a23b] bg-[#22322b]' : 'border-[#33463d]'}`}>
                    <Repeat size={20} />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                {(['BLUETOOTH', 'SD_LOCAL', 'SCRIPTURE', 'WEDNESDAY', 'AUDIOBOOK'] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      if (src !== mediaSource && mediaSource === 'AUDIOBOOK') {
                        stopCarVoice();
                      }
                      if (src === 'AUDIOBOOK') {
                        setMediaPlaying(false);
                      }
                      setMediaSource(src);
                    }}
                    className={`rounded-xl border py-2.5 text-[11px] font-bold ${
                      mediaSource === src ? 'border-[#e0a23b] bg-[#22322b]' : 'border-[#27362f] bg-[#0b100e]'
                    }`}
                  >
                    {src.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {view === 'arcade' && (
          <div className="flex h-full min-h-0 flex-1 flex-col justify-between gap-2 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#e0a23b]">
                  64-Bit Atari Car Arcade · Best: {arcadeHighScore} · Score: {arcadeScore}
                </p>
                <h2 className="text-lg font-black">{activeArcadeGame.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setArcadeDifficultyB((b) => !b)}
                  className="rounded-xl border border-[#45695a] bg-[#16221d] px-3 py-1 text-xs font-bold text-[#e0a23b]"
                >
                  DIFF: {arcadeDifficultyB ? 'B (PRO)' : 'A (STD)'}
                </button>
                <span className="inline-flex items-center gap-1 rounded-xl border border-[#8fd0b0]/40 px-3 py-1 text-xs font-bold text-[#8fd0b0]">
                  <Lock size={13} /> Park-Lock: {isParked ? 'UNLOCKED' : 'LOCKED'}
                </span>
              </div>
            </div>

            <div className="min-h-0 flex-1">
              <CarArcadeCanvas
                ref={arcadeRef}
                gameId={activeArcadeGame.id}
                difficultyB={arcadeDifficultyB}
                dprCap={effectiveArcadeDpr}
                onScoreChange={(score, best) => {
                  setArcadeScore(score);
                  setArcadeHighScore(best);
                }}
              />
            </div>

            <p className="shrink-0 text-center text-xs text-[#a8b5ae]">
              {activeArcadeGame.subtitle}
            </p>
          </div>
        )}

        {view === 'settings' && (
          <div className="grid min-h-0 grid-cols-1 gap-2.5 md:h-full md:grid-cols-12">
            <section className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-6">
              <div>
                <div className="flex items-center gap-2 text-[#e0a23b]">
                  <Monitor size={17} />
                  <h2 className="text-base font-extrabold sm:text-lg">Display &amp; Cabin Dimmer</h2>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2.5">
                    <p className="text-[#8fd0b0]">Panel Size</p>
                    <p className="mt-0.5 font-bold">{display.width}×{display.height} (@{display.dpr}x)</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2.5">
                    <p className="text-[#8fd0b0]">Cabin Night Dimmer</p>
                    <p className="mt-0.5 font-bold">{display.cabinNightActive ? 'ACTIVE' : 'DAY'} ({display.cabinNightOverride.toUpperCase()})</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2.5">
                    <p className="text-[#8fd0b0]">Connectivity</p>
                    <p className="mt-0.5 font-bold">{perf.networkPingMs ? `Online (${perf.networkPingMs}ms)` : 'Offline Local'}</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-2.5">
                    <p className="text-[#8fd0b0]">Post-Shift Quiet</p>
                    <p className="mt-0.5 font-bold">{postShiftQuiet ? 'Quiet Mode ON' : 'Standard Cabin'}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#a8b5ae]">Resolution Tier Override</p>
                <div className="grid grid-cols-4 gap-2">
                  {(['auto', '1080p', '720p', '480p'] as RenderTierOverride[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setRenderTierOverride(tier)}
                      className={`rounded-xl border py-1.5 text-xs font-bold uppercase ${
                        display.renderTierOverride === tier
                          ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]'
                          : 'border-[#27362f] bg-[#0b100e]'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={cycleNightOverride}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${focusCls('set-night')}`}
                  >
                    Night Dimmer: {display.cabinNightOverride.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={() => void measureNetworkPing()}
                    className="rounded-xl border border-[#27362f] bg-[#0b100e] px-3 py-1.5 text-xs font-bold"
                  >
                    Check Connection
                  </button>
                </div>
              </div>
            </section>

            <section className="flex min-h-0 flex-1 flex-col justify-between gap-2.5 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-3 sm:p-4 md:col-span-6">
              <div>
                <h2 className="text-lg font-extrabold text-[#e0a23b]">
                  Vehicle Link &amp; Four-Faces OS Switcher
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="font-bold text-[#8fd0b0]">Cross-Device AES-256-GCM Sync</p>
                    <p className="mt-1">Linked to Pixel Phone &amp; Pixelbook · VIN {AUDI_Q5_VEHICLE_PROFILE.vin}</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-[#e0a23b]">Audio Safety &amp; OBD-II Hook</p>
                      <span className="text-[10px] font-bold text-[#8fd0b0]">
                        {obdTelemetry?.connected ? `BLE: ${obdTelemetry.deviceName || 'ELM327'}` : 'PID 0x0D Ready'}
                      </span>
                    </div>
                    <p>
                      Bluetooth HFP/A2DP · Voice Ducking: {voiceDucking ? 'ON' : 'OFF'} ·{' '}
                      {obdTelemetry?.connected
                        ? `RPM ${obdTelemetry.rpm ?? '--'} · ${obdTelemetry.speedMph != null ? `${obdTelemetry.speedMph.toFixed(0)} mph` : '--'} · Coolant ${obdTelemetry.coolantF != null ? `${obdTelemetry.coolantF.toFixed(0)}°F` : '--'} · ${obdTelemetry.batteryVolts != null ? `${obdTelemetry.batteryVolts.toFixed(2)}V` : '--'}`
                        : 'Live BLE ELM327 EA888 Monitor'}
                    </p>
                    {obdErr && <p className="text-[11px] text-rose-400">{obdErr}</p>}
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <button
                        type="button"
                        disabled={!isWebBluetoothSupported()}
                        onClick={() => void toggleCarObd()}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-40 ${
                          obdTelemetry?.connected ? 'bg-rose-600' : 'bg-[#2f6652] hover:bg-[#3a7b63]'
                        }`}
                      >
                        {obdTelemetry?.connected ? 'Disconnect BLE ELM327' : 'Connect BLE ELM327'}
                      </button>
                      {onOpenObdLab && (
                        <button
                          type="button"
                          onClick={onOpenObdLab}
                          className="rounded-lg border border-[#e0a23b]/50 px-2.5 py-1 text-[11px] font-bold text-[#e0a23b] hover:bg-[#e0a23b]/10"
                        >
                          Open Full Q5 OBD-II Lab
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#a8b5ae]">Switch OS Face</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['POCKET_PDA', 'Phone PDA'],
                      ['POCKET_STATION_DOCK', 'Web Desktop'],
                      ['SHIELD_TV_10FT', 'Living Room TV'],
                      ['CAR_DESK', 'Audi Car OS'],
                    ] as [OSModality, string][]
                  ).map(([mod, label]) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => void switchTinpetModality(mod)}
                      className={`truncate rounded-xl border px-3 py-2.5 text-xs font-bold ${
                        snap.modality === mod ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]' : 'border-[#27362f] bg-[#0b100e]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {onOpenDiagnosticsVault && (
                  <button
                    type="button"
                    onClick={onOpenDiagnosticsVault}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-bold text-[#8fd0b0]"
                  >
                    <Sliders size={14} />
                    <span>System Diagnostics Vault</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
        </main>
      </div>

      {/* PERSISTENT B8.5 MMI DECK + BL / BR SOFTKEYS + BACK & MENU + OEM STATUS BAR (<= 44PX) */}
      <footer className="flex h-11 shrink-0 flex-col justify-between border-t border-[#27362f] bg-gradient-to-t from-[#0b100e] to-[#101815] px-2.5 py-0.5 sm:px-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'BL' })}
            className="shrink-0 rounded-b-md border border-b-2 border-[#394b43] border-b-[#e0a23b] bg-[#16221d] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-[#f3d08a] shadow-inner transition hover:bg-[#1e2e27]"
          >
            [BL: {cornerConfig.BL.label}]
          </button>

          <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => engineRef.current?.dispatchIntent({ type: 'BACK' })}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-white/25 bg-[#19231e] px-2 py-0.5 text-[11px] font-bold"
            >
              <ArrowLeft size={12} />
              <span>BACK</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.dispatchIntent({ type: 'MENU' })}
              className="inline-flex shrink-0 items-center gap-1 rounded border border-white/25 bg-[#19231e] px-2 py-0.5 text-[11px] font-bold"
            >
              <Menu size={12} />
              <span>MENU</span>
            </button>
            {showMmiSim && (
              <>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'ROTARY_STEP', delta: -1 })}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#e0a23b]/60 bg-[#1c231e] px-2 py-0.5 text-[11px] font-bold text-[#e0a23b]"
                >
                  <RotateCcw size={12} />
                  <span>CCW</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'CENTER_PUSH' })}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#e0a23b] bg-[#2a3426] px-2 py-0.5 text-[11px] font-black text-[#f3f1e7]"
                >
                  <Disc3 size={12} />
                  <span>PUSH</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'ROTARY_STEP', delta: 1 })}
                  className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#e0a23b]/60 bg-[#1c231e] px-2 py-0.5 text-[11px] font-bold text-[#e0a23b]"
                >
                  <RotateCw size={12} />
                  <span>CW</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowMmiSim((s) => !s)}
              className="shrink-0 rounded border border-white/15 px-1.5 py-0.5 text-[10px] text-[#a8b5ae]"
            >
              {showMmiSim ? 'Hide' : 'MMI'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'BR' })}
            className="shrink-0 rounded-b-md border border-b-2 border-[#394b43] border-b-[#e0a23b] bg-[#16221d] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-[#f3d08a] shadow-inner transition hover:bg-[#1e2e27]"
          >
            [BR: {cornerConfig.BR.label}]
          </button>
        </div>

        {/* Bottom Audi MMI 3G+ OEM Status Bar */}
        <div className="flex items-center justify-between text-[9px] font-bold leading-none tracking-widest text-[#a8b5ae]">
          <span>TMC · OFFLINE NAV</span>
          <span className="text-[#e0a23b]">{liveClock}</span>
          <span>BT · PIXEL 6{obdTelemetry?.connected ? ' · ELM327' : ''}</span>
        </div>
      </footer>
    </div>
  );
};
