import { APP_VERSION, callAndroidAsync, isRunningInAndroidApp } from './pda-db';

export interface RemoteVersionInfo {
  version: string;
  codename?: string;
  releaseLabel?: string;
  builtAt?: string;
}

export interface NativeOtaStatus {
  source: 'live_www' | 'apk_assets';
  version: string;
  codename: string;
  builtAt: string;
  bundleHash: string;
  apkVersion: string;
  apkBuiltAt: string;
  remoteBaseUrl: string;
  lastCheckedAt: number;
  lastUpdatedAt: number;
  lastError: string;
}

export interface OtaSyncResult {
  [key: string]: unknown;
  ok: boolean;
  updated?: boolean;
  upToDate?: boolean;
  downloadedFiles?: number;
  downloadedBytes?: number;
  activeVersion?: string;
  activeBuiltAt?: string;
  remoteVersion?: string;
  remoteBuiltAt?: string;
  codename?: string;
  source?: string;
  error?: string;
}

export interface AppUpdateState {
  updateReady: boolean;
  remoteVersion: string;
  codename: string;
  bannerText: string;
  waitingSw: ServiceWorker | null;
  otaPendingReload?: boolean;
}

export interface LiveVersionCheckReport {
  installedVersion: string;
  liveVersion: string | null;
  updateAvailable: boolean;
  online: boolean;
  sourceUrl: string;
}

const SEEN_BUILD_KEY = 'pocket-pda-seen-build-at-v1';
const OTA_ORIGIN_KEY = 'pocket-pda-ota-origin-v1';
export const DEFAULT_OTA_ORIGIN = 'https://pocket-library.o-lira45.workers.dev';
export const LIVE_WORKERS_VERSION_URL = `${DEFAULT_OTA_ORIGIN}/version.json`;

let updateState: AppUpdateState = {
  updateReady: false,
  remoteVersion: APP_VERSION,
  codename: 'Mark III',
  bannerText: '',
  waitingSw: null,
  otaPendingReload: false,
};

const listeners = new Set<(state: AppUpdateState) => void>();

function notifyListeners() {
  listeners.forEach(fn => {
    try {
      fn(updateState);
    } catch {}
  });
}

export function normalizeOtaOrigin(raw: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_OTA_ORIGIN;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function loadOtaOrigin(): string {
  try {
    const saved = localStorage.getItem(OTA_ORIGIN_KEY);
    if (saved && saved.trim()) return normalizeOtaOrigin(saved);
  } catch {}
  return DEFAULT_OTA_ORIGIN;
}

export function saveOtaOrigin(url: string): string {
  const clean = normalizeOtaOrigin(url);
  try {
    localStorage.setItem(OTA_ORIGIN_KEY, clean);
  } catch {}
  return clean;
}

export function resetOtaOrigin(): string {
  try {
    localStorage.removeItem(OTA_ORIGIN_KEY);
  } catch {}
  return DEFAULT_OTA_ORIGIN;
}

export function getNativeOtaStatus(): NativeOtaStatus | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.AndroidBridge?.getOtaStatusJson?.();
    if (!raw) return null;
    return JSON.parse(raw) as NativeOtaStatus;
  } catch {
    return null;
  }
}

/**
 * Safely fetches JSON and guards against Cloudflare SPA HTML fallback responses
 * so res.json() never throws `Unexpected token '<'`.
 */
export async function safeFetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(url, init);
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function getInstalledAppVersion(): string {
  try {
    const bridge = (window as unknown as { AndroidBridge?: { getAppVersion?: () => string } })?.AndroidBridge;
    const nativeVer = bridge?.getAppVersion?.();
    if (nativeVer && /^\d+\.\d+\.\d+/.test(nativeVer.trim())) {
      return nativeVer.trim();
    }
  } catch {}
  return APP_VERSION;
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isNewerBuildAvailable(
  remote: RemoteVersionInfo | null,
  currentVersion = APP_VERSION,
  seenBuiltAt?: string | null
): boolean {
  if (!remote?.version) return false;
  const cmp = compareSemver(remote.version, currentVersion);
  if (cmp > 0) return true;
  if (cmp === 0 && remote.builtAt && seenBuiltAt && remote.builtAt !== seenBuiltAt) {
    return Date.parse(remote.builtAt) > Date.parse(seenBuiltAt);
  }
  return false;
}

export function formatUpdateBannerText(version = APP_VERSION, codename = 'Mark III'): string {
  return `Pocket PDA — ${codename} (v${version}) update ready · Tap to Refresh (Notes & API key stay safe)`;
}

export function subscribeAppUpdate(fn: (state: AppUpdateState) => void): () => void {
  listeners.add(fn);
  fn(updateState);
  return () => {
    listeners.delete(fn);
  };
}

export function getAppUpdateState(): AppUpdateState {
  return updateState;
}

export async function syncAndroidOtaUpdate(customOrigin?: string): Promise<OtaSyncResult> {
  if (typeof window === 'undefined' || !isRunningInAndroidApp() || !window.AndroidBridge?.checkAndApplyOtaUpdate) {
    return { ok: false, error: 'Native Android OTA engine is not available in this browser.' };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, error: 'Device is offline. Connect briefly to sync the latest build.' };
  }
  const origin = normalizeOtaOrigin(customOrigin || loadOtaOrigin());
  try {
    const res = await callAndroidAsync<OtaSyncResult>(
      reqId => window.AndroidBridge?.checkAndApplyOtaUpdate?.(reqId, origin),
      60000
    );
    if (res.ok && res.updated) {
      window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
      const ver = res.remoteVersion || APP_VERSION;
      const codename = res.codename || 'Mark III';
      updateState = {
        updateReady: true,
        remoteVersion: ver,
        codename,
        bannerText: `Pocket PDA updated to latest build (v${ver}) — tap to refresh`,
        waitingSw: null,
        otaPendingReload: true,
      };
      notifyListeners();
    }
    return res;
  } catch (e) {
    return { ok: false, error: (e as Error).message || 'OTA sync timed out.' };
  }
}

