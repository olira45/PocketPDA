import type { OSModality } from './tinpet-os';

const OMNITRIX_SESSION_KEY = 'pocket_pda_omnitrix_override_v1';
const OMNITRIX_PINNED_KEY = 'pocket_pda_omnitrix_pinned_v1';

export interface ModalityResolution {
  readonly nativeHardware: OSModality;
  readonly effectiveModality: OSModality;
  readonly overrideActive: boolean;
  readonly pinnedAcrossRestarts: boolean;
}

export function detectNativeHardwareModality(): OSModality {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'POCKET_PDA';
  }
  const ua = navigator.userAgent.toLowerCase();
  const isTv =
    ua.includes('shield') ||
    ua.includes('android tv') ||
    ua.includes('aftb') ||
    document.documentElement.dataset.tvMode === 'true';
  if (isTv) return 'SHIELD_TV_10FT';
  const isDesktop = window.innerWidth >= 1024 && !/android|iphone|ipad|mobile/i.test(ua);
  if (isDesktop) return 'POCKET_STATION_DOCK';
  return 'POCKET_PDA';
}

export function applyModalityCssTokens(modality: OSModality): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-tinpet-modality', modality);
  // Scope scaling via CSS custom properties — never mutate root font-size globally
  // so Genesis Storybook & Chalkboard remain calm and phones never lock out Settings.
  if (modality === 'SHIELD_TV_10FT') {
    root.setAttribute('data-tv-mode', 'true');
    root.style.setProperty('--tinpet-ui-scale', 'clamp(1.0, 1.12vw + 0.85, 1.28)');
    root.style.setProperty('--tinpet-overscan', 'max(16px, 3.5vw)');
    root.style.setProperty('--tinpet-focus-ring', '3px solid #f59e0b');
  } else if (modality === 'CAR_DESK') {
    root.removeAttribute('data-tv-mode');
    root.style.setProperty('--tinpet-ui-scale', '1.08');
    root.style.setProperty('--tinpet-overscan', '12px');
    root.style.setProperty('--tinpet-focus-ring', '2px solid #ef4444');
  } else {
    root.removeAttribute('data-tv-mode');
    root.style.setProperty('--tinpet-ui-scale', '1');
    root.style.setProperty('--tinpet-overscan', '0px');
    root.style.setProperty('--tinpet-focus-ring', '2px solid #10b981');
  }
}

export function getOmnitrixResolution(): ModalityResolution {
  const nativeHardware = detectNativeHardwareModality();
  if (typeof window === 'undefined') {
    return {
      nativeHardware,
      effectiveModality: nativeHardware,
      overrideActive: false,
      pinnedAcrossRestarts: false,
    };
  }
  const pinned = window.localStorage.getItem(OMNITRIX_PINNED_KEY) === 'true';
  const sessionOverride = window.sessionStorage.getItem(OMNITRIX_SESSION_KEY) as OSModality | null;
  const persistedOverride = pinned
    ? (window.localStorage.getItem(OMNITRIX_SESSION_KEY) as OSModality | null)
    : null;
  const override = sessionOverride ?? persistedOverride;
  return {
    nativeHardware,
    effectiveModality: override ?? nativeHardware,
    overrideActive: Boolean(override),
    pinnedAcrossRestarts: pinned,
  };
}

export function setOmnitrixOverride(
  modality: OSModality | null,
  pinAcrossRestarts = false,
): ModalityResolution {
  if (typeof window !== 'undefined') {
    if (modality === null) {
      window.sessionStorage.removeItem(OMNITRIX_SESSION_KEY);
      window.localStorage.removeItem(OMNITRIX_SESSION_KEY);
      window.localStorage.setItem(OMNITRIX_PINNED_KEY, 'false');
    } else {
      window.sessionStorage.setItem(OMNITRIX_SESSION_KEY, modality);
      window.localStorage.setItem(OMNITRIX_PINNED_KEY, pinAcrossRestarts ? 'true' : 'false');
      if (pinAcrossRestarts) {
        window.localStorage.setItem(OMNITRIX_SESSION_KEY, modality);
      } else {
        window.localStorage.removeItem(OMNITRIX_SESSION_KEY);
      }
    }
  }
  const resolved = getOmnitrixResolution();
  applyModalityCssTokens(resolved.effectiveModality);
  return resolved;
}
