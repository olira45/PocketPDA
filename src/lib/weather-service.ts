import { loadStudyPrefs } from './pda-db';

export type SkyKind = 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WeatherLocation {
  name: string;
  admin1?: string;
  country?: string;
  lat: number;
  lon: number;
}

export interface HourlyWeatherPoint {
  timeIso: string;
  hourLabel: string;
  tempF: number;
  feelsLikeF: number;
  precipProbPct: number;
  precipIn: number;
  wmoCode: number;
  windMph: number;
  uvIndex: number;
}

export interface DailyWeatherPoint {
  dateIso: string;
  dayLabel: string;
  wmoCode: number;
  conditionLabel: string;
  skyKind: SkyKind;
  highF: number;
  lowF: number;
  sunriseIso: string;
  sunsetIso: string;
  uvMax: number;
  precipSumIn: number;
  precipProbMaxPct: number;
  windMaxMph: number;
}

export interface PollenRingItem {
  kind: 'grass' | 'tree' | 'weed';
  label: string;
  valueLabel: string;
  score: number; // 0-100 normalized for ring fill
  level: 'Low' | 'Moderate' | 'High' | 'Very High';
  source: 'cams' | 'seasonal-index';
}

export interface PollenCardSummary {
  source: 'cams' | 'seasonal-index';
  badgeLabel: string;
  rings: PollenRingItem[];
}

export interface NwsWeatherAlert {
  id: string;
  event: string;
  headline: string;
  severity: string;
  urgency: string;
  areaDesc: string;
  instruction: string;
  expires: string;
}

export interface WeatherSnapshot {
  location: WeatherLocation;
  syncedAt: number;
  current: {
    tempF: number;
    feelsLikeF: number;
    highF: number;
    lowF: number;
    humidityPct: number;
    dewPointF: number;
    pressureHpa: number;
    pressureInHg: number;
    visibilityMeters: number;
    visibilityMiles: number;
    windMph: number;
    windGustsMph: number;
    windDirectionDeg: number;
    windCompass: string;
    precipIn: number;
    cloudCoverPct: number;
    wmoCode: number;
    conditionLabel: string;
    skyKind: SkyKind;
    isDay: boolean;
    sunriseIso: string;
    sunsetIso: string;
  };
  airQuality: {
    usAqi: number | null;
    aqiCategory: string;
    pm25: number | null;
    ozone: number | null;
    uvIndex: number | null;
  };
  pollen: PollenCardSummary;
  hourly: HourlyWeatherPoint[];
  daily: DailyWeatherPoint[];
  alerts: NwsWeatherAlert[];
}

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  name: 'Parkway Village',
  admin1: 'Tennessee',
  country: 'US',
  lat: 35.0679,
  lon: -89.8781,
};

const WEATHER_LOCATION_KEY = 'pocket-pda-weather-loc-v1';
const WEATHER_MEM_FALLBACK_KEY = 'pocket-pda-weather-cache-fallback-v1';
const WEATHER_DB_NAME = 'pocket-weather-db-v1';
const WEATHER_DB_VERSION = 1;
const WEATHER_STORE = 'snapshots';
const WEATHER_KEY = 'latest';
const FETCH_TIMEOUT_MS = 8000;

export const RADAR_LOOP_FRAMES = [
  { id: 'm30m', label: '-30m', layer: 'nexrad-n0q-900913-m30m' },
  { id: 'm25m', label: '-25m', layer: 'nexrad-n0q-900913-m25m' },
  { id: 'm20m', label: '-20m', layer: 'nexrad-n0q-900913-m20m' },
  { id: 'm15m', label: '-15m', layer: 'nexrad-n0q-900913-m15m' },
  { id: 'm10m', label: '-10m', layer: 'nexrad-n0q-900913-m10m' },
  { id: 'm05m', label: '-5m', layer: 'nexrad-n0q-900913-m05m' },
  { id: 'live', label: 'Live', layer: 'nexrad-n0q-900913' },
] as const;

