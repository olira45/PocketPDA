// Stamped dist/sw.js at 2026-12-30T21:05:34.417Z (23 assets, /packs/ excluded)
const CACHE_NAME = 'palm-pda-v8.0.1';
const SHARE_CACHE = 'pocket-pda-share-v1';
const BOOKS_VAULT_CACHE = 'pocket-pda-books-vault-v1';
const APP_SHELL = ['/', '/index.html', '/manifest.json', '/version.json', '/icon-192.png', '/icon-512.png'];
const PRECACHE_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/version.json",
  "/icon-192.png",
  "/icon-512.png",
  "/assets/before-C6opQvmM.jpg",
  "/assets/cain-abel-5e1qwcBi.jpg",
  "/assets/day1-C-h37h_v.jpg",
  "/assets/day2-DAk2S7xQ.jpg",
  "/assets/day3-jQCNBFCr.jpg",
  "/assets/day4-C4dAN093.jpg",
  "/assets/day5-VIF91zwt.jpg",
  "/assets/day6-5pbbmI4o.jpg",
  "/assets/day7-B48BAp4E.jpg",
  "/assets/eden-7mmceVW4.jpg",
  "/assets/enoch-noah-BxJM2J3p.jpg",
  "/assets/index-Co7EDjQ6.js",
  "/assets/index-D8TK7MoK.css",
  "/assets/leaving-BcfhxGf7.jpg",
  "/assets/mistake-DpQ5RFHn.jpg",
  "/assets/pdf.worker.min-iDqQPrd3.mjs",
  "/assets/seth-ClVY-Qv1.jpg"
];

async function isValidVaultAssetResponse(response, pathname) {
  if (!response || !response.ok) return false;
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html')) return false;
  const needsZipMagic = pathname.toLowerCase().endsWith('.epub');
  try {
    const cloned = response.clone();
    if (cloned.body && typeof cloned.body.getReader === 'function') {
      const reader = cloned.body.getReader();
      const head = new Uint8Array(4);
      let got = 0;
      try {
        while (got < 4) {
          const { value, done } = await reader.read();
          if (done || !value) break;
          const take = Math.min(4 - got, value.byteLength);
          head.set(value.subarray(0, take), got);
          got += take;
        }
      } finally {
        void reader.cancel().catch(() => {});
      }
      if (got < 4) return false;
      if (needsZipMagic) {
        // Require PK\x03\x04 (ZIP local file header) for EPUBs
        return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
      }
      return true;
    }
    const buf = await cloned.arrayBuffer();
    if (buf.byteLength < 4) return false;
    if (needsZipMagic) {
      const head = new Uint8Array(buf, 0, 4);
      // Require PK\x03\x04 (ZIP local file header) for EPUBs
      return head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04;
    }
    return true;
  } catch {
    return false;
  }
}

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
          keys.filter(key => key !== CACHE_NAME && key !== SHARE_CACHE && key !== BOOKS_VAULT_CACHE).map(key => caches.delete(key))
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

  // Never intercept or cache API calls or OTA manifests
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/api/') || url.pathname === '/ota-manifest.json')
  ) {
    return;
  }

  // Pass through Range requests so audio/PDF streaming works properly
  if (request.method === 'GET' && url.origin === self.location.origin && request.headers.has('range')) {
    return;
  }

  if (request.method === 'GET' && url.origin === self.location.origin && url.pathname.startsWith('/books/')) {
    event.respondWith(
      caches.open(BOOKS_VAULT_CACHE).then(async cache => {
        const canonicalReq = new Request(url.origin + url.pathname);
        const forceRecover = url.searchParams.has('recover');
        let cached = forceRecover
          ? undefined
          : (await cache.match(canonicalReq)) || (await cache.match(request, { ignoreSearch: true }));
        if (cached) {
          if (await isValidVaultAssetResponse(cached, url.pathname)) {
            return cached;
          }
          // Evict poisoned or corrupted cache entry cleanly
          await cache.delete(canonicalReq).catch(() => false);
          await cache.delete(request, { ignoreSearch: true }).catch(() => false);
          cached = undefined;
        }
        try {
          const fresh = await fetch(new Request(canonicalReq, { cache: 'no-store' }));
          if (await isValidVaultAssetResponse(fresh, url.pathname)) {
            await cache.put(canonicalReq, fresh.clone());
            return fresh;
          }
          return new Response('Offline vault asset unavailable', {
            status: 404,
            headers: { 'Content-Type': 'text/plain' },
          });
        } catch {
          return new Response('Offline vault asset unavailable', {
            status: 404,
            headers: { 'Content-Type': 'text/plain' },
          });
        }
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

  // Cache-first for hashed Vite assets (API, OTA manifest, /packs/, and /books/ already handled above)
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
