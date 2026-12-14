import { readZipArchive } from './zip-suite';
import type { Book } from './library-db';

export interface VirtualDocumentChapter {
  title: string;
  startPage: number;
  href?: string;
}

export interface VirtualDocumentDetails {
  pages: string[][];
  chapters: VirtualDocumentChapter[];
  totalPages: number;
  fullText: string;
}

const CHARS_PER_PAGE = 1750;

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  copy: '©',
  reg: '®',
  trade: '™',
  bull: '•',
  middot: '·',
  deg: '°',
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&([a-zA-Z]+);/g, (full, name: string) => NAMED_HTML_ENTITIES[name.toLowerCase()] ?? full)
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractParagraphsFromWordXml(xml: string): string[] {
  const paras: string[] = [];
  const pMatches = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) || [];
  for (const pBlock of pMatches) {
    // Handle tabs and line breaks inside runs
    const normalized = pBlock
      .replace(/<w:tab\b[^>]*\/>/g, '    ')
      .replace(/<w:br\b[^>]*\/>/g, '\n');
    const runs = normalized.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g) || [];
    const line = runs
      .map(r => decodeXmlEntities(r.replace(/<w:t\b[^>]*>/, '').replace(/<\/w:t>/, '')))
      .join('');
    const trimmed = line.replace(/\s+/g, ' ').trim();
    if (trimmed) paras.push(trimmed);
  }
  return paras;
}

