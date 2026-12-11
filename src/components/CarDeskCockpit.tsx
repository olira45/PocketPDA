/**
 * ============================================================================
 * CAR OS ("CAR_DESK") — MARK VI ("COLOSSAL" v6.0.0) FULL-BLEED COCKPIT
 * Target: src/components/CarDeskCockpit.tsx
 * Vehicle: 2013 Audi Q5 2.0T Premium Plus (WA1LFAFP6DA093851, B8.5 MMI 3G+)
 * Zero-dead-space 100dvh proportional shell across 1080p / 720p / 480p.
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
  Gamepad2,
  HardDrive,
  Lock,
  MapPin,
  Menu,
  Mic,
  Monitor,
  Moon,
  Pause,
  Play,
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
  setCabinNightOverride,
  setRenderTierOverride,
  useDisplayProfile,
  type CabinNightOverride,
  type RenderTierOverride,
} from '../lib/display-engine';
import { MmiFocusEngine, type MmiScopeMode } from '../lib/mmi-focus-engine';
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

interface WeatherSnapshotCache {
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
  readonly uvIndex: string;
  readonly aqi: string;
  readonly pollen: string;
  readonly fetchedAtLabel: string;
  readonly hourly: readonly { readonly hour: string; readonly tempF: number; readonly label: string }[];
  readonly sevenDay: readonly { readonly day: string; readonly highF: number; readonly lowF: number; readonly label: string; readonly precip: string }[];
}

const WEATHER_CACHE_KEY = 'pocket_pda_car_weather_morning_sync_v1';

const DEFAULT_WEATHER_CACHE: WeatherSnapshotCache = {
  locationLabel: 'Parkway Village, Memphis, TN',
  tempF: 58,
  feelsLikeF: 50,
  highF: 62,
  lowF: 35,
  condition: 'Clear Sky',
  sunsetTime: '4:48 PM',
  wind: 'N 7 MPH',
  humidity: '38%',
  visibility: '10 mi (Clear)',
  barometer: '30.12 inHg (Rising)',
  uvIndex: '2 (Low)',
  aqi: '34 (Good)',
  pollen: 'Low (Trees/Grass)',
  fetchedAtLabel: 'Morning Sync · 7:30 AM',
  hourly: [
    { hour: '3 PM', tempF: 58, label: 'Clear' },
    { hour: '4 PM', tempF: 55, label: 'Clear' },
    { hour: '5 PM', tempF: 50, label: 'Sunset' },
    { hour: '6 PM', tempF: 46, label: 'Cool' },
    { hour: '7 PM', tempF: 43, label: 'Cool' },
    { hour: '8 PM', tempF: 41, label: 'Clear' },
  ],
  sevenDay: [
    { day: 'Fri Dec 11', highF: 62, lowF: 35, label: 'Sunny', precip: '0%' },
    { day: 'Sat Dec 12', highF: 59, lowF: 34, label: 'Sunny', precip: '0%' },
    { day: 'Sun Dec 13', highF: 54, lowF: 38, label: 'Partly Cloudy', precip: '10%' },
    { day: 'Mon Dec 14', highF: 51, lowF: 32, label: 'Sunny', precip: '0%' },
    { day: 'Tue Dec 15', highF: 56, lowF: 36, label: 'Mostly Sunny', precip: '0%' },
    { day: 'Wed Dec 16', highF: 58, lowF: 40, label: 'Passing Clouds', precip: '10%' },
    { day: 'Thu Dec 17', highF: 52, lowF: 33, label: 'Clear & Crisp', precip: '0%' },
  ],
};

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

function loadMorningWeatherCache(): WeatherSnapshotCache {
  if (typeof localStorage === 'undefined') return DEFAULT_WEATHER_CACHE;
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return DEFAULT_WEATHER_CACHE;
    return { ...DEFAULT_WEATHER_CACHE, ...(JSON.parse(raw) as Partial<WeatherSnapshotCache>) };
  } catch {
    return DEFAULT_WEATHER_CACHE;
  }
}

const SOFTKEY_MAP: Readonly<Record<CarViewId, Record<MmiSoftkeyCorner, { label: string; target: string }>>> = {
  dashboard: {
    TL: { label: 'NAV / MAP', target: 'weather' },
    TR: { label: 'CALENDAR', target: 'calendar' },
    BL: { label: 'WEDNESDAY', target: 'wednesday' },
    BR: { label: 'ARCADE', target: 'arcade' },
  },
  today: {
    TL: { label: 'DASHBOARD', target: 'dashboard' },
    TR: { label: 'CALENDAR', target: 'calendar' },
    BL: { label: 'WEDNESDAY', target: 'wednesday' },
    BR: { label: 'BACK', target: '__back__' },
  },
  calendar: {
    TL: { label: 'TODAY', target: 'today' },
    TR: { label: 'ADD TASK', target: '__add_task__' },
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
    BL: { label: 'PARK TOGGLE', target: '__toggle_park__' },
    BR: { label: 'QUIT', target: '__back__' },
  },
  settings: {
    TL: { label: 'NIGHT MODE', target: '__toggle_night__' },
    TR: { label: 'PHONE PDA', target: '__exit_car__' },
    BL: { label: 'MEDIA DECK', target: 'media' },
    BR: { label: 'BACK', target: '__back__' },
  },
};

const FOCUS_RINGS: Readonly<Record<CarViewId, readonly string[]>> = {
  dashboard: [
    'tile-today',
    'tile-calendar',
    'tile-wednesday',
    'tile-weather',
    'tile-bible',
    'tile-media',
    'tile-settings',
  ],
  today: ['today-task-1', 'today-task-2', 'today-task-3', 'today-sabbath'],
  calendar: ['cal-prev-day', 'cal-next-day', 'cal-add-reminder'],
  wednesday: ['wed-ptt', 'wed-chip-devotional', 'wed-chip-audio', 'wed-chip-radar', 'wed-chip-arcade'],
  weather: ['weather-sync', 'weather-lock-hourly', 'weather-speak'],
  bible_library: ['bible-listen', 'bible-prayer', 'bible-library-shelf'],
  media: ['media-shuffle', 'media-prev', 'media-play', 'media-next', 'media-repeat'],
  arcade: ['arcade-play-toggle', 'arcade-select-game', 'arcade-park-sim'],
  settings: ['set-tier', 'set-night', 'set-ducking', 'set-exit-pda', 'set-omnitrix'],
};

const ATARI_CAR_TITLES = [
  'River Raid',
  'Enduro',
  'Pong',
  'Breakout',
  'Space Invaders',
  'Pitfall!',
] as const;

export interface CarDeskCockpitProps {
  readonly onOpenDiagnosticsVault?: () => void;
}

export const CarDeskCockpit: React.FC<CarDeskCockpitProps> = ({ onOpenDiagnosticsVault }) => {
  const display = useDisplayProfile();
  const perf = usePerfSnapshot();
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [view, setView] = useState<CarViewId>('dashboard');
  const [, setHistory] = useState<CarViewId[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>('tile-today');
  const [mmiMode, setMmiMode] = useState<MmiScopeMode>('CARD_HOPPING');
  const [showMmiSim, setShowMmiSim] = useState<boolean>(true);

  // Vehicle Speed & 3-Sample Park-Lock Hysteresis
  const [simulatedSpeedMph, setSimulatedSpeedMph] = useState<number>(0);
  const [isParked, setIsParked] = useState<boolean>(true);
  const speedSamplesRef = useRef<number[]>([0, 0, 0]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Schedule & Calendar State
  const [selectedDay, setSelectedDay] = useState<number>(11);
  const [tasks, setTasks] = useState([
    { id: 'today-task-1', time: '8:00 AM', title: 'Morning Devotion (Revelation 21:5)', done: true },
    { id: 'today-task-2', time: '10:30 AM', title: 'Study Prep: Learning Hub', done: true },
    { id: 'today-task-3', time: '4:30 PM', title: 'Load SD Card Drop & Sync', done: false },
  ]);

  // Wednesday, Bible & 85-File Offline Library State
  const [pttActive, setPttActive] = useState(false);
  const [wednesdayReply, setWednesdayReply] = useState(
    'Behold, I am making all things new. Monitoring Sabbath pacing and Parkway Village road conditions.',
  );
  const [bibleRate, setBibleRate] = useState<0.7 | 1.0 | 1.2>(1.0);
  const [voiceDucking, setVoiceDucking] = useState(true);
  const [offlineBooks, setOfflineBooks] = useState<readonly OfflineBookItem[]>(FALLBACK_OFFLINE_BOOKS);
  const [selectedBookIdx, setSelectedBookIdx] = useState<number>(0);
  const [readerOpen, setReaderOpen] = useState<boolean>(false);

  // Weather Morning Sync Cache
  const [weather] = useState<WeatherSnapshotCache>(() => loadMorningWeatherCache());
  const [hourlyIndex, setHourlyIndex] = useState(0);

  // Media / Bluetooth Player State
  const [mediaPlaying, setMediaPlaying] = useState(true);
  const [mediaSource, setMediaSource] = useState<'BLUETOOTH' | 'SD_LOCAL' | 'SCRIPTURE' | 'WEDNESDAY'>('BLUETOOTH');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);

  // 64-Bit Car Arcade State (Isolated CAR_DESK High Score)
  const [arcadeGameIdx, setArcadeGameIdx] = useState(0);
  const [arcadeJetX, setArcadeJetX] = useState(50);
  const [arcadeScore, setArcadeScore] = useState(0);
  const [arcadeHighScore, setArcadeHighScore] = useState(8122);

  const engineRef = useRef<MmiFocusEngine | null>(null);
  const viewRef = useRef<CarViewId>(view);
  viewRef.current = view;

  // Push speed sample through 3-sample Park-Lock hysteresis filter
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
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);

    // Lazy-fetch SD card 85-file library manifest without blocking t=0ms cold boot
    let cancelled = false;
    void fetch('./books/books-manifest.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: OfflineBookItem[] } | null) => {
        if (cancelled || !data?.items?.length) return;
        const sorted = [...data.items].sort((a, b) => {
          if (a.category === 'vehicle-manual' && b.category !== 'vehicle-manual') return -1;
          if (b.category === 'vehicle-manual' && a.category !== 'vehicle-manual') return 1;
          return a.title.localeCompare(b.title);
        });
        setOfflineBooks(sorted);
      })
      .catch(() => {
        // Keep VIN fallback when running purely from Cloudflare cloud shell
      });

    return () => {
      cancelled = true;
      unsub();
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, []);

  // Enforce Park-Lock when 3-sample hysteresis transitions to IN MOTION
  useEffect(() => {
    if (view === 'arcade' && !isParked) {
      setView('dashboard');
      engineRef.current?.setMode('CARD_HOPPING');
      setMmiMode('CARD_HOPPING');
      speakCarVoice('Vehicle in motion. Cabin Arcade suspended for driving safety.');
    }
  }, [isParked, view]);

  // Strict route-switch audio teardown when leaving Ask Wednesday
  useEffect(() => {
    if (view !== 'wednesday' && pttActive) {
      setPttActive(false);
      stopCarVoice();
    }
  }, [view, pttActive]);

  // Browser MediaSession integration for Audi steering-wheel / Bluetooth controls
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
      const nextRing = FOCUS_RINGS[next];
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
      setFocusedId(FOCUS_RINGS[last][0] ?? null);
      engineRef.current?.setMode(last === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING');
      setMmiMode(last === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING');
      return copy;
    });
  }, [readerOpen]);

  const jumpMenu = useCallback(() => {
    setReaderOpen(false);
    setHistory([]);
    setView('dashboard');
    setFocusedId(FOCUS_RINGS.dashboard[0] ?? null);
    engineRef.current?.setMode('CARD_HOPPING');
    setMmiMode('CARD_HOPPING');
  }, []);

  const triggerPtt = useCallback(() => {
    const next = !pttActive;
    setPttActive(next);
    if (next) {
      if (voiceDucking && mediaPlaying) setMediaPlaying(false);
      const msg = 'Listening in Parkway Village. Sunset Sabbath check is 4:48 PM.';
      setWednesdayReply(msg);
      speakCarVoice(msg);
    } else {
      stopCarVoice();
    }
  }, [pttActive, voiceDucking, mediaPlaying]);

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
      if (id.startsWith('today-task-')) {
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
        return;
      }
      if (id === 'wed-ptt') return triggerPtt();
      if (id === 'wed-chip-radar') return navigateTo('weather');
      if (id === 'wed-chip-arcade') return navigateTo('arcade');
      if (id === 'wed-chip-devotional' || id === 'bible-prayer') {
        speakCarVoice(
          'Lord God and Savior Jesus Christ, thank You for Revelation 21 verse 5. Guide my drive in peace. Amen.',
          bibleRate,
        );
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
    [navigateTo, triggerPtt, bibleRate, cycleNightOverride, onOpenDiagnosticsVault],
  );

  const handleSoftkey = useCallback(
    (corner: MmiSoftkeyCorner) => {
      const target = SOFTKEY_MAP[viewRef.current][corner].target;
      if (target === '__back__') return navigateBack();
      if (target === '__ptt__') return triggerPtt();
      if (target === '__toggle_night__') return cycleNightOverride();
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
        setArcadeGameIdx((i) => (i + 1) % ATARI_CAR_TITLES.length);
        return;
      }
      if (target === '__arcade_reset__') {
        setArcadeScore(0);
        setArcadeJetX(50);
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
    [navigateBack, navigateTo, triggerPtt, cycleNightOverride, mmiMode, bibleRate, pushSpeedSample, simulatedSpeedMph],
  );

  useEffect(() => {
    const engine = new MmiFocusEngine({
      getFocusRing: () => FOCUS_RINGS[viewRef.current],
      onFocusChange: setFocusedId,
      onActivateFocus: handleActivateFocus,
      onSoftkey: handleSoftkey,
      onBack: navigateBack,
      onMenu: jumpMenu,
      onWidgetStep: (delta) => {
        if (viewRef.current === 'calendar') {
          setSelectedDay((d) => Math.max(1, Math.min(31, d + delta)));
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
        steerDelta: (delta) => setArcadeJetX((x) => Math.max(10, Math.min(90, x + delta * 8))),
        fireAction: () => {
          setArcadeScore((s) => {
            const next = s + 150;
            setArcadeHighScore((hi) => Math.max(hi, next));
            return next;
          });
        },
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
  }, [handleActivateFocus, handleSoftkey, navigateBack, jumpMenu, weather.hourly.length, offlineBooks.length]);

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
  const cornerConfig = SOFTKEY_MAP[view];
  const vitals = AUDI_Q5_VEHICLE_PROFILE.roadsideVitals;

  const focusCls = (id: string) =>
    focusedId === id
      ? 'ring-2 ring-[#e0a23b] border-[#e0a23b] bg-[#1a2822]'
      : 'border-[#33463d] bg-[#111a16]';

  return (
    <div
      data-testid="car-desk-cockpit"
      className="colossal-root colossal-cabin-surface fixed inset-0 z-50 bg-[#0b100e] text-[#f3f1e7] select-none"
      onWheel={(e) => engineRef.current?.handleWheel(e.nativeEvent)}
    >
      {/* TOP MMI CHROME HEADER + TL / TR SOFTKEYS */}
      <header className="flex items-center justify-between gap-2 border-b border-[#27362f] bg-[#101815] px-3 py-2">
        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TL' })}
          className="shrink-0 rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#8fd0b0]"
        >
          [TL: {cornerConfig.TL.label}]
        </button>

        <div className="flex min-w-0 flex-wrap items-center justify-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#e0a23b]">
            <Car size={15} />
            2013 AUDI Q5 · COLOSSAL v6.0
          </span>
          <span className="colossal-secondary-detail text-[#a8b5ae]">
            {weather.tempF}°F {weather.locationLabel}
          </span>
          <span className="rounded bg-[#1a2822] px-2 py-0.5 text-[10px] text-[#8fd0b0]">
            {display.renderTier.toUpperCase()} · {perf.hzTier}Hz · {perf.currentFps}FPS
          </span>
          <span className="rounded bg-[#1a2822] px-2 py-0.5 text-[10px] text-[#e0a23b]">
            {simulatedSpeedMph} MPH {isParked ? '· PARKED' : '· IN MOTION'}
          </span>
          {display.cabinNightActive && (
            <span className="inline-flex items-center gap-1 rounded bg-[#2a2216] px-2 py-0.5 text-[10px] text-[#e0a23b]">
              <Moon size={11} /> NIGHT
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TR' })}
          className="shrink-0 rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#8fd0b0]"
        >
          [TR: {cornerConfig.TR.label}]
        </button>
      </header>

      {/* MAIN PROPORTIONAL FULL-BLEED VIEWPORT (ZERO VERTICAL DEAD SPACE) */}
      <main className="min-h-0 overflow-hidden p-3">
        {view === 'dashboard' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            {/* LEFT 45% (5 cols): Full-Height Tri-State Offline GPS */}
            <section className="colossal-panel flex h-full min-h-0 flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-4 md:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <MapPin className="shrink-0 text-[#8fd0b0]" size={20} />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      Tri-State Offline GPS
                    </p>
                    <h2 className="truncate text-lg font-extrabold">{weather.locationLabel}</h2>
                  </div>
                </div>
                <span className="shrink-0 rounded-xl border border-white/20 px-2.5 py-1 text-xs font-black">
                  45 MPH
                </span>
              </div>

              <div className="my-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-[#27362f] bg-[#0b100e] p-4 text-center">
                <p className="text-xs uppercase tracking-widest text-[#8fd0b0]">Active Corridor</p>
                <p className="mt-1 text-2xl font-black text-[#f3f1e7]">Lamar Ave &amp; Getwell Rd</p>
                <p className="mt-2 text-xs text-[#a8b5ae]">
                  35.0615° N, 89.9082° W · u-blox NMEA Ready
                </p>
                <p className="colossal-secondary-detail mt-2 text-[11px] text-[#8fd0b0]">
                  {isOnline ? `Sync Ping: ${perf.networkPingMs ?? '—'}ms` : 'Offline 0ms Local Mode'}
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-[#a8b5ae]">
                <span>Sunset Sabbath Check: {weather.sunsetTime}</span>
                <span className="colossal-secondary-detail">{snap.policy.maxDisclosedTools} Disclosed Tools</span>
              </div>
            </section>

            {/* RIGHT 55% (7 cols): Full-Height Flex-Stretched Modular Cockpit */}
            <section className="grid h-full min-h-0 grid-rows-[1fr_1fr_auto_auto] gap-3 md:col-span-7">
              <div className="grid min-h-0 grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('today')}
                  className={`colossal-panel flex flex-col justify-between rounded-2xl border p-4 text-left transition ${focusCls('tile-today')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">Today</p>
                  <div>
                    <p className="text-lg font-extrabold">Schedule &amp; Pacing</p>
                    <p className="mt-1 text-xs text-[#a8b5ae]">Next: Load SD Card Drop (4:30 PM)</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('calendar')}
                  className={`colossal-panel flex flex-col justify-between rounded-2xl border p-4 text-left transition ${focusCls('tile-calendar')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Calendar</p>
                  <div>
                    <p className="text-lg font-extrabold">Dec {selectedDay}, 2026</p>
                    <p className="mt-1 text-xs text-[#a8b5ae]">Rotary grid &amp; reminders</p>
                  </div>
                </button>
              </div>

              <div className="grid min-h-0 grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('wednesday')}
                  className={`colossal-panel flex flex-col justify-between rounded-2xl border p-4 text-left transition ${focusCls('tile-wednesday')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">Ask Wednesday</p>
                  <div>
                    <p className="text-lg font-extrabold">Voice Co-Pilot (PTT)</p>
                    <p className="mt-1 text-xs text-[#a8b5ae]">Push center dial to speak</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('weather')}
                  className={`colossal-panel flex flex-col justify-between rounded-2xl border p-4 text-left transition ${focusCls('tile-weather')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Weather</p>
                  <div>
                    <p className="text-lg font-extrabold">{weather.tempF}°F · {weather.condition}</p>
                    <p className="mt-1 text-xs text-[#a8b5ae]">H {weather.highF}° · L {weather.lowF}° · {weather.fetchedAtLabel}</p>
                  </div>
                </button>
              </div>

              {/* Full-Width Holy Bible & 85-File Library Tile */}
              <button
                type="button"
                onClick={() => navigateTo('bible_library')}
                className={`rounded-2xl border p-4 text-left transition ${focusCls('tile-bible')}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                    Holy Bible · Revelation 21:5 &amp; {offlineBooks.length}-File Offline Library
                  </span>
                  <span className="text-xs font-bold text-[#8fd0b0]">Audio {bibleRate}x</span>
                </div>
                <p className="mt-1 text-lg font-extrabold">“Behold, I am making all things new.”</p>
              </button>

              {/* Sticky Bottom Bluetooth Media Bar + Settings */}
              <div className="grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('media')}
                  className={`col-span-9 flex items-center justify-between rounded-2xl border px-4 py-3 text-left ${focusCls('tile-media')}`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      {mediaSource} · {mediaPlaying ? 'Playing' : 'Paused'}
                    </p>
                    <p className="truncate text-sm font-extrabold">{currentTrack.title}</p>
                  </div>
                  <span className="ml-2 shrink-0 text-xs text-[#a8b5ae]">{currentTrack.time}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className={`col-span-3 flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-bold ${focusCls('tile-settings')}`}
                >
                  <Settings size={16} />
                  <span>Settings</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {view === 'today' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            <section className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-8">
              <h2 className="text-xl font-extrabold text-[#e0a23b]">Today&apos;s Schedule &amp; Pacing</h2>
              {tasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleActivateFocus(t.id)}
                  className={`flex w-full items-center justify-between rounded-xl border p-4 text-left ${focusCls(t.id)}`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#8fd0b0]">{t.time}</p>
                    <p className="text-base font-bold">{t.title}</p>
                  </div>
                  <CheckCircle2 size={22} className={t.done ? 'text-[#8fd0b0]' : 'text-white/25'} />
                </button>
              ))}
            </section>
            <section className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">Sabbath Pacing</p>
                <p className="mt-2 text-3xl font-black">{weather.sunsetTime}</p>
                <p className="mt-1 text-xs text-[#a8b5ae]">Parkway Village Sunset · Auto Cabin Dimmer Armed</p>
              </div>
              <div className={`rounded-xl border p-4 ${focusCls('today-sabbath')}`}>
                <p className="text-xs font-bold text-[#8fd0b0]">Road Readiness</p>
                <p className="mt-1 text-sm">Offline Vault Ready · {offlineBooks.length} Files Staged</p>
              </div>
            </section>
          </div>
        )}

        {view === 'calendar' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            <section className="flex h-full min-h-0 flex-col rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-extrabold text-[#e0a23b]">December 2026</h2>
                <span className="text-xs font-bold text-[#8fd0b0]">
                  {mmiMode === 'WIDGET_CAPTURE' ? 'GRID LOCKED (Rotary moves day)' : 'Press [BL: LOCK GRID]'}
                </span>
              </div>
              <div className="mt-4 grid flex-1 grid-cols-7 gap-2 text-center">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`flex items-center justify-center rounded-xl border text-base font-bold ${
                      selectedDay === day
                        ? 'border-[#e0a23b] bg-[#2a3b33] text-[#e0a23b]'
                        : 'border-[#27362f] bg-[#0b100e] text-[#d6d3c4]'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </section>
            <section className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">Date Inspector</p>
                <h3 className="mt-1 text-2xl font-black text-[#e0a23b]">Dec {selectedDay}, 2026</h3>
                <p className="mt-3 text-sm text-[#d6d3c4]">
                  {selectedDay === 11
                    ? 'SD Card Drop prep, Sabbath sunset check (4:48 PM), and Mark VI Colossal staging.'
                    : 'No conflicts scheduled. Use Rotary Dial in Grid Lock mode to inspect dates.'}
                </p>
              </div>
              <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-xs text-[#a8b5ae]">
                Zero-Knowledge AES-256-GCM Sync Ready
              </div>
            </section>
          </div>
        )}

        {view === 'wednesday' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            <section className="flex h-full min-h-0 flex-col items-center justify-center gap-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-6 text-center md:col-span-5">
              <p className="text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">
                Ask W.E.D.N.E.S.D.A.Y. · PTT_LATCH_ONLY
              </p>
              <button
                type="button"
                onClick={triggerPtt}
                className={`colossal-fx flex h-32 w-32 items-center justify-center rounded-full border-4 transition ${
                  pttActive
                    ? 'border-[#8fd0b0] bg-[#1d3b2e] shadow-[0_0_32px_rgba(143,208,176,0.35)]'
                    : 'border-[#45695a] bg-[#0b100e]'
                }`}
              >
                <Mic size={46} className="text-[#8fd0b0]" />
              </button>
              <p className="text-xs text-[#a8b5ae]">
                {pttActive ? 'Listening... Push center dial to stop' : 'Push Center Dial or [TL: SPEAK PTT]'}
              </p>
            </section>
            <section className="flex h-full min-h-0 flex-col justify-between gap-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-6 md:col-span-7">
              <div className="flex-1 rounded-xl border border-[#27362f] bg-[#0b100e] p-5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Co-Pilot Response</p>
                <p className="mt-3 text-xl font-semibold leading-relaxed">{wednesdayReply}</p>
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
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            <section className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">{weather.locationLabel}</p>
                  <h2 className="mt-1 text-4xl font-black">{weather.tempF}°F</h2>
                  <p className="text-base font-bold text-[#8fd0b0]">{weather.condition}</p>
                </div>
                <CloudSun size={48} className="text-[#e0a23b]" />
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Wind: {weather.wind}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Humidity: {weather.humidity}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Barometer: {weather.barometer}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">AQI: {weather.aqi}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Visibility: {weather.visibility}</div>
                <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">Sunset: {weather.sunsetTime}</div>
              </div>
              <p className="text-xs text-[#a8b5ae]">Snapshot: {weather.fetchedAtLabel}</p>
            </section>
            <section className="flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-7">
              <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
                {weather.hourly.map((h, idx) => (
                  <div
                    key={h.hour}
                    className={`rounded-xl border p-2.5 text-center ${
                      hourlyIndex === idx ? 'border-[#e0a23b] bg-[#1d2d26]' : 'border-[#27362f] bg-[#0b100e]'
                    }`}
                  >
                    <p className="font-bold">{h.hour}</p>
                    <p className="text-lg font-black text-[#e0a23b]">{h.tempF}°</p>
                    <p className="text-[10px] text-[#a8b5ae]">{h.label}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-1.5">
                {weather.sevenDay.map((d) => (
                  <div
                    key={d.day}
                    className="flex items-center justify-between rounded-xl border border-[#27362f] bg-[#0b100e] px-3.5 py-2 text-xs"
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
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            {/* LEFT: Holy Bible Audio Reader + Prayer */}
            <section className="flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#e0a23b]">Holy Bible Car Audio Reader</h2>
                <span className="text-xs font-bold text-[#8fd0b0]">Speed: {bibleRate}x</span>
              </div>
              <blockquote className="flex-1 rounded-xl border border-[#27362f] bg-[#0b100e] p-4 text-xl font-bold leading-snug">
                “And he who was seated on the throne said, ‘Behold, I am making all things new.’”
                <span className="mt-2 block text-sm font-semibold text-[#8fd0b0]">— Revelation 21:5</span>
              </blockquote>
              <div className="rounded-xl border border-[#e0a23b]/40 bg-[#171f1b] p-3.5 text-sm">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                  Prayer of the Day (Direct to God)
                </p>
                <p className="mt-1">
                  Lord God and Savior Jesus Christ, thank You for Revelation 21:5. Write this truth upon my heart today. Amen.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleActivateFocus('bible-listen')}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${focusCls('bible-listen')}`}
                >
                  <BookOpen size={16} />
                  <span>Listen ({bibleRate}x)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleActivateFocus('bible-prayer')}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${focusCls('bible-prayer')}`}
                >
                  <span>Speak Prayer</span>
                </button>
              </div>
            </section>

            {/* RIGHT: Audi Q5 Roadside Vital Strip + 85-File Offline Library & In-App Reader */}
            <section className="flex h-full min-h-0 flex-col gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-6">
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
                  {offlineBooks.slice(0, 25).map((book, idx) => (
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
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            <section className="flex h-full min-h-0 flex-col items-center justify-center rounded-2xl border border-[#33463d] bg-[#111a16] p-6 text-center md:col-span-5">
              <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-[#45695a] bg-[#0b100e]">
                <Disc3 size={64} className={mediaPlaying ? 'animate-spin text-[#e0a23b]' : 'text-[#8fd0b0]'} />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#8fd0b0]">
                {mediaSource} · {mediaPlaying ? 'ACTIVE' : 'PAUSED'}
              </p>
              <h2 className="mt-1 text-xl font-black">{currentTrack.title}</h2>
              <p className="text-sm text-[#a8b5ae]">{currentTrack.artist} · {currentTrack.time}</p>
            </section>
            <section className="flex h-full min-h-0 flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-6 md:col-span-7">
              <h3 className="text-lg font-extrabold text-[#e0a23b]">Bluetooth Audio &amp; SD Media Controls</h3>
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['BLUETOOTH', 'SD_LOCAL', 'SCRIPTURE', 'WEDNESDAY'] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setMediaSource(src)}
                    className={`rounded-xl border py-3 text-xs font-bold ${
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
          <div className="flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">
                  64-Bit Atari Car Arcade · High Score Isolated: CAR_DESK ({arcadeHighScore})
                </p>
                <h2 className="text-2xl font-black">{ATARI_CAR_TITLES[arcadeGameIdx]}</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-xl border border-[#8fd0b0]/40 px-3 py-1.5 text-xs font-bold text-[#8fd0b0]">
                <Lock size={14} /> Park-Lock (3-Sample Hysteresis): {isParked ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border border-[#27362f] bg-[#070b09]">
              <div className="absolute top-3 left-4 text-xs font-bold text-[#8fd0b0]">
                SCORE: {arcadeScore} · {display.renderTier.toUpperCase()} · {perf.hzTier}Hz LOCKED
              </div>
              <div
                style={{ left: `${arcadeJetX}%` }}
                className="absolute bottom-8 -translate-x-1/2 rounded-lg border border-[#e0a23b] bg-[#2f5496] px-4 py-2 text-xs font-black"
              >
                <Gamepad2 size={22} />
              </div>
            </div>
            <p className="text-center text-xs text-[#a8b5ae]">
              Steer with MMI Rotary Dial (Left/Right) · Center Push = FIRE · Zero Screen Touch
            </p>
          </div>
        )}

        {view === 'settings' && (
          <div className="grid h-full min-h-0 grid-cols-1 gap-3 md:grid-cols-12">
            {/* LEFT: Colossal Display & Performance Diagnostics */}
            <section className="flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-6">
              <div>
                <div className="flex items-center gap-2 text-[#e0a23b]">
                  <Monitor size={18} />
                  <h2 className="text-lg font-extrabold">Colossal Display &amp; Frame Pacing</h2>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="text-[#8fd0b0]">Detected Panel</p>
                    <p className="mt-0.5 font-bold">{display.formFactor} · {display.width}×{display.height} (@{display.dpr}x)</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="text-[#8fd0b0]">Refresh &amp; FPS</p>
                    <p className="mt-0.5 font-bold">{perf.hzTier}Hz · {perf.currentFps} FPS ({perf.fxQuality.toUpperCase()} FX)</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="text-[#8fd0b0]">Latency / Ping</p>
                    <p className="mt-0.5 font-bold">Local 0ms · Cloud {perf.networkPingMs ? `${perf.networkPingMs}ms` : 'Offline'}</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="text-[#8fd0b0]">Cabin Night Dimmer</p>
                    <p className="mt-0.5 font-bold">{display.cabinNightActive ? 'ACTIVE' : 'DAY'} ({display.cabinNightOverride.toUpperCase()})</p>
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
                      className={`rounded-xl border py-2 text-xs font-bold uppercase ${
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
                    className={`rounded-xl border px-3 py-2 text-xs font-bold ${focusCls('set-night')}`}
                  >
                    Night Dimmer: {display.cabinNightOverride.toUpperCase()}
                  </button>
                  <button
                    type="button"
                    onClick={() => void measureNetworkPing()}
                    className="rounded-xl border border-[#27362f] bg-[#0b100e] px-3 py-2 text-xs font-bold"
                  >
                    Test Cloud Ping
                  </button>
                </div>
              </div>
            </section>

            {/* RIGHT: Vehicle Link, Sync & Four-Faces Modality Switcher */}
            <section className="flex h-full min-h-0 flex-col justify-between gap-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 md:col-span-6">
              <div>
                <h2 className="text-lg font-extrabold text-[#e0a23b]">
                  Vehicle Link &amp; Four-Faces OS Switcher
                </h2>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="font-bold text-[#8fd0b0]">Cross-Device AES-256-GCM Sync</p>
                    <p className="mt-1">Linked to Pixel Phone &amp; Pixelbook · VIN {AUDI_Q5_VEHICLE_PROFILE.vin}</p>
                  </div>
                  <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3">
                    <p className="font-bold text-[#e0a23b]">Audio Safety &amp; OBD-II Hook</p>
                    <p className="mt-1">
                      Bluetooth HFP/A2DP · Voice Ducking: {voiceDucking ? 'ON' : 'OFF'} · OBD-II PID 0x0D Ready
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#a8b5ae]">Switch OS Face</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT', 'CAR_DESK'] as OSModality[]).map((mod) => (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => void switchTinpetModality(mod)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold ${
                        snap.modality === mod ? 'border-[#e0a23b] bg-[#22322b] text-[#e0a23b]' : 'border-[#27362f] bg-[#0b100e]'
                      }`}
                    >
                      {mod}
                    </button>
                  ))}
                </div>
                {onOpenDiagnosticsVault && (
                  <button
                    type="button"
                    onClick={onOpenDiagnosticsVault}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a] bg-[#16221d] px-3 py-2 text-xs font-bold text-[#8fd0b0]"
                  >
                    <Sliders size={14} />
                    <span>Omnitrix Diagnostics Vault</span>
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* PERSISTENT B8.5 MMI DECK + BL / BR SOFTKEYS + BACK & MENU */}
      <footer className="border-t border-[#27362f] bg-[#101815] px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'BL' })}
            className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold text-[#8fd0b0]"
          >
            [BL: {cornerConfig.BL.label}]
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => engineRef.current?.dispatchIntent({ type: 'BACK' })}
              className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-[#19231e] px-3 py-1.5 text-xs font-bold"
            >
              <ArrowLeft size={14} />
              <span>BACK</span>
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.dispatchIntent({ type: 'MENU' })}
              className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-[#19231e] px-3 py-1.5 text-xs font-bold"
            >
              <Menu size={14} />
              <span>MENU</span>
            </button>
            {showMmiSim && (
              <>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'ROTARY_STEP', delta: -1 })}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e0a23b]/60 bg-[#1c231e] px-2.5 py-1.5 text-xs font-bold text-[#e0a23b]"
                >
                  <RotateCcw size={14} />
                  <span>CCW</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'CENTER_PUSH' })}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e0a23b] bg-[#2a3426] px-3 py-1.5 text-xs font-black text-[#f3f1e7]"
                >
                  <Disc3 size={14} />
                  <span>PUSH</span>
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.dispatchIntent({ type: 'ROTARY_STEP', delta: 1 })}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#e0a23b]/60 bg-[#1c231e] px-2.5 py-1.5 text-xs font-bold text-[#e0a23b]"
                >
                  <RotateCw size={14} />
                  <span>CW</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShowMmiSim((s) => !s)}
              className="rounded-lg border border-white/15 px-2 py-1.5 text-[10px] text-[#a8b5ae]"
            >
              {showMmiSim ? 'Hide MMI' : 'Show MMI'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'BR' })}
            className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold text-[#8fd0b0]"
          >
            [BR: {cornerConfig.BR.label}]
          </button>
        </div>
      </footer>
    </div>
  );
};
