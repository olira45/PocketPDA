import {useCallback, useEffect, useRef, useState} from 'react';
import {
  computeBearingDegrees,
  type DistanceUnitSystem,
  type GpsFix,
  haversineDistanceMeters,
  type LatLngPoint,
  loadLastGpsFix,
  loadUnitSystem,
  saveLastGpsFix,
  saveUnitSystem,
} from '../lib/gpsEngine';

export interface GpsTrackerState {
  fix: GpsFix | null;
  status: 'idle' | 'acquiring' | 'locked' | 'denied' | 'unavailable';
  error: string | null;
  isTracking: boolean;
  tripMeters: number;
  breadcrumbTrail: LatLngPoint[];
  units: DistanceUnitSystem;
  startTracking: () => void;
  stopTracking: () => void;
  requestSingleFix: () => void;
  resetTrip: () => void;
  setUnits: (u: DistanceUnitSystem) => void;
}

export function useGpsTracker(autoStart = false): GpsTrackerState {
  const [fix, setFix] = useState<GpsFix | null>(() => loadLastGpsFix());
  const [status, setStatus] = useState<GpsTrackerState['status']>(() =>
    loadLastGpsFix() ? 'idle' : 'idle',
  );
  const [error, setError] = useState<string | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [tripMeters, setTripMeters] = useState(0);
  const [breadcrumbTrail, setBreadcrumbTrail] = useState<LatLngPoint[]>(() => {
    const cached = loadLastGpsFix();
    return cached ? [{lat: cached.lat, lng: cached.lng}] : [];
  });
  const [units, setUnitsState] = useState<DistanceUnitSystem>(() => loadUnitSystem());

  const watchIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<GpsFix | null>(loadLastGpsFix());

  const setUnits = useCallback((next: DistanceUnitSystem) => {
    setUnitsState(next);
    saveUnitSystem(next);
  }, []);

  const handlePosition = useCallback((pos: GeolocationPosition) => {
    const {latitude, longitude, accuracy, speed, heading, altitude} = pos.coords;
    const now = pos.timestamp || Date.now();
    const prev = lastPointRef.current;

    let derivedSpeed = typeof speed === 'number' && Number.isFinite(speed) ? speed : null;
    let derivedHeading = typeof heading === 'number' && Number.isFinite(heading) ? heading : null;

    if (prev) {
      const dist = haversineDistanceMeters(
        {lat: prev.lat, lng: prev.lng},
        {lat: latitude, lng: longitude},
      );
      const dtSec = Math.max(0.5, (now - prev.timestamp) / 1000);
      // Filter GPS jitter below 4 meters unless moving steadily
      if (dist >= 4 && dist < 5000) {
        setTripMeters((t) => t + dist);
        setBreadcrumbTrail((trail) => {
          const last = trail[trail.length - 1];
          if (
            last &&
            haversineDistanceMeters(last, {lat: latitude, lng: longitude}) < 5
          ) {
            return trail;
          }
          return [...trail.slice(-240), {lat: latitude, lng: longitude}];
        });
        if (derivedSpeed === null && dtSec <= 30) {
          derivedSpeed = dist / dtSec;
        }
        if (derivedHeading === null) {
          derivedHeading = computeBearingDegrees(
            {lat: prev.lat, lng: prev.lng},
            {lat: latitude, lng: longitude},
          );
        }
      }
    } else {
      setBreadcrumbTrail([{lat: latitude, lng: longitude}]);
    }

    const nextFix: GpsFix = {
      lat: latitude,
      lng: longitude,
      accuracyMeters: Number.isFinite(accuracy) ? accuracy : 0,
      speedMps: derivedSpeed,
      headingDeg: derivedHeading,
      altitudeMeters: typeof altitude === 'number' && Number.isFinite(altitude) ? altitude : null,
      timestamp: now,
    };

    lastPointRef.current = nextFix;
    saveLastGpsFix(nextFix);
    setFix(nextFix);
    setStatus('locked');
    setError(null);
  }, []);

  const handleError = useCallback((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      setStatus('denied');
      setError('Location permission denied. Allow GPS access in your browser settings.');
      setIsTracking(false);
    } else if (err.code === err.POSITION_UNAVAILABLE) {
      setStatus('unavailable');
      setError('GPS signal unavailable right now. Move near a window or outdoors for satellite lock.');
    } else {
      setError('GPS fix timed out. Still waiting for satellite lock...');
    }
  }, []);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('This device browser does not expose hardware GPS geolocation.');
      return;
    }
    if (watchIdRef.current !== null) return;
    setStatus('acquiring');
    setError(null);
    setIsTracking(true);
    watchIdRef.current = navigator.geolocation.watchPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000,
    });
  }, [handlePosition, handleError]);

  const requestSingleFix = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable');
      setError('This device browser does not expose hardware GPS geolocation.');
      return;
    }
    setStatus('acquiring');
    setError(null);
    navigator.geolocation.getCurrentPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 12000,
    });
  }, [handlePosition, handleError]);

  const resetTrip = useCallback(() => {
    setTripMeters(0);
    setBreadcrumbTrail(fix ? [{lat: fix.lat, lng: fix.lng}] : []);
  }, [fix]);

  useEffect(() => {
    if (autoStart) {
      startTracking();
    }
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [autoStart, startTracking]);

  return {
    fix,
    status,
    error,
    isTracking,
    tripMeters,
    breadcrumbTrail,
    units,
    startTracking,
    stopTracking,
    requestSingleFix,
    resetTrip,
    setUnits,
  };
}
