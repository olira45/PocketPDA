/**
 * ============================================================================
 * UNIVERSAL DISPLAY & CAPABILITY ENGINE — MARK VII ("NOSTALGIA" v7.0.0)
 * Target: src/lib/display-engine.ts
 * Decouples ergonomic formFactor from pixel-budget renderTier (1080p/720p/480p),
 * handles 100% automatic 4-face hardware self-detection, and manages Cabin Night.
 * ============================================================================
 */
import { useEffect, useState } from 'react';
import type { OSModality } from './tinpet-os';

export type RenderTier = '1080p' | '720p' | '480p';
export type RenderTierOverride = 'auto' | RenderTier;
export type CabinNightOverride = 'auto' | 'on' | 'off';
export type FormFactor =
  | 'PHONE'
  | 'TABLET'
  | 'CAR_COMPACT'
  | 'CAR_HD'
  | 'DESKTOP_WEB'
  | 'TV_10FT';
export type AspectBucket = 'portrait' | 'standard' | 'wide' | 'ultrawide';

export interface DisplayProfile {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly effectiveWidth: number;
  readonly effectiveHeight: number;
  readonly formFactor: FormFactor;
  readonly renderTier: RenderTier;
  readonly renderTierOverride: RenderTierOverride;
  readonly aspectBucket: AspectBucket;
  readonly targetCanvasDpr: number;
  readonly isCoarsePointer: boolean;
  readonly modality: string;
  readonly cabinNightActive: boolean;
  readonly cabinNightOverride: CabinNightOverride;
  readonly sunsetMinutes: number;
}

const TIER_OVERRIDE_KEY = 'pocket_pda_colossal_render_tier_v1';
const NIGHT_OVERRIDE_KEY = 'pocket_pda_colossal_cabin_night_v1';
const DEFAULT_SUNSET_MINUTES = 16 * 60 + 48; // 4:48 PM Parkway Village default

let activeModality = 'POCKET_PDA';
let sunsetMinutes = DEFAULT_SUNSET_MINUTES;
let listeners = new Set<(profile: DisplayProfile) => void>();
let lastAppliedAttrs: Record<string, string> = {};

function readTierOverride(): RenderTierOverride {
  if (typeof localStorage === 'undefined') return 'auto';
  const raw = localStorage.getItem(TIER_OVERRIDE_KEY);
  return raw === '1080p' || raw === '720p' || raw === '480p' ? raw : 'auto';
}

function readNightOverride(): CabinNightOverride {
  if (typeof localStorage === 'undefined') return 'auto';
  const raw = localStorage.getItem(NIGHT_OVERRIDE_KEY);
  return raw === 'on' || raw === 'off' ? raw : 'auto';
}

function resolveCabinNight(override: CabinNightOverride, sunsetMins: number): boolean {
  if (override === 'on') return true;
  if (override === 'off') return false;
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= sunsetMins || mins < 6 * 60 + 30;
}

function classifyAspect(width: number, height: number): AspectBucket {
  if (height <= 0) return 'wide';
  const ratio = width / height;
  if (ratio < 0.9) return 'portrait';
  if (ratio <= 1.55) return 'standard'; // 4:3 iPad, 3:2 Pixelbook
  if (ratio <= 2.05) return 'wide';     // 16:9 / 16:10
  return 'ultrawide';                   // 20:9 phones, 1920x720 Audi retrofit
}

function detectCoarsePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

function detectFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: fine)').matches;
}

export function isCarDashHardware(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode')?.toLowerCase() === 'car') return true;
  } catch {}
  // SD card localhost boot (127.0.0.1:4173 or ?car=1)
  if (
    (window.location.hostname === '127.0.0.1' && window.location.port === '4173') ||
    (window.location.hostname === 'localhost' && window.location.port === '4173')
  ) {
    return true;
  }
  const w = window.innerWidth;
  const h = window.innerHeight;
  // Exact wide car dash dimensions (800x480 / 1920x720)
  if ((w === 800 && h === 480) || (w === 1920 && h === 720)) {
    return true;
  }
  return false;
}

export function isTvLeanbackHardware(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const m = params.get('mode')?.toLowerCase();
    if (m === 'tv' || params.get('tv') === '1') return true;
    const w = window as unknown as { AndroidBridge?: { isTvDevice?: () => boolean } };
    if (w.AndroidBridge?.isTvDevice?.()) return true;
  } catch {}
  if (
    typeof navigator !== 'undefined' &&
    /Android.*(TV|BRAVIA|SHIELD|ADT-|AFT|Leanback)|GoogleTV|Leanback/i.test(navigator.userAgent)
  ) {
    return true;
  }
  return false;
}

