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
      `POCKET PDA — AUTOMATIC UPDATE STAMP\nUpdated: ${stamp}\nAPK Path: pocket-station-128gb/2-Android-Field-Kit/PocketPDA-v4.1.1.apk\n`,
      'utf8'
    );
    console.log('Clean Sync ->', dir);
  } catch (err) {
    console.warn('Skip:', dir, err.message);
  }
}