export function hpaToInHg(hpa: number): number {
  if (!Number.isFinite(hpa)) return 29.92;
  return Number((hpa * 0.029529983).toFixed(2));
}

export function metersToMiles(meters: number): number {
  if (!Number.isFinite(meters)) return 10;
  return Number((meters / 1609.344).toFixed(1));
}

export function degreesToCompass(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const norm = ((deg % 360) + 360) % 360;
  return dirs[Math.round(norm / 22.5) % 16];
}

export function describeAqi(aqi: number | null): string {
  if (aqi === null || !Number.isFinite(aqi)) return 'Unavailable';
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Sensitive Groups';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very Unhealthy';
  return 'Hazardous';
}

export function describeWmoCode(code: number): { label: string; kind: SkyKind } {
  if (code === 0) return { label: 'Clear Sky', kind: 'sun' };
  if (code === 1) return { label: 'Mainly Clear', kind: 'sun' };
  if (code === 2) return { label: 'Partly Cloudy', kind: 'partly' };
  if (code === 3) return { label: 'Overcast', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Fog / Mist', kind: 'fog' };
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: code >= 63 || code >= 81 ? 'Rain Showers' : 'Light Rain', kind: 'rain' };
  }
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: 'Snow', kind: 'snow' };
  if ([95, 96, 99].includes(code)) return { label: 'Thunderstorm', kind: 'storm' };
  return { label: 'Partly Cloudy', kind: 'partly' };
}

function classifyPollenLevel(score: number): PollenRingItem['level'] {
  if (score >= 75) return 'Very High';
  if (score >= 50) return 'High';
  if (score >= 25) return 'Moderate';
  return 'Low';
}

/**
 * Computes 3-ring Pollen summary (Grass / Tree / Weed).
 * Displays live CAMS grains/m^3 when non-null (Europe); otherwise computes
 * a clearly badged Weather-Adjusted Seasonal Pollen Index for North America
 * and other regions outside CAMS coverage so rings never show blank nulls.
 */
