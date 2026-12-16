import { toLocalDateIso, type PdaEvent } from './pda-db';
import type { NwsWeatherAlert } from './weather-service';

export type WeatherAlert = NwsWeatherAlert;

export interface CampusCoordinatePreset {
  readonly id: string;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly lat: number;
  readonly lng: number;
}

export const KNOWN_LOCAL_CAMPUSES: readonly CampusCoordinatePreset[] = [
  {
    id: 'parkway-village',
    name: 'Parkway Village',
    aliases: ['parkway village', 'lamar & getwell', 'lamar and getwell', 'home base'],
    lat: 35.0679,
    lng: -89.8781,
  },
  {
    id: 'cbu',
    name: 'Christian Brothers University (CBU)',
    aliases: ['cbu', 'christian brothers', 'buckman hall', '650 east parkway'],
    lat: 35.1264,
    lng: -89.9815,
  },
  {
    id: 'new-hope-academy',
    name: 'New Hope Christian Academy',
    aliases: ['new hope christian', 'new hope academy', 'nhca'],
    lat: 35.2073,
    lng: -89.992,
  },
  {
    id: 'binghampton-academy',
    name: 'Binghampton Christian Academy',
    aliases: ['binghampton christian', 'binghampton academy', 'bca'],
    lat: 35.1462,
    lng: -89.9647,
  },
  {
    id: 'memphis-zoo-snowden',
    name: 'Memphis Zoo / Snowden',
    aliases: ['memphis zoo', 'snowden', 'overton park', 'prentiss place'],
    lat: 35.1496,
    lng: -89.9945,
  },
];

export interface DepartureAlert {
  readonly eventId: string;
  readonly eventTitle: string;
  readonly destinationLabel: string;
  readonly startTime: string;
  readonly minutesUntilEvent: number;
  readonly distanceMiles: number;
  readonly driveMinutes: number;
  readonly bufferMinutes: number;
  readonly leaveSoon: boolean;
  readonly badgeLabel: 'Leave Soon' | 'On Track';
  readonly summary: string;
}

const EARTH_RADIUS_MILES = 3958.7613;

export function haversineMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return 0;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_MILES * c * 100) / 100;
}

export function estimateDriveMinutes(miles: number, avgMph = 32): number {
  if (!Number.isFinite(miles) || miles <= 0) return 0;
  const speed = Number.isFinite(avgMph) && avgMph > 0 ? avgMph : 32;
  return Math.max(1, Math.round((miles / speed) * 60));
}

function parseEventStartMinutes(hhmm: string): number | null {
  const m = (hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null;
  }
  return hh * 60 + mm;
}

function resolveEventDestination(
  event: PdaEvent
): { lat: number; lng: number; label: string } | null {
  if (
    event.locationTag &&
    Number.isFinite(event.locationTag.lat) &&
    Number.isFinite(event.locationTag.lng)
  ) {
    return {
      lat: event.locationTag.lat,
      lng: event.locationTag.lng,
      label: event.locationTag.label || event.location || event.title,
    };
  }
  const hay = `${event.location || ''} ${event.title || ''}`.toLowerCase();
  for (const campus of KNOWN_LOCAL_CAMPUSES) {
    if (campus.aliases.some((alias) => hay.includes(alias))) {
      return {
        lat: campus.lat,
        lng: campus.lng,
        label: event.location?.trim() || campus.name,
      };
    }
  }
  return null;
}

