// Stamped dist/sw.js at 2026-12-14T02:20:19.793Z (23 assets, /packs/ excluded)
const CACHE_NAME = 'pocket-pda-mark6-v6.3.0';
const SHARE_CACHE = 'pocket-pda-share-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/version.json', '/icon-192.png', '/icon-512.png'];
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/version.json",
  "/icon-192.png",
  "/icon-512.png",
  "/assets/before-BhsCRun4.jpg",
  "/assets/cain-abel-BcDl-gAq.jpg",
  "/assets/day1-xoKSg8Hq.jpg",
  "/assets/day2-Ba41Citd.jpg",
  "/assets/day3-Vr_UimC_.jpg",
  "/assets/day4-37fyby90.jpg",
  "/assets/day5-esOmK33b.jpg",
  "/assets/day6-CWnN6pc8.jpg",
  "/assets/day7-W0OAmil9.jpg",
  "/assets/eden-Dpcw5Kz_.jpg",
  "/assets/enoch-noah-Bv41zxua.jpg",
  "/assets/index-BaM6RzF2.js",
  "/assets/index-CuH7rtFY.css",
  "/assets/leaving-BRzSR7EW.jpg",
  "/assets/mistake-_0Twh8u7.jpg",
  "/assets/pdf.worker.min-iDqQPrd3.mjs",
  "/assets/seth-BzegVB9W.jpg"
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys.filter(key => key !== CACHE_NAME && key !== SHARE_CACHE).map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method === 'GET' && url.origin === self.location.origin && (url.pathname.startsWith('/books/') || url.pathname.startsWith('/packs/'))) {
    event.respondWith(
      caches.open('pocket-pda-books-vault-v1').then(async cache => {
        const cached = await cache.match(request);
        if (cached && !(cached.headers.get('content-type') || '').includes('text/html')) {
          return cached;
        }
        const fresh = await fetch(request, { cache: 'no-store' });
        if (fresh.ok && !(fresh.headers.get('content-type') || '').includes('text/html')) {
          cache.put(request, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  if (request.method === 'POST' && url.origin === self.location.origin && url.searchParams.has('share-target')) {
    event.respondWith(
      (async () => {
        try {
          const formData = await request.formData();
          const title = formData.get('title') || '';
          const text = formData.get('text') || '';
          const sharedUrl = formData.get('url') || '';
          const files = formData.getAll('files');
          const cache = await caches.open(SHARE_CACHE);
          const payload = { title: String(title), text: String(text), url: String(sharedUrl), hasFile: files.length > 0 };
          await cache.put('/__shared_meta__', new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } }));
          if (files.length > 0 && files[0] instanceof File) {
            const f = files[0];
            await cache.put('/__shared_file__', new Response(f, {
              headers: {
                'Content-Type': f.type || 'application/octet-stream',
                'X-Filename': encodeURIComponent(f.name || 'shared-file'),
              },
            }));
          }
        } catch {}
        return Response.redirect('/?received-share=1', 303);
      })()
    );
    return;
  }

  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Double-storage guard: never duplicate /packs/*.json in SW Cache Storage (unpacked sequentially to IndexedDB).
  if (url.pathname.startsWith('/packs/') || url.pathname.startsWith('/books/')) return;

  // Network-first for HTML navigation, index.html, and version.json so updates arrive promptly
  if (
    request.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/version.json'
  ) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            const cacheKey = request.mode === 'navigate' ? '/' : url.pathname;
            void caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy));
          }
          return response;
        })
        .catch(() => caches.match(request.mode === 'navigate' ? '/' : url.pathname))
    );
    return;
  }

  // Cache-first for offline knowledge packs (/packs/*.json) and hashed Vite assets
  event.respondWith(
    caches.match(request).then(cached => {
      const networkFetch = fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