/**
 * 100% Automatic Hardware Self-Detection for Mark VII — Nostalgia:
 * - CAR_DESK: SD card localhost (127.0.0.1:4173) or wide car dash (800x480 / 1920x720) or ?mode=car
 * - SHIELD_TV_10FT: Android TV / Leanback UA or ?mode=tv
 * - POCKET_PDA: Coarse touchscreen (Phone <600px min dim, Tablet >=600px min dim) or ?mode=phone / ?mode=tablet
 * - POCKET_STATION_DOCK: Fine mouse/trackpad (Pixelbook Go / Desktop) or ?mode=web
 */
export function detectAutomaticHardwareModality(): OSModality {
  if (typeof window === 'undefined') return 'POCKET_PDA';
  try {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode')?.toLowerCase();
    if (mode === 'car') return 'CAR_DESK';
    if (mode === 'tv') return 'SHIELD_TV_10FT';
    if (mode === 'phone' || mode === 'tablet' || mode === 'pda') return 'POCKET_PDA';
    if (mode === 'web' || mode === 'desktop') return 'POCKET_STATION_DOCK';
  } catch {}

  if (isCarDashHardware()) return 'CAR_DESK';
  if (isTvLeanbackHardware()) return 'SHIELD_TV_10FT';

  const coarse = detectCoarsePointer();
  const fine = detectFinePointer();
  if (coarse) return 'POCKET_PDA';
  if (fine) return 'POCKET_STATION_DOCK';

  return window.innerWidth >= 1024 ? 'POCKET_STATION_DOCK' : 'POCKET_PDA';
}

export function detectDisplayProfile(modality = activeModality): DisplayProfile {
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const height = typeof window !== 'undefined' ? window.innerHeight : 720;
  const dpr = typeof window !== 'undefined' ? Math.max(1, Math.min(window.devicePixelRatio || 1, 3)) : 1;
  const effectiveWidth = Math.round(width * dpr);
  const effectiveHeight = Math.round(height * dpr);
  const effectiveLong = Math.max(effectiveWidth, effectiveHeight);
  const effectiveShort = Math.min(effectiveWidth, effectiveHeight);
  const shortCss = Math.min(width, height);
  const isCoarsePointer = detectCoarsePointer();

  // 1. Ergonomic Form Factor (logical CSS pixels + pointer + modality)
  let formFactor: FormFactor;
  let urlTabletOverride = false;
  if (typeof window !== 'undefined') {
    try {
      urlTabletOverride = new URLSearchParams(window.location.search).get('mode')?.toLowerCase() === 'tablet';
    } catch {}
  }
  if (modality === 'SHIELD_TV_10FT') {
    formFactor = 'TV_10FT';
  } else if (modality === 'CAR_DESK') {
    formFactor = height <= 540 || width <= 840 ? 'CAR_COMPACT' : 'CAR_HD';
  } else if (modality === 'POCKET_STATION_DOCK') {
    formFactor = 'DESKTOP_WEB';
  } else if (urlTabletOverride) {
    formFactor = 'TABLET';
  } else if (isCoarsePointer && shortCss < 600) {
    formFactor = 'PHONE';
  } else if (isCoarsePointer && shortCss >= 600) {
    formFactor = 'TABLET';
  } else if (width >= 1024) {
    formFactor = 'DESKTOP_WEB';
  } else {
    formFactor = shortCss >= 600 ? 'TABLET' : 'PHONE';
  }

  // 2. Pixel-Budget Render Tier (effectivePixels * dpr, Safari-neutral hints)
  const renderTierOverride = readTierOverride();
  let renderTier: RenderTier;
  if (renderTierOverride !== 'auto') {
    renderTier = renderTierOverride;
  } else if (formFactor === 'CAR_COMPACT' && dpr <= 1.25) {
    renderTier = '480p';
  } else {
    // Safari/Firefox omit deviceMemory — treat undefined as neutral
    const devMem =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory
        : undefined;
    const lowRamDevice = typeof devMem === 'number' && devMem <= 2;

    if (!lowRamDevice && (effectiveLong >= 1800 || effectiveShort >= 1000)) {
      renderTier = '1080p';
    } else if (effectiveLong >= 1200 || effectiveShort >= 680) {
      renderTier = '720p';
    } else {
      renderTier = '480p';
    }
  }

  const targetCanvasDpr =
    renderTier === '1080p' ? Math.min(dpr, 2.0) : 1.0;

  const cabinNightOverride = readNightOverride();
  const cabinNightActive =
    modality === 'CAR_DESK' && resolveCabinNight(cabinNightOverride, sunsetMinutes);

  return {
    width,
    height,
    dpr,
    effectiveWidth,
    effectiveHeight,
    formFactor,
    renderTier,
    renderTierOverride,
    aspectBucket: classifyAspect(width, height),
    targetCanvasDpr,
    isCoarsePointer,
    modality,
    cabinNightActive,
    cabinNightOverride,
    sunsetMinutes,
  };
}

