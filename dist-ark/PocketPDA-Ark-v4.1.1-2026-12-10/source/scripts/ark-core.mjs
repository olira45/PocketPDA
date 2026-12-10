import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT_COPY_DIRS = ['src', 'worker', 'scripts', 'tests', 'public'];
const ROOT_COPY_FILES = [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'wrangler.jsonc',
  'index.html',
  'README.md',
  'LICENSE',
  '.gitignore',
];
const EXCLUDED_DIR_NAMES = new Set(['node_modules', '.git', '.wrangler', 'dist-ark', 'build', '.gradle']);

function sha256File(filePath) {
  const hash = createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function copyDirFiltered(srcDir, dstDir, skipPred = null) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (skipPred && skipPred(srcPath, entry)) continue;
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, dstPath, skipPred);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function walkFilesRelative(baseDir, currentDir = baseDir, out = []) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walkFilesRelative(baseDir, full, out);
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

export function detectWritableUsbDrives() {
  const user = os.userInfo().username;
  const candidateRoots = [
    '/mnt/chromeos/removable',
    `/media/${user}`,
    `/run/media/${user}`,
    '/media',
    '/Volumes',
  ];
  const found = [];
  for (const base of candidateRoots) {
    if (!fs.existsSync(base)) continue;
    try {
      for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        if (base === '/Volumes' && entry.name === 'Macintosh HD') continue;
        const full = path.join(base, entry.name);
        try {
          fs.accessSync(full, fs.constants.W_OK);
          found.push(full);
        } catch {
          // Not writable
        }
      }
    } catch {
      // Unreadable mount parent
    }
  }
  return found;
}

