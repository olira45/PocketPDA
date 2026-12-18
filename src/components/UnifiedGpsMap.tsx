import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Download,
  LocateFixed,
  MapPin,
  Navigation,
  ParkingCircle,
  Wifi,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { downloadVcfGeoCards, type AudiVcfGeoWaypoint } from '../lib/auto-can-embedded-dossier';
import {
  degreesToCardinal,
  haversineDistanceMeters,
  loadLastGpsFix,
  loadSavedWaypoints,
  saveLastGpsFix,
  saveWaypointsList,
  type GpsFix,
  type SavedWaypoint,
} from '../meridian/lib/gpsEngine';

const OSM_TILE_CACHE = 'pocket-pda-osm-tiles-v1';
const DEFAULT_CENTER = { lat: 35.0615, lng: -89.9082 }; // Parkway Village / Lamar & Getwell, Memphis

const MID_SOUTH_CORRIDORS: ReadonlyArray<{
  readonly name: string;
  readonly lat: number;
  readonly lng: number;
  readonly kind: 'corridor' | 'landmark';
}> = [
  { name: 'Lamar Ave & Getwell Rd', lat: 35.0615, lng: -89.9082, kind: 'corridor' },
  { name: 'Parkway Village Hub', lat: 35.0679, lng: -89.8781, kind: 'landmark' },
  { name: 'I-240 & Lamar Interchange', lat: 35.0725, lng: -89.9188, kind: 'corridor' },
  { name: 'Christian Brothers Univ.', lat: 35.1264, lng: -89.9815, kind: 'landmark' },
  { name: 'Memphis Intl (MEM)', lat: 35.0421, lng: -89.9792, kind: 'landmark' },
  { name: 'Downtown / Beale St', lat: 35.1394, lng: -90.0522, kind: 'landmark' },
  { name: 'I-40 Wolf River Bridge', lat: 35.1618, lng: -89.8691, kind: 'corridor' },
];

function latLngToTileCoords(lat: number, lng: number, zoom: number): { x: number; y: number; fracX: number; fracY: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const xFloat = ((lng + 180) / 360) * n;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const x = Math.floor(xFloat);
  const y = Math.floor(yFloat);
  return { x, y, fracX: xFloat - x, fracY: yFloat - y };
}

async function fetchCachedOsmTile(z: number, x: number, y: number): Promise<string | null> {
  const n = Math.pow(2, z);
  const wrappedX = ((x % n) + n) % n;
  if (y < 0 || y >= n) return null;
  const url = `https://tile.openstreetmap.org/${z}/${wrappedX}/${y}.png`;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(OSM_TILE_CACHE);
      const cached = await cache.match(url);
      if (cached && cached.ok) {
        const blob = await cached.blob();
        return URL.createObjectURL(blob);
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return null;
      }
      const res = await fetch(url, { mode: 'cors' });
      if (res.ok) {
        await cache.put(url, res.clone());
        const blob = await res.blob();
        return URL.createObjectURL(blob);
      }
    } catch {
      // Fallback below
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  return url;
}

export interface UnifiedGpsMapProps {
  readonly compact?: boolean;
  readonly className?: string;
  readonly onSpeedUpdate?: (mph: number) => void;
}

