import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Crosshair,
  Droplets,
  Eye,
  Gauge,
  MapPin,
  Moon,
  RefreshCw,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  WifiOff,
  Wind,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import type {GpsTrackerState} from '../hooks/useGpsTracker';
import {formatCoords, type LatLngPoint, loadSavedWaypoints} from '../lib/gpsEngine';
import {
  buildSpokenWeatherBriefing,
  fetchLiveWeather,
  type WeatherSnapshot,
} from '../lib/weatherEngine';
import {speakText} from '../lib/voiceEngine';
import {playTapSound} from '../lib/haptics';

interface WeatherModuleProps {
  gps: GpsTrackerState;
  weather: WeatherSnapshot | null;
  onWeatherUpdated: (snapshot: WeatherSnapshot) => void;
  focusTarget?: {coords: LatLngPoint; label: string} | null;
  soundEnabled: boolean;
}

export function renderWeatherConditionIcon(
  type: string,
  isDaytime: boolean,
  className = 'h-8 w-8',
): React.ReactNode {
  const t = type.toUpperCase();
  if (t.includes('THUNDER') || t.includes('STORM')) {
    return <CloudLightning className={`${className} text-amber-400`} />;
  }
  if (t.includes('SNOW') || t.includes('ICE') || t.includes('SLEET') || t.includes('HAIL')) {
    return <CloudSnow className={`${className} text-sky-300`} />;
  }
  if (t.includes('RAIN') || t.includes('SHOWER')) {
    return <CloudRain className={`${className} text-blue-400`} />;
  }
  if (t.includes('DRIZZLE')) {
    return <CloudDrizzle className={`${className} text-sky-400`} />;
  }
  if (t.includes('FOG') || t.includes('MIST') || t.includes('HAZE')) {
    return <CloudFog className={`${className} text-slate-400`} />;
  }
  if (t.includes('CLOUD') || t.includes('OVERCAST')) {
    return <Cloud className={`${className} text-slate-300`} />;
  }
  return isDaytime ? (
    <Sun className={`${className} text-amber-400`} />
  ) : (
    <Moon className={`${className} text-indigo-300`} />
  );
}