export function computePollenRings(input: {
  lat: number;
  date?: Date;
  tempF: number;
  windMph: number;
  humidityPct: number;
  precipIn: number;
  camsGrass?: number | null;
  camsTree?: number | null;
  camsWeed?: number | null;
}): PollenCardSummary {
  const hasCams =
    typeof input.camsGrass === 'number' &&
    Number.isFinite(input.camsGrass) &&
    typeof input.camsTree === 'number' &&
    Number.isFinite(input.camsTree) &&
    typeof input.camsWeed === 'number' &&
    Number.isFinite(input.camsWeed);

  if (hasCams) {
    const g = Math.max(0, Math.round(input.camsGrass!));
    const t = Math.max(0, Math.round(input.camsTree!));
    const w = Math.max(0, Math.round(input.camsWeed!));
    const toScore = (grains: number, cap: number) => Math.min(100, Math.round((grains / cap) * 100));
    const gScore = toScore(g, 80);
    const tScore = toScore(t, 120);
    const wScore = toScore(w, 60);
    return {
      source: 'cams',
      badgeLabel: 'Live CAMS Grains/m³',
      rings: [
        { kind: 'grass', label: 'Grass', valueLabel: `${g} g/m³`, score: gScore, level: classifyPollenLevel(gScore), source: 'cams' },
        { kind: 'tree', label: 'Tree', valueLabel: `${t} g/m³`, score: tScore, level: classifyPollenLevel(tScore), source: 'cams' },
        { kind: 'weed', label: 'Weed', valueLabel: `${w} g/m³`, score: wScore, level: classifyPollenLevel(wScore), source: 'cams' },
      ],
    };
  }

  // North America / global weather-adjusted seasonal model
  const d = input.date ?? new Date();
  const rawMonth = d.getMonth() + 1; // 1..12
  const month = input.lat < 0 ? ((rawMonth + 5) % 12) + 1 : rawMonth;
  const latAbs = Math.abs(input.lat);
  const warmSeasonShift = latAbs < 32 ? 1.15 : latAbs > 48 ? 0.85 : 1.0;

  // Monthly baseline bloom curves (0..70)
  const TREE_CURVE = [8, 22, 58, 70, 56, 26, 12, 8, 10, 10, 6, 4];
  const GRASS_CURVE = [4, 6, 18, 44, 64, 68, 52, 36, 22, 10, 5, 4];
  const WEED_CURVE = [4, 4, 8, 14, 22, 28, 38, 62, 68, 44, 16, 6];

  let weatherFactor = 1.0;
  if (input.tempF < 40) weatherFactor *= 0.35;
  else if (input.tempF >= 62 && input.tempF <= 86) weatherFactor *= 1.18;
  if (input.windMph >= 10) weatherFactor *= 1.15;
  if (input.humidityPct >= 82) weatherFactor *= 0.78;
  if (input.precipIn > 0.04) weatherFactor *= 0.45; // rain wash-out

  const clampIdx = (base: number) =>
    Math.max(4, Math.min(98, Math.round(base * warmSeasonShift * weatherFactor)));

  const treeScore = clampIdx(TREE_CURVE[month - 1]);
  const grassScore = clampIdx(GRASS_CURVE[month - 1]);
  const weedScore = clampIdx(WEED_CURVE[month - 1]);

  return {
    source: 'seasonal-index',
    badgeLabel: 'Weather-Adjusted Seasonal Index',
    rings: [
      { kind: 'grass', label: 'Grass', valueLabel: `${grassScore}/100`, score: grassScore, level: classifyPollenLevel(grassScore), source: 'seasonal-index' },
      { kind: 'tree', label: 'Tree', valueLabel: `${treeScore}/100`, score: treeScore, level: classifyPollenLevel(treeScore), source: 'seasonal-index' },
      { kind: 'weed', label: 'Weed', valueLabel: `${weedScore}/100`, score: weedScore, level: classifyPollenLevel(weedScore), source: 'seasonal-index' },
    ],
  };
}

export function latLonToTileFraction(
  lat: number,
  lon: number,
  zoom: number
): { tileX: number; tileY: number; offsetX: number; offsetY: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const xExact = ((lon + 180) / 360) * n;
  const yExact =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const tileX = Math.floor(xExact);
  const tileY = Math.floor(yExact);
  return {
    tileX: ((tileX % n) + n) % n,
    tileY: Math.max(0, Math.min(n - 1, tileY)),
    offsetX: xExact - tileX,
    offsetY: yExact - tileY,
  };
}

export function getOsmTileUrl(z: number, x: number, y: number): string {
  const n = Math.pow(2, z);
  const wrappedX = ((x % n) + n) % n;
  return `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`;
}

export function getNexradTileUrl(layer: string, z: number, x: number, y: number): string {
  const n = Math.pow(2, z);
  const wrappedX = ((x % n) + n) % n;
  return `https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/${layer}/${z}/${wrappedX}/${y}.png`;
}

export function loadSavedWeatherLocation(): WeatherLocation {
  try {
    const raw = localStorage.getItem(WEATHER_LOCATION_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<WeatherLocation>;
      if (typeof p.lat === 'number' && typeof p.lon === 'number' && p.name) {
        return {
          name: p.name,
          admin1: p.admin1,
          country: p.country,
          lat: p.lat,
          lon: p.lon,
        };
      }
    }
  } catch {}
  return DEFAULT_WEATHER_LOCATION;
}

export function saveWeatherLocation(loc: WeatherLocation): void {
  try {
    localStorage.setItem(WEATHER_LOCATION_KEY, JSON.stringify(loc));
  } catch {}
}

function openWeatherDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(WEATHER_DB_NAME, WEATHER_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(WEATHER_STORE)) {
        db.createObjectStore(WEATHER_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open weather IndexedDB.'));
  });
}

