import type {DistanceUnitSystem, LatLngPoint} from './gpsEngine';

const WEATHER_CACHE_KEY = 'meridian_cached_weather_v1';
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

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

export function loadCachedWeather(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherSnapshot;
    if (!parsed?.current || typeof parsed.fetchedAt !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCachedWeather(snapshot: WeatherSnapshot): void {
  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

function formatCardinalShort(raw?: string): string {
  if (!raw) return '--';
  const map: Record<string, string> = {
    NORTH: 'N',
    NORTH_NORTHEAST: 'NNE',
    NORTHEAST: 'NE',
    EAST_NORTHEAST: 'ENE',
    EAST: 'E',
    EAST_SOUTHEAST: 'ESE',
    SOUTHEAST: 'SE',
    SOUTH_SOUTHEAST: 'SSE',
    SOUTH: 'S',
    SOUTH_SOUTHWEST: 'SSW',
    SOUTHWEST: 'SW',
    WEST_SOUTHWEST: 'WSW',
    WEST: 'W',
    WEST_NORTHWEST: 'WNW',
    NORTHWEST: 'NW',
    NORTH_NORTHWEST: 'NNW',
  };
  return map[raw] || raw.slice(0, 3);
}

async function fetchWeatherEndpoint(url: string): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
    });
  } catch {
    // Fallback without custom preflight header if browser blocks CORS preflight
    response = await fetch(url, {method: 'GET'});
  }

  if (response.status === 429) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    throw new Error('Weather API daily quota reached.');
  }

  const json = (await response.json()) as Record<string, unknown>;
  const errObj = json.error as {status?: string; message?: string} | undefined;
  if (!response.ok || errObj) {
    if (errObj?.status === 'RESOURCE_EXHAUSTED') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    throw new Error(errObj?.message || `Weather request failed (${response.status}).`);
  }
  return json;
}

/**
 * Fetches live Current Conditions, 24-hour Hourly Forecast, and 7-day Daily Forecast
 * from Google Maps Platform Weather API, then caches locally for offline car display use.
 */
