import React, {useMemo, useState} from 'react';
import {
  AudioLines,
  Calendar,
  CloudSun,
  Compass,
  Crosshair,
  FileText,
  Folder,
  MapPin,
  Mic,
  MicOff,
  Navigation,
  Users,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {NavModule, PDADataSnapshot} from '../types/pda';
import type {GpsTrackerState} from '../hooks/useGpsTracker';
import type {StewardVoiceController} from '../hooks/useStewardVoice';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  degreesToCardinal,
  formatDistance,
  formatSpeed,
  loadOfflineRoutes,
  loadSavedWaypoints,
  type SavedWaypoint,
  saveWaypointsList,
} from '../lib/gpsEngine';
import {buildSpokenWeatherBriefing, type WeatherSnapshot} from '../lib/weatherEngine';
import {formatDateISO} from '../lib/seedData';
import {speakText} from '../lib/voiceEngine';
import {playSuccessSound, playTapSound} from '../lib/haptics';
import {OfflineVectorGpsCanvas} from '../modules/MapsModule';
import {renderWeatherConditionIcon} from '../modules/WeatherModule';

interface CarDashboardHomeProps {
  data: PDADataSnapshot;
  gps: GpsTrackerState;
  weather: WeatherSnapshot | null;
  voice: StewardVoiceController;
  isDarkResolved: boolean;
  onNavigate: (mod: NavModule) => void;
  onStartVoiceMemo: () => void;
  onReadScreen: () => void;
}

