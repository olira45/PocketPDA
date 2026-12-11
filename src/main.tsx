import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { confirmNativeBootOk, isAndroidLocalHost } from './lib/platform-bridge';
import { migrateLocalStorageSchemaIfNeeded } from './lib/storage-migrations';
import './index.css';
import './styles/colossal-display.css';
import { initDisplayEngine, updateDisplayModality } from './lib/display-engine';
import { initPerfMonitor } from './lib/perf-monitor';
import { getTinpetRuntimeSnapshot, subscribeTinpetRuntime } from './lib/tinpet-runtime';


migrateLocalStorageSchemaIfNeeded();

// Boot Mark VI Colossal Display & Performance Engines across all 4 OS faces
initDisplayEngine(getTinpetRuntimeSnapshot().modality);
subscribeTinpetRuntime((snap) => updateDisplayModality(snap.modality));
initPerfMonitor();


async function configureRuntimeServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  if (isAndroidLocalHost()) {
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
    confirmNativeBootOk();
  }, 600);
}
