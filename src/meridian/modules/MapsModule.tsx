import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AdvancedMarker,
  APIProvider,
  ControlPosition,
  Map as GoogleMap,
  MapControl,
  useMap,
  useMapsLibrary,
} from '../lib/maps-shim';
import {
  BookmarkPlus,
  Car,
  Compass,
  Crosshair,
  Download,
  Flag,
  MapPin,
  Navigation,
  Navigation2,
  Radio,
  RotateCcw,
  Route as RouteIcon,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import type {GpsTrackerState} from '../hooks/useGpsTracker';
import {
  computeBearingDegrees,
  degreesToCardinal,
  type DistanceUnitSystem,
  formatCoords,
  formatDistance,
  formatDuration,
  formatSpeed,
  type GpsFix,
  haversineDistanceMeters,
  type LatLngPoint,
  loadOfflineRoutes,
  loadSavedWaypoints,
  type OfflineRoutePlan,
  type OfflineRouteStep,
  type SavedWaypoint,
  saveOfflineRoutesList,
  saveWaypointsList,
  simplifyPathPoints,
  type WaypointCategory,
} from '../lib/gpsEngine';
import { downloadVcfGeoCards } from '../../lib/auto-can-embedded-dossier';
import {speakText} from '../lib/voiceEngine';
import {playSuccessSound, playTapSound} from '../lib/haptics';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

interface MapsModuleProps {
  gps: GpsTrackerState;
  isDarkResolved: boolean;
  isCarMode?: boolean;
  soundEnabled: boolean;
  onSelectLocationForWeather?: (point: LatLngPoint, label: string) => void;
}

interface ActiveDestination {
  label: string;
  address?: string;
  location: LatLngPoint;
}

interface ComputedRouteSummary {
  distanceMeters: number;
  durationMillis: number;
  path: LatLngPoint[];
  steps: OfflineRouteStep[];
}

type MapDisplayEngine = 'auto' | 'online' | 'offline';
type RouteTravelMode = 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';

function isQuotaError(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err || '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('OverQuota')
  );
}

/**
 * Imperatively mounts Google Maps Platform's modern PlaceAutocompleteElement (CF8).
 */