export function createFullArk({
  rootDir = process.cwd(),
  destBaseDir,
  skipBuild = false,
  skipGitBundle = false,
  dateTag = new Date().toISOString().slice(0, 10),
}) {
  if (!destBaseDir) {
    throw new Error('No destination folder specified for USB-C Ark.');
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const arkDir = path.join(destBaseDir, `PocketPDA-Ark-v${pkg.version}-${dateTag}`);
  fs.rmSync(arkDir, { recursive: true, force: true });
  fs.mkdirSync(arkDir, { recursive: true });

  if (!skipBuild) {
    const buildRun = spawnSync('npm', ['run', 'build'], { cwd: rootDir, stdio: 'inherit' });
    if (buildRun.status !== 0) {
      throw new Error('Production build failed before sealing USB-C Ark.');
    }
  }

  const sourceOut = path.join(arkDir, 'source');
  fs.mkdirSync(sourceOut, { recursive: true });
  for (const dirName of ROOT_COPY_DIRS) {
    copyDirFiltered(path.join(rootDir, dirName), path.join(sourceOut, dirName));
  }
  copyDirFiltered(path.join(rootDir, 'android'), path.join(sourceOut, 'android'), srcPath => {
    const rel = path.relative(rootDir, srcPath).replace(/\\/g, '/');
    return rel.startsWith('android/app/build') || rel.startsWith('android/build') || rel.startsWith('android/.gradle');
  });
  for (const fileName of ROOT_COPY_FILES) {
    const srcFile = path.join(rootDir, fileName);
    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, path.join(sourceOut, fileName));
    }
  }

  const packsSrc = path.join(rootDir, 'public', 'packs');
  const vaultsOut = path.join(arkDir, 'offline-vaults');
  copyDirFiltered(packsSrc, vaultsOut);

  let gitHead = 'unknown';
  let gitBundleCreated = false;
  if (!skipGitBundle && fs.existsSync(path.join(rootDir, '.git'))) {
    try {
      gitHead = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: rootDir, encoding: 'utf8' }).trim();
      const bundleDir = path.join(arkDir, 'git-bundle');
      fs.mkdirSync(bundleDir, { recursive: true });
      const bundleFile = path.join(bundleDir, 'pocket-library-full-history.bundle');
      execFileSync('git', ['bundle', 'create', bundleFile, '--all'], { cwd: rootDir, stdio: 'pipe' });
      gitBundleCreated = true;
    } catch {
      // Git unavailable
    }
  }

  const distSrc = path.join(rootDir, 'dist');
  if (fs.existsSync(distSrc)) {
    copyDirFiltered(distSrc, path.join(arkDir, 'live-build'));
  }
  const apkSrc = path.join(rootDir, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (fs.existsSync(apkSrc)) {
    const apkOut = path.join(arkDir, 'apk');
    fs.mkdirSync(apkOut, { recursive: true });
    fs.copyFileSync(apkSrc, path.join(apkOut, 'app-debug.apk'));
  }

  fs.writeFileSync(
    path.join(arkDir, 'RESTORE-HOWTO.txt'),
    [
      `POCKET PDA — FULL CODE USB-C ARK (v${pkg.version}, commit ${gitHead})`,
      `Sealed: ${new Date().toISOString()}`,
      '',
      'WHAT IS INSIDE THIS ARK:',
      '1. source/         - Complete Pocket PDA & Wednesday source code + Android project',
      '2. git-bundle/     - Full Git version history (restore with: git clone pocket-library-full-history.bundle)',
      '3. offline-vaults/ - Full 66-book Bible, 40k+ Academic Lexicon, and 6 Learning Primers',
      '4. live-build/     - Ready-to-run offline web build (serve locally with: npx serve live-build)',
      '5. apk/            - Standalone Android installer (if previously built)',
      '',
      'VERIFY INTEGRITY ANYTIME:',
      '  npm run ark:verify -- "<this-folder-path>"',
      '  (or: sha256sum -c ARK-SHA256-MANIFEST.txt)',
    ].join('\n'),
    'utf8'
  );

  const files = walkFilesRelative(arkDir)
    .filter(rel => rel !== 'ARK-SHA256-MANIFEST.txt' && rel !== 'ARK-MANIFEST.json')
    .sort();
  let totalBytes = 0;
  const manifestLines = files.map(rel => {
    const full = path.join(arkDir, rel);
    totalBytes += fs.statSync(full).size;
    return `${sha256File(full)}  ${rel}`;
  });
  const manifestText = `${manifestLines.join('\n')}\n`;
  const manifestPath = path.join(arkDir, 'ARK-SHA256-MANIFEST.txt');
  fs.writeFileSync(manifestPath, manifestText, 'utf8');

  const manifestSha256 = sha256File(manifestPath);
  const arkMeta = {
    format: 'pocket-pda-full-code-ark-v1',
    version: pkg.version,
    gitHead,
    gitBundleCreated,
    createdAt: new Date().toISOString(),
    fileCount: files.length,
    totalBytes,
    manifestSha256,
  };
  fs.writeFileSync(path.join(arkDir, 'ARK-MANIFEST.json'), `${JSON.stringify(arkMeta, null, 2)}\n`, 'utf8');

  return { arkDir, ...arkMeta };
}

export function verifyFullArk(arkDir) {
  const manifestTxtPath = path.join(arkDir, 'ARK-SHA256-MANIFEST.txt');
  const manifestJsonPath = path.join(arkDir, 'ARK-MANIFEST.json');
  if (!fs.existsSync(manifestTxtPath) || !fs.existsSync(manifestJsonPath)) {
    return { valid: false, checked: 0, errors: ['Missing ARK-SHA256-MANIFEST.txt or ARK-MANIFEST.json'] };
  }

  const meta = JSON.parse(fs.readFileSync(manifestJsonPath, 'utf8'));
  const actualManifestHash = sha256File(manifestTxtPath);
  const errors = [];
  if (meta.manifestSha256 !== actualManifestHash) {
    errors.push('ARK-SHA256-MANIFEST.txt master seal hash mismatch.');
  }

  const lines = fs
    .readFileSync(manifestTxtPath, 'utf8')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  let checked = 0;
  for (const line of lines) {
    const m = /^([a-f0-9]{64})\s+(.+)$/.exec(line);
    if (!m) {
      errors.push(`Malformed manifest line: ${line}`);
      continue;
    }
    const [, expectedHash, relPath] = m;
    const full = path.join(arkDir, relPath);
    if (!fs.existsSync(full)) {
      errors.push(`Missing file: ${relPath}`);
      continue;
    }
    const actualHash = sha256File(full);
    if (actualHash !== expectedHash) {
      errors.push(`Tampered or corrupted file: ${relPath}`);
    }
    checked += 1;
  }

  return { valid: errors.length === 0, checked, errors };
}
