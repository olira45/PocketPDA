import type {CaptureResolution, DeviceMode, RefreshRateTarget} from '../types/pda';

export interface ResolutionSpec {
  id: CaptureResolution;
  label: string;
  width: number;
  height: number;
  canvasScale: number;
  description: string;
}

export const RESOLUTION_SPECS: Record<CaptureResolution, ResolutionSpec> = {
  '480p': {
    id: '480p',
    label: '480p SD',
    width: 854,
    height: 480,
    canvasScale: 1,
    description: 'Fast capture & lightweight storage',
  },
  '720p': {
    id: '720p',
    label: '720p HD',
    width: 1280,
    height: 720,
    canvasScale: 1.5,
    description: 'Balanced HD clarity for daily notes',
  },
  '1080p': {
    id: '1080p',
    label: '1080p Full HD',
    width: 1920,
    height: 1080,
    canvasScale: 2,
    description: 'Razor-sharp Full HD for fine handwriting & OCR',
  },
};

export interface RefreshRateSpec {
  hz: RefreshRateTarget;
  label: string;
  subtitle: string;
}

export const REFRESH_RATE_SPECS: RefreshRateSpec[] = [
  {hz: 60, label: '60 Hz', subtitle: 'Standard 60 FPS'},
  {hz: 90, label: '90 Hz', subtitle: 'Fluid 90 FPS'},
  {hz: 120, label: 'Max Hz', subtitle: '120+ FPS Native'},
];

export interface DetectedDeviceProfile {
  deviceLabel: string;
  recommendedMode: DeviceMode;
  recommendedResolution: CaptureResolution;
  recommendedHz: RefreshRateTarget;
  measuredHz: number;
  screenWidth: number;
  screenHeight: number;
  dpr: number;
  cpuCores: number;
  memoryGb: number | null;
}

export function getEffectiveCanvasDpr(resolution: CaptureResolution = '1080p'): number {
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const spec = RESOLUTION_SPECS[resolution] ?? RESOLUTION_SPECS['1080p'];
  if (resolution === '480p') return Math.min(nativeDpr, 1);
  if (resolution === '720p') return Math.min(Math.max(nativeDpr, 1.25), 1.75);
  return Math.min(Math.max(nativeDpr, spec.canvasScale), 2.5);
}

/**
 * Builds optimal MediaTrackConstraints requesting the chosen 480p/720p/1080p
 * resolution and 60/90/120+ FPS hardware camera frame rate.
 */
export function buildCameraConstraints(
  resolution: CaptureResolution,
  refreshTarget: RefreshRateTarget,
  facingMode: 'environment' | 'user' = 'environment',
): MediaStreamConstraints {
  const spec = RESOLUTION_SPECS[resolution] ?? RESOLUTION_SPECS['1080p'];
  return {
    audio: false,
    video: {
      facingMode: {ideal: facingMode},
      width: {ideal: spec.width},
      height: {ideal: spec.height},
      frameRate: {ideal: refreshTarget, min: 30},
    },
  };
}

/**
 * Measures the device display's actual requestAnimationFrame refresh rate (Hz / FPS).
 */
export function detectDisplayRefreshRate(sampleMs = 550): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof performance === 'undefined') {
      resolve(60);
      return;
    }
    let frames = 0;
    let startTime = 0;
    let rafId = 0;

    const step = (now: number) => {
      if (startTime === 0) {
        startTime = now;
      } else {
        frames += 1;
      }
      const elapsed = now - startTime;
      if (elapsed >= sampleMs && frames >= 12) {
        const rawHz = (frames / elapsed) * 1000;
        const standard = [60, 75, 90, 120, 144, 165, 240];
        let snapped = Math.round(rawHz);
        for (const s of standard) {
          if (Math.abs(rawHz - s) <= 4.5) {
            snapped = s;
            break;
          }
        }
        resolve(Math.max(30, snapped));
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    window.setTimeout(() => {
      window.cancelAnimationFrame(rafId);
      resolve(frames > 0 ? Math.max(30, Math.round((frames / sampleMs) * 1000)) : 60);
    }, sampleMs + 350);
  });
}

