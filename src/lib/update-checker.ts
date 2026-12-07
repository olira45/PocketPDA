import { APP_VERSION } from './pda-db';

export interface RemoteVersionInfo {
  version: string;
  codename?: string;
  releaseLabel?: string;
  builtAt?: string;
}

export interface AppUpdateState {
  updateReady: boolean;
  remoteVersion: string;
  codename: string;
  bannerText: string;
  waitingSw: ServiceWorker | null;
}

export interface LiveVersionCheckReport {
  installedVersion: string;
  liveVersion: string | null;
  updateAvailable: boolean;
  online: boolean;
  sourceUrl: string;
}

const SEEN_BUILD_KEY = 'pocket-pda-seen-build-at-v1';
export const LIVE_WORKERS_VERSION_URL = 'https://pocket-library.o-lira45.workers.dev/version.json';

let updateState: AppUpdateState = {
  updateReady: false,
  remoteVersion: APP_VERSION,
  codename: 'Mark II',
  bannerText: '',
  waitingSw: null,
};

const listeners = new Set<(state: AppUpdateState) => void>();

function notifyListeners() {
  listeners.forEach(fn => {
    try {
      fn(updateState);
    } catch {}
  });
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

export function formatUpdateBannerText(version = APP_VERSION, codename = 'Mark II'): string {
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

export async function checkLiveWorkerVersion(): Promise<LiveVersionCheckReport> {
  const installedVersion = getInstalledAppVersion();
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  if (!online) {
    return {
      installedVersion,
      liveVersion: null,
      updateAvailable: false,
      online: false,
      sourceUrl: LIVE_WORKERS_VERSION_URL,
    };
  }

  let remote = await safeFetchJson<RemoteVersionInfo>(`${LIVE_WORKERS_VERSION_URL}?t=${Date.now()}`, {
    cache: 'no-store',
  });
  let sourceUrl = LIVE_WORKERS_VERSION_URL;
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
  const hasAndroidBridge = Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge);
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
      remote = await safeFetchJson<RemoteVersionInfo>(`${LIVE_WORKERS_VERSION_URL}?t=${Date.now()}`, {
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
    const codename = remote?.codename || 'Mark II';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
    }
    updateState = {
      updateReady: true,
      remoteVersion: ver,
      codename,
      bannerText: formatUpdateBannerText(ver, codename),
      waitingSw: hasAndroidBridge ? null : waitingSw,
    };
    notifyListeners();
  }
  return updateState;
}

export async function applyPendingAppUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
  const remote = await safeFetchJson<RemoteVersionInfo>(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (remote?.builtAt) {
    try {
      localStorage.setItem(SEEN_BUILD_KEY, remote.builtAt);
    } catch {}
  }

  const hasAndroidBridge = Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge);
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
  }, 2200);
  window.addEventListener('online', () => {
    void checkForAppUpdate();
  });
}
