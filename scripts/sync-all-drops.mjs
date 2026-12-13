import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('.');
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

const downloadDirs = [
  '/mnt/shared/MyFiles/Downloads',
  '/mnt/shared/MyFiles/downloads',
  '/mnt/chromeos/MyFiles/Downloads',
  '/mnt/chromeos/MyFiles/downloads',
]
  .filter((d) => existsSync(d))
  .map((d) => join(d, 'PocketPDA-Latest'));

const targets = [...new Set([dropDir, ...downloadDirs, ...usbDirs])];
const stamp = new Date().toISOString();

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

// Keep local dist-pocket-os/ synced (preserving /books & launchers)
syncColossalApp(sdStageDir);
console.log('SD Stage Sync ->', sdStageDir, '(preserved /books & boot-car-os launchers)');

const builtApk = join(root, 'android/app/build/outputs/apk/debug/app-debug.apk');
if (existsSync(builtApk)) {
  const kitApkDir = join(root, 'pocket-station-128gb/2-Android-Field-Kit');
  mkdirSync(kitApkDir, { recursive: true });
  cpSync(builtApk, join(kitApkDir, 'PocketPDA-v6.1.5-64bit.apk'), { force: true });
}
for (const dir of targets) {
  try {
    mkdirSync(dir, { recursive: true });

    // Refresh Android Field Kit / 128GB bundle if present
    const kitSrc = join(root, 'pocket-station-128gb');
    const kitDest = join(dir, 'pocket-station-128gb');
    if (existsSync(kitSrc)) {
      rmSync(kitDest, { recursive: true, force: true });
      cpSync(kitSrc, kitDest, { recursive: true });
    }

    // Refresh Mark VI — Colossal (v6.1.5) Web/Car OS drop (preserving /books)
    syncColossalApp(join(dir, 'Colossal-Car-OS'));
    if (existsSync(builtApk)) cpSync(builtApk, join(dir, 'PocketPDA-v6.1.5-64bit.apk'), { force: true });

    writeFileSync(
      join(dir, 'LATEST-UPDATE.txt'),
      [
        'POCKET PDA — MARK VI: COLOSSAL (v6.1.5) AUTOMATIC UPDATE STAMP',
        `Updated: ${stamp}`,
        'Release Tag: MarkVI-Colossal-V6.1.5',
        'Car OS / Offline Web Drop: Colossal-Car-OS/ (run boot-car-os.sh or boot-car-os.bat -> http://127.0.0.1:4173)',
        'APK Path: pocket-station-128gb/2-Android-Field-Kit/PocketPDA-v6.1.5-64bit.apk',
      ].join('\n') + '\n',
      'utf8',
    );
    console.log('Clean Sync ->', dir);
  } catch (err) {
    console.warn('Skip:', dir, err.message);
  }
}
