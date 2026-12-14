export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface GpsFix {
  lat: number;
  lng: number;
  accuracyMeters: number;
  speedMps: number | null;
  headingDeg: number | null;
  altitudeMeters: number | null;
  timestamp: number;
}

export type WaypointCategory = 'parking' | 'home' | 'work' | 'saved' | 'emergency';

export interface SavedWaypoint {
  id: string;
  label: string;
  category: WaypointCategory;
  lat: number;
  lng: number;
  address?: string;
  notes?: string;
  savedAt: number;
}

export interface OfflineRouteStep {
  instruction: string;
  distanceMeters: number;
}

export interface OfflineRoutePlan {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  origin: LatLngPoint;
  destination: LatLngPoint;
  distanceMeters: number;
  durationMillis: number;
  travelMode: 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';
  path: LatLngPoint[];
  steps: OfflineRouteStep[];
  savedAt: number;
}

const WAYPOINTS_KEY = 'meridian_offline_waypoints_v1';
const ROUTES_KEY = 'meridian_offline_routes_v1';
const LAST_FIX_KEY = 'meridian_last_gps_fix_v1';
const UNIT_PREF_KEY = 'meridian_nav_units_v1';

export type DistanceUnitSystem = 'imperial' | 'metric';

export function loadUnitSystem(): DistanceUnitSystem {
  try {
    const raw = localStorage.getItem(UNIT_PREF_KEY);
    return raw === 'metric' ? 'metric' : 'imperial';
  } catch {
    return 'imperial';
  }
}

export function saveUnitSystem(units: DistanceUnitSystem): void {
  try {
    localStorage.setItem(UNIT_PREF_KEY, units);
  } catch {
    // ignore storage limits
  }
}

export function loadSavedWaypoints(): SavedWaypoint[] {
  try {
    const raw = localStorage.getItem(WAYPOINTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedWaypoint[]) : [];
  } catch {
    return [];
  }
}

export function saveWaypointsList(items: SavedWaypoint[]): void {
  try {
    localStorage.setItem(WAYPOINTS_KEY, JSON.stringify(items.slice(0, 80)));
  } catch {
    // ignore storage errors
  }
}

export function loadOfflineRoutes(): OfflineRoutePlan[] {
  try {
    const raw = localStorage.getItem(ROUTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineRoutePlan[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineRoutesList(routes: OfflineRoutePlan[]): void {
  try {
    // Keep up to 20 offline routes for car display navigation
    localStorage.setItem(ROUTES_KEY, JSON.stringify(routes.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
}

export function loadLastGpsFix(): GpsFix | null {
  try {
    const raw = localStorage.getItem(LAST_FIX_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GpsFix;
    if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastGpsFix(fix: GpsFix): void {
  try {
    localStorage.setItem(LAST_FIX_KEY, JSON.stringify(fix));
  } catch {
    // ignore storage errors
  }
}

/**
 * Haversine great-circle distance in meters between two WGS-84 coordinates.
 */
export function haversineDistanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Initial forward compass bearing in degrees [0, 360) from point A to point B.
 */
export function computeBearingDegrees(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const dLng = toRad(b.lng - a.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function degreesToCardinal(deg: number | null): string {
  if (deg === null || !Number.isFinite(deg)) return '--';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx];
}

export function formatSpeed(speedMps: number | null, units: DistanceUnitSystem): {value: number; unit: string} {
  const mps = typeof speedMps === 'number' && Number.isFinite(speedMps) && speedMps > 0.4 ? speedMps : 0;
  if (units === 'metric') {
    return {value: Math.round(mps * 3.6), unit: 'km/h'};
  }
  return {value: Math.round(mps * 2.236936), unit: 'MPH'};
}

export function formatDistance(meters: number, units: DistanceUnitSystem): string {
  if (!Number.isFinite(meters) || meters < 0) return '--';
  if (units === 'metric') {
    if (meters < 1000) return `${Math.round(meters)} m`;
    return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
  }
  const miles = meters / 1609.344;
  if (miles < 0.2) {
    return `${Math.round(meters * 3.28084)} ft`;
  }
  return `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
}

export function formatDuration(durationMillis: number): string {
  if (!Number.isFinite(durationMillis) || durationMillis <= 0) return '--';
  const totalMin = Math.max(1, Math.round(durationMillis / 60000));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs === 0) return `${mins} min`;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

export function formatCoords(lat: number, lng: number): string {
  const latHem = lat >= 0 ? 'N' : 'S';
  const lngHem = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latHem}, ${Math.abs(lng).toFixed(5)}° ${lngHem}`;
}

/**
 * Downsample a dense polyline array to at most maxPoints for lightweight offline storage.
 */
export function simplifyPathPoints(points: LatLngPoint[], maxPoints = 220): LatLngPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const out: LatLngPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(points[Math.min(points.length - 1, Math.round(i * step))]);
  }
  return out;
}
