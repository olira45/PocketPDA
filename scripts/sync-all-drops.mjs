import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('.');
const APP_VER = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const dropDir = join(root, 'latest-drop');
const distDir = join(root, 'dist');
const sdStageDir = join(root, 'dist-pocket-os');

const usbDirs = [];
for (const base of ['/mnt/shared/removable', '/mnt/chromeos/removable']) {
  if (!existsSync(base)) continue;
  for (const entry of readdirSync(base)) {
    const full = join(base, entry);
    if (!full.includes('pocket-library-safe')) {
      usbDirs.push(join(full, 'PocketPDA-Latest'));
    }
  }
}

const rawDownloadDirs = [
  '/mnt/shared/MyFiles/Downloads',
  '/mnt/shared/MyFiles/downloads',
  '/mnt/chromeos/MyFiles/Downloads',
  '/mnt/chromeos/MyFiles/downloads',
].filter((d) => existsSync(d));

const downloadDirs = rawDownloadDirs.map((d) => join(d, 'PocketPDA-Latest'));
const targets = [...new Set([dropDir, ...downloadDirs, ...usbDirs])];
const stamp = new Date().toISOString();
const apkFileName = `PocketPDA-v${APP_VER}-64bit.apk`;

function syncColossalApp(destDir) {
  if (!existsSync(distDir)) return;
  mkdirSync(destDir, { recursive: true });
  for (const entry of readdirSync(destDir)) {
    if (entry === 'books' || entry === 'boot-car-os.sh' || entry === 'boot-car-os.bat') continue;
    rmSync(join(destDir, entry), { recursive: true, force: true });
  }
  for (const entry of readdirSync(distDir)) {
    if (entry === 'books') continue;
    cpSync(join(distDir, entry), join(destDir, entry), { recursive: true, force: true });
  }
  for (const launcher of ['boot-car-os.sh', 'boot-car-os.bat']) {
    const srcLauncher = join(sdStageDir, launcher);
    if (existsSync(srcLauncher) && resolve(srcLauncher) !== resolve(join(destDir, launcher))) {
      cpSync(srcLauncher, join(destDir, launcher), { force: true });
    }
  }
}

syncColossalApp(sdStageDir);
console.log('SD Stage Sync ->', sdStageDir, '(preserved /books & boot-car-os launchers)');

const builtApk = join(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
if (existsSync(builtApk)) {
  const kitApkDir = join(root, 'pocket-station-128gb/2-Android-Field-Kit');
  mkdirSync(kitApkDir, { recursive: true });
  for (const f of readdirSync(kitApkDir)) {
    if (/^PocketPDA-.*\.apk$/i.test(f)) rmSync(join(kitApkDir, f), { force: true });
  }
  cpSync(builtApk, join(kitApkDir, apkFileName), { force: true });

  // Also drop latest APK directly into top-level Downloads/ for instant Quick Share
  for (const d of rawDownloadDirs) {
    for (const f of readdirSync(d)) {
      if (/^PocketPDA-.*\.apk$/i.test(f)) rmSync(join(d, f), { force: true });
    }
    cpSync(builtApk, join(d, apkFileName), { force: true });
  }
}

for (const dir of targets) {
  try {
    mkdirSync(dir, { recursive: true });

    const kitSrc = join(root, 'pocket-station-128gb');
    const kitDest = join(dir, 'pocket-station-128gb');
    if (existsSync(kitSrc)) {
      rmSync(kitDest, { recursive: true, force: true });
      cpSync(kitSrc, kitDest, { recursive: true });
    }

    syncColossalApp(join(dir, 'Colossal-Car-OS'));
    if (existsSync(builtApk)) {
      for (const f of readdirSync(dir)) {
        if (/^PocketPDA-.*\.apk$/i.test(f)) rmSync(join(dir, f), { force: true });
      }
      cpSync(builtApk, join(dir, apkFileName), { force: true });
    }

    writeFileSync(
      join(dir, 'LATEST-UPDATE.txt'),
      [
        `POCKET PDA — MARK VI: COLOSSAL (v${APP_VER}) AUTOMATIC UPDATE STAMP`,
        `Updated: ${stamp}`,
        `Release Tag: MarkVI-Colossal-V${APP_VER}`,
        'Car OS / Offline Web Drop: Colossal-Car-OS/ (run boot-car-os.sh or boot-car-os.bat -> http://127.0.0.1:4173)',
        `APK Path: pocket-station-128gb/2-Android-Field-Kit/${apkFileName}`,
      ].join('\n') + '\n',
      'utf8',
    );
    console.log('Clean Sync ->', dir);
  } catch (err) {
    console.warn('Skip:', dir, err.message);
  }
}
