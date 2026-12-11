import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();

function walk(dir, exts) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walk(full, exts));
    } else if (exts.some((ext) => name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out.sort();
}

const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const uiFiles = [
  ...walk(join(ROOT, 'src/pages'), ['.tsx']),
  ...walk(join(ROOT, 'src/components'), ['.tsx']),
];
const libFiles = walk(join(ROOT, 'src/lib'), ['.ts', '.tsx']);
const testFiles = walk(join(ROOT, 'tests'), ['.ts']);
const registrySrc = existsSync(join(ROOT, 'src/lib/app-registry.ts'))
  ? readFileSync(join(ROOT, 'src/lib/app-registry.ts'), 'utf8')
  : '';

const registeredRooms = [...registrySrc.matchAll(/id:\s*'(room\.[^']+)'/g)].map((m) => m[1]);
const registeredCarts = [...registrySrc.matchAll(/controlProfile:\s*'([^']+)'/g)].length;

const roomRows = [];
const allStorageKeys = new Set();
const allBusAddresses = new Set();
let reactLazyCount = 0;

for (const file of [...uiFiles, ...libFiles]) {
  const src = readFileSync(file, 'utf8');
  if (/React\.lazy\s*\(/.test(src)) reactLazyCount += 1;
  for (const m of src.matchAll(/(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*['"`]([^'"`${]+)['"`]/g)) {
    allStorageKeys.add(m[1]);
  }
  for (const m of src.matchAll(/['"`]((?:room|device|system)\.[a-z0-9_]+\.[a-z0-9_]+)['"`]/g)) {
    allBusAddresses.add(m[1]);
  }
}

for (const file of uiFiles) {
  const rel = relative(ROOT, file);
  const name = rel.replace(/^src\/(components|pages)\//, '').replace(/\.tsx$/, '');
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n').length;

  const shell = src.includes('SpatialRoomShell')
    ? 'Spatial'
    : /KidStorybook|Chalk/i.test(name)
      ? 'Protected'
      : 'Legacy';

  const inheritsSpatial = shell === 'Spatial';
  const flags = {
    shell,
    bus: inheritsSpatial || /tinpet-|useTinpet|switchTinpetModality|getTinpetKernel|setActiveTinpetRoom/.test(src),
    eng64: /engine-64bit|DecagonAtariDeck|sharedAudioBus64/.test(src),
    i18n: /useI18n/.test(src),
    theme: /useTheme|surface-locked-ink|isDark/.test(src),
    voice: /voice-service|speakUtterance/.test(src),
    tv: inheritsSpatial || /SHIELD_TV_10FT|data-tv-mode|isRunningOnTv/.test(src),
    car: inheritsSpatial || /CAR_DESK|CarDesk/.test(src),
    kiosk: /POCKET_STATION_DOCK|isKioskMode/.test(src),
    android: /AndroidBridge|callAndroid/.test(src),
    sfx: /sound-fx|playAppSound|sharedAudioBus64/.test(src),
    keyboard: inheritsSpatial || /keydown|addEventListener\(['"]key/.test(src),
  };

  roomRows.push({ rel, name, lines, ...flags });
}

const totalTests = testFiles.reduce((sum, f) => {
  const src = readFileSync(f, 'utf8');
  return sum + (src.match(/\btest\s*\(/g)?.length ?? 0);
}, 0);

const majorSurfaces = roomRows.filter((r) => r.lines >= 120);
const stats = {
  totalUi: roomRows.length,
  majorUi: majorSurfaces.length,
  spatialCount: majorSurfaces.filter((r) => r.shell === 'Spatial').length,
  protectedCount: majorSurfaces.filter((r) => r.shell === 'Protected').length,
  legacyCount: majorSurfaces.filter((r) => r.shell === 'Legacy').length,
  busCount: majorSurfaces.filter((r) => r.bus).length,
  eng64Count: majorSurfaces.filter((r) => r.eng64).length,
  i18nCount: majorSurfaces.filter((r) => r.i18n).length,
  themeCount: majorSurfaces.filter((r) => r.theme).length,
  voiceCount: majorSurfaces.filter((r) => r.voice).length,
  tvCount: majorSurfaces.filter((r) => r.tv).length,
  carCount: majorSurfaces.filter((r) => r.car).length,
  kioskCount: majorSurfaces.filter((r) => r.kiosk).length,
  androidCount: majorSurfaces.filter((r) => r.android).length,
  sfxCount: majorSurfaces.filter((r) => r.sfx).length,
  keyboardCount: majorSurfaces.filter((r) => r.keyboard).length,
};

const pad = (s, n) => String(s).padEnd(n, ' ');
const yn = (b) => (b ? 'Y' : '.');

const md = [];
md.push(`# Pocket PDA — Mark 5.2.0 Ground-Up Mountain Audit (Baseline v${pkg.version})`);
md.push('');
md.push('## 1. Whole-App Inventory');
md.push(`- **UI Surfaces (\`src/pages\` + \`src/components\`):** ${roomRows.length} total (${majorSurfaces.length} major rooms/modals >= 120 lines)`);
md.push(`- **Core Libraries (\`src/lib\`):** ${libFiles.length} modules`);
md.push(`- **Automated Test Suite (\`tests/\`):** ${testFiles.length} files, ${totalTests} test cases`);
md.push(`- **Registry Coverage (\`src/lib/app-registry.ts\`):** ${registeredRooms.length} declared rooms (${registeredRooms.join(', ')}) · ${registeredCarts} cartridges`);
md.push(`- **TinpetBus Capabilities Detected:** ${allBusAddresses.size}`);
md.push(`- **Storage Vault Keys Detected:** ${allStorageKeys.size}`);
md.push(`- **React.lazy Violations:** ${reactLazyCount}`);
md.push('');
md.push('## 2. Four-Nations & Shared-Tech Parity Across Major Surfaces (>= 120 lines)');
md.push(`- **Shells:** SpatialRoomShell=${stats.spatialCount} | Protected=${stats.protectedCount} | Legacy/Custom=${stats.legacyCount}`);
md.push(`- **Shared Tech:** Theme/Night=${stats.themeCount}/${stats.majorUi} | i18n(EN/ES/FR)=${stats.i18nCount}/${stats.majorUi} | Voice=${stats.voiceCount}/${stats.majorUi} | Audio/SFX=${stats.sfxCount}/${stats.majorUi} | Keyboard=${stats.keyboardCount}/${stats.majorUi}`);
md.push(`- **Kernel & 64-Bit:** TinpetBus=${stats.busCount}/${stats.majorUi} | Engine64Bit=${stats.eng64Count}/${stats.majorUi}`);
md.push(`- **Four Nations Direct Hooks:** Water(Android)=${stats.androidCount} | Air(Kiosk/Dock)=${stats.kioskCount} | Earth(ShieldTV)=${stats.tvCount} | Fire(CarDesk)=${stats.carCount}`);
md.push('');
md.push('## 3. Room-by-Room Parity Matrix (Major Surfaces)');
md.push('| Component | Lines | Shell | Bus | 64b | i18n | Dark | Voice | SFX | Keys | TV | Car | Dock | APK |');
md.push('| :--- | ---: | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |');
for (const r of majorSurfaces) {
  md.push(
    `| ${r.name} | ${r.lines} | ${r.shell} | ${yn(r.bus)} | ${yn(r.eng64)} | ${yn(r.i18n)} | ${yn(r.theme)} | ${yn(r.voice)} | ${yn(r.sfx)} | ${yn(r.keyboard)} | ${yn(r.tv)} | ${yn(r.car)} | ${yn(r.kiosk)} | ${yn(r.android)} |`,
  );
}
md.push('');
md.push('## 4. Core Libraries (`src/lib/`)');
for (const f of libFiles) {
  const lines = readFileSync(f, 'utf8').split('\n').length;
  md.push(`- \`${relative(ROOT, f)}\` (${lines} lines)`);
}
md.push('');
md.push('## 5. Detected TinpetBus Addresses');
for (const addr of [...allBusAddresses].sort()) md.push(`- \`${addr}\``);
md.push('');
md.push('## 6. Top Parity Gaps for Mark 5.2.0 Catch-Up');
const legacyRooms = majorSurfaces.filter((r) => r.shell === 'Legacy' && !/Modal|Card|Banner|Deck|Wheel|Drawer/.test(r.name));
const missingI18n = majorSurfaces.filter((r) => !r.i18n && !/Card|Banner|Deck|Wheel/.test(r.name));
const missingDark = majorSurfaces.filter((r) => !r.theme);
const missingBus = majorSurfaces.filter((r) => !r.bus && r.shell === 'Spatial');
md.push(`- **Legacy-shell major views (${legacyRooms.length}):** ${legacyRooms.map((r) => r.name).join(', ') || 'None'}`);
md.push(`- **Spatial rooms not yet wired to TinpetBus (${missingBus.length}):** ${missingBus.map((r) => r.name).join(', ') || 'None'}`);
md.push(`- **Major surfaces missing useI18n EN/ES/FR (${missingI18n.length}):** ${missingI18n.map((r) => r.name).join(', ') || 'None'}`);
md.push(`- **Major surfaces missing explicit Theme/Night-Mode hooks (${missingDark.length}):** ${missingDark.map((r) => r.name).join(', ') || 'None'}`);
md.push(`- **Unregistered rooms vs \`app-registry.ts\`:** ${majorSurfaces.length - registeredRooms.length} major surfaces not yet declared in \`ROOM_MANIFESTS\``);

writeFileSync(join(ROOT, 'docs/MOUNTAIN_AUDIT_5_2.md'), md.join('\n') + '\n', 'utf8');

console.log('========================================================================');
console.log(`  POCKET PDA — MARK 5.2.0 GROUND-UP MOUNTAIN AUDIT (v${pkg.version})`);
console.log('========================================================================');
console.log(`UI Surfaces: ${stats.totalUi} total (${stats.majorUi} major >= 120L) | Libs: ${libFiles.length} | Tests: ${totalTests}`);
console.log(`Shells: Spatial=${stats.spatialCount} | Protected=${stats.protectedCount} | Legacy=${stats.legacyCount} | React.lazy=${reactLazyCount}`);
console.log(`Registry: ${registeredRooms.length} rooms, ${registeredCarts} cartridges | Bus Caps: ${allBusAddresses.size} | Vault Keys: ${allStorageKeys.size}`);
console.log(`Shared Tech: Dark=${stats.themeCount}/${stats.majorUi} | i18n=${stats.i18nCount}/${stats.majorUi} | Voice=${stats.voiceCount}/${stats.majorUi} | SFX=${stats.sfxCount}/${stats.majorUi} | Keys=${stats.keyboardCount}/${stats.majorUi}`);
console.log(`Kernel/64b: TinpetBus=${stats.busCount}/${stats.majorUi} | Engine64b=${stats.eng64Count}/${stats.majorUi}`);
console.log(`4 Nations:  Water(APK)=${stats.androidCount} | Air(Dock)=${stats.kioskCount} | Earth(TV)=${stats.tvCount} | Fire(Car)=${stats.carCount}`);
console.log('------------------------------------------------------------------------');
console.log(
  `${pad('COMPONENT', 28)} ${pad('LNS', 5)} ${pad('SHELL', 9)} BUS 64B I18 DRK VOC SFX KEY TV CAR DCK APK`,
);
console.log('------------------------------------------------------------------------');
for (const r of majorSurfaces) {
  console.log(
    `${pad(r.name.slice(0, 27), 28)} ${pad(r.lines, 5)} ${pad(r.shell, 9)}  ${yn(r.bus)}   ${yn(r.eng64)}   ${yn(r.i18n)}   ${yn(r.theme)}   ${yn(r.voice)}   ${yn(r.sfx)}   ${yn(r.keyboard)}   ${yn(r.tv)}  ${yn(r.car)}   ${yn(r.kiosk)}   ${yn(r.android)}`,
  );
}
console.log('------------------------------------------------------------------------');
console.log(`Legacy major views (${legacyRooms.length}): ${legacyRooms.map((r) => r.name).join(', ') || 'None'}`);
console.log(`Spatial rooms missing Bus (${missingBus.length}): ${missingBus.map((r) => r.name).join(', ') || 'None'}`);
console.log(`Missing i18n (${missingI18n.length}): ${missingI18n.map((r) => r.name).join(', ') || 'None'}`);
console.log(`Missing Night/Theme (${missingDark.length}): ${missingDark.map((r) => r.name).join(', ') || 'None'}`);
console.log('✓ Full report written to docs/MOUNTAIN_AUDIT_5_2.md');