export const WeatherModule: React.FC<WeatherModuleProps> = ({
  gps,
  weather,
  onWeatherUpdated,
  focusTarget,
  soundEnabled,
}) => {
  const isOnline = useOnlineStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customCoords, setCustomCoords] = useState<{coords: LatLngPoint; label: string} | null>(
    focusTarget ?? null,
  );

  const waypoints = useMemo(() => loadSavedWaypoints(), []);

  useEffect(() => {
    if (focusTarget) {
      setCustomCoords(focusTarget);
    }
  }, [focusTarget]);

  const activeCoords: LatLngPoint | null = useMemo(() => {
    if (customCoords) return customCoords.coords;
    if (gps.fix) return {lat: gps.fix.lat, lng: gps.fix.lng};
    if (weather?.coords) return weather.coords;
    return null;
  }, [customCoords, gps.fix, weather?.coords]);

  const activeLabel = useMemo(() => {
    if (customCoords) return customCoords.label;
    if (gps.fix) return 'Current GPS Location';
    return weather?.locationLabel || 'Current Location';
  }, [customCoords, gps.fix, weather?.locationLabel]);

  const activeCoordKey = activeCoords
    ? `${activeCoords.lat.toFixed(3)},${activeCoords.lng.toFixed(3)}:${gps.units}:${activeLabel}`
    : '';

  const handleRefresh = useCallback(async () => {
    if (!isOnline) {
      setError('You are offline. Showing your last cached forecast for car display use.');
      return;
    }
    if (!activeCoords) {
      gps.requestSingleFix();
      setError('Locking onto your GPS coordinates first...');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await fetchLiveWeather(activeCoords, activeLabel, gps.units);
      onWeatherUpdated(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh weather right now.');
    } finally {
      setLoading(false);
    }
  }, [isOnline, activeCoords, activeLabel, gps, onWeatherUpdated]);

  // Auto-refresh when online & coordinates or unit system change (and cache is stale > 15 min)
  useEffect(() => {
    if (!isOnline || !activeCoords || !activeCoordKey) return;
    const isStale = !weather || Date.now() - weather.fetchedAt > 15 * 60 * 1000;
    const unitsMismatch = weather && weather.units !== gps.units;
    const locChanged =
      weather &&
      (Math.abs(weather.coords.lat - activeCoords.lat) > 0.05 ||
        Math.abs(weather.coords.lng - activeCoords.lng) > 0.05);

    if (isStale || unitsMismatch || locChanged) {
      void handleRefresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCoordKey, isOnline]);

  const drivingAdvisories = useMemo(() => {
    if (!weather) return [];
    const notes: string[] = [];
    const c = weather.current;
    const freezing = c.tempUnit === 'F' ? c.temperature <= 34 : c.temperature <= 1;
    const lowVis = c.visibilityUnit === 'mi' ? c.visibility < 3 : c.visibility < 5;
    const highWind = c.windUnit === 'mph' ? c.windGust >= 30 : c.windGust >= 48;
    if (freezing) notes.push('Near-freezing road surface risk — watch bridges for ice.');
    if (lowVis) notes.push(`Reduced driving visibility (${c.visibility} ${c.visibilityUnit}).`);
    if (c.precipPercent >= 50)
      notes.push(`Wet roads likely (${c.precipPercent}% precipitation chance).`);
    if (highWind)
      notes.push(`Strong crosswind gusts up to ${c.windGust} ${c.windUnit}.`);
    return notes;
  }, [weather]);

  return (
    <div className="space-y-6">
      {/* Header Controls: GPS Lock, Saved Waypoints, Refresh & Read Aloud */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              setCustomCoords(null);
              gps.requestSingleFix();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Crosshair className="h-4 w-4" />
            Use Live GPS
          </button>

          {waypoints.length > 0 && (
            <select
              aria-label="Choose saved location for weather"
              value={customCoords?.label || '__gps__'}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__gps__') {
                  setCustomCoords(null);
                } else {
                  const found = waypoints.find((w) => w.label === val);
                  if (found) {
                    setCustomCoords({
                      coords: {lat: found.lat, lng: found.lng},
                      label: found.label,
                    });
                  }
                }
              }}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none"
            >
              <option value="__gps__">Current GPS Location</option>
              {waypoints.map((w) => (
                <option key={w.id} value={w.label}>
                  Pin: {w.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              gps.setUnits(gps.units === 'imperial' ? 'metric' : 'imperial');
            }}
            className="inline-flex h-10 items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            {gps.units === 'imperial' ? '°F · mph' : '°C · km/h'}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              playTapSound(soundEnabled);
              void handleRefresh();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Updating...' : 'Refresh Live'}
          </button>

          {weather && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                speakText(buildSpokenWeatherBriefing(weather));
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Read Forecast
            </button>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>
            Offline Car Mode — displaying your last synced weather cache
            {weather
              ? ` (updated ${new Date(weather.fetchedAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })})`
              : ''}.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
          {error}
        </div>
      )}

      {!weather ? (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <Sun className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Live Weather &amp; Offline Car Cache
            </h2>
            <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
              Tap &ldquo;Use Live GPS&rdquo; while online to pull live conditions, 12-hour hourly outlook, and 7-day forecast—automatically cached on your device for offline drives.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              gps.requestSingleFix();
              void handleRefresh();
            }}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <Crosshair className="h-4 w-4" />
            Locate &amp; Load Weather
          </button>
        </section>
      ) : (
        <>
          {/* Hero Current Conditions Card */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-5">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-900">
                  {renderWeatherConditionIcon(
                    weather.current.conditionType,
                    weather.current.isDaytime,
                    'h-11 w-11',
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <MapPin className="h-3.5 w-3.5" />
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {weather.locationLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatCoords(weather.coords.lat, weather.coords.lng)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-mono text-5xl sm:text-6xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums">
                      {weather.current.temperature}°{weather.current.tempUnit}
                    </span>
                    <div className="space-y-0.5">
                      <div className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        {weather.current.description}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        Feels like {weather.current.feelsLike}°
                        {weather.daily[0]
                          ? ` · H ${weather.daily[0].maxTemp}° / L ${weather.daily[0].minTemp}°`
                          : ''}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-left lg:text-right text-xs text-slate-500 dark:text-slate-400 space-y-1 font-mono tabular-nums">
                <div>
                  {isOnline ? 'Live Weather Synced' : 'Offline Cached Forecast'}
                </div>
                <div>
                  Updated{' '}
                  {new Date(weather.fetchedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            </div>

            {/* Driving Advisories */}
            {drivingAdvisories.length > 0 && (
              <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Road &amp; Driving Conditions Notice
                </div>
                {drivingAdvisories.map((msg) => (
                  <p key={msg} className="text-xs text-amber-900 dark:text-amber-200 pl-6">
                    {msg}
                  </p>
                ))}
              </div>
            )}

            {/* Key Driving Metrics Strip */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 border-t border-slate-100 dark:border-slate-800 pt-5">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Droplets className="h-3.5 w-3.5 text-blue-500" />
                  Precipitation
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.precipPercent}%
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Wind className="h-3.5 w-3.5 text-sky-500" />
                  Wind ({weather.current.windCardinal})
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.windSpeed} {weather.current.windUnit}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Eye className="h-3.5 w-3.5 text-emerald-500" />
                  Visibility
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.visibility} {weather.current.visibilityUnit}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Droplets className="h-3.5 w-3.5 text-teal-500" />
                  Humidity
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.humidity}%
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  UV Index
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.uvIndex}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Gauge className="h-3.5 w-3.5 text-slate-500" />
                  Pressure
                </div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                  {weather.current.pressureMb ? `${weather.current.pressureMb} mb` : '--'}
                </div>
              </div>
            </div>
          </section>

          {/* 12-Hour Hourly Forecast Strip */}
          {weather.hourly.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Next 12 Hours
              </h3>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12">
                {weather.hourly.map((h, i) => (
                  <div
                    key={`${h.hourLabel}-${i}`}
                    className="flex flex-col items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 text-center"
                  >
                    <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {h.hourLabel}
                    </span>
                    {renderWeatherConditionIcon(h.conditionType, h.isDaytime, 'h-5 w-5')}
                    <span className="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                      {h.temperature}°
                    </span>
                    <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 tabular-nums">
                      {h.precipPercent}%
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7-Day Forecast Table */}
          {weather.daily.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
              <div className="border-b border-slate-100 dark:border-slate-800 px-5 py-3.5 flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  7-Day Outlook
                </h3>
                {weather.daily[0]?.sunrise && weather.daily[0]?.sunset && (
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Sunrise className="h-3.5 w-3.5 text-amber-500" />
                      {new Date(weather.daily[0].sunrise).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sunset className="h-3.5 w-3.5 text-orange-500" />
                      {new Date(weather.daily[0].sunset).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {weather.daily.map((day) => (
                  <div
                    key={day.dateLabel}
                    className="grid grid-cols-12 items-center gap-3 px-5 py-3 text-xs"
                  >
                    <div className="col-span-4 sm:col-span-3 font-semibold text-slate-900 dark:text-white">
                      {day.dateLabel}
                    </div>
                    <div className="col-span-4 sm:col-span-5 flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      {renderWeatherConditionIcon(day.conditionType, true, 'h-5 w-5 shrink-0')}
                      <span className="truncate">{day.description}</span>
                    </div>
                    <div className="col-span-2 text-right font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                      {day.precipPercent}% rain
                    </div>
                    <div className="col-span-2 text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {day.maxTemp}° /{' '}
                      <span className="text-slate-400 dark:text-slate-500">{day.minTemp}°</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