export const UnifiedGpsMap: React.FC<UnifiedGpsMapProps> = ({
  compact = false,
  className = '',
  onSpeedUpdate,
}) => {
  const [fix, setFix] = useState<GpsFix | null>(() => loadLastGpsFix());
  const [zoom, setZoom] = useState<number>(compact ? 14 : 13);
  const [tripMiles, setTripMiles] = useState<number>(0);
  const [waypoints, setWaypoints] = useState<SavedWaypoint[]>(() => loadSavedWaypoints());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [tracking, setTracking] = useState<boolean>(true);
  const [notice, setNotice] = useState<string>('');
  const [tileUrls, setTileUrls] = useState<Record<string, string | null>>({});

  const lastTripFixRef = useRef<GpsFix | null>(fix);
  const geoWatchIdRef = useRef<number | null>(null);
  const createdBlobUrlsRef = useRef<string[]>([]);

  const center = useMemo(
    () => ({
      lat: fix?.lat ?? DEFAULT_CENTER.lat,
      lng: fix?.lng ?? DEFAULT_CENTER.lng,
    }),
    [fix]
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const clearGeoWatch = () => {
      if (geoWatchIdRef.current !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
      geoWatchIdRef.current = null;
    };

    const syncGeoWatch = () => {
      const hidden = typeof document !== 'undefined' && document.hidden;
      if (!tracking || hidden || typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        clearGeoWatch();
        return;
      }
      if (geoWatchIdRef.current !== null) return;
      geoWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const next: GpsFix = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
            speedMps: pos.coords.speed,
            headingDeg: pos.coords.heading,
            altitudeMeters: pos.coords.altitude,
            timestamp: pos.timestamp,
          };
          if (lastTripFixRef.current) {
            const distM = haversineDistanceMeters(lastTripFixRef.current, next);
            if (distM > 10 && distM < 5000) {
              setTripMiles((m) => m + distM / 1609.344);
              lastTripFixRef.current = next;
            }
          } else {
            lastTripFixRef.current = next;
          }
          saveLastGpsFix(next);
          setFix(next);
          if (typeof next.speedMps === 'number' && Number.isFinite(next.speedMps)) {
            onSpeedUpdate?.(Math.max(0, Math.round(next.speedMps * 2.23694)));
          }
        },
        () => {
          // Keep last cached fix or Mid-South home anchor quietly offline
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
    };

    syncGeoWatch();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', syncGeoWatch);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', syncGeoWatch);
      }
      clearGeoWatch();
    };
  }, [tracking, onSpeedUpdate]);

  const tileMeta = useMemo(
    () => latLngToTileCoords(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom]
  );

  useEffect(() => {
    let cancelled = false;
    const loadGrid = async () => {
      const next: Record<string, string | null> = {};
      const promises: Promise<void>[] = [];
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const tx = tileMeta.x + dx;
          const ty = tileMeta.y + dy;
          const key = `${zoom}/${tx}/${ty}`;
          promises.push(
            fetchCachedOsmTile(zoom, tx, ty).then((resolved) => {
              if (!cancelled) {
                if (resolved?.startsWith('blob:')) createdBlobUrlsRef.current.push(resolved);
                next[key] = resolved;
              }
            })
          );
        }
      }
      await Promise.all(promises);
      if (!cancelled) setTileUrls(next);
    };
    void loadGrid();
    return () => {
      cancelled = true;
    };
  }, [zoom, tileMeta.x, tileMeta.y, isOnline]);

  useEffect(() => {
    return () => {
      for (const u of createdBlobUrlsRef.current) {
        try {
          URL.revokeObjectURL(u);
        } catch {}
      }
      createdBlobUrlsRef.current = [];
    };
  }, []);

  const speedMph = useMemo(() => {
    if (typeof fix?.speedMps === 'number' && Number.isFinite(fix.speedMps)) {
      return Math.max(0, Math.round(fix.speedMps * 2.23694));
    }
    return 0;
  }, [fix?.speedMps]);

  const headingLabel = useMemo(() => {
    if (typeof fix?.headingDeg === 'number' && Number.isFinite(fix.headingDeg)) {
      return `${degreesToCardinal(fix.headingDeg)} ${Math.round(fix.headingDeg)}°`;
    }
    return 'N 0°';
  }, [fix?.headingDeg]);

  const nearestCorridor = useMemo(() => {
    let best = MID_SOUTH_CORRIDORS[0];
    let bestDist = Infinity;
    for (const c of MID_SOUTH_CORRIDORS) {
      const d = haversineDistanceMeters(center, { lat: c.lat, lng: c.lng });
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return bestDist < 25_000 ? best.name : `${center.lat.toFixed(4)}° N, ${Math.abs(center.lng).toFixed(4)}° W`;
  }, [center]);

  const handleLocateOnce = useCallback(() => {
    setTracking(true);
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: GpsFix = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
            speedMps: pos.coords.speed,
            headingDeg: pos.coords.heading,
            altitudeMeters: pos.coords.altitude,
            timestamp: pos.timestamp,
          };
          saveLastGpsFix(next);
          setFix(next);
          setNotice('GPS lock refreshed');
        },
        () => setNotice('Using cached Mid-South anchor offline'),
        { enableHighAccuracy: true, timeout: 6000 }
      );
    }
  }, []);

  const handleParkPin = useCallback(() => {
    const newWp: SavedWaypoint = {
      id: `park-${Date.now()}`,
      label: `Parked Pin (${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`,
      category: 'parking',
      lat: center.lat,
      lng: center.lng,
      notes: nearestCorridor,
      savedAt: Date.now(),
    };
    const next = [newWp, ...waypoints];
    saveWaypointsList(next);
    setWaypoints(next);
    setNotice(`Saved parking pin at ${nearestCorridor}`);
  }, [center.lat, center.lng, nearestCorridor, waypoints]);

  const handleExportAudiVcf = useCallback(() => {
    const cards: AudiVcfGeoWaypoint[] = waypoints.map((wp) => ({
      name: wp.label,
      lat: wp.lat,
      lng: wp.lng,
      category: wp.category.toUpperCase(),
    }));
    cards.unshift({
      name: `Active Anchor · ${nearestCorridor}`,
      lat: center.lat,
      lng: center.lng,
      category: 'AUDI-Q5',
    });
    downloadVcfGeoCards(cards);
    setNotice(`Exported ${cards.length} Audi MMI .vcf waypoint(s)`);
  }, [center.lat, center.lng, nearestCorridor, waypoints]);

  const hasAnyLiveTile = Object.values(tileUrls).some(Boolean);

  return (
    <div
      data-testid="unified-gps-map"
      className={`relative flex flex-col overflow-hidden rounded-2xl border border-[#2d4036] bg-[#070d12] text-[#e6edf2] ${
        compact ? 'h-full min-h-[220px]' : 'min-h-[380px] w-full'
      } ${className}`}
    >
      {/* Top HUD */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080f16]/90 px-3 py-2 backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#173329] text-[#8fd0b0]">
            <Navigation size={14} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-[#f3f1e7]">{nearestCorridor}</p>
            <p className="truncate font-mono text-[10px] text-[#8fd0b0]">
              {center.lat.toFixed(4)}° N, {Math.abs(center.lng).toFixed(4)}° W · {headingLabel}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
          <span className="rounded-lg border border-white/15 bg-black/40 px-2 py-1 font-black text-[#e0a23b]">
            {speedMph} MPH
          </span>
          <span className="hidden rounded-lg border border-white/15 bg-black/40 px-2 py-1 text-[#8fd0b0] sm:inline">
            {tripMiles.toFixed(1)} mi
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
              isOnline && hasAnyLiveTile
                ? 'bg-emerald-950/70 text-emerald-300'
                : 'bg-amber-950/70 text-amber-300'
            }`}
          >
            {isOnline && hasAnyLiveTile ? <Wifi size={10} /> : <WifiOff size={10} />}
            {isOnline && hasAnyLiveTile ? 'OSM Dark' : 'Offline Vector'}
          </span>
        </div>
      </div>

      {/* Cartographic Map Viewport (OSM Dark Tiles + Offline Vector Fallback) */}
      <div className="relative flex-1 overflow-hidden bg-[#060b10]">
        {/* Offline Mid-South Cartographic Vector Base (always rendered cleanly behind tiles) */}
        <svg
          viewBox="0 0 600 400"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <pattern id="nav-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(143,208,176,0.08)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="600" height="400" fill="#071018" />
          <rect width="600" height="400" fill="url(#nav-grid)" />
          {/* Mississippi & Wolf River Contours */}
          <path d="M 35 0 C 55 90, 20 190, 48 290 C 60 340, 38 380, 30 400" fill="none" stroke="#183b59" strokeWidth="18" opacity="0.7" />
          <path d="M 50 110 C 180 120, 310 85, 595 105" fill="none" stroke="#15324a" strokeWidth="6" opacity="0.65" />
          {/* Highway Corridors (I-40, I-240 Loop, US-78 Lamar, Getwell) */}
          <path d="M 48 165 L 580 125" fill="none" stroke="#335347" strokeWidth="4" />
          <path d="M 140 90 C 260 65, 420 95, 460 220 C 480 310, 310 345, 165 315 C 95 295, 85 170, 140 90 Z" fill="none" stroke="#45695a" strokeWidth="3.5" />
          <path d="M 110 175 L 495 365" fill="none" stroke="#b5893a" strokeWidth="2.5" strokeDasharray="6 4" />
          <path d="M 315 65 L 315 385" fill="none" stroke="#5b7a6c" strokeWidth="2" />
          {/* Corridor Labels */}
          <text x="200" y="135" fill="#7aa895" fontSize="10" fontFamily="monospace">I-40 / MID-SOUTH</text>
          <text x="355" y="295" fill="#e0a23b" fontSize="10" fontFamily="monospace">US-78 LAMAR &amp; GETWELL</text>
          <text x="72" y="210" fill="#6b9cc4" fontSize="10" fontFamily="monospace">MISSISSIPPI R.</text>
          {/* Compass Rose */}
          <g transform="translate(555, 42)">
            <circle r="18" fill="rgba(8,15,22,0.8)" stroke="rgba(143,208,176,0.35)" />
            <text x="-4" y="-6" fill="#e0a23b" fontSize="10" fontWeight="bold">N</text>
            <path d="M 0 -4 L 4 8 L 0 5 L -4 8 Z" fill="#8fd0b0" />
          </g>
        </svg>

        {/* Keyless OpenStreetMap 3x3 Dark-Mode Tile Grid */}
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 grid h-[768px] w-[768px] grid-cols-3 grid-rows-3"
          style={{
            transform: `translate(${-(tileMeta.fracX * 256 + 256)}px, ${-(tileMeta.fracY * 256 + 256)}px)`,
            filter: 'invert(92%) hue-rotate(180deg) brightness(95%) contrast(92%) saturate(85%)',
          }}
        >
          {[-1, 0, 1].map((dy) =>
            [-1, 0, 1].map((dx) => {
              const key = `${zoom}/${tileMeta.x + dx}/${tileMeta.y + dy}`;
              const src = tileUrls[key];
              return (
                <div key={key} className="h-[256px] w-[256px]">
                  {src ? (
                    <img
                      src={src}
                      alt=""
                      crossOrigin="anonymous"
                      className="h-full w-full select-none object-cover opacity-85"
                    />
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Live GPS Center Pin & Waypoint Count */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span className="absolute h-10 w-10 animate-ping rounded-full bg-[#38bdf8]/30" />
            <span className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#0ea5e9] shadow-[0_0_16px_rgba(14,165,233,0.9)]">
              <Compass size={11} className="text-white" />
            </span>
          </div>
        </div>

        {/* Floating Zoom & Quick Controls */}
        <div className="absolute right-2.5 top-2.5 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label="Zoom in map"
            onClick={() => setZoom((z) => Math.min(17, z + 1))}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/20 bg-[#0a1219]/90 text-white hover:border-[#8fd0b0]"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            aria-label="Zoom out map"
            onClick={() => setZoom((z) => Math.max(10, z - 1))}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/20 bg-[#0a1219]/90 text-white hover:border-[#8fd0b0]"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            aria-label="Locate GPS fix"
            onClick={handleLocateOnce}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/20 bg-[#0a1219]/90 text-[#8fd0b0] hover:border-[#8fd0b0]"
          >
            <LocateFixed size={14} />
          </button>
        </div>

        {waypoints.length > 0 && (
          <div className="absolute bottom-2 left-2.5 z-10 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0a1219]/85 px-2 py-1 text-[10px] font-semibold text-[#e0a23b]">
            <MapPin size={11} />
            <span>{waypoints.length} saved pin{waypoints.length === 1 ? '' : 's'}</span>
          </div>
        )}
      </div>

      {/* Bottom Action Bar */}
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#080f16]/95 px-3 py-2">
        <span className="truncate text-[10px] text-[#9fb1be]">
          {notice || `z${zoom} · ${waypoints[0] ? `Last pin: ${waypoints[0].label}` : 'Tap Park Pin to mark vehicle'}`}
        </span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleParkPin}
            className="inline-flex items-center gap-1 rounded-lg border border-[#45695a] bg-[#14261f] px-2.5 py-1 text-[11px] font-bold text-[#8fd0b0] hover:bg-[#1a3329]"
          >
            <ParkingCircle size={12} />
            <span>Park Pin</span>
          </button>
          <button
            type="button"
            onClick={handleExportAudiVcf}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e0a23b]/50 bg-[#261d10] px-2.5 py-1 text-[11px] font-bold text-[#e0a23b] hover:bg-[#332714]"
          >
            <Download size={12} />
            <span>Audi MMI (.vcf)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
