import type {DistanceUnitSystem, LatLngPoint} from './gpsEngine';
import {
  loadCachedWeatherSync,
  refreshWeatherSnapshot,
  type WeatherSnapshot as PocketWeatherSnapshot,
} from '../../lib/weather-service';

const WEATHER_CACHE_KEY = 'meridian_cached_weather_v1';

export interface WeatherCurrent {
  observedAt: string;
  isDaytime: boolean;
  conditionType: string;
  description: string;
  temperature: number;
  feelsLike: number;
  tempUnit: 'F' | 'C';
  humidity: number;
  uvIndex: number;
  precipPercent: number;
  precipType: string;
  windSpeed: number;
  windGust: number;
  windUnit: 'mph' | 'km/h';
  windCardinal: string;
  visibility: number;
  visibilityUnit: 'mi' | 'km';
  cloudCover: number;
  pressureMb: number | null;
  highTemp: number | null;
  lowTemp: number | null;
}

export interface WeatherHourlyItem {
  hourLabel: string;
  conditionType: string;
  description: string;
  temperature: number;
  precipPercent: number;
  windSpeed: number;
  isDaytime: boolean;
}

export interface WeatherDailyItem {
  dateLabel: string;
  conditionType: string;
  description: string;
  maxTemp: number;
  minTemp: number;
  precipPercent: number;
  sunrise?: string;
  sunset?: string;
}

export interface WeatherSnapshot {
  locationLabel: string;
  coords: LatLngPoint;
  units: DistanceUnitSystem;
  fetchedAt: number;
  current: WeatherCurrent;
  hourly: WeatherHourlyItem[];
  daily: WeatherDailyItem[];
}

function convertTemp(tempF: number, units: DistanceUnitSystem): number {
  return units === 'metric' ? Math.round(((tempF - 32) * 5) / 9) : Math.round(tempF);
}

function convertWind(mph: number, units: DistanceUnitSystem): number {
  return units === 'metric' ? Math.round(mph * 1.60934) : Math.round(mph);
}

function mapPocketWeatherToMeridian(
  src: PocketWeatherSnapshot,
  locationLabel: string,
  coords: LatLngPoint,
  units: DistanceUnitSystem,
): WeatherSnapshot {
  const cur = src.current;
  const current: WeatherCurrent = {
    observedAt: new Date(src.syncedAt).toISOString(),
    isDaytime: cur.isDay,
    conditionType: cur.skyKind.toUpperCase(),
    description: cur.conditionLabel,
    temperature: convertTemp(cur.tempF, units),
    feelsLike: convertTemp(cur.feelsLikeF, units),
    tempUnit: units === 'imperial' ? 'F' : 'C',
    humidity: Math.round(cur.humidityPct),
    uvIndex: Math.round(src.airQuality.uvIndex ?? 0),
    precipPercent: Math.round(src.hourly[0]?.precipProbPct ?? 0),
    precipType: cur.skyKind === 'snow' ? 'SNOW' : 'RAIN',
    windSpeed: convertWind(cur.windMph, units),
    windGust: convertWind(cur.windGustsMph, units),
    windUnit: units === 'imperial' ? 'mph' : 'km/h',
    windCardinal: cur.windCompass,
    visibility:
      units === 'imperial'
        ? Number(cur.visibilityMiles.toFixed(1))
        : Number((cur.visibilityMeters / 1000).toFixed(1)),
    visibilityUnit: units === 'imperial' ? 'mi' : 'km',
    cloudCover: Math.round(cur.cloudCoverPct),
    pressureMb: Math.round(cur.pressureHpa),
    highTemp: convertTemp(cur.highF, units),
    lowTemp: convertTemp(cur.lowF, units),
  };

  const hourly: WeatherHourlyItem[] = src.hourly.slice(0, 12).map((h) => ({
    hourLabel: h.hourLabel,
    conditionType: 'CLEAR',
    description: cur.conditionLabel,
    temperature: convertTemp(h.tempF, units),
    precipPercent: Math.round(h.precipProbPct),
    windSpeed: convertWind(h.windMph, units),
    isDaytime: cur.isDay,
  }));

  const daily: WeatherDailyItem[] = src.daily.slice(0, 7).map((d) => ({
    dateLabel: d.dayLabel,
    conditionType: d.skyKind.toUpperCase(),
    description: d.conditionLabel,
    maxTemp: convertTemp(d.highF, units),
    minTemp: convertTemp(d.lowF, units),
    precipPercent: Math.round(d.precipProbMaxPct),
    sunrise: d.sunriseIso,
    sunset: d.sunsetIso,
  }));

  return {
    locationLabel: locationLabel || src.location.name,
    coords,
    units,
    fetchedAt: src.syncedAt,
    current,
    hourly,
    daily,
  };
}

export function loadCachedWeather(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WeatherSnapshot;
      if (parsed?.current && typeof parsed.fetchedAt === 'number') return parsed;
    }
  } catch {}
  const pocket = loadCachedWeatherSync();
  if (pocket) {
    return mapPocketWeatherToMeridian(
      pocket,
      pocket.location.name,
      { lat: pocket.location.lat, lng: pocket.location.lon },
      'imperial',
    );
  }
  return null;
}

export function saveCachedWeather(snapshot: WeatherSnapshot): void {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

/**
 * Fetches live weather using PocketPDA's keyless Open-Meteo + NWS weather service,
 * then caches locally for offline display use (zero Google Maps API keys required).
 */
export async function fetchLiveWeather(
  coords: LatLngPoint,
  locationLabel: string,
  units: DistanceUnitSystem,
): Promise<WeatherSnapshot> {
  const res = await refreshWeatherSnapshot({
    name: locationLabel || 'Current Location',
    lat: coords.lat,
    lon: coords.lng,
  });
  const pocket = res.snapshot ?? loadCachedWeatherSync();
  if (!pocket) {
    throw new Error(res.notice || 'Weather unavailable offline.');
  }
  const snapshot = mapPocketWeatherToMeridian(pocket, locationLabel, coords, units);
  saveCachedWeather(snapshot);
  return snapshot;
}

export function buildSpokenWeatherBriefing(w: WeatherSnapshot): string {
  const c = w.current;
  const unitWord = c.tempUnit === 'F' ? 'degrees Fahrenheit' : 'degrees Celsius';
  const todayFc = w.daily[0];
  const hiLo =
    todayFc
      ? `Today's high is ${todayFc.maxTemp} and the low is ${todayFc.minTemp}. `
      : '';
  return `Weather for ${w.locationLabel}. Currently ${c.temperature} ${unitWord} and ${c.description}, feeling like ${c.feelsLike}. ${hiLo}Humidity is ${c.humidity} percent, wind ${c.windSpeed} ${c.windUnit} from the ${c.windCardinal}, with a ${c.precipPercent} percent chance of precipitation.`;
}
