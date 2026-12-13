import { readZipArchive } from './zip-suite';
import type { Book } from './library-db';

const CHARS_PER_PAGE = 1750;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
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

export async function extractDocumentPagesFromBlob(blob: Blob, hintName = ''): Promise<string[][]> {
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
        return paginateParagraphs(paras);
      }

      // 2. EPUB archive (follow true META-INF/container.xml -> OPF <spine> reading order)
      const byPath = new Map(entries.map(e => [e.name.replace(/\\/g, '/'), e]));
      let opfPath = '';
      const containerEntry = entries.find(e => e.name.replace(/\\/g, '/').toLowerCase() === 'meta-inf/container.xml');
      if (containerEntry) {
        const cXml = decoder.decode(containerEntry.bytes);
        const m = cXml.match(/full-path=["']([^"']+)["']/i);
        if (m) opfPath = m[1];
      }
      if (!opfPath) {
        const anyOpf = entries.find(e => /\.opf$/i.test(e.name));
        if (anyOpf) opfPath = anyOpf.name.replace(/\\/g, '/');
      }
      let orderedEntries: typeof entries = [];
      if (opfPath && byPath.has(opfPath)) {
        const opfXml = decoder.decode(byPath.get(opfPath)!.bytes);
        const baseDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
        const manifest = new Map<string, string>();
        for (const tag of opfXml.match(/<item\b[^>]*>/gi) || []) {
          const idM = tag.match(/\bid=["']([^"']+)["']/i);
          const hrefM = tag.match(/\bhref=["']([^"']+)["']/i);
          if (idM && hrefM) {
            const rawHref = decodeURIComponent(hrefM[1].split('#')[0]);
            const parts = (baseDir + rawHref).split('/');
            const norm: string[] = [];
            for (const seg of parts) {
              if (!seg || seg === '.') continue;
              if (seg === '..') norm.pop();
              else norm.push(seg);
            }
            manifest.set(idM[1], norm.join('/'));
          }
        }
        for (const ref of opfXml.match(/<itemref\b[^>]*>/gi) || []) {
          const idrefM = ref.match(/\bidref=["']([^"']+)["']/i);
          if (idrefM && manifest.has(idrefM[1])) {
            const hit = byPath.get(manifest.get(idrefM[1])!);
            if (hit) orderedEntries.push(hit);
          }
        }
      }
      if (orderedEntries.length === 0) {
        orderedEntries = entries
          .filter(e => /\.(xhtml|html|htm)$/i.test(e.name) && !e.name.toLowerCase().includes('nav'))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
      }
      if (orderedEntries.length > 0) {
        const allParas: string[] = [];
        for (const entry of orderedEntries) {
          allParas.push(...extractParagraphsFromHtml(decoder.decode(entry.bytes)));
        }
        return paginateParagraphs(allParas);
      }
    } catch {
      // Fall through to plain text decode if ZIP structure is non-standard
    }
  }

  // Plain text / Markdown / HTML / CSV fallback
  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (lowerName.endsWith('.html') || lowerName.endsWith('.htm') || /^\s*<!doctype html/i.test(rawText)) {
    return paginateParagraphs(extractParagraphsFromHtml(rawText));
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

  return paginateParagraphs(paragraphs);
}

/**
 * Builds a pdfjs-compatible virtual document wrapper for .docx, .txt, .md, and .epub files
 * so Reader.tsx can extract paragraphs, speak aloud, highlight, and paginate seamlessly offline.
 */
export async function openVirtualDocument(book: Book) {
  const hint = `${book.title}.${(book.tags || []).join('.')}`;
  const pages = await extractDocumentPagesFromBlob(book.pdf, hint);
  const totalPages = Math.max(1, pages.length);

  return {
    numPages: totalPages,
    isVirtualTextDoc: true,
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
