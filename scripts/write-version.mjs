import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const pdaDbPath = resolve('src/lib/pda-db.ts');
const pdaDbSrc = readFileSync(pdaDbPath, 'utf8');
const match = pdaDbSrc.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
const version = match?.[1] || '2.0.0';

const payload = {
  version,
  codename: 'Mark II',
  releaseLabel: `Pocket PDA — Mark II (v${version})`,
  builtAt: new Date().toISOString(),
};

const outPath = resolve('public/version.json');
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outPath}: v${version} (${payload.codename})`);
