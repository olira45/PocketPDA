import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const warnOnly = process.argv.includes('--warn-only');

function git(cmd) {
  return execSync(`git ${cmd}`, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

const problems = [];

try {
  const branch = git('rev-parse --abbrev-ref HEAD');
  if (branch === 'HEAD') {
    problems.push('HEAD is detached — checkout a branch before deploying.');
  }

  const dirty = git('status --porcelain');
  if (dirty) {
    const count = dirty.split(/\r?\n/).filter(Boolean).length;
    problems.push(`Working tree has ${count} uncommitted change(s). Commit them so GitHub matches Cloudflare.`);
  }

  let upstream = '';
  try {
    upstream = git('rev-parse --abbrev-ref --symbolic-full-name @{u}');
  } catch {
    problems.push(`Branch "${branch}" has no upstream tracking branch on origin. Push with: git push -u origin ${branch}`);
  }

  if (upstream) {
    const ahead = Number(git(`rev-list ${upstream}..HEAD --count`) || '0');
    if (ahead > 0) {
      problems.push(`Branch "${branch}" is ${ahead} commit(s) ahead of ${upstream}. Push before deploying so GitHub stays in sync.`);
    }
  }
} catch (err) {
  problems.push(`Could not verify git state: ${err instanceof Error ? err.message : String(err)}`);
}

if (problems.length > 0) {
  console.error('\n[check-deploy-ready] GitHub / Cloudflare drift warning:');
  for (const p of problems) {
    console.error(`  - ${p}`);
  }
  console.error('');
  process.exit(warnOnly ? 0 : 1);
}

console.log('[check-deploy-ready] OK — working tree clean and all commits pushed to origin.');
