import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { migrateLocalStorageSchemaIfNeeded } from './lib/storage-migrations';
import './index.css';

migrateLocalStorageSchemaIfNeeded();

function isAndroidLocalRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as unknown as { AndroidBridge?: { isAndroidApp?: () => boolean } }).AndroidBridge;
  return Boolean(bridge?.isAndroidApp?.() || bridge || window.location.hostname === 'pocket-library.local');
}

async function configureRuntimeServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  if (isAndroidLocalRuntime()) {
    // Inside Android APK WebView (https://pocket-library.local): never register sw.js
    // and purge any legacy SW / CacheStorage so APK upgrades and OTA live bundles load immediately.
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister().catch(() => false)));
    } catch {}
    if ('caches' in window) {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k).catch(() => false)));
      } catch {}
    }
    return;
  }

  // Cloudflare Web / iOS Safari Home Screen PWA: keep service worker 100% active
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

void configureRuntimeServiceWorker();

// Flush active unsaved drafts when Android WebView or iOS Safari backgrounds
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
    }
  });
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    window.dispatchEvent(new CustomEvent('pocket-flush-drafts'));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Confirm clean React mount to Android OTA self-healing boot watchdog
if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    try {
      (window as unknown as { AndroidBridge?: { confirmBootOk?: () => void } }).AndroidBridge?.confirmBootOk?.();
    } catch {}
  }, 600);
}
