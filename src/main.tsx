import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { migrateLocalStorageSchemaIfNeeded } from './lib/storage-migrations';
import './index.css';

migrateLocalStorageSchemaIfNeeded();

async function configureRuntimeServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const hasAndroidBridge = Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge);

  if (hasAndroidBridge) {
    // Inside Android APK WebView: never register sw.js and purge any legacy SW / cache buckets
    // so in-place APK upgrades always load newly bundled APK assets immediately.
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

  // Browser / iOS Safari Home Screen PWA: register service worker cleanly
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
