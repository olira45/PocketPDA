import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Eye,
  Gauge,
  LocateFixed,
  Maximize2,
  Minimize2,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Search,
  Sun,
  Sunrise,
  Sunset,
  Wind,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { callAndroidAsync, isRunningInAndroidApp, loadStudyPrefs } from '../lib/pda-db';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import {
  RADAR_LOOP_FRAMES,
  formatLastSyncedLabel,
  getNexradTileUrl,
  getOsmTileUrl,
  latLonToTileFraction,
  loadCachedWeather,
  loadSavedWeatherLocation,
  refreshWeatherSnapshot,
  saveWeatherLocation,
  searchWeatherCities,
  type DailyWeatherPoint,
  type SkyKind,
  type WeatherLocation,
  type WeatherSnapshot,
} from '../lib/weather-service';
import { SpatialRoomShell } from './SpatialRoomShell';
import { filterHyperLocalAlerts } from '../lib/location-alerts';

function SkyIcon({ kind, size = 18, className = '' }: { kind: SkyKind; size?: number; className?: string }) {
  switch (kind) {
    case 'sun':
      return <Sun size={size} className={className} />;
    case 'cloud':
      return <Cloud size={size} className={className} />;
    case 'fog':
      return <CloudFog size={size} className={className} />;
    case 'rain':
      return <CloudRain size={size} className={className} />;
    case 'snow':
      return <CloudSnow size={size} className={className} />;
    case 'storm':
      return <CloudLightning size={size} className={className} />;
    default:
      return <CloudSun size={size} className={className} />;
  }
}

export interface CompactWeatherBubbleProps {
  isDark: boolean;
  onOpenWeather: () => void;
}