export async function checkLiveWorkerVersion(): Promise<LiveVersionCheckReport> {
  const installedVersion = getInstalledAppVersion();
  const origin = loadOtaOrigin();
  const versionUrl = `${origin}/version.json`;
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!online) {
    return {
      installedVersion,
      liveVersion: null,
      updateAvailable: false,
      online: false,
      sourceUrl: versionUrl,
    };
  }

  let remote = await safeFetchJson<RemoteVersionInfo>(`${versionUrl}?t=${Date.now()}`, {
    cache: 'no-store',
  });
  let sourceUrl = versionUrl;
  if (!remote && typeof window !== 'undefined' && window.location?.origin?.startsWith('http')) {
    remote = await safeFetchJson<RemoteVersionInfo>(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    sourceUrl = '/version.json';
  }

  const liveVersion = remote?.version || null;
  const updateAvailable = Boolean(liveVersion && compareSemver(liveVersion, installedVersion) > 0);
  return {
    installedVersion,
    liveVersion,
    updateAvailable,
    online: true,
    sourceUrl,
  };
}

export async function checkForAppUpdate(): Promise<AppUpdateState> {
  if (typeof window === 'undefined') return updateState;
  const hasAndroidBridge = isRunningInAndroidApp();

  if (hasAndroidBridge && window.AndroidBridge?.checkAndApplyOtaUpdate) {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      await syncAndroidOtaUpdate();
    }
    return updateState;
  }

  let waitingSw: ServiceWorker | null = null;
  if (!hasAndroidBridge && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update().catch(() => {});
        if (reg.waiting) waitingSw = reg.waiting;
      }
    } catch {}
  }

  let remote: RemoteVersionInfo | null = null;
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    remote = await safeFetchJson<RemoteVersionInfo>(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!remote && hasAndroidBridge) {
      remote = await safeFetchJson<RemoteVersionInfo>(`${loadOtaOrigin()}/version.json?t=${Date.now()}`, {
        cache: 'no-store',
      });
    }
  }

  let seenBuiltAt: string | null = null;
  try {
    seenBuiltAt = localStorage.getItem(SEEN_BUILD_KEY);
    if (!seenBuiltAt && remote?.builtAt && compareSemver(remote.version, APP_VERSION) === 0) {
      localStorage.setItem(SEEN_BUILD_KEY, remote.builtAt);
      seenBuiltAt = remote.builtAt;
    }
  } catch {}

  const newerRemote = isNewerBuildAvailable(remote, getInstalledAppVersion(), seenBuiltAt);
  if (newerRemote || (!hasAndroidBridge && waitingSw)) {
    const ver = remote?.version || APP_VERSION;
    const codename = remote?.codename || 'Mark III';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
    }
    updateState = {
      updateReady: true,
      remoteVersion: ver,
      codename,
      bannerText: formatUpdateBannerText(ver, codename),
      waitingSw: hasAndroidBridge ? null : waitingSw,
      otaPendingReload: false,
    };
    notifyListeners();
  }
  return updateState;
}

export async function applyPendingAppUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));

  const hasAndroidBridge = isRunningInAndroidApp();
  if (hasAndroidBridge && window.AndroidBridge?.reloadLiveApp) {
    window.AndroidBridge.reloadLiveApp();
    return;
  }

  const remote = await safeFetchJson<RemoteVersionInfo>(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (remote?.builtAt) {
    try {
      localStorage.setItem(SEEN_BUILD_KEY, remote.builtAt);
    } catch {}
  }

  if (!hasAndroidBridge) {
    if (updateState.waitingSw) {
      try {
        updateState.waitingSw.postMessage({ type: 'SKIP_WAITING' });
      } catch {}
    } else if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg?.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      } catch {}
    }
  }
  window.location.reload();
}

export function initUpdateChecker(): void {
  if (typeof window === 'undefined') return;
  window.setTimeout(() => {
    void checkForAppUpdate();
  }, 2400);
  window.addEventListener('online', () => {
    void checkForAppUpdate();
  });
}
