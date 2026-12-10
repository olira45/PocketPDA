import path from 'node:path';
import { createFullArk, detectWritableUsbDrives, verifyFullArk } from './ark-core.mjs';

const args = process.argv.slice(2);
const verifyMode = args.includes('--verify');
const skipBuild = args.includes('--skip-build');
const useLocal = args.includes('--local');

let explicitDest = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--dest' && args[i + 1]) {
    explicitDest = args[i + 1];
    i += 1;
  } else if (args[i].startsWith('--dest=')) {
    explicitDest = args[i].slice('--dest='.length);
  } else if (!args[i].startsWith('--')) {
    explicitDest = args[i];
  }
}

if (verifyMode) {
  const target = path.resolve(explicitDest || '.');
  const res = verifyFullArk(target);
  if (res.valid) {
    console.log(`✓ USB-C Ark verified intact (${res.checked} files sealed with SHA-256).`);
    process.exit(0);
  } else {
    console.error('✗ USB-C Ark verification FAILED:');
    res.errors.forEach(e => console.error('  -', e));
    process.exit(1);
  }
}

let destBaseDir = explicitDest ? path.resolve(explicitDest) : '';
if (!destBaseDir) {
  const drives = detectWritableUsbDrives();
  if (drives.length > 0) {
    destBaseDir = drives[0];
    console.log(`Detected USB-C / removable drive: ${destBaseDir}`);
  } else if (useLocal) {
    destBaseDir = path.resolve('dist-ark');
  } else {
    console.error('No plugged-in USB-C drive detected.');
    console.error('On Chromebook: plug in your USB-C drive -> open Files app -> right-click the drive -> "Share with Linux", then run `npm run ark` again.');
    console.error('Or pass a custom folder: `npm run ark -- /path/to/folder` (or `npm run ark -- --local` to stage in ./dist-ark).');
    process.exit(1);
  }
}

const result = createFullArk({ rootDir: process.cwd(), destBaseDir, skipBuild });
const mb = (result.totalBytes / (1024 * 1024)).toFixed(2);
console.log(`✓ Full-Code USB-C Ark sealed at: ${result.arkDir}`);
console.log(`  Files: ${result.fileCount} (${mb} MB) | Git HEAD: ${result.gitHead} | Git Bundle: ${result.gitBundleCreated ? 'YES' : 'NO'}`);
console.log(`  Master SHA-256 Seal: ${result.manifestSha256}`);