export async function fetchLiveWeather(
  coords: LatLngPoint,
  locationLabel: string,
  units: DistanceUnitSystem,
): Promise<WeatherSnapshot> {
  if (!MAPS_API_KEY) {
    throw new Error('Google Maps API key is not configured for live weather.');
  }

  const unitsParam = units === 'imperial' ? 'IMPERIAL' : 'METRIC';
  const baseParams = `key=${encodeURIComponent(MAPS_API_KEY)}&location.latitude=${coords.lat.toFixed(5)}&location.longitude=${coords.lng.toFixed(5)}&unitsSystem=${unitsParam}`;

  const currentUrl = `https://weather.googleapis.com/v1/currentConditions:lookup?${baseParams}`;
  const hourlyUrl = `https://weather.googleapis.com/v1/forecast/hours:lookup?${baseParams}&hours=12&pageSize=12`;
  const dailyUrl = `https://weather.googleapis.com/v1/forecast/days:lookup?${baseParams}&days=7&pageSize=7`;

  const [currentRaw, hourlyRaw, dailyRaw] = await Promise.all([
    fetchWeatherEndpoint(currentUrl),
    fetchWeatherEndpoint(hourlyUrl).catch(() => ({forecastHours: []})),
    fetchWeatherEndpoint(dailyUrl).catch(() => ({forecastDays: []})),
  ]);

  const cond = (currentRaw.weatherCondition || {}) as {
    type?: string;
    description?: {text?: string};
  };
  const tempObj = (currentRaw.temperature || {}) as {degrees?: number; unit?: string};
  const feelsObj = (currentRaw.feelsLikeTemperature || {}) as {degrees?: number};
  const precipObj = (currentRaw.precipitation || {}) as {
    probability?: {percent?: number; type?: string};
  };
  const windObj = (currentRaw.wind || {}) as {
    direction?: {cardinal?: string};
    speed?: {value?: number; unit?: string};
    gust?: {value?: number};
  };
  const visObj = (currentRaw.visibility || {}) as {distance?: number};
  const pressObj = (currentRaw.airPressure || {}) as {meanSeaLevelMillibars?: number};
  const histObj = (currentRaw.currentConditionsHistory || {}) as {
    maxTemperature?: {degrees?: number};
    minTemperature?: {degrees?: number};
  };

  const current: WeatherCurrent = {
    observedAt: String(currentRaw.currentTime || new Date().toISOString()),
    isDaytime: Boolean(currentRaw.isDaytime ?? true),
    conditionType: String(cond.type || 'CLEAR'),
    description: String(cond.description?.text || 'Clear'),
    temperature: Math.round(Number(tempObj.degrees ?? 0)),
    feelsLike: Math.round(Number(feelsObj.degrees ?? tempObj.degrees ?? 0)),
    tempUnit: units === 'imperial' ? 'F' : 'C',
    humidity: Math.round(Number(currentRaw.relativeHumidity ?? 0)),
    uvIndex: Math.round(Number(currentRaw.uvIndex ?? 0)),
    precipPercent: Math.round(Number(precipObj.probability?.percent ?? 0)),
    precipType: String(precipObj.probability?.type || 'RAIN'),
    windSpeed: Math.round(Number(windObj.speed?.value ?? 0)),
    windGust: Math.round(Number(windObj.gust?.value ?? windObj.speed?.value ?? 0)),
    windUnit: units === 'imperial' ? 'mph' : 'km/h',
    windCardinal: formatCardinalShort(windObj.direction?.cardinal),
    visibility: Number(Number(visObj.distance ?? 10).toFixed(1)),
    visibilityUnit: units === 'imperial' ? 'mi' : 'km',
    cloudCover: Math.round(Number(currentRaw.cloudCover ?? 0)),
    pressureMb:
      typeof pressObj.meanSeaLevelMillibars === 'number'
        ? Math.round(pressObj.meanSeaLevelMillibars)
        : null,
    highTemp:
      typeof histObj.maxTemperature?.degrees === 'number'
        ? Math.round(histObj.maxTemperature.degrees)
        : null,
    lowTemp:
      typeof histObj.minTemperature?.degrees === 'number'
        ? Math.round(histObj.minTemperature.degrees)
        : null,
  };

  const rawHours = Array.isArray(hourlyRaw.forecastHours)
    ? (hourlyRaw.forecastHours as Array<Record<string, unknown>>)
    : [];
  const hourly: WeatherHourlyItem[] = rawHours.slice(0, 12).map((h) => {
    const dt = (h.displayDateTime || {}) as {hours?: number};
    const hrNum = typeof dt.hours === 'number' ? dt.hours : 0;
    const hr12 = hrNum % 12 === 0 ? 12 : hrNum % 12;
    const ampm = hrNum >= 12 ? 'PM' : 'AM';
    const hc = (h.weatherCondition || {}) as {type?: string; description?: {text?: string}};
    const ht = (h.temperature || {}) as {degrees?: number};
    const hp = (h.precipitation || {}) as {probability?: {percent?: number}};
    const hw = (h.wind || {}) as {speed?: {value?: number}};
    return {
      hourLabel: `${hr12} ${ampm}`,
      conditionType: String(hc.type || 'CLEAR'),
      description: String(hc.description?.text || 'Clear'),
      temperature: Math.round(Number(ht.degrees ?? 0)),
      precipPercent: Math.round(Number(hp.probability?.percent ?? 0)),
      windSpeed: Math.round(Number(hw.speed?.value ?? 0)),
      isDaytime: Boolean(h.isDaytime ?? true),
    };
  });

  const rawDays = Array.isArray(dailyRaw.forecastDays)
    ? (dailyRaw.forecastDays as Array<Record<string, unknown>>)
    : [];
  const daily: WeatherDailyItem[] = rawDays.slice(0, 7).map((d, idx) => {
    const dd = (d.displayDate || {}) as {year?: number; month?: number; day?: number};
    const dateObj =
      dd.year && dd.month && dd.day ? new Date(dd.year, dd.month - 1, dd.day) : new Date();
    const dateLabel =
      idx === 0
        ? 'Today'
        : dateObj.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'});
    const dayFc = (d.daytimeForecast || {}) as {
      weatherCondition?: {type?: string; description?: {text?: string}};
      precipitation?: {probability?: {percent?: number}};
    };
    const maxT = (d.maxTemperature || {}) as {degrees?: number};
    const minT = (d.minTemperature || {}) as {degrees?: number};
    const sun = (d.sunEvents || {}) as {sunriseTime?: string; sunsetTime?: string};
    return {
      dateLabel,
      conditionType: String(dayFc.weatherCondition?.type || 'CLEAR'),
      description: String(dayFc.weatherCondition?.description?.text || 'Clear'),
      maxTemp: Math.round(Number(maxT.degrees ?? 0)),
      minTemp: Math.round(Number(minT.degrees ?? 0)),
      precipPercent: Math.round(Number(dayFc.precipitation?.probability?.percent ?? 0)),
      sunrise: sun.sunriseTime,
      sunset: sun.sunsetTime,
    };
  });

  const snapshot: WeatherSnapshot = {
    locationLabel,
    coords,
    units,
    fetchedAt: Date.now(),
    current,
    hourly,
    daily,
  };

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
