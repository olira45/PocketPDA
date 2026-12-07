import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const entry = resolve('tests/foundation.test.ts');
const outFile = '/tmp/pocket-library-tests.mjs';

if (!existsSync(entry)) {
  console.error('Missing tests/foundation.test.ts');
  process.exit(1);
}

await build({
  entryPoints: [entry],
  outfile: outFile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: ['node22'],
  banner: {
    js: `if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
    clear: () => store.clear(),
  };
}`,
  },
});

const run = spawnSync(process.execPath, ['--test', outFile], { stdio: 'inherit' });
process.exit(run.status ?? 1);
