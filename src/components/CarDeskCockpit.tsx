/**
 * ============================================================================
 * CAR OS ("CAR_DESK") 9-VIEW AUTOMOTIVE MMI COCKPIT
 * Release: MarkV(CarOS.Audi) V5.5.0
 * Target: src/components/CarDeskCockpit.tsx
 * Vehicle: 2013 Audi Q5 2.0T Premium Plus (WA1LFAFP6DA093851, B8.5 MMI 3G+)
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
  Gamepad2,
  HardDrive,
  Lock,
  MapPin,
  Menu,
  Mic,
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
} from 'lucide-react';
import { AUDI_Q5_VEHICLE_PROFILE, type MmiSoftkeyCorner } from '../lib/audi-q5-profile';
import { MmiFocusEngine, type MmiScopeMode } from '../lib/mmi-focus-engine';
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
      voiceService.speakUtterance({ text, rate, preferMale: true } as Parameters<typeof voiceService.speakUtterance>[0]);
      return;
    }
  } catch {
    // Fallback to browser SpeechSynthesis
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  }
}

function stopCarVoice(): void {
  const svc = voiceService as unknown as { stopAllSpeech?: () => void; stopSpeech?: () => void };
  if (typeof svc.stopAllSpeech === 'function') {
    svc.stopAllSpeech();
  } else if (typeof svc.stopSpeech === 'function') {
    svc.stopSpeech();
  }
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
  visibility: '10 miles (Unrestricted)',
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
    TR: { label: 'SPEED 1.0X', target: '__bible_speed__' },
    BL: { label: 'PRAYER', target: '__bible_prayer__' },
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
    TL: { label: 'SYNC VAULT', target: '__sync_vault__' },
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
  settings: ['set-sync', 'set-ducking', 'set-exit-pda', 'set-omnitrix'],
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
  const [snap, setSnap] = useState<TinpetRuntimeSnapshot>(() => getTinpetRuntimeSnapshot());
  const [view, setView] = useState<CarViewId>('dashboard');
  const [, setHistory] = useState<CarViewId[]>([]);
  const [focusedId, setFocusedId] = useState<string | null>('tile-today');
  const [mmiMode, setMmiMode] = useState<MmiScopeMode>('CARD_HOPPING');
  const [showMmiSim, setShowMmiSim] = useState<boolean>(true);

  const [simulatedSpeedMph, setSimulatedSpeedMph] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const [selectedDay, setSelectedDay] = useState<number>(11);
  const [tasks, setTasks] = useState([
    { id: 'today-task-1', time: '8:00 AM', title: 'Morning Devotion (Revelation 21:5)', done: true },
    { id: 'today-task-2', time: '10:30 AM', title: 'Study Prep: Learning Hub', done: true },
    { id: 'today-task-3', time: '4:30 PM', title: 'Load SD Card Drop & Sync', done: false },
  ]);

  const [pttActive, setPttActive] = useState(false);
  const [wednesdayReply, setWednesdayReply] = useState(
    'Behold, I am making all things new. Monitoring Sabbath pacing and Parkway Village road conditions.',
  );
  const [bibleRate, setBibleRate] = useState<0.7 | 1.0 | 1.2>(1.0);
  const [voiceDucking, setVoiceDucking] = useState(true);

  const [weather] = useState<WeatherSnapshotCache>(() => loadMorningWeatherCache());
  const [hourlyIndex, setHourlyIndex] = useState(0);

  const [mediaPlaying, setMediaPlaying] = useState(true);
  const [mediaSource, setMediaSource] = useState<'BLUETOOTH' | 'SD_LOCAL' | 'SCRIPTURE' | 'WEDNESDAY'>('BLUETOOTH');
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);
  const [trackIndex, setTrackIndex] = useState(0);

  const [arcadeGameIdx, setArcadeGameIdx] = useState(0);
  const [arcadeJetX, setArcadeJetX] = useState(50);
  const [arcadeScore, setArcadeScore] = useState(0);
  const [arcadeHighScore, setArcadeHighScore] = useState(8122);

  const engineRef = useRef<MmiFocusEngine | null>(null);
  const viewRef = useRef<CarViewId>(view);
  viewRef.current = view;

  const isParked = simulatedSpeedMph < AUDI_Q5_VEHICLE_PROFILE.safety.parkLockUnlockMaxMph;

  useEffect(() => {
    void ensureTinpetBooted().then(() => setSnap(getTinpetRuntimeSnapshot()));
    const unsub = subscribeTinpetRuntime(setSnap);
    const onNet = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    return () => {
      unsub();
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, []);

  useEffect(() => {
    if (view === 'arcade' && simulatedSpeedMph > AUDI_Q5_VEHICLE_PROFILE.safety.parkLockSuspendMph) {
      setView('dashboard');
      engineRef.current?.setMode('CARD_HOPPING');
      setMmiMode('CARD_HOPPING');
      speakCarVoice('Vehicle in motion. Cabin Arcade suspended for driving safety.');
    }
  }, [simulatedSpeedMph, view]);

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
      // Ignore unsupported MediaSession handlers
    }
  }, [mediaPlaying]);

  const navigateTo = useCallback(
    (next: CarViewId) => {
      if (next === 'arcade' && simulatedSpeedMph >= AUDI_Q5_VEHICLE_PROFILE.safety.parkLockUnlockMaxMph) {
        speakCarVoice('Park Lock active. Come to a full stop before opening Car Arcade.');
        return;
      }
      setHistory((prev) => [...prev, viewRef.current]);
      setView(next);
      const nextRing = FOCUS_RINGS[next];
      setFocusedId(nextRing[0] ?? null);
      const nextMode: MmiScopeMode = next === 'arcade' ? 'ARCADE_RAW' : 'CARD_HOPPING';
      engineRef.current?.setMode(nextMode);
      setMmiMode(nextMode);
    },
    [simulatedSpeedMph],
  );

  const navigateBack = useCallback(() => {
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
  }, []);

  const jumpMenu = useCallback(() => {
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
      if (voiceDucking && mediaPlaying) {
        setMediaPlaying(false);
      }
      const msg = 'Listening in Parkway Village. Sunset Sabbath check is 4:48 PM.';
      setWednesdayReply(msg);
      speakCarVoice(msg);
    } else {
      stopCarVoice();
    }
  }, [pttActive, voiceDucking, mediaPlaying]);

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
      if (id === 'wed-chip-audio' || id === 'bible-listen') {
        speakCarVoice('Revelation chapter 21 verse 5. Behold, I am making all things new.', bibleRate);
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
      if (id === 'set-ducking') return setVoiceDucking((d) => !d);
      if (id === 'set-exit-pda') return void switchTinpetModality('POCKET_PDA');
      if (id === 'set-omnitrix') return onOpenDiagnosticsVault?.();
    },
    [navigateTo, triggerPtt, bibleRate, onOpenDiagnosticsVault],
  );

  const handleSoftkey = useCallback(
    (corner: MmiSoftkeyCorner) => {
      const target = SOFTKEY_MAP[viewRef.current][corner].target;
      if (target === '__back__') return navigateBack();
      if (target === '__ptt__') return triggerPtt();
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
        setSimulatedSpeedMph((s) => (s === 0 ? 45 : 0));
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
    [navigateBack, navigateTo, triggerPtt, mmiMode, bibleRate],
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
        }
      },
      onWidgetActivate: () => {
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
  }, [handleActivateFocus, handleSoftkey, navigateBack, jumpMenu, weather.hourly.length]);

  const tracks = useMemo(
    () => [
      { title: 'All Things New (Acoustic Reflection)', artist: 'Praise & Scripture Collective', time: '1:42 / 4:15' },
      { title: 'Revelation 21:5 — Audio Devotional', artist: 'Pocket PDA Voice', time: '0:45 / 2:18' },
      { title: 'Psalm 23 — Evening Reflection', artist: 'Offline Scripture Audio', time: '1:10 / 3:05' },
    ],
    [],
  );
  const currentTrack = tracks[trackIndex] ?? tracks[0];
  const cornerConfig = SOFTKEY_MAP[view];

  const focusCls = (id: string) =>
    focusedId === id
      ? 'ring-2 ring-[#e0a23b] border-[#e0a23b] bg-[#1a2822]'
      : 'border-[#33463d] bg-[#111a16]';

  return (
    <div
      data-testid="car-desk-cockpit"
      className="fixed inset-0 z-50 flex flex-col bg-[#0b100e] text-[#f3f1e7] select-none"
      onWheel={(e) => engineRef.current?.handleWheel(e.nativeEvent)}
    >
      {/* TOP MMI CHROME HEADER + TL / TR SOFTKEYS */}
      <header className="flex items-center justify-between gap-2 border-b border-[#27362f] bg-[#101815] px-3 py-2">
        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TL' })}
          className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#8fd0b0]"
        >
          [TL: {cornerConfig.TL.label}]
        </button>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-[#e0a23b]">
            <Car size={15} />
            2013 AUDI Q5 · {AUDI_Q5_VEHICLE_PROFILE.releaseTag}
          </span>
          <span className="text-[#a8b5ae]">{weather.tempF}°F {weather.locationLabel}</span>
          <span className="rounded bg-[#1a2822] px-2 py-0.5 text-[10px] text-[#8fd0b0]">
            {isOnline ? 'Live Synced' : `Offline · ${weather.fetchedAtLabel}`}
          </span>
          <span className="rounded bg-[#1a2822] px-2 py-0.5 text-[10px] text-[#e0a23b]">
            {simulatedSpeedMph} MPH {isParked ? '· PARKED' : '· IN MOTION'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => engineRef.current?.dispatchIntent({ type: 'SOFTKEY', corner: 'TR' })}
          className="rounded-lg border border-[#45695a] bg-[#16221d] px-3 py-1.5 text-xs font-extrabold tracking-wider text-[#8fd0b0]"
        >
          [TR: {cornerConfig.TR.label}]
        </button>
      </header>

      {/* MAIN COCKPIT VIEWPORT */}
      <main className="flex-1 overflow-y-auto p-3">
        {view === 'dashboard' && (
          <div className="grid h-full grid-cols-1 gap-3 lg:grid-cols-12">
            {/* LEFT 45% (5 cols): GPS / Offline Tri-State Map */}
            <section className="flex flex-col justify-between rounded-2xl border border-[#33463d] bg-[#111a16] p-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="text-[#8fd0b0]" size={20} />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      Tri-State Offline GPS
                    </p>
                    <h2 className="text-lg font-extrabold">{weather.locationLabel}</h2>
                  </div>
                </div>
                <span className="rounded-xl border border-white/20 px-2.5 py-1 text-sm font-black">
                  45 MPH Limit
                </span>
              </div>

              <div className="my-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-[#27362f] bg-[#0b100e] p-6 text-center">
                <p className="text-xs uppercase tracking-widest text-[#8fd0b0]">Active Corridor</p>
                <p className="mt-1 text-2xl font-black text-[#f3f1e7]">Lamar Ave &amp; Getwell Rd</p>
                <p className="mt-2 text-sm text-[#a8b5ae]">
                  35.0615° N, 89.9082° W · u-blox NMEA Ready
                </p>
              </div>

              <div className="flex items-center justify-between text-xs text-[#a8b5ae]">
                <span>Sunset Sabbath Check: {weather.sunsetTime}</span>
                <span>{snap.policy.maxDisclosedTools} Disclosed Tools</span>
              </div>
            </section>

            {/* RIGHT 55% (7 cols): 5 Modular Cards + Bottom Music Bar */}
            <section className="flex flex-col gap-3 lg:col-span-7">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('today')}
                  className={`rounded-2xl border p-3 text-left transition ${focusCls('tile-today')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">Today</p>
                  <p className="mt-1 text-base font-extrabold">Schedule &amp; Pacing</p>
                  <p className="mt-1 text-xs text-[#a8b5ae]">Next: Load SD Card Drop (4:30 PM)</p>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('calendar')}
                  className={`rounded-2xl border p-3 text-left transition ${focusCls('tile-calendar')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Calendar</p>
                  <p className="mt-1 text-base font-extrabold">Dec {selectedDay}, 2026</p>
                  <p className="mt-1 text-xs text-[#a8b5ae]">Rotary grid &amp; reminders</p>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('wednesday')}
                  className={`rounded-2xl border p-3 text-left transition ${focusCls('tile-wednesday')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">Ask Wednesday</p>
                  <p className="mt-1 text-base font-extrabold">Voice Co-Pilot (PTT)</p>
                  <p className="mt-1 text-xs text-[#a8b5ae]">Push center dial to speak</p>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('weather')}
                  className={`rounded-2xl border p-3 text-left transition ${focusCls('tile-weather')}`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">Weather</p>
                  <p className="mt-1 text-base font-extrabold">{weather.tempF}°F · {weather.condition}</p>
                  <p className="mt-1 text-xs text-[#a8b5ae]">H {weather.highF}° · L {weather.lowF}°</p>
                </button>
              </div>

              {/* Full-Width Bible Tile */}
              <button
                type="button"
                onClick={() => navigateTo('bible_library')}
                className={`rounded-2xl border p-3.5 text-left transition ${focusCls('tile-bible')}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#e0a23b]">
                    Holy Bible · Revelation 21:5 &amp; 85-File Library
                  </span>
                  <span className="text-xs font-bold text-[#8fd0b0]">Audio {bibleRate}x</span>
                </div>
                <p className="mt-1 text-lg font-extrabold">“Behold, I am making all things new.”</p>
              </button>

              {/* Persistent Bottom Bluetooth Media Bar + Settings Shortcut */}
              <div className="grid grid-cols-12 gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('media')}
                  className={`col-span-9 flex items-center justify-between rounded-2xl border px-4 py-2.5 text-left ${focusCls('tile-media')}`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#8fd0b0]">
                      {mediaSource} · {mediaPlaying ? 'Playing' : 'Paused'}
                    </p>
                    <p className="truncate text-sm font-extrabold">{currentTrack.title}</p>
                  </div>
                  <span className="ml-2 text-xs text-[#a8b5ae]">{currentTrack.time}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('settings')}
                  className={`col-span-3 flex items-center justify-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold ${focusCls('tile-settings')}`}
                >
                  <Settings size={16} />
                  <span>Settings</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {view === 'today' && (
          <div className="mx-auto max-w-4xl space-y-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <h2 className="text-xl font-extrabold text-[#e0a23b]">Today&apos;s Schedule &amp; Sabbath Pacing</h2>
            {tasks.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleActivateFocus(t.id)}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left ${focusCls(t.id)}`}
              >
                <div>
                  <p className="text-xs font-bold text-[#8fd0b0]">{t.time}</p>
                  <p className="text-base font-bold">{t.title}</p>
                </div>
                <CheckCircle2 size={20} className={t.done ? 'text-[#8fd0b0]' : 'text-white/25'} />
              </button>
            ))}
            <div className={`rounded-xl border p-3.5 ${focusCls('today-sabbath')}`}>
              <p className="text-sm font-bold">Sabbath Hour Pacing Check · Sunset {weather.sunsetTime}</p>
            </div>
          </div>
        )}

        {view === 'calendar' && (
          <div className="mx-auto max-w-4xl rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#e0a23b]">December 2026 · Selected Day {selectedDay}</h2>
              <span className="text-xs font-bold text-[#8fd0b0]">
                Mode: {mmiMode === 'WIDGET_CAPTURE' ? 'GRID LOCKED (Rotary moves day)' : 'CARD HOPPING'}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-7 gap-2 text-center">
              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`rounded-lg border py-2 text-sm font-bold ${
                    selectedDay === day
                      ? 'border-[#e0a23b] bg-[#2a3b33] text-[#e0a23b]'
                      : 'border-[#27362f] bg-[#0b100e] text-[#d6d3c4]'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>
        )}

        {view === 'wednesday' && (
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-5 text-center">
            <h2 className="text-xl font-extrabold text-[#8fd0b0]">Ask W.E.D.N.E.S.D.A.Y. (PTT_LATCH_ONLY)</h2>
            <button
              type="button"
              onClick={triggerPtt}
              className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 ${
                pttActive ? 'border-[#8fd0b0] bg-[#1d3b2e]' : 'border-[#45695a] bg-[#0b100e]'
              }`}
            >
              <Mic size={36} className="text-[#8fd0b0]" />
            </button>
            <p className="rounded-xl border border-[#27362f] bg-[#0b100e] p-4 text-base font-medium">
              {wednesdayReply}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {(['wed-chip-devotional', 'wed-chip-audio', 'wed-chip-radar', 'wed-chip-arcade'] as const).map(
                (chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleActivateFocus(chip)}
                    className={`rounded-xl border px-4 py-2 text-xs font-bold ${focusCls(chip)}`}
                  >
                    {chip.replace('wed-chip-', '').toUpperCase()}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        {view === 'weather' && (
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">{weather.locationLabel}</p>
                <h2 className="text-3xl font-black">{weather.tempF}°F · {weather.condition}</h2>
                <p className="text-xs text-[#a8b5ae]">
                  Feels {weather.feelsLikeF}°F · Sunset {weather.sunsetTime} · {weather.fetchedAtLabel}
                </p>
              </div>
              <CloudSun size={44} className="text-[#e0a23b]" />
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
              {weather.hourly.map((h, idx) => (
                <div
                  key={h.hour}
                  className={`rounded-xl border p-2 text-center ${
                    hourlyIndex === idx ? 'border-[#e0a23b] bg-[#1d2d26]' : 'border-[#27362f] bg-[#0b100e]'
                  }`}
                >
                  <p className="font-bold">{h.hour}</p>
                  <p className="text-base font-black text-[#e0a23b]">{h.tempF}°</p>
                  <p className="text-[10px] text-[#a8b5ae]">{h.label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              {weather.sevenDay.map((d) => (
                <div
                  key={d.day}
                  className="flex items-center justify-between rounded-lg border border-[#27362f] bg-[#0b100e] px-3 py-1.5 text-xs"
                >
                  <span className="font-bold">{d.day}</span>
                  <span>{d.highF}° / {d.lowF}° · {d.label}</span>
                  <span className="text-[#8fd0b0]">{d.precip}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {view === 'bible_library' && (
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#e0a23b]">Holy Bible &amp; 85-File Offline Library</h2>
              <span className="text-xs font-bold text-[#8fd0b0]">Speed: {bibleRate}x</span>
            </div>
            <blockquote className="rounded-xl border border-[#27362f] bg-[#0b100e] p-4 text-xl font-bold leading-snug">
              “And he who was seated on the throne said, ‘Behold, I am making all things new.’” — Revelation 21:5
            </blockquote>
            <div className="rounded-xl border border-[#e0a23b]/40 bg-[#171f1b] p-3 text-sm">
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
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold ${focusCls('bible-listen')}`}
              >
                <BookOpen size={16} />
                <span>Listen ({bibleRate}x)</span>
              </button>
              <span className="inline-flex items-center gap-2 rounded-xl border border-[#27362f] bg-[#0b100e] px-4 py-2 text-xs text-[#a8b5ae]">
                <HardDrive size={14} />
                SD Vault: 85 Files (Books + 2013 Audi Q5 VIN Manual) Indexed
              </span>
            </div>
          </div>
        )}

        {view === 'media' && (
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <h2 className="text-xl font-extrabold text-[#e0a23b]">Bluetooth Audio &amp; SD Media Deck</h2>
            <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-4">
              <p className="text-xs font-bold text-[#8fd0b0]">{mediaSource} · {mediaPlaying ? 'ACTIVE' : 'PAUSED'}</p>
              <p className="mt-1 text-xl font-black">{currentTrack.title}</p>
              <p className="text-sm text-[#a8b5ae]">{currentTrack.artist} · {currentTrack.time}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button type="button" onClick={() => setShuffleOn((s) => !s)} className={`rounded-xl border p-3 ${shuffleOn ? 'border-[#e0a23b]' : 'border-[#33463d]'}`}>
                <Shuffle size={18} />
              </button>
              <button type="button" onClick={() => setTrackIndex((i) => (i + 2) % 3)} className="rounded-xl border border-[#33463d] p-3">
                <SkipBack size={18} />
              </button>
              <button type="button" onClick={() => setMediaPlaying((p) => !p)} className="rounded-xl border border-[#8fd0b0] bg-[#1c352b] px-6 py-3">
                {mediaPlaying ? <Pause size={20} /> : <Play size={20} />}
              </button>
              <button type="button" onClick={() => setTrackIndex((i) => (i + 1) % 3)} className="rounded-xl border border-[#33463d] p-3">
                <SkipForward size={18} />
              </button>
              <button type="button" onClick={() => setRepeatOn((r) => !r)} className={`rounded-xl border p-3 ${repeatOn ? 'border-[#e0a23b]' : 'border-[#33463d]'}`}>
                <Repeat size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['BLUETOOTH', 'SD_LOCAL', 'SCRIPTURE', 'WEDNESDAY'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setMediaSource(src)}
                  className={`rounded-xl border py-2 text-xs font-bold ${
                    mediaSource === src ? 'border-[#e0a23b] bg-[#22322b]' : 'border-[#27362f] bg-[#0b100e]'
                  }`}
                >
                  {src.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        )}

        {view === 'arcade' && (
          <div className="mx-auto max-w-4xl space-y-4 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[#e0a23b]">
                  64-Bit Atari Car Arcade · High Score Isolated: CAR_DESK ({arcadeHighScore})
                </p>
                <h2 className="text-2xl font-black">{ATARI_CAR_TITLES[arcadeGameIdx]}</h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-xl border border-[#8fd0b0]/40 px-3 py-1 text-xs font-bold text-[#8fd0b0]">
                <Lock size={14} /> Park-Lock: {isParked ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            <div className="relative h-44 overflow-hidden rounded-xl border border-[#27362f] bg-[#070b09]">
              <div className="absolute top-3 left-4 text-xs font-bold text-[#8fd0b0]">SCORE: {arcadeScore}</div>
              <div
                style={{ left: `${arcadeJetX}%` }}
                className="absolute bottom-6 -translate-x-1/2 rounded-lg border border-[#e0a23b] bg-[#2f5496] px-3 py-1.5 text-xs font-black"
              >
                <Gamepad2 size={18} />
              </div>
            </div>
            <p className="text-center text-xs text-[#a8b5ae]">
              Steer with MMI Rotary Dial (Left/Right) · Center Push = FIRE · Zero Screen Touch
            </p>
          </div>
        )}

        {view === 'settings' && (
          <div className="mx-auto max-w-4xl space-y-3 rounded-2xl border border-[#33463d] bg-[#111a16] p-5">
            <h2 className="text-xl font-extrabold text-[#e0a23b]">
              Car OS Settings · {AUDI_Q5_VEHICLE_PROFILE.releaseTag}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-xs">
                <p className="font-bold text-[#8fd0b0]">Cross-Device AES-256-GCM Sync</p>
                <p className="mt-1">Linked to Pixel Phone &amp; Pixelbook · VIN {AUDI_Q5_VEHICLE_PROFILE.vin}</p>
              </div>
              <div className="rounded-xl border border-[#27362f] bg-[#0b100e] p-3 text-xs">
                <p className="font-bold text-[#e0a23b]">Phone Service &amp; Audio Ducking</p>
                <p className="mt-1">Bluetooth HFP/A2DP Active · Voice Ducking: {voiceDucking ? 'ON' : 'OFF'}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT', 'CAR_DESK'] as OSModality[]).map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => void switchTinpetModality(mod)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                    snap.modality === mod ? 'border-[#e0a23b] bg-[#22322b]' : 'border-[#27362f] bg-[#0b100e]'
                  }`}
                >
                  {mod}
                </button>
              ))}
              {onOpenDiagnosticsVault && (
                <button
                  type="button"
                  onClick={onOpenDiagnosticsVault}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#45695a] bg-[#16221d] px-3 py-2 text-xs font-bold text-[#8fd0b0]"
                >
                  <Sliders size={14} />
                  <span>Omnitrix Vault</span>
                </button>
              )}
            </div>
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