export async function saveCachedWeather(snapshot: WeatherSnapshot): Promise<void> {
  try {
    localStorage.setItem(WEATHER_MEM_FALLBACK_KEY, JSON.stringify(snapshot));
  } catch {}
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openWeatherDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(WEATHER_STORE, 'readwrite');
      tx.objectStore(WEATHER_STORE).put(snapshot, WEATHER_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {}
}

export function loadCachedWeatherSync(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(WEATHER_MEM_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as WeatherSnapshot) : null;
  } catch {
    return null;
  }
}

export async function loadCachedWeather(): Promise<WeatherSnapshot | null> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const db = await openWeatherDb();
      const val = await new Promise<WeatherSnapshot | null>(resolve => {
        const tx = db.transaction(WEATHER_STORE, 'readonly');
        const req = tx.objectStore(WEATHER_STORE).get(WEATHER_KEY);
        req.onsuccess = () => resolve((req.result as WeatherSnapshot | undefined) ?? null);
        req.onerror = () => resolve(null);
      });
      db.close();
      if (val) return val;
    } catch {}
  }
  try {
    const raw = localStorage.getItem(WEATHER_MEM_FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as WeatherSnapshot) : null;
  } catch {
    return null;
  }
}

export function formatLastSyncedLabel(syncedAt: number): string {
  return `Last synced ${new Date(syncedAt).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })}`;
}

async function fetchJsonWithTimeout<T>(url: string, accept = 'application/json', timeoutMs = FETCH_TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: accept },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from weather endpoint`);
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('json')) {
      throw new Error('Unexpected non-JSON weather response');
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchWeatherCities(query: string): Promise<WeatherLocation[]> {
  if (loadStudyPrefs().localOnly) return [];
  const clean = query.trim();
  if (clean.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=6&language=en&format=json`;
  const data = await fetchJsonWithTimeout<{
    results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }>;
  }>(url);
  return (data.results || []).map(r => ({
    name: r.name,
    admin1: r.admin1,
    country: r.country,
    lat: r.latitude,
    lon: r.longitude,
  }));
}

interface OpenMeteoForecastResp {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    cloud_cover?: number;
    surface_pressure?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
    dew_point_2m?: number;
    visibility?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    apparent_temperature?: number[];
    precipitation_probability?: number[];
    precipitation?: number[];
    weather_code?: number[];
    wind_speed_10m?: number[];
    uv_index?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    sunrise?: string[];
    sunset?: string[];
    uv_index_max?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    wind_speed_10m_max?: number[];
  };
}

interface OpenMeteoAqiResp {
  current?: {
    us_aqi?: number | null;
    pm2_5?: number | null;
    ozone?: number | null;
    uv_index?: number | null;
    grass_pollen?: number | null;
    birch_pollen?: number | null;
    alder_pollen?: number | null;
    ragweed_pollen?: number | null;
    mugwort_pollen?: number | null;
    olive_pollen?: number | null;
  };
}

interface NwsAlertsResp {
  features?: Array<{
    id?: string;
    properties?: {
      event?: string;
      headline?: string;
      severity?: string;
      urgency?: string;
      areaDesc?: string;
      instruction?: string;
      expires?: string;
    };
  }>;
}

