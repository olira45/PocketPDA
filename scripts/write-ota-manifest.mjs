const __verMatch = readFileSync(resolve('src/lib/pda-db.ts'), 'utf8').match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
const __appVer = __verMatch?.[1] || '4.1.2';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';

const distDir = resolve('dist');
const versionPath = resolve(distDir, 'version.json');
const assetsDir = resolve(distDir, 'assets');
const packsDir = resolve(distDir, 'packs');

if (!existsSync(distDir) || !existsSync(resolve(distDir, 'index.html'))) {
  console.error('write-ota-manifest: dist/index.html missing. Run vite build first.');
  process.exit(1);
}

function sha256File(absPath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(absPath));
  return hash.digest('hex');
}

function walkRelative(rootAbs, prefix) {
  const out = [];
  if (!existsSync(rootAbs)) return out;
  for (const name of readdirSync(rootAbs).sort()) {
    const abs = join(rootAbs, name);
    const rel = prefix ? posix.join(prefix, name) : name;
    const st = statSync(abs);
    if (st.isDirectory()) {
      out.push(...walkRelative(abs, rel));
    } else if (st.isFile() && !name.endsWith('.map')) {
      out.push({ path: rel, sha256: sha256File(abs), bytes: st.size });
    }
  }
  return out;
}

const versionInfo = existsSync(versionPath)
  ? JSON.parse(readFileSync(versionPath, 'utf8'))
  : { version: '3.0.0', codename: 'Mark IV', builtAt: new Date().toISOString() };

const coreNames = ['index.html', 'version.json', 'manifest.json', 'icon-192.png', 'icon-512.png'];
const files = [];
for (const name of coreNames) {
  const abs = resolve(distDir, name);
  if (existsSync(abs) && statSync(abs).isFile()) {
    files.push({ path: name, sha256: sha256File(abs), bytes: statSync(abs).size });
  }
}
files.push(...walkRelative(assetsDir, 'assets'));

const packs = walkRelative(packsDir, 'packs');

const bundleHash = createHash('sha256')
  .update([...files, ...packs].map(f => `${f.path}:${f.sha256}`).join('\n'))
  .digest('hex');

const totalShellBytes = files.reduce((sum, f) => sum + f.bytes, 0);
const totalPackBytes = packs.reduce((sum, f) => sum + f.bytes, 0);

const manifest = {
  schemaVersion: 1,
  version: versionInfo.version,
  codename: versionInfo.codename || 'Mark IV',
  releaseLabel: versionInfo.releaseLabel || `Pocket PDA — Mark IV (v${versionInfo.version})`,
  builtAt: versionInfo.builtAt || new Date().toISOString(),
  bundleHash,
  totalShellBytes,
  totalPackBytes,
  files,
  packs,
};

const outPath = resolve(distDir, 'ota-manifest.json');
writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
console.log(
  `Wrote ${outPath}: v${manifest.version} (${files.length} shell/asset files = ${(totalShellBytes / 1024 / 1024).toFixed(2)} MB; ${packs.length} packs = ${(totalPackBytes / 1024 / 1024).toFixed(2)} MB; hash ${bundleHash.slice(0, 12)})`
);
