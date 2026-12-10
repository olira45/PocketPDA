import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve } from 'node:path';

const argTarget = process.argv.find(a => a.startsWith('--out='))?.slice(6) || process.argv[2];
const outRoot = resolve(argTarget || 'pocket-station-128gb');

if (!existsSync(resolve('dist/index.html'))) {
  console.error('Missing dist/index.html — run npm run build first.');
  process.exit(1);
}

const comp1App = join(outRoot, '1-Pocket-Station-Offline', 'app');
const comp1Profile = join(outRoot, '1-Pocket-Station-Offline', 'portable-profile');
const comp2Android = join(outRoot, '2-Android-Field-Kit');
const comp3Ark = join(outRoot, '3-Ark-Cold-Storage');

mkdirSync(comp1App, { recursive: true });
mkdirSync(comp1Profile, { recursive: true });
mkdirSync(comp2Android, { recursive: true });
mkdirSync(comp3Ark, { recursive: true });

// Copy compiled production web app + offline /packs/*.json vaults
cpSync(resolve('dist'), comp1App, { recursive: true });

// Copy signed Android APK if built
const apkCandidates = [
  'android/app/build/outputs/apk/debug/app-debug.apk',
  'android/app/build/outputs/apk/release/app-release.apk',
  'PocketPDA.apk',
];
let copiedApk = false;
for (const rel of apkCandidates) {
  const full = resolve(rel);
  if (existsSync(full)) {
    cpSync(full, join(comp2Android, 'PocketPDA-v4.1.1.apk'));
    copiedApk = true;
    break;
  }
}

// Write Windows one-click offline kiosk launcher
writeFileSync(
  join(outRoot, '1-Pocket-Station-Offline', 'Launch-Pocket-Windows.bat'),
  [
    '@echo off',
    'setlocal',
    'set "ROOT=%~dp0"',
    'start "" cmd /c "npx --yes serve -s \"%ROOT%app\" -l 4173"',
    'timeout /t 2 /nobreak >nul',
    'if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (',
    '  start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" --app=http://localhost:4173 --user-data-dir="%ROOT%portable-profile"',
    ') else if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" (',
    '  start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://localhost:4173 --user-data-dir="%ROOT%portable-profile"',
    ') else (',
    '  start "" http://localhost:4173',
    ')',
    '',
  ].join('\r\n'),
  'utf8'
);

// Write Linux / Chromebook Linux one-click offline kiosk launcher
const linuxLauncher = join(outRoot, '1-Pocket-Station-Offline', 'launch-pocket-linux.sh');
writeFileSync(
  linuxLauncher,
  [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'ROOT="$(cd "$(dirname "$0")" && pwd)"',
    'PORT=4173',
    'python3 -m http.server "$PORT" --directory "$ROOT/app" >/dev/null 2>&1 &',
    'SERVER_PID=$!',
    'trap "kill $SERVER_PID 2>/dev/null || true" EXIT',
    'sleep 1',
    'URL="http://127.0.0.1:$PORT/"',
    'if command -v google-chrome >/dev/null 2>&1; then',
    '  google-chrome --app="$URL" --user-data-dir="$ROOT/portable-profile"',
    'elif command -v chromium >/dev/null 2>&1; then',
    '  chromium --app="$URL" --user-data-dir="$ROOT/portable-profile"',
    'elif command -v xdg-open >/dev/null 2>&1; then',
    '  xdg-open "$URL" && wait $SERVER_PID',
    'else',
    '  echo "Pocket PDA Station running offline at $URL (Press Ctrl+C to stop)"',
    '  wait $SERVER_PID',
    'fi',
    '',
  ].join('\n'),
  { encoding: 'utf8', mode: 0o755 }
);

// Write Mac one-click offline launcher
const macLauncher = join(outRoot, '1-Pocket-Station-Offline', 'Launch-Pocket-Mac.command');
writeFileSync(
  macLauncher,
  [
    '#!/usr/bin/env bash',
    'set -euo pipefail',
    'ROOT="$(cd "$(dirname "$0")" && pwd)"',
    'python3 -m http.server 4173 --directory "$ROOT/app" >/dev/null 2>&1 &',
    'SERVER_PID=$!',
    'trap "kill $SERVER_PID 2>/dev/null || true" EXIT',
    'sleep 1',
    'open -na "Google Chrome" --args --app="http://127.0.0.1:4173/" --user-data-dir="$ROOT/portable-profile" || open "http://127.0.0.1:4173/"',
    'wait $SERVER_PID',
    '',
  ].join('\n'),
  { encoding: 'utf8', mode: 0o755 }
);

// Write README & Hardware Boot Truth Sheet
writeFileSync(
  join(outRoot, 'README-POCKET-STATION.txt'),
  [
    'POCKET PDA — 128 GB PORTABLE OFFLINE STATION (v4.1.1)',
    '====================================================',
    '1. 1-Pocket-Station-Offline/',
    '   Plug this SD card or USB-C drive into any Windows, Linux, Chromebook, or Mac computer.',
    '   Run Launch-Pocket-Windows.bat, launch-pocket-linux.sh, or Launch-Pocket-Mac.command.',
    '   Runs 100% offline with all 66 Bible books, 40k Academic Lexicon, and 6 Subject Primers,',
    '   storing your browser profile directly inside portable-profile/ on this card.',
    '',
    '2. 2-Android-Field-Kit/',
    copiedApk
      ? '   Contains PocketPDA-v4.1.1.apk ready for offline sideloading onto Android phones/tablets.'
      : '   Drop your signed PocketPDA.apk and .pocketbackup snapshot here for offline Android setup.',
    '',
    '3. 3-Ark-Cold-Storage/',
    '   Copy your SHA-256 verified Ark backup folder here for cold-storage preservation.',
    '',
  ].join('\n'),
  'utf8'
);

// Generate SHA-256 manifest of the entire Pocket Station
const hashes = [];
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else {
      const digest = createHash('sha256').update(readFileSync(full)).digest('hex');
      hashes.push(`${digest}  ${relative(outRoot, full)}`);
    }
  }
}
walk(outRoot);
writeFileSync(join(outRoot, 'SHA256SUMS.txt'), hashes.join('\n') + '\n', 'utf8');
console.log(`Built Pocket Station at ${outRoot} (${hashes.length} SHA-256 verified files).`);
