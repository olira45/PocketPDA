import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('.');
const dropDir = join(root, 'latest-drop');

const usbDirs = [];
for (const base of ['/mnt/shared/removable', '/mnt/chromeos/removable']) {
  if (!existsSync(base)) continue;
  for (const entry of readdirSync(base)) {
    const full = join(base, entry);
    if (!full.includes('pocket-library-safe')) usbDirs.push(join(full, 'PocketPDA-Latest'));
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

for (const dir of targets) {
  try {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    if (existsSync(join(root, 'pocket-station-128gb'))) {
      cpSync(join(root, 'pocket-station-128gb'), join(dir, 'pocket-station-128gb'), { recursive: true });
    }
    writeFileSync(
      join(dir, 'LATEST-UPDATE.txt'),
      `POCKET PDA — MARK VI: COLOSSAL (v6.0.0) AUTOMATIC UPDATE STAMP\nUpdated: ${stamp}\nAPK Path: pocket-station-128gb/2-Android-Field-Kit/PocketPDA-v4.1.1.apk\n`,
      'utf8'
    );
    console.log('Clean Sync ->', dir);
  } catch (err) {
    console.warn('Skip:', dir, err.message);
  }
}


// Also sync the fresh Colossal web bundle into dist-pocket-os/ for Monday's SD card drop
// without disturbing the 715 MB dist-pocket-os/books/ offline vault or boot-car-os launchers.
const sdStageDir = join(root, 'dist-pocket-os');
const distDir = join(root, 'dist');
if (existsSync(distDir)) {
  mkdirSync(sdStageDir, { recursive: true });
  for (const entry of readdirSync(distDir)) {
    if (entry === 'books') continue;
    cpSync(join(distDir, entry), join(sdStageDir, entry), { recursive: true, force: true });
  }
  console.log('SD Stage Sync ->', sdStageDir, '(preserved /books & boot-car-os launchers)');
}
