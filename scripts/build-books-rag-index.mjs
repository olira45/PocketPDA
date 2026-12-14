import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';

const DEFAULT_PUBLIC_BOOKS = path.resolve(process.cwd(), 'public', 'books');
const DEFAULT_VAULT_BOOKS = path.resolve(process.cwd(), 'offline-vault', 'books');
const BOOKS_DIR = process.argv[2] || (fs.existsSync(DEFAULT_PUBLIC_BOOKS) ? DEFAULT_PUBLIC_BOOKS : DEFAULT_VAULT_BOOKS);
const CATALOG_FILE = path.resolve(process.cwd(), 'public', 'packs', 'books-catalog.json');
const OUT_FILE = path.resolve(process.cwd(), 'public', 'packs', 'books-rag-index.json');
const STOP = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'they', 'their',
  'which', 'into', 'about', 'would', 'there', 'what', 'when', 'where', 'also', 'been',
  'more', 'than', 'such', 'other', 'some', 'only', 'most', 'very', 'into', 'over',
]);
const SKIP = new Set(['manifest.json', 'books-manifest.json', 'index.json', 'catalog.json']);
const has = (c) => {
  try { return execSync(`command -v ${c}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return ''; }
};
const PDFTOTEXT = has('pdftotext');
const PYTHON3 = has('python3');
let pdfjsMod = null;

const catalogMetaBySlug = new Map();
try {
  if (fs.existsSync(CATALOG_FILE)) {
    const cat = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf8'));
    for (const b of cat.books || []) {
      if (b.slugFile) catalogMetaBySlug.set(b.slugFile, b);
    }
  }
} catch {}

function keywords(text, max = 16) {
  const m = new Map();
  for (const w of text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length < 3 || STOP.has(w)) continue;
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
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

async function readPdf(fp, maxPages = 36) {
  if (PDFTOTEXT) {
    try {
      const raw = execFileSync(PDFTOTEXT, ['-q', '-f', '1', '-l', '60', fp, '-'], { encoding: 'utf8', maxBuffer: 12 * 1024 * 1024 });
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
  const py = `
import sys, zipfile, re, html, posixpath, urllib.parse
with zipfile.ZipFile(sys.argv[1]) as z:
    names = {n.lower(): n for n in z.namelist()}
    ordered = []
    c_name = names.get('meta-inf/container.xml')
    opf_path = ''
    if c_name:
        m = re.search(r'full-path=["\\']([^"\\']+)["\\']', z.read(c_name).decode('utf-8', 'ignore'), re.I)
        if m: opf_path = m.group(1)
    if not opf_path:
        opfs = [n for n in z.namelist() if n.lower().endswith('.opf')]
        if opfs: opf_path = opfs[0]
    if opf_path and opf_path.lower() in names:
        opf = z.read(names[opf_path.lower()]).decode('utf-8', 'ignore')
        base = posixpath.dirname(opf_path)
        manifest = {}
        for tag in re.findall(r'<item\\b[^>]*>', opf, re.I):
            idm = re.search(r'\\bid=["\\']([^"\\']+)["\\']', tag, re.I)
            hrm = re.search(r'\\bhref=["\\']([^"\\']+)["\\']', tag, re.I)
            if idm and hrm:
                href = urllib.parse.unquote(hrm.group(1).split('#')[0])
                full = posixpath.normpath(posixpath.join(base, href)) if base else posixpath.normpath(href)
                manifest[idm.group(1)] = full
        for ref in re.findall(r'<itemref\\b[^>]*>', opf, re.I):
            rm = re.search(r'\\bidref=["\\']([^"\\']+)["\\']', ref, re.I)
            if rm and rm.group(1) in manifest:
                cand = manifest[rm.group(1)].lower()
                if cand in names: ordered.append(names[cand])
    if not ordered:
        ordered = [f for f in sorted(z.namelist()) if f.lower().endswith(('.xhtml', '.html', '.htm')) and 'nav' not in f.lower()]
    chunks = []
    for n in ordered[:180]:
        raw = z.read(n).decode('utf-8', 'ignore')
        raw = re.sub(r'<(head|script|style|svg)\\b[\\s\\S]*?</\\1>', ' ', raw, flags=re.I)
        txt = html.unescape(re.sub(r'<[^>]+>', ' ', raw))
        txt = re.sub(r'\\s+', ' ', txt).strip()
        if len(txt) >= 30: chunks.append(txt)
    print('\\n\\n'.join(chunks))
`;
  try { return execFileSync(PYTHON3, ['-c', py, fp], { encoding: 'utf8', maxBuffer: 24 * 1024 * 1024 }); } catch { return ''; }
}

const files = walk(BOOKS_DIR);
console.log(`📚 Indexing ${files.length} books from ${BOOKS_DIR}...`);
const chunks = [];
const MAX_CHUNKS_PER_BOOK = 48;
const SLICE_LEN = 1400;

for (let i = 0; i < files.length; i++) {
  const { full, rel } = files[i];
  const catMeta = catalogMetaBySlug.get(path.basename(rel));
  const title = catMeta
    ? `${catMeta.title}${catMeta.author ? ` — ${catMeta.author}` : ''}`
    : path.basename(rel, path.extname(rel)).replace(/[_-]+/g, ' ').trim();
  const ext = path.extname(rel).toLowerCase();
  let pages = [];
  try {
    if (ext === '.pdf') pages = await readPdf(full);
    else {
      const txt = (ext === '.epub' ? readEpub(full) : fs.readFileSync(full, 'utf8')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const totalSlices = Math.ceil(txt.length / SLICE_LEN);
      if (totalSlices > 0) {
        const step = Math.max(1, Math.floor(totalSlices / MAX_CHUNKS_PER_BOOK));
        for (let s = 0; s < totalSlices && pages.length < MAX_CHUNKS_PER_BOOK; s += step) {
          const slice = txt.slice(s * SLICE_LEN, (s + 1) * SLICE_LEN).trim();
          if (slice.length >= 40) pages.push({ page: s + 1, text: slice });
        }
      }
    }
  } catch {}
  if (!pages.length) pages = [{ page: 1, text: `${title} (${rel}) — Offline Pocket Library volume.` }];
  for (const pg of pages) {
    chunks.push({ id: `${rel}#p${pg.page}`, book: rel, title, page: pg.page, keywords: keywords(`${title} ${pg.text}`), excerpt: pg.text.slice(0, 280) });
  }
  if ((i + 1) % 10 === 0 || i + 1 === files.length) console.log(`  [${i + 1}/${files.length}] ${title} (${pages.length} chunks)`);
}
fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const json = JSON.stringify({ generatedAt: new Date().toISOString(), bookCount: files.length, chunkCount: chunks.length, chunks });
fs.writeFileSync(OUT_FILE, json);
console.log(`✅ Indexed ${files.length} books (${chunks.length} chunks, ${(Buffer.byteLength(json) / 1048576).toFixed(2)} MB) -> ${OUT_FILE}`);