function extractParagraphsFromHtml(html: string): string[] {
  const withoutNoise = html
    .replace(/<head\b[\s\S]*?<\/head>/gi, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');
  const blockSplit = withoutNoise
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article|br)\s*>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n');
  const stripped = decodeXmlEntities(blockSplit.replace(/<[^>]+>/g, ' '));
  return stripped
    .split(/\n{2,}/)
    .map(p => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

export function paginateParagraphs(paragraphs: string[], charsPerPage = CHARS_PER_PAGE): string[][] {
  if (paragraphs.length === 0) {
    return [['(This document appears to be empty or contains no readable text.)']];
  }
  const pages: string[][] = [];
  let current: string[] = [];
  let count = 0;

  for (const para of paragraphs) {
    // Split overly long single paragraphs cleanly on sentence boundaries
    if (para.length > charsPerPage * 1.35) {
      const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [para];
      for (const s of sentences) {
        const clean = s.trim();
        if (!clean) continue;
        if (count + clean.length > charsPerPage && current.length > 0) {
          pages.push(current);
          current = [];
          count = 0;
        }
        current.push(clean);
        count += clean.length;
      }
      continue;
    }

    if (count + para.length > charsPerPage && current.length > 0) {
      pages.push(current);
      current = [];
      count = 0;
    }
    current.push(para);
    count += para.length;
  }

  if (current.length > 0) pages.push(current);
  return pages.length > 0 ? pages : [['(Empty document)']];
}

export function isPdfBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // Check for %PDF- within the first 1024 bytes
  const limit = Math.min(bytes.length - 4, 1024);
  for (let i = 0; i <= limit; i++) {
    if (
      bytes[i] === 0x25 && // %
      bytes[i + 1] === 0x50 && // P
      bytes[i + 2] === 0x44 && // D
      bytes[i + 3] === 0x46 && // F
      bytes[i + 4] === 0x2d // -
    ) {
      return true;
    }
  }
  return false;
}

function normalizeArchivePath(baseDir: string, rawHref: string): string {
  let decoded = rawHref.split('#')[0].split('?')[0];
  try {
    decoded = decodeURIComponent(decoded);
  } catch {}
  const parts = (baseDir + decoded).replace(/\\/g, '/').split('/');
  const norm: string[] = [];
  for (const seg of parts) {
    if (!seg || seg === '.') continue;
    if (seg === '..') norm.pop();
    else norm.push(seg);
  }
  return norm.join('/');
}

function extractFirstHeadingFromHtml(html: string): string {
  const hMatch = html.match(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i);
  if (hMatch) {
    const clean = decodeXmlEntities(hMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (clean && clean.length <= 140) return clean;
  }
  const tMatch = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  if (tMatch) {
    const clean = decodeXmlEntities(tMatch[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (clean && clean.length <= 140) return clean;
  }
  return '';
}

function extractTocEntriesFromNcx(ncxXml: string, baseDir: string): Array<{ title: string; path: string }> {
  const out: Array<{ title: string; path: string }> = [];
  const navPoints = ncxXml.match(/<navPoint\b[\s\S]*?<\/navLabel>[\s\S]*?<content\b[^>]*>/gi) || [];
  for (const block of navPoints) {
    const textM = block.match(/<text\b[^>]*>([\s\S]*?)<\/text>/i);
    const srcM = block.match(/<content\b[^>]*\bsrc=["']([^"']+)["']/i);
    if (textM && srcM) {
      const title = decodeXmlEntities(textM[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      const path = normalizeArchivePath(baseDir, srcM[1]);
      if (title && path) out.push({ title, path });
    }
  }
  return out;
}

function extractTocEntriesFromNav(navHtml: string, baseDir: string): Array<{ title: string; path: string }> {
  const out: Array<{ title: string; path: string }> = [];
  const tocBlockM = navHtml.match(/<nav\b[^>]*(?:epub:type=["'][^"']*toc[^"']*["']|role=["']doc-toc["'])[^>]*>([\s\S]*?)<\/nav>/i);
  const scope = tocBlockM ? tocBlockM[1] : navHtml;
  const links = scope.match(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi) || [];
  for (const link of links) {
    const hrefM = link.match(/\bhref=["']([^"']+)["']/i);
    const labelM = link.match(/>([\s\S]*?)<\/a>/i);
    if (hrefM && labelM) {
      const title = decodeXmlEntities(labelM[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      const path = normalizeArchivePath(baseDir, hrefM[1]);
      if (title && path) out.push({ title, path });
    }
  }
  return out;
}

export async function extractDocumentDetailsFromBlob(blob: Blob, hintName = ''): Promise<VirtualDocumentDetails> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const lowerName = hintName.toLowerCase();
  const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

  if (isZip || lowerName.endsWith('.docx') || lowerName.endsWith('.epub')) {
    try {
      const entries = await readZipArchive(bytes);
      const decoder = new TextDecoder('utf-8', { fatal: false });

      // 1. Word .docx archive
      const wordEntry = entries.find(e => e.name === 'word/document.xml');
      if (wordEntry) {
        const xml = decoder.decode(wordEntry.bytes);
        const paras = extractParagraphsFromWordXml(xml);
        const pages = paginateParagraphs(paras);
        return {
          pages,
          chapters: [{ title: 'Document Start', startPage: 1 }],
          totalPages: pages.length,
          fullText: paras.join('\n\n'),
        };
      }

      // 2. EPUB archive (follow true META-INF/container.xml -> OPF <spine> reading order)
      const byPath = new Map(entries.map(e => [e.name.replace(/\\/g, '/'), e]));
      const byPathLower = new Map(entries.map(e => [e.name.replace(/\\/g, '/').toLowerCase(), e]));
      const lookupEntry = (p: string) => byPath.get(p) ?? byPathLower.get(p.toLowerCase());

      let opfPath = '';
      const containerEntry = entries.find(e => e.name.replace(/\\/g, '/').toLowerCase() === 'meta-inf/container.xml');
      if (containerEntry) {
        const cXml = decoder.decode(containerEntry.bytes);
        const m = cXml.match(/full-path=["']([^"']+)["']/i);
        if (m) opfPath = decodeXmlEntities(m[1]).replace(/\\/g, '/');
      }
      if (!opfPath) {
        const anyOpf = entries.find(e => /\.opf$/i.test(e.name));
        if (anyOpf) opfPath = anyOpf.name.replace(/\\/g, '/');
      }

      const orderedSpine: Array<{ path: string; entry: (typeof entries)[number] }> = [];
      let tocEntries: Array<{ title: string; path: string }> = [];

      const opfEntry = opfPath ? lookupEntry(opfPath) : undefined;
      if (opfEntry) {
        const actualOpfPath = opfEntry.name.replace(/\\/g, '/');
        const opfXml = decoder.decode(opfEntry.bytes);
        const baseDir = actualOpfPath.includes('/') ? actualOpfPath.slice(0, actualOpfPath.lastIndexOf('/') + 1) : '';
        const manifest = new Map<string, string>();
        let navPath = '';
        let ncxPath = '';

        for (const tag of opfXml.match(/<item\b[^>]*>/gi) || []) {
          const idM = tag.match(/\bid=["']([^"']+)["']/i);
          const hrefM = tag.match(/\bhref=["']([^"']+)["']/i);
          if (idM && hrefM) {
            const normPath = normalizeArchivePath(baseDir, decodeXmlEntities(hrefM[1]));
            manifest.set(idM[1], normPath);
            if (/\bproperties=["'][^"']*\bnav\b[^"']*["']/i.test(tag)) navPath = normPath;
            if (/\bmedia-type=["']application\/x-dtbncx\+xml["']/i.test(tag) || /\.ncx$/i.test(normPath)) {
              ncxPath = normPath;
            }
          }
        }

        for (const ref of opfXml.match(/<itemref\b[^>]*>/gi) || []) {
          const idrefM = ref.match(/\bidref=["']([^"']+)["']/i);
          if (idrefM && manifest.has(idrefM[1])) {
            const spinePath = manifest.get(idrefM[1])!;
            const hit = lookupEntry(spinePath);
            if (hit) orderedSpine.push({ path: spinePath, entry: hit });
          }
        }

        if (navPath) {
          const navEntry = lookupEntry(navPath);
          if (navEntry) {
            const navDir = navPath.includes('/') ? navPath.slice(0, navPath.lastIndexOf('/') + 1) : '';
            tocEntries = extractTocEntriesFromNav(decoder.decode(navEntry.bytes), navDir);
          }
        }
        if (tocEntries.length === 0 && ncxPath) {
          const ncxEntry = lookupEntry(ncxPath);
          if (ncxEntry) {
            const ncxDir = ncxPath.includes('/') ? ncxPath.slice(0, ncxPath.lastIndexOf('/') + 1) : '';
            tocEntries = extractTocEntriesFromNcx(decoder.decode(ncxEntry.bytes), ncxDir);
          }
        }
      }

      if (orderedSpine.length === 0) {
        const fallbackEntries = entries
          .filter(e => /\.(xhtml|html|htm)$/i.test(e.name) && !e.name.toLowerCase().includes('nav'))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
        for (const e of fallbackEntries) {
          orderedSpine.push({ path: e.name.replace(/\\/g, '/'), entry: e });
        }
      }

      if (orderedSpine.length > 0) {
        const allParas: string[] = [];
        const tocTitleByPath = new Map<string, string>();
        for (const t of tocEntries) {
          const key = t.path.toLowerCase();
          if (!tocTitleByPath.has(key)) tocTitleByPath.set(key, t.title);
        }

        const spineParagraphCounts: Array<{ path: string; startParaIndex: number; title: string }> = [];
        for (const item of orderedSpine) {
          const html = decoder.decode(item.entry.bytes);
          const paras = extractParagraphsFromHtml(html);
          if (paras.length === 0) continue;
          const title = tocTitleByPath.get(item.path.toLowerCase()) || extractFirstHeadingFromHtml(html);
          spineParagraphCounts.push({ path: item.path, startParaIndex: allParas.length, title });
          allParas.push(...paras);
        }

        const pages = paginateParagraphs(allParas);
        // Map each spine chapter's starting paragraph index to its paginated page number
        const paraToPage = new Map<number, number>();
        let seenParas = 0;
        for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
          for (let k = 0; k < pages[pageIdx].length; k++) {
            paraToPage.set(seenParas, pageIdx + 1);
            seenParas += 1;
          }
        }

        const chapters: VirtualDocumentChapter[] = [];
        const seenChapterKey = new Set<string>();
        for (const sp of spineParagraphCounts) {
          if (!sp.title) continue;
          const startPage = paraToPage.get(sp.startParaIndex) ?? 1;
          const dedup = `${startPage}:${sp.title}`;
          if (seenChapterKey.has(dedup)) continue;
          seenChapterKey.add(dedup);
          chapters.push({ title: sp.title, startPage, href: sp.path });
        }

        return {
          pages,
          chapters: chapters.length > 0 ? chapters : [{ title: 'Start of Book', startPage: 1 }],
          totalPages: pages.length,
          fullText: allParas.join('\n\n'),
        };
      }
    } catch {
      // Fall through to plain text decode if ZIP structure is non-standard
    }
  }

  // Plain text / Markdown / HTML / CSV fallback
  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (lowerName.endsWith('.html') || lowerName.endsWith('.htm') || /^\s*<!doctype html/i.test(rawText)) {
    const paras = extractParagraphsFromHtml(rawText);
    const pages = paginateParagraphs(paras);
    return {
      pages,
      chapters: [{ title: extractFirstHeadingFromHtml(rawText) || 'Document Start', startPage: 1 }],
      totalPages: pages.length,
      fullText: paras.join('\n\n'),
    };
  }

  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map(block =>
      block
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        .replace(/\n+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter(Boolean);

  const pages = paginateParagraphs(paragraphs);
  return {
    pages,
    chapters: [{ title: 'Document Start', startPage: 1 }],
    totalPages: pages.length,
    fullText: paragraphs.join('\n\n'),
  };
}

export async function extractDocumentPagesFromBlob(blob: Blob, hintName = ''): Promise<string[][]> {
  const details = await extractDocumentDetailsFromBlob(blob, hintName);
  return details.pages;
}

/**
 * Builds a pdfjs-compatible virtual document wrapper for .docx, .txt, .md, and .epub files
 * so Reader.tsx can extract paragraphs, chapters, speak aloud, highlight, and paginate seamlessly offline.
 */
export async function openVirtualDocument(book: Book) {
  const hint = `${book.title}.${(book.tags || []).join('.')}`;
  const details = await extractDocumentDetailsFromBlob(book.pdf, hint);
  const { pages, chapters, fullText } = details;
  const totalPages = Math.max(1, pages.length);

  return {
    numPages: totalPages,
    isVirtualTextDoc: true,
    chapters,
    fullText,
    async getOutline() {
      return chapters.map(ch => ({
        title: ch.title,
        pageNumber: ch.startPage,
        items: [],
      }));
    },
    async getSearchableText() {
      return fullText;
    },
    async getMetadata() {
      return {
        info: {
          Title: book.title,
          Author: book.author || '',
        },
      };
    },
    async getPage(pageNumber: number) {
      const idx = Math.max(0, Math.min(totalPages - 1, pageNumber - 1));
      const paras = pages[idx] || [''];
      return {
        pageNumber,
        getViewport({ scale = 1 }: { scale?: number }) {
          return { width: 612 * scale, height: 792 * scale };
        },
        async getTextContent() {
          // Emit each paragraph as line items with distinct Y coordinates so extractParagraphs preserves paragraph breaks
          const items: Array<{ str: string; transform: number[]; height: number }> = [];
          let y = 740;
          for (const p of paras) {
            items.push({
              str: p,
              transform: [1, 0, 0, 1, 48, y],
              height: 14,
            });
            y -= 28; // >= 20pt gap triggers clean paragraph break in Reader.tsx
          }
          return { items };
        },
        render() {
          return {
            promise: Promise.resolve(),
            cancel() {},
          };
        },
      };
    },
    async destroy() {},
  };
}