export async function refreshWeatherSnapshot(loc: WeatherLocation): Promise<{
  snapshot: WeatherSnapshot | null;
  fromCache: boolean;
  notice?: string;
}> {
  if (loadStudyPrefs().localOnly) {
    const cached = await loadCachedWeather();
    return {
      snapshot: cached,
      fromCache: true,
      notice: 'Strict Local-Only Mode is active — live weather fetches are paused.',
    };
  }

  const lat = Number(loc.lat.toFixed(4));
  const lon = Number(loc.lon.toFixed(4));

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,dew_point_2m,visibility` +
    `&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
    `&forecast_days=10&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch`;

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}` +
    `&current=us_aqi,pm2_5,ozone,uv_index,grass_pollen,birch_pollen,alder_pollen,ragweed_pollen,mugwort_pollen,olive_pollen&timezone=auto`;

  const nwsUrl = `https://api.weather.gov/alerts/active?point=${lat},${lon}`;

  try {
    const [forecastRes, aqiRes, nwsRes] = await Promise.allSettled([
      fetchJsonWithTimeout<OpenMeteoForecastResp>(forecastUrl),
      fetchJsonWithTimeout<OpenMeteoAqiResp>(aqiUrl),
      fetchJsonWithTimeout<NwsAlertsResp>(nwsUrl, 'application/geo+json'),
    ]);

    if (forecastRes.status !== 'fulfilled' || !forecastRes.value.current) {
      throw new Error('Could not reach Open-Meteo forecast endpoint.');
    }

    const f = forecastRes.value;
    const cur = f.current!;
    const aqi = aqiRes.status === 'fulfilled' ? aqiRes.value.current : undefined;
    const alerts: NwsWeatherAlert[] =
      nwsRes.status === 'fulfilled' && Array.isArray(nwsRes.value.features)
        ? nwsRes.value.features.slice(0, 6).map((feat, idx) => ({
            id: feat.id || `alert-${idx}`,
            event: feat.properties?.event || 'Weather Advisory',
            headline: feat.properties?.headline || feat.properties?.event || 'Active NWS Advisory',
            severity: feat.properties?.severity || 'Moderate',
            urgency: feat.properties?.urgency || 'Expected',
            areaDesc: feat.properties?.areaDesc || '',
            instruction: feat.properties?.instruction || '',
            expires: feat.properties?.expires || '',
          }))
        : [];

    const wmo = cur.weather_code ?? 0;
    const desc = describeWmoCode(wmo);
    const pressureHpa = cur.surface_pressure ?? 1013.25;
    const visMeters = cur.visibility ?? 16093;
    const windDir = cur.wind_direction_10m ?? 0;

    const dailyTimes = f.daily?.time || [];
    const daily: DailyWeatherPoint[] = dailyTimes.map((dateIso, i) => {
      const code = f.daily?.weather_code?.[i] ?? 0;
      const dDesc = describeWmoCode(code);
      const dt = new Date(`${dateIso}T12:00:00`);
      const dayLabel =
        i === 0 ? 'Today' : dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      return {
        dateIso,
        dayLabel,
        wmoCode: code,
        conditionLabel: dDesc.label,
        skyKind: dDesc.kind,
        highF: Math.round(f.daily?.temperature_2m_max?.[i] ?? cur.temperature_2m ?? 70),
        lowF: Math.round(f.daily?.temperature_2m_min?.[i] ?? cur.temperature_2m ?? 50),
        sunriseIso: f.daily?.sunrise?.[i] || '',
        sunsetIso: f.daily?.sunset?.[i] || '',
        uvMax: Number((f.daily?.uv_index_max?.[i] ?? 0).toFixed(1)),
        precipSumIn: Number((f.daily?.precipitation_sum?.[i] ?? 0).toFixed(2)),
        precipProbMaxPct: Math.round(f.daily?.precipitation_probability_max?.[i] ?? 0),
        windMaxMph: Math.round(f.daily?.wind_speed_10m_max?.[i] ?? 0),
      };
    });

    const nowMs = Date.now();
    const hourlyTimes = f.hourly?.time || [];
    const startIdx = Math.max(
      0,
      hourlyTimes.findIndex(t => new Date(t).getTime() >= nowMs - 45 * 60 * 1000)
    );
    const hourly: HourlyWeatherPoint[] = hourlyTimes.slice(startIdx, startIdx + 24).map((tIso, idx) => {
      const i = startIdx + idx;
      const d = new Date(tIso);
      const hourLabel = idx === 0 ? 'Now' : d.toLocaleTimeString(undefined, { hour: 'numeric' });
      return {
        timeIso: tIso,
        hourLabel,
        tempF: Math.round(f.hourly?.temperature_2m?.[i] ?? cur.temperature_2m ?? 70),
        feelsLikeF: Math.round(f.hourly?.apparent_temperature?.[i] ?? cur.apparent_temperature ?? 70),
        precipProbPct: Math.round(f.hourly?.precipitation_probability?.[i] ?? 0),
        precipIn: Number((f.hourly?.precipitation?.[i] ?? 0).toFixed(2)),
        wmoCode: f.hourly?.weather_code?.[i] ?? wmo,
        windMph: Math.round(f.hourly?.wind_speed_10m?.[i] ?? 0),
        uvIndex: Number((f.hourly?.uv_index?.[i] ?? 0).toFixed(1)),
      };
    });

    const camsTreeVals = [aqi?.birch_pollen, aqi?.alder_pollen, aqi?.olive_pollen].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    const camsWeedVals = [aqi?.ragweed_pollen, aqi?.mugwort_pollen].filter(
      (v): v is number => typeof v === 'number' && Number.isFinite(v)
    );
    const pollen = computePollenRings({
      lat,
      tempF: cur.temperature_2m ?? 70,
      windMph: cur.wind_speed_10m ?? 5,
      humidityPct: cur.relative_humidity_2m ?? 50,
      precipIn: cur.precipitation ?? 0,
      camsGrass: aqi?.grass_pollen ?? null,
      camsTree: camsTreeVals.length > 0 ? Math.max(...camsTreeVals) : null,
      camsWeed: camsWeedVals.length > 0 ? Math.max(...camsWeedVals) : null,
    });

    const usAqi = typeof aqi?.us_aqi === 'number' ? Math.round(aqi.us_aqi) : null;

    const snapshot: WeatherSnapshot = {
      location: loc,
      syncedAt: nowMs,
      current: {
        tempF: Math.round(cur.temperature_2m ?? 70),
        feelsLikeF: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 70),
        highF: daily[0]?.highF ?? Math.round(cur.temperature_2m ?? 70),
        lowF: daily[0]?.lowF ?? Math.round(cur.temperature_2m ?? 55),
        humidityPct: Math.round(cur.relative_humidity_2m ?? 50),
        dewPointF: Math.round(cur.dew_point_2m ?? 45),
        pressureHpa: Math.round(pressureHpa),
        pressureInHg: hpaToInHg(pressureHpa),
        visibilityMeters: Math.round(visMeters),
        visibilityMiles: metersToMiles(visMeters),
        windMph: Math.round(cur.wind_speed_10m ?? 0),
        windGustsMph: Math.round(cur.wind_gusts_10m ?? 0),
        windDirectionDeg: windDir,
        windCompass: degreesToCompass(windDir),
        precipIn: Number((cur.precipitation ?? 0).toFixed(2)),
        cloudCoverPct: Math.round(cur.cloud_cover ?? 0),
        wmoCode: wmo,
        conditionLabel: desc.label,
        skyKind: desc.kind,
        isDay: cur.is_day !== 0,
        sunriseIso: daily[0]?.sunriseIso || '',
        sunsetIso: daily[0]?.sunsetIso || '',
      },
      airQuality: {
        usAqi,
        aqiCategory: describeAqi(usAqi),
        pm25: typeof aqi?.pm2_5 === 'number' ? Number(aqi.pm2_5.toFixed(1)) : null,
        ozone: typeof aqi?.ozone === 'number' ? Math.round(aqi.ozone) : null,
        uvIndex: typeof aqi?.uv_index === 'number' ? Number(aqi.uv_index.toFixed(1)) : daily[0]?.uvMax ?? null,
      },
      pollen,
      hourly,
      daily,
      alerts,
    };

    saveWeatherLocation(loc);
    await saveCachedWeather(snapshot);
    return { snapshot, fromCache: false };
  } catch (err) {
    const cached = await loadCachedWeather();
    return {
      snapshot: cached,
      fromCache: true,
      notice: cached
        ? `Offline or timeout — showing cached forecast (${formatLastSyncedLabel(cached.syncedAt)}).`
        : (err as Error)?.message || 'Weather data unavailable offline.',
    };
  }
}