export function evaluateUpcomingEventDeparture(
  events: PdaEvent[],
  currentCoords?: { lat: number; lng: number; city?: string } | null,
  now: Date = new Date()
): DepartureAlert | null {
  if (
    !currentCoords ||
    !Number.isFinite(currentCoords.lat) ||
    !Number.isFinite(currentCoords.lng) ||
    !Array.isArray(events) ||
    events.length === 0
  ) {
    return null;
  }

  const todayIso = toLocalDateIso(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let bestAlert: DepartureAlert | null = null;
  for (const ev of events) {
    if (ev.date !== todayIso) continue;
    const startMins = parseEventStartMinutes(ev.startTime);
    if (startMins === null) continue;
    const minutesUntilEvent = startMins - nowMinutes;
    if (minutesUntilEvent < 0 || minutesUntilEvent > 180) continue;

    const dest = resolveEventDestination(ev);
    if (!dest) continue;

    const distanceMiles = haversineMiles(currentCoords.lat, currentCoords.lng, dest.lat, dest.lng);
    const driveMinutes = estimateDriveMinutes(distanceMiles);
    const bufferMinutes = minutesUntilEvent - driveMinutes;
    const leaveSoon = bufferMinutes <= 20;
    const badgeLabel: DepartureAlert['badgeLabel'] = leaveSoon ? 'Leave Soon' : 'On Track';

    const candidate: DepartureAlert = {
      eventId: ev.id,
      eventTitle: ev.title,
      destinationLabel: dest.label,
      startTime: ev.startTime,
      minutesUntilEvent,
      distanceMiles,
      driveMinutes,
      bufferMinutes,
      leaveSoon,
      badgeLabel,
      summary: leaveSoon
        ? `Leave Soon for "${ev.title}" (${dest.label}) — ~${distanceMiles.toFixed(1)} mi (${driveMinutes} min drive), starts in ${minutesUntilEvent} min.`
        : `"${ev.title}" (${dest.label}) is ~${distanceMiles.toFixed(1)} mi away (${driveMinutes} min drive) in ${minutesUntilEvent} min.`,
    };

    if (
      !bestAlert ||
      (candidate.leaveSoon && !bestAlert.leaveSoon) ||
      (candidate.leaveSoon === bestAlert.leaveSoon &&
        candidate.minutesUntilEvent < bestAlert.minutesUntilEvent)
    ) {
      bestAlert = candidate;
    }
  }

  return bestAlert;
}

const US_STATE_ABBR_TO_NAME: Record<string, string> = {
  AL: 'alabama',
  AK: 'alaska',
  AZ: 'arizona',
  AR: 'arkansas',
  CA: 'california',
  CO: 'colorado',
  CT: 'connecticut',
  DE: 'delaware',
  FL: 'florida',
  GA: 'georgia',
  HI: 'hawaii',
  ID: 'idaho',
  IL: 'illinois',
  IN: 'indiana',
  IA: 'iowa',
  KS: 'kansas',
  KY: 'kentucky',
  LA: 'louisiana',
  ME: 'maine',
  MD: 'maryland',
  MA: 'massachusetts',
  MI: 'michigan',
  MN: 'minnesota',
  MS: 'mississippi',
  MO: 'missouri',
  MT: 'montana',
  NE: 'nebraska',
  NV: 'nevada',
  NH: 'new hampshire',
  NJ: 'new jersey',
  NM: 'new mexico',
  NY: 'new york',
  NC: 'north carolina',
  ND: 'north dakota',
  OH: 'ohio',
  OK: 'oklahoma',
  OR: 'oregon',
  PA: 'pennsylvania',
  RI: 'rhode island',
  SC: 'south carolina',
  SD: 'south dakota',
  TN: 'tennessee',
  TX: 'texas',
  UT: 'utah',
  VT: 'vermont',
  VA: 'virginia',
  WA: 'washington',
  WV: 'west virginia',
  WI: 'wisconsin',
  WY: 'wyoming',
};

const STATE_NAME_TO_ABBR: Record<string, string> = Object.fromEntries(
  Object.entries(US_STATE_ABBR_TO_NAME).map(([abbr, name]) => [name, abbr])
);

function normalizeStateAbbr(rawState?: string): string | null {
  const clean = (rawState || '').trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (US_STATE_ABBR_TO_NAME[upper]) return upper;
  const byName = STATE_NAME_TO_ABBR[clean.toLowerCase()];
  return byName || null;
}

function inferLocalRegionFromCoords(lat: number, lng: number): { state?: string; county?: string } {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return {};
  // Shelby County / Greater Memphis bounding box
  if (lat >= 34.98 && lat <= 35.42 && lng >= -90.31 && lng <= -89.62) {
    return { state: 'TN', county: 'Shelby' };
  }
  return {};
}

function extractMentionedStates(areaText: string): Set<string> {
  const found = new Set<string>();
  const upperMatches = areaText.match(/(?:,\s*|;\s*|\b)([A-Z]{2})(?=\s*[;,]|\s*$|\s+County|\s+-)/g) ?? [];
  for (const raw of upperMatches) {
    const code = raw.replace(/[^A-Z]/g, '');
    if (US_STATE_ABBR_TO_NAME[code]) found.add(code);
  }
  const low = areaText.toLowerCase();
  for (const [name, abbr] of Object.entries(STATE_NAME_TO_ABBR)) {
    if (new RegExp(`\\b${name}\\b`, 'i').test(low)) {
      found.add(abbr);
    }
  }
  return found;
}

export function filterHyperLocalAlerts(
  alerts: WeatherAlert[],
  userCoords: { lat: number; lng: number; county?: string; state?: string }
): WeatherAlert[] {
  if (!Array.isArray(alerts) || alerts.length === 0) return [];

  const inferred = inferLocalRegionFromCoords(userCoords.lat, userCoords.lng);
  const localStateAbbr = normalizeStateAbbr(userCoords.state) || inferred.state || null;
  const localStateName = localStateAbbr ? US_STATE_ABBR_TO_NAME[localStateAbbr] : null;
  const localCounty = (userCoords.county || inferred.county || '')
    .replace(/\s+county$/i, '')
    .trim()
    .toLowerCase();

  return alerts.filter((alert) => {
    const areaDesc = (alert.areaDesc || '').trim();
    if (!areaDesc) return true;
    const areaLower = areaDesc.toLowerCase();

    if (localCounty && areaLower.includes(localCounty)) {
      return true;
    }

    const mentionedStates = extractMentionedStates(areaDesc);
    if (localStateAbbr && mentionedStates.size > 0) {
      const mentionsLocalState =
        mentionedStates.has(localStateAbbr) ||
        (localStateName ? areaLower.includes(localStateName) : false);
      if (!mentionsLocalState) {
        return false;
      }
    }

    if (localCounty) {
      const countyTokens = areaDesc
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter((s) => /\bcounty\b|\bparish\b/i.test(s));
      if (countyTokens.length > 0) {
        const matchesCounty = countyTokens.some((tok) => tok.toLowerCase().includes(localCounty));
        if (!matchesCounty) return false;
      }
    }

    return true;
  });
}
