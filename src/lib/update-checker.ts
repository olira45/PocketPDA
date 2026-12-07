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

const SEEN_BUILD_KEY = 'pocket-pda-seen-build-at-v1';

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

export function formatUpdateBannerText(version = '2.1.0', codename = 'Mark II'): string {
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

export async function checkForAppUpdate(): Promise<AppUpdateState> {
  if (typeof window === 'undefined') return updateState;
  let waitingSw: ServiceWorker | null = null;

  if ('serviceWorker' in navigator) {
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
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        remote = (await res.json()) as RemoteVersionInfo;
      }
    } catch {}
  }

  let seenBuiltAt: string | null = null;
  try {
    seenBuiltAt = localStorage.getItem(SEEN_BUILD_KEY);
    if (!seenBuiltAt && remote?.builtAt && compareSemver(remote.version, APP_VERSION) === 0) {
      localStorage.setItem(SEEN_BUILD_KEY, remote.builtAt);
      seenBuiltAt = remote.builtAt;
    }
  } catch {}

  const newerRemote = isNewerBuildAvailable(remote, APP_VERSION, seenBuiltAt);
  if (newerRemote || waitingSw) {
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
      waitingSw,
    };
    notifyListeners();
  }
  return updateState;
}

export async function applyPendingAppUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const remote = (await res.json()) as RemoteVersionInfo;
      if (remote.builtAt) localStorage.setItem(SEEN_BUILD_KEY, remote.builtAt);
    }
  } catch {}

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
  window.setTimeout(() => window.location.reload(), 350);
}

let checkerStarted = false;

export function initUpdateChecker(): void {
  if (checkerStarted || typeof window === 'undefined') return;
  checkerStarted = true;
  window.setTimeout(() => {
    void checkForAppUpdate();
  }, 1800);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void checkForAppUpdate();
    }
  });
}