let currentProfile: DisplayProfile = detectDisplayProfile(activeModality);

function applyDomAttributes(profile: DisplayProfile): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const nextAttrs: Record<string, string> = {
    renderTier: profile.renderTier,
    formFactor: profile.formFactor,
    aspectBucket: profile.aspectBucket,
    modality: profile.modality,
    cabinNight: profile.cabinNightActive ? 'true' : 'false',
  };

  for (const [key, val] of Object.entries(nextAttrs)) {
    if (lastAppliedAttrs[key] !== val) {
      root.dataset[key] = val;
      lastAppliedAttrs[key] = val;
    }
  }
}

function refreshProfile(): DisplayProfile {
  const next = detectDisplayProfile(activeModality);
  currentProfile = next;
  applyDomAttributes(next);
  listeners.forEach((fn) => fn(next));
  return next;
}

export function getDisplayProfile(): DisplayProfile {
  return currentProfile;
}

export function updateDisplayModality(modality: string): DisplayProfile {
  activeModality = modality;
  return refreshProfile();
}

export function setRenderTierOverride(override: RenderTierOverride): DisplayProfile {
  if (typeof localStorage !== 'undefined') {
    if (override === 'auto') {
      localStorage.removeItem(TIER_OVERRIDE_KEY);
    } else {
      localStorage.setItem(TIER_OVERRIDE_KEY, override);
    }
  }
  return refreshProfile();
}

export function setCabinNightOverride(override: CabinNightOverride): DisplayProfile {
  if (typeof localStorage !== 'undefined') {
    if (override === 'auto') {
      localStorage.removeItem(NIGHT_OVERRIDE_KEY);
    } else {
      localStorage.setItem(NIGHT_OVERRIDE_KEY, override);
    }
  }
  return refreshProfile();
}

export function setSunsetMinutes(minutesFromMidnight: number): DisplayProfile {
  if (Number.isFinite(minutesFromMidnight) && minutesFromMidnight > 0) {
    sunsetMinutes = Math.round(minutesFromMidnight);
  }
  return refreshProfile();
}

export function subscribeDisplayProfile(listener: (profile: DisplayProfile) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function initDisplayEngine(initialModality?: string): () => void {
  if (initialModality) {
    activeModality = initialModality;
  }
  refreshProfile();

  if (typeof window === 'undefined') return () => {};

  let rafId: number | null = null;
  let timerId: number | null = null;

  const scheduleRefresh = () => {
    if (timerId !== null) window.clearTimeout(timerId);
    timerId = window.setTimeout(() => {
      timerId = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        refreshProfile();
      });
    }, 100);
  };

  window.addEventListener('resize', scheduleRefresh, { passive: true });
  window.addEventListener('orientationchange', scheduleRefresh, { passive: true });

  // Re-check sunset auto-dimmer once per minute
  const nightInterval = window.setInterval(() => {
    if (activeModality === 'CAR_DESK' && readNightOverride() === 'auto') {
      refreshProfile();
    }
  }, 60_000);

  return () => {
    window.removeEventListener('resize', scheduleRefresh);
    window.removeEventListener('orientationchange', scheduleRefresh);
    window.clearInterval(nightInterval);
    if (timerId !== null) window.clearTimeout(timerId);
    if (rafId !== null) window.cancelAnimationFrame(rafId);
  };
}

export function useDisplayProfile(): DisplayProfile {
  const [profile, setProfile] = useState<DisplayProfile>(() => getDisplayProfile());
  useEffect(() => {
    setProfile(getDisplayProfile());
    return subscribeDisplayProfile(setProfile);
  }, []);
  return profile;
}
