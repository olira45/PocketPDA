import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const BOOKS_DIR = process.argv[2] || path.resolve(process.cwd(), 'offline-vault', 'books');
const OUT_FILE = path.resolve(process.cwd(), 'public', 'packs', 'books-rag-index.json');
const STOP = new Set(['the','and','for','that','with','this','from','have','were','they','their','which','into','about','would','there']);
const SKIP = new Set(['manifest.json', 'books-manifest.json', 'index.json', 'catalog.json']);
const has = (c) => {
  try { return execSync(`command -v ${c}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return ''; }
};
const PDFTOTEXT = has('pdftotext');
const PYTHON3 = has('python3');
let pdfjsMod = null;

function keywords(text, max = 14) {
  const m = new Map();
  for (const w of text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length < 4 || STOP.has(w)) continue;
    const s = w.replace(/(ing|ed|es|s)$/, (x) => (w.length > 5 ? '' : x));
    m.set(s, (m.get(s) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([k]) => k);
}

function walk(dir, root = dir) {
  if (!fs.existsSync(dir)) return [];
  let out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const fp = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(fp, root));
    else if (/\.(pdf|epub|txt|md|html?)$/i.test(e.name) && !SKIP.has(e.name.toLowerCase())) {
      out.push({ full: fp, rel: path.relative(root, fp) });
    }
  }
  return out;
}

async function readPdf(fp, maxPages = 28) {
  if (PDFTOTEXT) {
    try {
      const raw = execFileSync(PDFTOTEXT, ['-q', '-f', '1', '-l', '45', fp, '-'], { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
      const pages = raw.split('\f').map((t, i) => ({ page: i + 1, text: t.replace(/\s+/g, ' ').trim() })).filter((p) => p.text.length >= 40).slice(0, maxPages);
      if (pages.length) return pages;
    } catch {}
  }
  if (!pdfjsMod) pdfjsMod = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjsMod.getDocument({ data: new Uint8Array(fs.readFileSync(fp)), disableFontFace: true, verbosity: 0 }).promise;
  const step = Math.max(1, Math.floor(doc.numPages / maxPages));
  const pages = [];
  for (let p = 1; p <= doc.numPages && pages.length < maxPages; p += step) {
    try {
      const pg = await doc.getPage(p);
      const tc = await pg.getTextContent();
      const text = tc.items.map((i) => i.str || '').join(' ').replace(/\s+/g, ' ').trim();
      if (text.length >= 40) pages.push({ page: p, text });
    } catch {}
  }
  await doc.destroy();
  return pages;
}

function readEpub(fp) {
  if (!PYTHON3) return '';
  const py = "import sys,zipfile,re\nwith zipfile.ZipFile(sys.argv[1]) as z:\n print(' '.join(re.sub(r'<[^>]+>',' ',z.read(n).decode('utf-8','ignore')) for n in [f for f in sorted(z.namelist()) if f.lower().endswith(('.xhtml','.html','.htm'))][:60])[:70000])";
  try { return execFileSync(PYTHON3, ['-c', py, fp], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }); } catch { return ''; }
}

const files = walk(BOOKS_DIR);
console.log(`📚 Indexing ${files.length} books from ${BOOKS_DIR}...`);
const chunks = [];
for (let i = 0; i < files.length; i++) {
  const { full, rel } = files[i];
  const title = path.basename(rel, path.extname(rel)).replace(/[_-]+/g, ' ').trim();
  const ext = path.extname(rel).toLowerCase();
  let pages = [];
  try {
    if (ext === '.pdf') pages = await readPdf(full);
    else {
      const txt = (ext === '.epub' ? readEpub(full) : fs.readFileSync(full, 'utf8')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      for (let p = 0; p < Math.min(28, Math.ceil(txt.length / 1400)); p++) {
        const slice = txt.slice(p * 1400, (p + 1) * 1400);
        if (slice.length >= 40) pages.push({ page: p + 1, text: slice });
      }
    }
  } catch {}
  if (!pages.length) pages = [{ page: 1, text: `${title} (${rel}) — Offline Pocket Library volume.` }];
  for (const pg of pages) {
    chunks.push({ id: `${rel}#p${pg.page}`, book: rel, title, page: pg.page, keywords: keywords(`${title} ${pg.text}`), excerpt: pg.text.slice(0, 240) });
  }
  if ((i + 1) % 10 === 0 || i + 1 === files.length) console.log(`  [${i + 1}/${files.length}] ${title} (${pages.length} chunks)`);
}
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const json = JSON.stringify({ generatedAt: new Date().toISOString(), bookCount: files.length, chunkCount: chunks.length, chunks });
fs.writeFileSync(OUT_FILE, json);
console.log(`✅ Indexed ${files.length} books (${chunks.length} chunks, ${(Buffer.byteLength(json) / 1048576).toFixed(2)} MB) -> ${OUT_FILE}`);