export const CarDashboardHome: React.FC<CarDashboardHomeProps> = ({
  data,
  gps,
  weather,
  voice,
  isDarkResolved,
  onNavigate,
  onStartVoiceMemo,
  onReadScreen,
}) => {
  const isOnline = useOnlineStatus();
  const [waypoints, setWaypoints] = useState<SavedWaypoint[]>(() => loadSavedWaypoints());
  const [parkSavedNotice, setParkSavedNotice] = useState<string | null>(null);
  const soundEnabled = data.preferences.soundEnabled ?? true;

  const savedRoutes = useMemo(() => loadOfflineRoutes(), []);
  const activeOfflineRoute = savedRoutes[0] ?? null;

  const speedInfo = formatSpeed(gps.fix?.speedMps ?? null, gps.units);
  const headingCardinal = degreesToCardinal(gps.fix?.headingDeg ?? null);

  const todayISO = formatDateISO(new Date());
  const nextEvent = useMemo(() => {
    return (
      data.events
        .filter((e) => e.date >= todayISO)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))[0] ??
      null
    );
  }, [data.events, todayISO]);

  const openTaskCount = useMemo(
    () => data.tasks.filter((t) => !t.completed).length,
    [data.tasks],
  );

  const handleParkCarHere = () => {
    if (!gps.fix) {
      gps.startTracking();
      setParkSavedNotice('Starting GPS — tap Park Pin once satellites lock.');
      return;
    }
    const label = `Parked Audi Q5 · ${new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    const pin: SavedWaypoint = {
      id: `wp-${Date.now()}`,
      label,
      category: 'parking',
      lat: gps.fix.lat,
      lng: gps.fix.lng,
      savedAt: Date.now(),
    };
    const next = [pin, ...waypoints.filter((w) => w.category !== 'parking')];
    setWaypoints(next);
    saveWaypointsList(next);
    playSuccessSound(soundEnabled);
    setParkSavedNotice('Parking GPS pin saved offline.');
    speakText('Parking location saved offline.');
    window.setTimeout(() => setParkSavedNotice(null), 4500);
  };

  const handleReadAgenda = () => {
    playTapSound(soundEnabled);
    if (nextEvent) {
      speakText(
        `Your next appointment is ${nextEvent.title} at ${nextEvent.startTime}${
          nextEvent.location ? ` at ${nextEvent.location}` : ''
        }. You also have ${openTaskCount} open tasks.`,
      );
    } else {
      speakText(`Your schedule is clear today. You have ${openTaskCount} open tasks.`);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
      {/* LEFT 7 COLUMNS: Automotive GPS Instrument Cluster & Live Offline Vector Map */}
      <section className="lg:col-span-7 flex flex-col gap-4">
        {/* Instrument Telemetry Header Row */}
        <div className="grid grid-cols-3 gap-3">
          {/* Speedometer Readout */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-4 flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Speed
            </span>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-4xl xl:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-none">
                {speedInfo.value}
              </span>
              <span className="text-sm font-semibold text-red-600 dark:text-red-500">
                {speedInfo.unit}
              </span>
            </div>
          </div>

          {/* Compass Heading */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-4 flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Heading
            </span>
            <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-4xl xl:text-5xl font-bold tracking-tight text-slate-950 dark:text-white leading-none">
                {headingCardinal}
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400">
                {gps.fix?.headingDeg != null ? `${Math.round(gps.fix.headingDeg)}°` : '--'}
              </span>
            </div>
          </div>

          {/* Trip Odometer */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-4 flex flex-col justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Trip
            </span>
            <div className="mt-1 font-mono text-2xl xl:text-3xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums leading-none">
              {formatDistance(gps.tripMeters, gps.units)}
            </div>
          </div>
        </div>

        {/* Embedded Offline-Ready GPS Map Preview */}
        <div className="relative flex-1 min-h-[290px]">
          <OfflineVectorGpsCanvas
            fix={gps.fix}
            trail={gps.breadcrumbTrail}
            waypoints={waypoints}
            activeTarget={activeOfflineRoute?.destination ?? null}
            activeTargetLabel={activeOfflineRoute?.destinationLabel}
            offlineRoute={activeOfflineRoute}
            units={gps.units}
            isDark={isDarkResolved}
            heightClass="h-[310px] lg:h-[360px]"
          />

          {/* Connection status badge inside map corner */}
          <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-lg bg-slate-950/85 border border-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-md">
            {isOnline ? (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                <span>Online Maps Ready</span>
              </>
            ) : (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                <span>Offline GPS Mode</span>
              </>
            )}
          </div>
        </div>

        {/* Extra-Large Driver-Safe Map Action Row */}
        <div className="grid grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onNavigate('maps');
            }}
            className="flex min-h-[64px] items-center justify-center gap-2.5 rounded-2xl bg-red-600 px-4 text-sm sm:text-base font-bold text-white hover:bg-red-700 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Navigation className="h-5 w-5 shrink-0" />
            <span>Full Map</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              if (gps.isTracking) gps.stopTracking();
              else gps.startTracking();
            }}
            className={`flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border px-4 text-sm sm:text-base font-bold active:scale-[0.98] transition-all cursor-pointer ${
              gps.isTracking
                ? 'border-emerald-500/50 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E131D] text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Crosshair className="h-5 w-5 shrink-0" />
            <span>{gps.isTracking ? 'GPS Locked' : 'Start GPS'}</span>
          </button>

          <button
            type="button"
            onClick={handleParkCarHere}
            className="flex min-h-[64px] items-center justify-center gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0E131D] px-4 text-sm sm:text-base font-bold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
          >
            <MapPin className="h-5 w-5 text-amber-500 shrink-0" />
            <span>Park Pin</span>
          </button>
        </div>

        {parkSavedNotice && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {parkSavedNotice}
          </div>
        )}
      </section>

      {/* RIGHT 5 COLUMNS: Hands-Free Steward Voice + Weather Glance + Agenda & Quick Apps */}
      <section className="lg:col-span-5 flex flex-col gap-4">
        {/* 1. Oversized Hands-Free Steward Voice Cockpit Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Steward Hands-Free Control
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              100% Offline Voice
            </span>
          </div>

          <button
            type="button"
            onClick={voice.togglePushToTalk}
            className={`flex min-h-[84px] w-full items-center justify-center gap-3.5 rounded-2xl px-5 text-lg font-bold text-white transition-all active:scale-[0.98] cursor-pointer ${
              voice.isListening
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700'
            }`}
          >
            {voice.isListening ? (
              <MicOff className="h-7 w-7 shrink-0" />
            ) : (
              <Mic className="h-7 w-7 shrink-0" />
            )}
            <span>{voice.isListening ? 'Listening — Speak Command' : 'Tap to Speak'}</span>
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onReadScreen();
              }}
              className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <AudioLines className="h-5 w-5 text-amber-500 shrink-0" />
              <span>Read Screen</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onStartVoiceMemo();
              }}
              className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Mic className="h-5 w-5 text-red-500 shrink-0" />
              <span>Voice Memo</span>
            </button>
          </div>
        </div>

        {/* 2. Glanceable Automotive Weather Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onNavigate('weather');
            }}
            className="flex items-center gap-4 min-w-0 flex-1 text-left cursor-pointer"
          >
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-900">
              {weather ? (
                renderWeatherConditionIcon(
                  weather.current.conditionType,
                  weather.current.isDaytime,
                  'h-8 w-8',
                )
              ) : (
                <CloudSun className="h-8 w-8 text-amber-400" />
              )}
            </div>
            <div className="min-w-0">
              {weather ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono text-3xl font-bold text-slate-950 dark:text-white tabular-nums">
                      {weather.current.temperature}°{weather.current.tempUnit}
                    </span>
                    <span className="truncate text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {weather.current.description}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Rain {weather.current.precipPercent}% · Wind {weather.current.windSpeed}{' '}
                    {weather.current.windUnit} · Vis {weather.current.visibility}{' '}
                    {weather.current.visibilityUnit}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-display text-base font-bold text-slate-950 dark:text-white">
                    Weather &amp; Road Forecast
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Tap to sync live forecast &amp; cache offline
                  </div>
                </>
              )}
            </div>
          </button>

          {weather && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                speakText(buildSpokenWeatherBriefing(weather));
              }}
              aria-label="Read weather forecast aloud"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Volume2 className="h-6 w-6" />
            </button>
          )}
        </div>

        {/* 3. Next Appointment + Driver Quick Launch Grid */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D] p-5 space-y-4 flex-1 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onNavigate('calendar');
              }}
              className="min-w-0 flex-1 text-left cursor-pointer"
            >
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Next Up · {openTaskCount} open tasks
              </div>
              <div className="mt-1 truncate font-display text-lg font-bold text-slate-950 dark:text-white">
                {nextEvent ? `${nextEvent.startTime} · ${nextEvent.title}` : 'Schedule Clear Today'}
              </div>
              {nextEvent?.location && (
                <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {nextEvent.location}
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={handleReadAgenda}
              aria-label="Read agenda aloud"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            {(
              [
                {id: 'notes' as NavModule, label: 'Notes', icon: FileText},
                {id: 'contacts' as NavModule, label: 'People', icon: Users},
                {id: 'files' as NavModule, label: 'Files', icon: Folder},
                {id: 'today' as NavModule, label: 'Briefing', icon: Compass},
              ] as const
            ).map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onNavigate(btn.id);
                  }}
                  className="flex min-h-[58px] items-center justify-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm font-bold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Icon className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                  <span>{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
