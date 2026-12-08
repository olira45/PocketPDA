import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const pdaDbPath = resolve('src/lib/pda-db.ts');
const pdaDbSrc = readFileSync(pdaDbPath, 'utf8');
const verMatch = pdaDbSrc.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
const labelMatch = pdaDbSrc.match(/APP_RELEASE_LABEL\s*=\s*['"]([^'"]+)['"]/);
const version = verMatch?.[1] || '3.0.0';
const releaseBase = labelMatch?.[1] || 'Pocket PDA — Mark III';
const codename = releaseBase.includes('—') ? releaseBase.split('—')[1].trim() : 'Mark III';

const payload = {
  version,
  codename,
  releaseLabel: `${releaseBase} (v${version})`,
  builtAt: new Date().toISOString(),
};

const outPath = resolve('public/version.json');
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outPath}: v${version} (${payload.codename})`);