/**
 * Detects device type (Phone, Tablet, Chromebook, Desktop/Laptop) synchronously
 * for instant layout selection before async Hz probing completes.
 */
export function detectDeviceFormFactor(): {
  deviceLabel: string;
  recommendedMode: DeviceMode;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {deviceLabel: 'Desktop Computer', recommendedMode: 'web'};
  }

  const ua = navigator.userAgent || '';
  const vw = window.innerWidth;
  const maxTouch = navigator.maxTouchPoints || 0;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  const isChromebook = /CrOS/i.test(ua);
  const isIPad =
    /iPad/i.test(ua) || (/Macintosh/i.test(ua) && maxTouch > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobilePhoneUA = /iPhone|iPod|Windows Phone|Mobile/i.test(ua) && !isIPad;

  if (isChromebook) {
    return {deviceLabel: 'Chromebook', recommendedMode: vw < 640 ? 'phone' : 'web'};
  }

  if (vw < 640 || (isMobilePhoneUA && vw < 768)) {
    return {
      deviceLabel: /iPhone/i.test(ua) ? 'iPhone' : isAndroid ? 'Android Phone' : 'Smartphone',
      recommendedMode: 'phone',
    };
  }

  if (isIPad || (isAndroid && !isMobilePhoneUA) || (coarsePointer && vw >= 640 && vw <= 1100)) {
    return {
      deviceLabel: isIPad ? 'iPad' : 'Tablet',
      recommendedMode: 'tablet',
    };
  }

  const osLabel = /Mac OS X/i.test(ua)
    ? 'Mac Computer'
    : /Windows/i.test(ua)
      ? 'Windows PC'
      : /Linux/i.test(ua)
        ? 'Linux Computer'
        : 'Desktop Computer';

  return {deviceLabel: osLabel, recommendedMode: 'web'};
}

/**
 * Probes the current device's real hardware capabilities (form factor, screen pixels,
 * DPR, RAM, CPU cores, and actual panel Hz) and computes optimal conditions automatically.
 */
export async function detectOptimalDeviceProfile(): Promise<DetectedDeviceProfile> {
  const {deviceLabel, recommendedMode} = detectDeviceFormFactor();
  const measuredHz = await detectDisplayRefreshRate(520);

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const screenWidth =
    typeof window !== 'undefined' ? Math.round((window.screen?.width || window.innerWidth) * dpr) : 1920;
  const screenHeight =
    typeof window !== 'undefined' ? Math.round((window.screen?.height || window.innerHeight) * dpr) : 1080;
  const longEdgePx = Math.max(screenWidth, screenHeight);

  const cpuCores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const navWithMem = navigator as Navigator & {deviceMemory?: number};
  const memoryGb = typeof navWithMem?.deviceMemory === 'number' ? navWithMem.deviceMemory : null;

  // Choose optimal refresh rate target matching the panel's true capabilities
  let recommendedHz: RefreshRateTarget = 60;
  if (measuredHz >= 110) {
    recommendedHz = 120;
  } else if (measuredHz >= 82) {
    recommendedHz = 90;
  } else {
    recommendedHz = 60;
  }

  // Choose optimal capture & canvas resolution based on real hardware display & RAM
  let recommendedResolution: CaptureResolution = '1080p';
  if ((memoryGb !== null && memoryGb <= 2) || cpuCores <= 2 || longEdgePx < 960) {
    recommendedResolution = '480p';
  } else if ((memoryGb !== null && memoryGb <= 4 && longEdgePx < 1500) || longEdgePx < 1400) {
    recommendedResolution = '720p';
  } else {
    recommendedResolution = '1080p';
  }

  return {
    deviceLabel,
    recommendedMode,
    recommendedResolution,
    recommendedHz,
    measuredHz,
    screenWidth,
    screenHeight,
    dpr: Number(dpr.toFixed(2)),
    cpuCores,
    memoryGb,
  };
}

/**
 * Applies GPU-composited high-refresh motion tuning attributes on documentElement.
 */
export function applyPerformanceAttributes(
  resolution: CaptureResolution = '1080p',
  refreshTarget: RefreshRateTarget = 90,
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.meridianRes = resolution;
  root.dataset.meridianHz = String(refreshTarget);
}