const PlaceSearchControl: React.FC<{
  onPlaceSelect: (dest: ActiveDestination) => void;
}> = ({onPlaceSelect}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');
  const containerRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onPlaceSelect);
  onSelectRef.current = onPlaceSelect;

  useEffect(() => {
    if (!map || !placesLib || !containerRef.current) return;
    const autocomplete = new placesLib.PlaceAutocompleteElement();
    containerRef.current.innerHTML = '';
    containerRef.current.appendChild(autocomplete);

    const handleSelect = (e: Event) => {
      const event = e as google.maps.places.PlacePredictionSelectEvent;
      const place = event.placePrediction?.toPlace();
      if (!place) return;
      void place
        .fetchFields({
          fields: ['location', 'viewport', 'displayName', 'formattedAddress'],
        })
        .then(() => {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else if (place.location) {
            map.setCenter(place.location);
            map.setZoom(14);
          }
          if (place.location) {
            onSelectRef.current({
              label: place.displayName || place.formattedAddress || 'Selected Place',
              address: place.formattedAddress || undefined,
              location: {
                lat: place.location.lat(),
                lng: place.location.lng(),
              },
            });
          }
        })
        .catch((err: unknown) => {
          console.error('Place fetchFields error:', err);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
        });
    };

    autocomplete.addEventListener('gmp-select', handleSelect);
    return () => {
      autocomplete.removeEventListener('gmp-select', handleSelect);
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [map, placesLib]);

  return (
    <div className="m-2.5 w-[270px] sm:w-[320px] rounded-xl bg-white/95 dark:bg-slate-900/95 p-1.5 shadow-lg border border-slate-200 dark:border-slate-700">
      <div ref={containerRef} className="w-full" />
    </div>
  );
};

/**
 * Modern Routes API renderer via useMapsLibrary('routes').Route.computeRoutes().
 * Uses primitive dependency keys, shared inFlightRef, and polyline cleanup in useRef.
 */
const OnlineRouteOverlay: React.FC<{
  originKey: string;
  destinationKey: string;
  origin: LatLngPoint | null;
  destination: LatLngPoint | null;
  travelMode: RouteTravelMode;
  onRouteComputed: (summary: ComputedRouteSummary | null, errorMsg: string | null) => void;
  onLoadingChange: (loading: boolean) => void;
}> = ({
  originKey,
  destinationKey,
  origin,
  destination,
  travelMode,
  onRouteComputed,
  onLoadingChange,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;
  } | null>(null);
  const originRef = useRef(origin);
  const destRef = useRef(destination);
  const onRouteRef = useRef(onRouteComputed);
  const onLoadRef = useRef(onLoadingChange);

  originRef.current = origin;
  destRef.current = destination;
  onRouteRef.current = onRouteComputed;
  onLoadRef.current = onLoadingChange;

  useEffect(() => {
    if (!originKey || !destinationKey || !originRef.current || !destRef.current) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onLoadRef.current(false);
      onRouteRef.current(null, null);
      return;
    }

    if (!map || !routesLib) return;

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ReturnType<typeof google.maps.routes.Route.computeRoutes>;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destRef.current,
        travelMode: travelMode as google.maps.TravelModeString,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onLoadRef.current(true);

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadRef.current(false);

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onRouteRef.current(null, 'No driving route found between these locations.');
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline) => {
          polyline.setOptions({
            strokeColor: '#DC2626',
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport);
        }

        const extractedPath: LatLngPoint[] = [];
        if (Array.isArray(primaryRoute.path)) {
          primaryRoute.path.forEach((pt) => {
            if (!pt) return;
            const rawPt = pt as unknown as {
              lat: number | (() => number);
              lng: number | (() => number);
            };
            const latVal = typeof rawPt.lat === 'function' ? rawPt.lat() : rawPt.lat;
            const lngVal = typeof rawPt.lng === 'function' ? rawPt.lng() : rawPt.lng;
            if (typeof latVal === 'number' && typeof lngVal === 'number') {
              extractedPath.push({lat: latVal, lng: lngVal});
            }
          });
        }

        const steps: OfflineRouteStep[] = [];
        const firstLeg = primaryRoute.legs?.[0];
        if (firstLeg && Array.isArray(firstLeg.steps)) {
          firstLeg.steps.forEach((st) => {
            const rawInstr = st.instructions || '';
            const cleanInstr = rawInstr.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            if (cleanInstr) {
              steps.push({
                instruction: cleanInstr,
                distanceMeters: st.distanceMeters ?? 0,
              });
            }
          });
        }

        onRouteRef.current(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            path: simplifyPathPoints(extractedPath, 220),
            steps,
          },
          null,
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadRef.current(false);
        console.error('Routes computeRoutes error:', err);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onRouteRef.current(
          null,
          err instanceof Error
            ? err.message
            : 'Unable to calculate online route. Switch to Offline GPS Map for bearing guidance.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originKey, destinationKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};

/**
 * Helper to smoothly recenter GoogleMap when user taps Center on GPS.
 */
const MapCameraSync: React.FC<{centerTrigger: {lat: number; lng: number; seq: number} | null}> = ({
  centerTrigger,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !centerTrigger) return;
    map.panTo({lat: centerTrigger.lat, lng: centerTrigger.lng});
    if ((map.getZoom() ?? 0) < 14) {
      map.setZoom(15);
    }
  }, [map, centerTrigger]);
  return null;
};

/**
 * 100% Offline Automotive Tactical GPS Vector Map Canvas.
 * Renders live GPS heading cone, breadcrumb trail, saved waypoints, and saved offline routes
 * with zero internet connection—tailored for the Audi Q5 dash display.
 */
export const OfflineVectorGpsCanvas: React.FC<{
  fix: GpsFix | null;
  trail: LatLngPoint[];
  waypoints: SavedWaypoint[];
  activeTarget: LatLngPoint | null;
  activeTargetLabel?: string;
  offlineRoute: OfflineRoutePlan | null;
  units: DistanceUnitSystem;
  isDark: boolean;
  heightClass?: string;
}> = ({
  fix,
  trail,
  waypoints,
  activeTarget,
  activeTargetLabel,
  offlineRoute,
  units,
  isDark,
  heightClass = 'h-[430px] lg:h-[520px]',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rangeMeters, setRangeMeters] = useState(1600); // ~1 mile radius default

  const center: LatLngPoint = useMemo(() => {
    if (fix) return {lat: fix.lat, lng: fix.lng};
    if (activeTarget) return activeTarget;
    if (offlineRoute) return offlineRoute.origin;
    if (waypoints[0]) return {lat: waypoints[0].lat, lng: waypoints[0].lng};
    return {lat: 0, lng: 0};
  }, [fix, activeTarget, offlineRoute, waypoints]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background cockpit grid
    ctx.fillStyle = isDark ? '#070A10' : '#F1F5F9';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radiusPx = Math.min(w, h) * 0.42;
    const metersPerPixel = rangeMeters / radiusPx;

    const project = (pt: LatLngPoint): {x: number; y: number} => {
      const cosLat = Math.max(0.15, Math.cos((center.lat * Math.PI) / 180));
      const dNorthMeters = (pt.lat - center.lat) * 111320;
      const dEastMeters = (pt.lng - center.lng) * 111320 * cosLat;
      return {
        x: cx + dEastMeters / metersPerPixel,
        y: cy - dNorthMeters / metersPerPixel,
      };
    };

    // Coordinate grid lines
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.07)';
    ctx.lineWidth = 1;
    const gridStep = 48;
    for (let x = cx % gridStep; x < w; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = cy % gridStep; y < h; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Concentric range rings
    [0.33, 0.66, 1].forEach((factor, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radiusPx * factor, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 2
          ? isDark
            ? 'rgba(220, 38, 38, 0.35)'
            : 'rgba(220, 38, 38, 0.25)'
          : isDark
            ? 'rgba(148, 163, 184, 0.16)'
            : 'rgba(15, 23, 42, 0.14)';
      ctx.setLineDash(idx === 2 ? [] : [4, 5]);
      ctx.lineWidth = idx === 2 ? 1.5 : 1;
      ctx.stroke();
      ctx.setLineDash([]);

      // Distance ring label
      const labelDist = formatDistance(rangeMeters * factor, units);
      ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.65)' : 'rgba(51, 65, 85, 0.65)';
      ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(labelDist, cx, cy - radiusPx * factor + 13);
    });

    // Compass rose cardinal indicators
    ctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = '#EF4444';
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - radiusPx - 10);
    ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
    ctx.fillText('S', cx, cy + radiusPx + 18);
    ctx.fillText('E', cx + radiusPx + 14, cy + 4);
    ctx.fillText('W', cx - radiusPx - 14, cy + 4);

    // Draw saved offline route polyline if loaded
    if (offlineRoute && offlineRoute.path.length > 1) {
      ctx.beginPath();
      offlineRoute.path.forEach((pt, idx) => {
        const p = project(pt);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Draw live breadcrumb track trail
    if (trail.length > 1) {
      ctx.beginPath();
      trail.forEach((pt, idx) => {
        const p = project(pt);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = isDark ? '#38BDF8' : '#0284C7';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Draw direct bearing line to active destination
    if (fix && activeTarget) {
      const pTarget = project(activeTarget);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(pTarget.x, pTarget.y);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Draw saved waypoints
    waypoints.forEach((wp) => {
      const p = project({lat: wp.lat, lng: wp.lng});
      if (p.x < -30 || p.x > w + 30 || p.y < -30 || p.y > h + 30) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = wp.category === 'parking' ? '#F59E0B' : '#10B981';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
      ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(wp.label, p.x + 10, p.y + 4);
    });

    // Draw active destination marker
    if (activeTarget) {
      const p = project(activeTarget);
      const clampedX = Math.max(24, Math.min(w - 24, p.x));
      const clampedY = Math.max(24, Math.min(h - 24, p.y));
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (activeTargetLabel) {
        ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
        ctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(activeTargetLabel.slice(0, 26), clampedX + 12, clampedY + 4);
      }
    }

    // Draw Vehicle / GPS Position Arrow at Center
    if (fix) {
      const headingRad = (((fix.headingDeg ?? 0) - 90) * Math.PI) / 180;

      // Heading beam cone
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(headingRad + Math.PI / 2);
      const grad = ctx.createRadialGradient(0, 0, 6, 0, -56, 68);
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.38)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 68, -Math.PI * 0.68, -Math.PI * 0.32);
      ctx.closePath();
      ctx.fill();

      // Sleek vehicle chevron
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 11);
      ctx.lineTo(0, 5);
      ctx.lineTo(-10, 11);
      ctx.closePath();
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = isDark ? '#94A3B8' : '#475569';
      ctx.font = '500 13px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Tap "Start GPS" to lock your live satellite coordinates', cx, cy + 4);
    }
  }, [fix, trail, waypoints, activeTarget, activeTargetLabel, offlineRoute, rangeMeters, units, isDark, center]);

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#070A10]`}>
      <canvas ref={canvasRef} className="h-full w-full block" />

      {/* Top-left Offline Vector Mode label */}
      <div className="absolute top-3 left-3 flex items-center gap-2 rounded-lg bg-slate-950/85 border border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 backdrop-blur-md">
        <Compass className="h-3.5 w-3.5 text-red-500" />
        <span>Offline GPS Tactical Vector Map</span>
      </div>

      {/* Bottom-right Zoom Range Controls */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setRangeMeters((r) => Math.max(200, Math.round(r / 2)))}
          aria-label="Zoom in offline map"
          className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-950/90 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
        >
          <ZoomIn className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setRangeMeters((r) => Math.min(80000, Math.round(r * 2)))}
          aria-label="Zoom out offline map"
          className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-950/90 border border-slate-700 text-white hover:bg-slate-800 cursor-pointer"
        >
          <ZoomOut className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export const MapsModule: React.FC<MapsModuleProps> = ({
  gps,
  isDarkResolved,
  isCarMode = false,
  soundEnabled,
  onSelectLocationForWeather,
}) => {
  const isOnline = useOnlineStatus();
  const [engineChoice, setEngineChoice] = useState<MapDisplayEngine>('auto');
  const [travelMode, setTravelMode] = useState<RouteTravelMode>('DRIVING');
  const [waypoints, setWaypoints] = useState<SavedWaypoint[]>(() => loadSavedWaypoints());
  const [offlineRoutes, setOfflineRoutes] = useState<OfflineRoutePlan[]>(() => loadOfflineRoutes());
  const [activeDest, setActiveDest] = useState<ActiveDestination | null>(null);
  const [loadedOfflineRoute, setLoadedOfflineRoute] = useState<OfflineRoutePlan | null>(null);
  const [computedRoute, setComputedRoute] = useState<ComputedRouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [centerTrigger, setCenterTrigger] = useState<{lat: number; lng: number; seq: number} | null>(null);

  // Add custom waypoint form
  const [pinLabel, setPinLabel] = useState('');
  const [pinCategory, setPinCategory] = useState<WaypointCategory>('saved');
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const useOnlineMap =
    Boolean(MAPS_API_KEY) &&
    (engineChoice === 'online' || (engineChoice === 'auto' && isOnline));

  const speedInfo = formatSpeed(gps.fix?.speedMps ?? null, gps.units);
  const headingText = degreesToCardinal(gps.fix?.headingDeg ?? null);

  const originPoint: LatLngPoint | null = useMemo(() => {
    if (gps.fix) return {lat: gps.fix.lat, lng: gps.fix.lng};
    if (waypoints[0]) return {lat: waypoints[0].lat, lng: waypoints[0].lng};
    return null;
  }, [gps.fix, waypoints]);

  const originKey = originPoint ? `${originPoint.lat.toFixed(4)},${originPoint.lng.toFixed(4)}` : '';
  const destinationKey = activeDest
    ? `${activeDest.location.lat.toFixed(4)},${activeDest.location.lng.toFixed(4)}`
    : '';

  const directTargetStats = useMemo(() => {
    if (!gps.fix || !activeDest) return null;
    const dist = haversineDistanceMeters(
      {lat: gps.fix.lat, lng: gps.fix.lng},
      activeDest.location,
    );
    const bearing = computeBearingDegrees(
      {lat: gps.fix.lat, lng: gps.fix.lng},
      activeDest.location,
    );
    return {
      distanceLabel: formatDistance(dist, gps.units),
      bearingDeg: Math.round(bearing),
      cardinal: degreesToCardinal(bearing),
    };
  }, [gps.fix, activeDest, gps.units]);

  const handleRouteComputed = useCallback(
    (summary: ComputedRouteSummary | null, errMsg: string | null) => {
      setComputedRoute(summary);
      setRouteError(errMsg);
    },
    [],
  );

  const handleSaveCurrentPin = (category: WaypointCategory, customLabel?: string) => {
    const lat = gps.fix ? gps.fix.lat : parseFloat(manualLat);
    const lng = gps.fix ? gps.fix.lng : parseFloat(manualLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setFeedback('Start GPS first (or enter coordinates) to drop an offline pin.');
      return;
    }
    const label =
      customLabel?.trim() ||
      pinLabel.trim() ||
      (category === 'parking'
        ? `Parked Audi Q5 · ${new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`
        : `Pin ${waypoints.length + 1}`);

    const nextPin: SavedWaypoint = {
      id: `wp-${Date.now()}`,
      label,
      category,
      lat,
      lng,
      savedAt: Date.now(),
    };
    const updated =
      category === 'parking'
        ? [nextPin, ...waypoints.filter((w) => w.category !== 'parking')]
        : [nextPin, ...waypoints];
    setWaypoints(updated);
    saveWaypointsList(updated);
    setPinLabel('');
    playSuccessSound(soundEnabled);
    setFeedback(`Saved offline GPS pin "${label}".`);
  };

  const handleDeleteWaypoint = (id: string) => {
    playTapSound(soundEnabled);
    const updated = waypoints.filter((w) => w.id !== id);
    setWaypoints(updated);
    saveWaypointsList(updated);
  };

  const handleSaveDestinationAsPin = () => {
    if (!activeDest) return;
    const nextPin: SavedWaypoint = {
      id: `wp-${Date.now()}`,
      label: activeDest.label,
      category: 'saved',
      lat: activeDest.location.lat,
      lng: activeDest.location.lng,
      address: activeDest.address,
      savedAt: Date.now(),
    };
    const updated = [nextPin, ...waypoints];
    setWaypoints(updated);
    saveWaypointsList(updated);
    playSuccessSound(soundEnabled);
    setFeedback(`Saved "${activeDest.label}" to offline waypoints.`);
  };

  const handleSaveRouteForOfflineCar = () => {
    if (!computedRoute || !activeDest || !originPoint) return;
    const plan: OfflineRoutePlan = {
      id: `rt-${Date.now()}`,
      name: `To ${activeDest.label}`,
      originLabel: gps.fix ? 'GPS Start' : 'Saved Start',
      destinationLabel: activeDest.label,
      origin: originPoint,
      destination: activeDest.location,
      distanceMeters: computedRoute.distanceMeters,
      durationMillis: computedRoute.durationMillis,
      travelMode,
      path: computedRoute.path,
      steps: computedRoute.steps,
      savedAt: Date.now(),
    };
    const updated = [plan, ...offlineRoutes];
    setOfflineRoutes(updated);
    saveOfflineRoutesList(updated);
    setLoadedOfflineRoute(plan);
    playSuccessSound(soundEnabled);
    setFeedback(`Saved route to "${activeDest.label}" for 100% offline car display use.`);
  };

  const handleDeleteOfflineRoute = (id: string) => {
    playTapSound(soundEnabled);
    const updated = offlineRoutes.filter((r) => r.id !== id);
    setOfflineRoutes(updated);
    saveOfflineRoutesList(updated);
    if (loadedOfflineRoute?.id === id) setLoadedOfflineRoute(null);
  };

  const activeSteps = computedRoute?.steps ?? loadedOfflineRoute?.steps ?? [];
  const activeDistance = computedRoute?.distanceMeters ?? loadedOfflineRoute?.distanceMeters ?? null;
  const activeDuration = computedRoute?.durationMillis ?? loadedOfflineRoute?.durationMillis ?? null;

  const handleSpeakDirections = () => {
    playTapSound(soundEnabled);
    if (activeSteps.length > 0) {
      const intro = activeDest
        ? `Route to ${activeDest.label}, ${formatDistance(activeDistance ?? 0, gps.units)}, about ${formatDuration(activeDuration ?? 0)}. `
        : '';
      const stepsText = activeSteps
        .slice(0, 6)
        .map((s, i) => `Step ${i + 1}: ${s.instruction}.`)
        .join(' ');
      speakText(intro + stepsText);
    } else if (directTargetStats && activeDest) {
      speakText(
        `${activeDest.label} is ${directTargetStats.distanceLabel} away, bearing ${directTargetStats.bearingDeg} degrees ${directTargetStats.cardinal}.`,
      );
    } else if (gps.fix) {
      speakText(
        `Current GPS speed is ${speedInfo.value} ${speedInfo.unit}, heading ${headingText}.`,
      );
    } else {
      speakText('Start GPS tracking or select a destination first.');
    }
  };

  const defaultCenter: LatLngPoint = gps.fix
    ? {lat: gps.fix.lat, lng: gps.fix.lng}
    : activeDest?.location || waypoints[0]
      ? {
          lat: (activeDest?.location || waypoints[0]).lat,
          lng: (activeDest?.location || waypoints[0]).lng,
        }
      : {lat: 39.8283, lng: -98.5795};

  return (
    <div className="space-y-5">
      {/* Top GPS Telemetry Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>GPS Speed</span>
            <Car className="h-4 w-4 text-red-600 dark:text-red-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono tabular-nums">
            <span className="text-3xl font-bold text-slate-950 dark:text-white">
              {speedInfo.value}
            </span>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {speedInfo.unit}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Heading</span>
            <Compass className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-3xl font-bold text-slate-950 dark:text-white">
              {headingText}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {gps.fix?.headingDeg != null ? `${Math.round(gps.fix.headingDeg)}°` : '--'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Trip Odometer</span>
            <RouteIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
              {formatDistance(gps.tripMeters, gps.units)}
            </span>
            {gps.tripMeters > 0 && (
              <button
                type="button"
                onClick={gps.resetTrip}
                title="Reset trip odometer"
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Coordinates</span>
            <Radio className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums truncate">
            {gps.fix ? formatCoords(gps.fix.lat, gps.fix.lng) : 'No GPS lock yet'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {gps.fix
              ? `±${Math.round(gps.fix.accuracyMeters)}m${
                  gps.fix.altitudeMeters != null
                    ? ` · Alt ${
                        gps.units === 'imperial'
                          ? `${Math.round(gps.fix.altitudeMeters * 3.28084)} ft`
                          : `${Math.round(gps.fix.altitudeMeters)} m`
                      }`
                    : ''
                }`
              : gps.status === 'acquiring'
                ? 'Acquiring satellites...'
                : 'Offline GPS ready'}
          </div>
        </div>

        {/* GPS Power & Mode Control Card */}
        <div className="col-span-2 lg:col-span-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-3 flex flex-col justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              if (gps.isTracking) gps.stopTracking();
              else gps.startTracking();
            }}
            className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              gps.isTracking
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            <Crosshair className="h-4 w-4" />
            {gps.isTracking ? 'GPS Active (Pause)' : 'Start Live GPS'}
          </button>
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => handleSaveCurrentPin('parking')}
              className="flex-1 inline-flex h-8 items-center justify-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-500" />
              Park Pin
            </button>
            <button
              type="button"
              onClick={() => gps.setUnits(gps.units === 'imperial' ? 'metric' : 'imperial')}
              className="inline-flex h-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 px-2.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {gps.units === 'imperial' ? 'MPH / mi' : 'km/h / km'}
            </button>
          </div>
        </div>
      </section>

      {/* Toolbar: Online Google Maps vs Offline Car GPS Map */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          {(
            [
              {id: 'auto' as MapDisplayEngine, label: isOnline ? 'Auto (Online)' : 'Auto (Offline)'},
              {id: 'online' as MapDisplayEngine, label: 'Online Google Maps'},
              {id: 'offline' as MapDisplayEngine, label: 'Offline Car GPS Map'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setEngineChoice(tab.id);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                engineChoice === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.id === 'offline' ? (
                <WifiOff className="h-3.5 w-3.5" />
              ) : (
                <Wifi className="h-3.5 w-3.5" />
              )}
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {useOnlineMap && (
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
              {(['DRIVING', 'WALKING', 'BICYCLING'] as RouteTravelMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    playTapSound(soundEnabled);
                    setTravelMode(mode);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    travelMode === mode
                      ? 'bg-red-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {mode === 'DRIVING' ? 'Drive' : mode === 'WALKING' ? 'Walk' : 'Bike'}
                </button>
              ))}
            </div>
          )}

          {gps.fix && useOnlineMap && (
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                setCenterTrigger({
                  lat: gps.fix!.lat,
                  lng: gps.fix!.lng,
                  seq: Date.now(),
                });
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Center GPS
            </button>
          )}

          <button
            type="button"
            onClick={handleSpeakDirections}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Read Aloud
          </button>
        </div>
      </div>

      {gps.error && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          {gps.error}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {/* Main Split: Map Viewport (8 cols) + Routing, Waypoints & Offline Car Cache (4 cols) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 space-y-4">
          {useOnlineMap ? (
            <div
              className={`w-full ${
                isCarMode ? 'h-[480px] lg:h-[540px]' : 'h-[430px] lg:h-[540px]'
              } rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900`}
            >
              <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
                <GoogleMap
                  defaultCenter={defaultCenter}
                  defaultZoom={gps.fix ? 14 : 4}
                  mapId="DEMO_MAP_ID"
                  colorScheme={isDarkResolved ? 'DARK' : 'LIGHT'}
                  gestureHandling="greedy"
                  fullscreenControl={false}
                  streetViewControl={false}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  className="h-full w-full"
                >
                  <MapControl position={ControlPosition.TOP_LEFT}>
                    <PlaceSearchControl
                      onPlaceSelect={(dest) => {
                        setLoadedOfflineRoute(null);
                        setActiveDest(dest);
                        setFeedback(null);
                      }}
                    />
                  </MapControl>

                  <MapCameraSync centerTrigger={centerTrigger} />

                  {/* Live GPS Blue/Red Vehicle Beacon */}
                  {gps.fix && (
                    <AdvancedMarker
                      position={{lat: gps.fix.lat, lng: gps.fix.lng}}
                      title="Current GPS Position"
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 border-2 border-white shadow-lg">
                        <Navigation2 className="h-3.5 w-3.5 text-white fill-white" />
                      </div>
                    </AdvancedMarker>
                  )}

                  {/* Active Destination Pin */}
                  {activeDest && (
                    <AdvancedMarker
                      position={activeDest.location}
                      title={activeDest.label}
                    />
                  )}

                  {/* Saved Offline Waypoints */}
                  {waypoints.map((wp) => (
                    <AdvancedMarker
                      key={wp.id}
                      position={{lat: wp.lat, lng: wp.lng}}
                      title={wp.label}
                      onClick={() =>
                        setActiveDest({
                          label: wp.label,
                          address: wp.address,
                          location: {lat: wp.lat, lng: wp.lng},
                        })
                      }
                    >
                      <div
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-white shadow ${
                          wp.category === 'parking' ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                      >
                        <Flag className="h-3 w-3" />
                      </div>
                    </AdvancedMarker>
                  ))}

                  {/* Modern Routes API Calculation & Polyline Overlay */}
                  <OnlineRouteOverlay
                    originKey={originKey}
                    destinationKey={destinationKey}
                    origin={originPoint}
                    destination={activeDest?.location ?? null}
                    travelMode={travelMode}
                    onRouteComputed={handleRouteComputed}
                    onLoadingChange={setRouteLoading}
                  />
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <OfflineVectorGpsCanvas
              fix={gps.fix}
              trail={gps.breadcrumbTrail}
              waypoints={waypoints}
              activeTarget={activeDest?.location ?? loadedOfflineRoute?.destination ?? null}
              activeTargetLabel={activeDest?.label ?? loadedOfflineRoute?.destinationLabel}
              offlineRoute={loadedOfflineRoute}
              units={gps.units}
              isDark={isDarkResolved}
              heightClass={isCarMode ? 'h-[480px] lg:h-[540px]' : 'h-[430px] lg:h-[540px]'}
            />
          )}

          {/* Active Route / Turn-by-Turn Panel */}
          {(activeDest || loadedOfflineRoute || routeLoading || routeError) && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {loadedOfflineRoute ? 'Offline Saved Car Route' : 'Active Destination'}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white truncate">
                    {activeDest?.label || loadedOfflineRoute?.destinationLabel}
                  </h3>
                  {activeDest?.address && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeDest.address}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeDest && (
                    <button
                      type="button"
                      onClick={handleSaveDestinationAsPin}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      Save Pin
                    </button>
                  )}
                  {computedRoute && activeDest && (
                    <button
                      type="button"
                      onClick={handleSaveRouteForOfflineCar}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Save Route Offline
                    </button>
                  )}
                  {activeDest && onSelectLocationForWeather && (
                    <button
                      type="button"
                      onClick={() =>
                        onSelectLocationForWeather(activeDest.location, activeDest.label)
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Check Weather Here
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveDest(null);
                      setLoadedOfflineRoute(null);
                      setComputedRoute(null);
                      setRouteError(null);
                    }}
                    className="inline-flex h-9 items-center rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {routeLoading && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Calculating driving route...
                </div>
              )}

              {routeError && (
                <div className="text-xs text-amber-600 dark:text-amber-400">{routeError}</div>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Route Distance</div>
                  <div className="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                    {activeDistance !== null
                      ? formatDistance(activeDistance, gps.units)
                      : directTargetStats?.distanceLabel ?? '--'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Est. Drive Time</div>
                  <div className="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                    {activeDuration !== null ? formatDuration(activeDuration) : 'Direct GPS'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Compass Bearing</div>
                  <div className="font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums">
                    {directTargetStats
                      ? `${directTargetStats.bearingDeg}° ${directTargetStats.cardinal}`
                      : '--'}
                  </div>
                </div>
              </div>

              {activeSteps.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2 max-h-64 overflow-y-auto">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Turn-by-Turn Directions ({activeSteps.length} steps)
                  </div>
                  <ol className="space-y-2">
                    {activeSteps.map((st, idx) => (
                      <li
                        key={`${idx}-${st.distanceMeters}`}
                        className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-xs"
                      >
                        <span className="text-slate-800 dark:text-slate-200 leading-snug">
                          <span className="font-mono font-bold text-red-600 dark:text-red-400 mr-2">
                            {idx + 1}.
                          </span>
                          {st.instruction}
                        </span>
                        {st.distanceMeters > 0 && (
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                            {formatDistance(st.distanceMeters, gps.units)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right 4 Columns: Offline Saved Car Routes & Offline Waypoints */}
        <div className="xl:col-span-4 space-y-5">
          {/* Saved Offline Car Routes */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Navigation className="h-4 w-4 text-red-600 dark:text-red-400" />
                Offline Car Routes ({offlineRoutes.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Plan a route while online and tap &ldquo;Save Route Offline&rdquo; so your Audi Q5 dash display keeps the full path and turn list with zero cell signal.
            </p>

            {offlineRoutes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No offline routes saved yet. Search a destination on the map while online to save it here.
              </div>
            ) : (
              <div className="space-y-2">
                {offlineRoutes.map((rt) => {
                  const selected = loadedOfflineRoute?.id === rt.id;
                  return (
                    <div
                      key={rt.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border p-3 transition-colors ${
                        selected
                          ? 'border-red-500 bg-red-500/8'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setLoadedOfflineRoute(rt);
                          setActiveDest({
                            label: rt.destinationLabel,
                            location: rt.destination,
                          });
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {rt.destinationLabel}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatDistance(rt.distanceMeters, gps.units)} · {formatDuration(rt.durationMillis)} · {rt.steps.length} steps
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOfflineRoute(rt.id)}
                        aria-label={`Delete route ${rt.destinationLabel}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Offline GPS Waypoints & Parking Saver */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Offline GPS Pins ({waypoints.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  downloadVcfGeoCards(
                    waypoints.map((w) => ({
                      name: w.label,
                      lat: w.lat,
                      lng: w.lng,
                      category: w.category,
                    }))
                  );
                  setFeedback(`Exported ${Math.max(1, waypoints.length)} Audi MMI .vcf GEO card(s).`);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3 w-3" /> Audi MMI (.vcf)
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={pinLabel}
                onChange={(e) => setPinLabel(e.target.value)}
                placeholder="Label (e.g. Home, Campus Lot B, Church)"
                className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
              {!gps.fix && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="any"
                    value={manualLat}
                    onChange={(e) => setManualLat(e.target.value)}
                    placeholder="Latitude"
                    className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 font-mono text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                  <input
                    type="number"
                    step="any"
                    value={manualLng}
                    onChange={(e) => setManualLng(e.target.value)}
                    placeholder="Longitude"
                    className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 font-mono text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <select
                  value={pinCategory}
                  onChange={(e) => setPinCategory(e.target.value as WaypointCategory)}
                  className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="saved">Saved Place</option>
                  <option value="parking">Parking Spot</option>
                  <option value="home">Home</option>
                  <option value="work">Work / School</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleSaveCurrentPin(pinCategory)}
                  className="flex-1 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save GPS Pin
                </button>
              </div>
            </div>

            {waypoints.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-1">
                {waypoints.map((wp) => {
                  const dist = gps.fix
                    ? formatDistance(
                        haversineDistanceMeters({lat: gps.fix.lat, lng: gps.fix.lng}, wp),
                        gps.units,
                      )
                    : null;
                  return (
                    <div key={wp.id} className="flex items-center justify-between gap-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound(soundEnabled);
                          setLoadedOfflineRoute(null);
                          setActiveDest({
                            label: wp.label,
                            address: wp.address,
                            location: {lat: wp.lat, lng: wp.lng},
                          });
                          setCenterTrigger({lat: wp.lat, lng: wp.lng, seq: Date.now()});
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {wp.label}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {wp.category}
                          {dist ? ` · ${dist}` : ` · ${wp.lat.toFixed(3)}, ${wp.lng.toFixed(3)}`}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWaypoint(wp.id)}
                        aria-label={`Delete waypoint ${wp.label}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
