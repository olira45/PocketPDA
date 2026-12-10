import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';

const distDir = resolve('dist');
const assetsDir = resolve(distDir, 'assets');
const swPath = resolve(distDir, 'sw.js');

if (!existsSync(distDir) || !existsSync(assetsDir) || !existsSync(swPath)) {
  console.error('stamp-sw-precache: dist/, dist/assets/, or dist/sw.js is missing. Run vite build first.');
  process.exit(1);
}

function collectFiles(dirAbs, relPrefix = '') {
  const results = [];
  for (const entry of readdirSync(dirAbs)) {
    const abs = join(dirAbs, entry);
    const rel = relPrefix ? posix.join(relPrefix, entry) : entry;
    const st = statSync(abs);
    if (st.isDirectory()) {
      results.push(...collectFiles(abs, rel));
    } else if (st.isFile() && !entry.endsWith('.map')) {
      results.push(`/assets/${rel}`);
    }
  }
  return results;
}

const hashedAssets = collectFiles(assetsDir).sort();

const CORE_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/version.json',
  '/icon-192.png',
  '/icon-512.png',
];

// Double-storage guard: explicitly exclude /packs/*.json because IndexedDB stores unpacked packs sequentially.
const precacheList = Array.from(new Set([...CORE_SHELL, ...hashedAssets])).filter(
  assetPath => !assetPath.startsWith('/packs/')
);

const hasIndexJs = precacheList.some(p => /^\/assets\/index-.*\.js$/.test(p));
const hasIndexCss = precacheList.some(p => /^\/assets\/index-.*\.css$/.test(p));
const hasPdfWorker = precacheList.some(p => /^\/assets\/pdf\.worker.*\.mjs$/.test(p));

if (!hasIndexJs || !hasIndexCss || !hasPdfWorker) {
  console.error(
    `stamp-sw-precache: missing expected Vite asset(s): indexJs=${hasIndexJs}, indexCss=${hasIndexCss}, pdfWorker=${hasPdfWorker}`
  );
  process.exit(1);
}

let swSrc = readFileSync(swPath, 'utf8');
const replacementLine = `const PRECACHE_ASSETS = ${JSON.stringify(precacheList, null, 2)};`;
const blockRegex = /const PRECACHE_ASSETS\s*=\s*\[[\s\S]*?\];/;

if (!blockRegex.test(swSrc)) {
  console.error('stamp-sw-precache: could not locate PRECACHE_ASSETS declaration in dist/sw.js');
  process.exit(1);
}

swSrc = swSrc.replace(blockRegex, replacementLine);
const stampComment = `// Stamped dist/sw.js at ${new Date().toISOString()} (${precacheList.length} assets, /packs/ excluded)\n`;
swSrc = stampComment + swSrc.replace(/^\/\/ Stamped dist\/sw\.js.*\n/, '');

writeFileSync(swPath, swSrc, 'utf8');
console.log(
  `Stamped ${swPath} with ${precacheList.length} PRECACHE_ASSETS (hashed assets: ${hashedAssets.length}; /packs/ excluded).`
);