export function CompactWeatherBubble({ isDark, onOpenWeather }: CompactWeatherBubbleProps) {
  const [loc, setLoc] = useState<WeatherLocation>(loadSavedWeatherLocation);
  const [snap, setSnap] = useState<WeatherSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadCachedWeather().then(cached => {
      if (cancelled) return;
      if (cached) {
        setSnap(cached);
        setLoc(cached.location);
      }
      const isStale = !cached || Date.now() - cached.syncedAt > 15 * 60 * 1000;
      const online = typeof navigator === 'undefined' ? false : navigator.onLine;
      if (isStale && online && !loadStudyPrefs().localOnly) {
        const targetLoc = cached?.location || loadSavedWeatherLocation();
        void refreshWeatherSnapshot(targetLoc).then(res => {
          if (!cancelled && res.snapshot) {
            setSnap(res.snapshot);
            setLoc(res.snapshot.location);
          }
        });
      }
    });

    const onUpdated = () => {
      void loadCachedWeather().then(c => {
        if (!cancelled && c) {
          setSnap(c);
          setLoc(c.location);
        }
      });
    };
    window.addEventListener('pocket-weather-updated', onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('pocket-weather-updated', onUpdated);
    };
  }, []);

  const cur = snap?.current;
  const localAlerts = useMemo(
    () =>
      snap?.alerts
        ? filterHyperLocalAlerts(snap.alerts, {
            lat: loc.lat,
            lng: loc.lon,
            state: loc.admin1,
          })
        : [],
    [snap?.alerts, loc.lat, loc.lon, loc.admin1]
  );
  const activeAlertCount = localAlerts.length;

  return (
    <button
      type="button"
      data-testid="compact-weather-bubble"
      onClick={onOpenWeather}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 ${
        isDark
          ? 'border-white/12 bg-[#1e2d26] text-[#e6e4d8]'
          : 'border-[#e4e2d8] bg-[#fffdf7] text-[#263e37]'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#3d6d7a] text-white shadow-sm">
          <SkyIcon kind={cur?.skyKind || 'partly'} size={18} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="flex items-center gap-1 truncate text-xs font-bold">
              <MapPin size={11} className="shrink-0 opacity-70" />
              {loc.name}
            </p>
            {activeAlertCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                {activeAlertCount} Alert{activeAlertCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          {cur ? (
            <div className="text-[11px] leading-snug opacity-75">
              <p>{cur.conditionLabel} · Feels {cur.feelsLikeF}°</p>
              <p className="font-medium">H {cur.highF}° · L {cur.lowF}°</p>
            </div>
          ) : (
            <p className="text-[11px] opacity-75">Tap for 10-day forecast, AQI, pollen &amp; NEXRAD radar</p>
          )}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <span className="font-display text-lg font-bold">{cur ? `${cur.tempF}°F` : '--°F'}</span>
        <span className="block text-[10px] opacity-70">Weather ›</span>
      </div>
    </button>
  );
}

/**
 * Pure-TS zero-dependency Web-Mercator Slippy Radar Map (<5 kB).
 * Layers OpenStreetMap tiles with HTTPS IEM NEXRAD 30-min loop tiles.
 */
function SlippyNexradRadar({
  lat,
  lon,
  isDark,
  localOnly,
}: {
  lat: number;
  lon: number;
  isDark: boolean;
  localOnly: boolean;
}) {
  const [zoom, setZoom] = useState(8);
  const [frameIdx, setFrameIdx] = useState<number>(RADAR_LOOP_FRAMES.length - 1);
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [pan, setPan] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const dragRef = useRef<{ startX: number; startY: number; origDx: number; origDy: number } | null>(null);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    setPan({ dx: 0, dy: 0 });
  }, [lat, lon, zoom]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setFrameIdx(prev => (prev + 1) % RADAR_LOOP_FRAMES.length);
    }, 700);
    return () => window.clearInterval(id);
  }, [playing]);

  const activeFrame = RADAR_LOOP_FRAMES[frameIdx] || RADAR_LOOP_FRAMES[RADAR_LOOP_FRAMES.length - 1];
  const center = useMemo(() => latLonToTileFraction(lat, lon, zoom), [lat, lon, zoom]);
  const tileSize = 256;
  const gridOffsets = [-1, 0, 1];
  const totalGridPx = tileSize * 3;
  const pinLeftPx = (1 + center.offsetX) * tileSize;
  const pinTopPx = (1 + center.offsetY) * tileSize;
  const baseTranslateX = -pinLeftPx + pan.dx;
  const baseTranslateY = -pinTopPx + pan.dy;

  const clampZoom = (z: number) => Math.max(6, Math.min(11, z));

  return (
    <div className="space-y-2.5 rounded-2xl border border-current/15 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold">Live HTTPS NEXRAD Radar</p>
          <p className="text-[10px] opacity-70">
            Zoom {zoom} · Frame: {activeFrame.label}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={localOnly}
            onClick={() => setPlaying(p => !p)}
            className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-45"
          >
            {playing ? <Pause size={11} /> : <Play size={11} />}
            {playing ? 'Pause' : 'Play Loop'}
          </button>
          <button
            type="button"
            aria-label="Zoom out radar"
            onClick={() => setZoom(z => clampZoom(z - 1))}
            className="rounded-full border border-current/20 p-1.5 hover:bg-black/5"
          >
            <ZoomOut size={13} />
          </button>
          <button
            type="button"
            aria-label="Zoom in radar"
            onClick={() => setZoom(z => clampZoom(z + 1))}
            className="rounded-full border border-current/20 p-1.5 hover:bg-black/5"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            aria-label={expanded ? 'Compact radar' : 'Expand radar'}
            onClick={() => setExpanded(e => !e)}
            className="rounded-full border border-current/20 p-1.5 hover:bg-black/5"
          >
            {expanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      </div>

      {localOnly ? (
        <div className="grid h-48 place-items-center rounded-xl border border-current/12 bg-black/5 p-4 text-center text-xs opacity-75">
          Strict Local-Only Mode is active — external OpenStreetMap &amp; NEXRAD radar tiles are paused.
        </div>
      ) : (
        <div
          onClick={e => {
            if (!dragRef.current && e.detail === 2) setExpanded(v => !v);
          }}
          onPointerDown={e => {
            dragRef.current = { startX: e.clientX, startY: e.clientY, origDx: pan.dx, origDy: pan.dy };
          }}
          onPointerMove={e => {
            const d = dragRef.current;
            if (!d) return;
            const nx = Math.max(-220, Math.min(220, d.origDx + (e.clientX - d.startX)));
            const ny = Math.max(-220, Math.min(220, d.origDy + (e.clientY - d.startY)));
            setPan({ dx: nx, dy: ny });
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onTouchStart={e => {
            if (e.touches.length === 2) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchRef.current = { dist: Math.hypot(dx, dy), zoom };
            }
          }}
          onTouchMove={e => {
            if (e.touches.length === 2 && pinchRef.current) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const dist = Math.hypot(dx, dy);
              if (dist > pinchRef.current.dist + 45) {
                setZoom(clampZoom(pinchRef.current.zoom + 1));
                pinchRef.current = null;
              } else if (dist < pinchRef.current.dist - 45) {
                setZoom(clampZoom(pinchRef.current.zoom - 1));
                pinchRef.current = null;
              }
            }
          }}
          onTouchEnd={() => {
            pinchRef.current = null;
          }}
          style={{ touchAction: 'none' }}
          className={`relative w-full overflow-hidden rounded-xl border border-current/15 select-none ${
            expanded ? 'h-80 sm:h-96' : 'h-56 sm:h-64'
          } ${isDark ? 'bg-[#121a16]' : 'bg-[#dfe6e2]'}`}
        >
          <div
            className="absolute left-1/2 top-1/2"
            style={{
              width: `${totalGridPx}px`,
              height: `${totalGridPx}px`,
              transform: `translate3d(${baseTranslateX}px, ${baseTranslateY}px, 0)`,
            }}
          >
            {gridOffsets.map((dy, rIdx) =>
              gridOffsets.map((dx, cIdx) => {
                const tx = center.tileX + dx;
                const ty = center.tileY + dy;
                const maxTile = Math.pow(2, zoom);
                if (ty < 0 || ty >= maxTile) return null;
                const left = cIdx * tileSize;
                const top = rIdx * tileSize;
                return (
                  <div
                    key={`${zoom}-${tx}-${ty}`}
                    style={{ left: `${left}px`, top: `${top}px`, width: `${tileSize}px`, height: `${tileSize}px` }}
                    className="absolute"
                  >
                    <img
                      src={getOsmTileUrl(zoom, tx, ty)}
                      alt=""
                      draggable={false}
                      className={`h-full w-full object-cover ${isDark ? 'brightness-75 contrast-110' : ''}`}
                    />
                    <img
                      src={getNexradTileUrl(activeFrame.layer, zoom, tx, ty)}
                      alt=""
                      draggable={false}
                      className="absolute inset-0 h-full w-full object-cover opacity-75"
                    />
                  </div>
                );
              })
            )}

            {/* Center coordinate crosshair marker */}
            <div
              style={{ left: `${pinLeftPx}px`, top: `${pinTopPx}px` }}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
            >
              <span className="block h-3.5 w-3.5 rounded-full border-2 border-white bg-[#b24b3a] shadow" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExpanded(e => !e)}
            className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-semibold text-white"
          >
            {expanded ? 'Collapse' : 'Tap to Expand'}
          </button>
        </div>
      )}

      {/* 30-min frame scrubber */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {RADAR_LOOP_FRAMES.map((fr, idx) => (
            <button
              key={fr.id}
              type="button"
              onClick={() => {
                setPlaying(false);
                setFrameIdx(idx);
              }}
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                frameIdx === idx ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
              }`}
            >
              {fr.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] opacity-65">© OpenStreetMap · IEM NEXRAD · Open-Meteo</span>
      </div>
    </div>
  );
}

function SunriseSunsetArc({ sunriseIso, sunsetIso }: { sunriseIso: string; sunsetIso: string }) {
  const sr = sunriseIso ? new Date(sunriseIso) : null;
  const ss = sunsetIso ? new Date(sunsetIso) : null;
  let progress = 0.5;
  if (sr && ss && ss.getTime() > sr.getTime()) {
    progress = Math.max(0, Math.min(1, (Date.now() - sr.getTime()) / (ss.getTime() - sr.getTime())));
  }
  const angle = Math.PI * (1 - progress);
  const cx = 70 + 50 * Math.cos(angle);
  const cy = 62 - 44 * Math.sin(angle);
  const fmt = (d: Date | null) =>
    d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '—';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 140 72" className="h-16 w-36 overflow-visible">
        <path
          d="M 20 62 A 50 44 0 0 1 120 62"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
        <line x1="12" y1="62" x2="128" y2="62" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r="5.5" fill="#d97706" />
      </svg>
      <div className="flex w-full items-center justify-between text-[10px] opacity-80">
        <span className="inline-flex items-center gap-1">
          <Sunrise size={11} /> {fmt(sr)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Sunset size={11} /> {fmt(ss)}
        </span>
      </div>
    </div>
  );
}

interface WeatherRoomProps {
  onBack: () => void;
}

export default function WeatherRoom({ onBack }: WeatherRoomProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [loc, setLoc] = useState<WeatherLocation>(loadSavedWeatherLocation);
  const [snap, setSnap] = useState<WeatherSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<WeatherLocation[]>([]);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(null);

  const localOnly = loadStudyPrefs().localOnly;

  const syncWeather = async (targetLoc: WeatherLocation) => {
    setBusy(true);
    setNotice('');
    try {
      const res = await refreshWeatherSnapshot(targetLoc);
      if (res.snapshot) {
        setSnap(res.snapshot);
        setLoc(res.snapshot.location);
        setSelectedDayIdx(0);
        window.dispatchEvent(new CustomEvent('pocket-weather-updated'));
      }
      if (res.notice) setNotice(res.notice);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void loadCachedWeather().then(cached => {
      if (cancelled) return;
      if (cached) {
        setSnap(cached);
        setLoc(cached.location);
      }
      if (!localOnly && (typeof navigator === 'undefined' || navigator.onLine)) {
        void syncWeather(cached?.location || loadSavedWeatherLocation());
      } else if (!cached) {
        setNotice('Offline with no cached forecast yet. Connect once to cache 10-day weather.');
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCitySearch(e: FormEvent) {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    if (localOnly) {
      setNotice('Strict Local-Only Mode is enabled — city search is paused.');
      return;
    }
    setBusy(true);
    try {
      const hits = await searchWeatherCities(cityQuery);
      setCityResults(hits);
      if (hits.length === 0) setNotice(`No cities found matching "${cityQuery.trim()}".`);
    } catch {
      setNotice('Could not reach Open-Meteo Geocoding API.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUseGps() {
    setBusy(true);
    setNotice('');
    try {
      let target: WeatherLocation | null = null;
      if (isRunningInAndroidApp() && window.AndroidBridge?.requestCurrentLocation) {
        const res = await callAndroidAsync<{
          ok?: boolean;
          lat?: number;
          lng?: number;
          label?: string;
          error?: string;
        }>(reqId => window.AndroidBridge?.requestCurrentLocation?.(reqId, 'coarse'), 20000);
        if (!res.ok || typeof res.lat !== 'number' || typeof res.lng !== 'number') {
          setNotice(res.error || 'Location permission was not granted.');
          setBusy(false);
          return;
        }
        target = {
          name: res.label || 'Current Location',
          lat: res.lat,
          lon: res.lng,
        };
      } else if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000 })
        );
        target = {
          name: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        };
      } else {
        setNotice('GPS geolocation is unavailable in this browser.');
        setBusy(false);
        return;
      }
      saveWeatherLocation(target);
      setLoc(target);
      await syncWeather(target);
    } catch {
      setNotice('Could not determine GPS location.');
      setBusy(false);
    }
  }

  const cardCls = isDark
    ? 'border-white/12 bg-[#1e2d26] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  const selectedDay: DailyWeatherPoint | undefined = snap?.daily?.[selectedDayIdx] || snap?.daily?.[0];
  const localAlerts = useMemo(
    () =>
      snap?.alerts
        ? filterHyperLocalAlerts(snap.alerts, {
            lat: loc.lat,
            lng: loc.lon,
            state: loc.admin1,
          })
        : [],
    [snap?.alerts, loc.lat, loc.lon, loc.admin1]
  );

  return (
    <SpatialRoomShell
      breadcrumbs={['Home', 'Weather & Radar']}
      title={`${loc.name}${loc.admin1 ? `, ${loc.admin1}` : ''}`}
      subtitle={snap ? formatLastSyncedLabel(snap.syncedAt) : t('weatherSubtitle')}
      onBack={onBack}
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleUseGps()}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
          >
            <LocateFixed size={13} /> GPS
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void syncWeather(loc)}
            className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      }
    >
      <div className="space-y-4 text-xs">
        {/* City Search Bar */}
        <form onSubmit={e => void handleCitySearch(e)} className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55" />
            <input
              type="search"
              value={cityQuery}
              onChange={e => setCityQuery(e.target.value)}
              placeholder={t('searchCityPh')}
              className={`w-full rounded-full border py-2 pl-9 pr-4 text-xs outline-none ${inputCls}`}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !cityQuery.trim()}
            className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-45"
          >
            Find City
          </button>
        </form>

        {cityResults.length > 0 && (
          <div className={`flex flex-wrap gap-1.5 rounded-2xl border p-3 ${cardCls}`}>
            {cityResults.map((hit, i) => (
              <button
                key={`${hit.name}-${hit.lat}-${i}`}
                type="button"
                onClick={() => {
                  setCityResults([]);
                  setCityQuery('');
                  saveWeatherLocation(hit);
                  setLoc(hit);
                  void syncWeather(hit);
                }}
                className="rounded-full border border-current/20 px-3 py-1 text-xs font-semibold hover:bg-[#45695a] hover:text-white"
              >
                {hit.name}
                {hit.admin1 ? `, ${hit.admin1}` : ''} {hit.country ? `(${hit.country})` : ''}
              </button>
            ))}
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-amber-600/30 bg-amber-500/10 px-3 py-2 font-medium text-amber-800 dark:text-amber-200">
            {notice}
          </div>
        )}

        {/* Active NWS Alerts (Hyper-Local Filtered) */}
        {snap && localAlerts.length > 0 && (
          <div className="space-y-2">
            {localAlerts.map(al => {
              const open = expandedAlertId === al.id;
              return (
                <div
                  key={al.id}
                  className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-rose-900 dark:text-rose-100"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedAlertId(open ? null : al.id)}
                    className="flex w-full items-start justify-between gap-2 text-left"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-600" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider">
                          NWS {al.severity} · {al.urgency}
                        </p>
                        <p className="text-sm font-bold">{al.event}</p>
                        <p className="text-[11px] opacity-90">{al.headline}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-semibold underline">{open ? 'Hide' : 'Details'}</span>
                  </button>
                  {open && (
                    <div className="mt-2 space-y-1 border-t border-rose-500/20 pt-2 text-[11px]">
                      {al.areaDesc && <p><strong>Area:</strong> {al.areaDesc}</p>}
                      {al.instruction && <p className="whitespace-pre-wrap">{al.instruction}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {snap ? (
          <>
            {/* Hero Current Readout */}
            <div className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#3d6d7a] text-white shadow">
                    <SkyIcon kind={snap.current.skyKind} size={28} />
                  </span>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-4xl font-bold">{snap.current.tempF}°F</span>
                      <span className="text-sm font-semibold">{snap.current.conditionLabel}</span>
                    </div>
                    <p className="mt-0.5 text-xs opacity-75">
                      Feels like {snap.current.feelsLikeF}°F · High {snap.current.highF}° · Low {snap.current.lowF}° · Cloud cover {snap.current.cloudCoverPct}%
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 24-Hour Scrollable Strip */}
            <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider opacity-70">24-Hour Forecast</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {snap.hourly.map(hr => (
                  <div
                    key={hr.timeIso}
                    className="flex min-w-[66px] shrink-0 flex-col items-center gap-1 rounded-xl border border-current/12 px-2 py-2 text-center"
                  >
                    <span className="text-[10px] font-bold opacity-75">{hr.hourLabel}</span>
                    <SkyIcon kind={snap.current.skyKind} size={16} />
                    <span className="text-sm font-bold">{hr.tempF}°</span>
                    <span className="text-[10px] text-sky-700 dark:text-sky-300">{hr.precipProbPct}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* 10-Day Scrollable Strip + Tappable Day Detail */}
            <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider opacity-70">
                10-Day Forecast (tap any day for details)
              </p>
              <div className="flex flex-col gap-1.5">
                {snap.daily.map((d, idx) => {
                  const active = selectedDayIdx === idx;
                  return (
                    <button
                      key={d.dateIso}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                        active ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/12 hover:bg-black/5'
                      }`}
                    >
                      <span className="w-24 shrink-0 text-xs font-bold">{d.dayLabel}</span>
                      <span className="flex items-center gap-1.5">
                        <SkyIcon kind={d.skyKind} size={16} />
                        <span className={`text-[11px] ${active ? 'text-white/85' : 'opacity-70'}`}>
                          {d.precipProbMaxPct}%
                        </span>
                      </span>
                      <span className="text-xs font-bold tabular-nums">
                        {d.highF}° / {d.lowF}°
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedDay && (
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-current/12 bg-black/[0.03] p-3 sm:grid-cols-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase opacity-65">{selectedDay.dayLabel}</p>
                    <p className="font-semibold">{selectedDay.conditionLabel}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase opacity-65">Precip Total / Prob</p>
                    <p className="font-semibold">
                      {selectedDay.precipSumIn} in · {selectedDay.precipProbMaxPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase opacity-65">Wind Max</p>
                    <p className="font-semibold">{selectedDay.windMaxMph} mph</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase opacity-65">UV Max</p>
                    <p className="font-semibold">{selectedDay.uvMax}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Telemetry Grid (Precip, Wind + Compass, Sunrise/Sunset Arc, Humidity/Dew, Pressure, Visibility) */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <CloudRain size={12} /> Precipitation
                </p>
                <p className="mt-1 font-display text-2xl font-bold">{snap.current.precipIn} in</p>
                <p className="text-[11px] opacity-75">
                  Today max prob: {snap.daily[0]?.precipProbMaxPct ?? 0}% · Sum {snap.daily[0]?.precipSumIn ?? 0} in
                </p>
              </div>

              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <Wind size={12} /> Wind &amp; Direction
                </p>
                <div className="mt-1 flex items-center justify-between">
                  <div>
                    <p className="font-display text-2xl font-bold">
                      {snap.current.windMph} mph {snap.current.windCompass}
                    </p>
                    <p className="text-[11px] opacity-75">Gusts up to {snap.current.windGustsMph} mph</p>
                  </div>
                  <svg
                    viewBox="0 0 24 24"
                    className="h-8 w-8 text-[#45695a]"
                    style={{ transform: `rotate(${snap.current.windDirectionDeg}deg)` }}
                    aria-label={`Wind direction ${snap.current.windCompass}`}
                  >
                    <path d="M12 2L17 20L12 16L7 20L12 2Z" fill="currentColor" />
                  </svg>
                </div>
              </div>

              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <Sun size={12} /> Daylight Arc
                </p>
                <SunriseSunsetArc sunriseIso={snap.current.sunriseIso} sunsetIso={snap.current.sunsetIso} />
              </div>

              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <Droplets size={12} /> Humidity &amp; Dew Point
                </p>
                <p className="mt-1 font-display text-2xl font-bold">{snap.current.humidityPct}%</p>
                <p className="text-[11px] opacity-75">Dew point: {snap.current.dewPointF}°F</p>
              </div>

              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <Gauge size={12} /> Pressure
                </p>
                <p className="mt-1 font-display text-2xl font-bold">{snap.current.pressureInHg} inHg</p>
                <p className="text-[11px] opacity-75">{snap.current.pressureHpa} hPa</p>
              </div>

              <div className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  <Eye size={12} /> Visibility
                </p>
                <p className="mt-1 font-display text-2xl font-bold">{snap.current.visibilityMiles} mi</p>
                <p className="text-[11px] opacity-75">Air Quality UV: {snap.airQuality.uvIndex ?? '—'}</p>
              </div>
            </div>

            {/* AQI + 3-Ring Pollen Cards */}
            <div className="grid gap-3 md:grid-cols-2">
              <div className={`rounded-2xl border p-4 ${cardCls}`}>
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">US EPA Air Quality</p>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {snap.airQuality.aqiCategory}
                  </span>
                </div>
                <p className="mt-1 font-display text-3xl font-bold">
                  {snap.airQuality.usAqi !== null ? `${snap.airQuality.usAqi} AQI` : '—'}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-xl bg-black/5 p-2">
                    <span className="block opacity-65">PM2.5</span>
                    <strong>{snap.airQuality.pm25 !== null ? `${snap.airQuality.pm25} µg/m³` : '—'}</strong>
                  </div>
                  <div className="rounded-xl bg-black/5 p-2">
                    <span className="block opacity-65">Ozone</span>
                    <strong>{snap.airQuality.ozone !== null ? `${snap.airQuality.ozone} µg/m³` : '—'}</strong>
                  </div>
                  <div className="rounded-xl bg-black/5 p-2">
                    <span className="block opacity-65">UV Index</span>
                    <strong>{snap.airQuality.uvIndex ?? '—'}</strong>
                  </div>
                </div>
              </div>

              <div className={`rounded-2xl border p-4 ${cardCls}`}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">Pollen Outlook</p>
                  <span className="rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#45695a] dark:text-[#b7d6c6]">
                    {snap.pollen.badgeLabel}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {snap.pollen.rings.map(ring => {
                    const radius = 22;
                    const circ = 2 * Math.PI * radius;
                    const dashOffset = circ * (1 - Math.max(0.05, Math.min(1, ring.score / 100)));
                    return (
                      <div key={ring.kind} className="flex flex-col items-center rounded-xl border border-current/12 p-2 text-center">
                        <svg viewBox="0 0 56 56" className="h-14 w-14">
                          <circle cx="28" cy="28" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="5" />
                          <circle
                            cx="28"
                            cy="28"
                            r={radius}
                            fill="none"
                            stroke="#45695a"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 28 28)"
                          />
                          <text x="28" y="31" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">
                            {ring.score}
                          </text>
                        </svg>
                        <span className="text-xs font-bold">{ring.label}</span>
                        <span className="text-[10px] opacity-75">{ring.level}</span>
                        <span className="text-[9px] opacity-65">{ring.valueLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Zero-Dependency Slippy NEXRAD Radar */}
            <SlippyNexradRadar lat={loc.lat} lon={loc.lon} isDark={isDark} localOnly={localOnly} />
          </>
        ) : (
          <div className={`rounded-2xl border p-8 text-center ${cardCls}`}>
            <CloudSun size={28} className="mx-auto opacity-55" />
            <p className="mt-2 font-display text-lg">Loading Weather Room…</p>
            <p className="mt-1 opacity-70">
              {busy ? 'Fetching Open-Meteo 10-day forecast, AQI, NWS alerts & radar…' : 'Tap Refresh above to load local weather.'}
            </p>
          </div>
        )}
      </div>
    </SpatialRoomShell>
  );
}
