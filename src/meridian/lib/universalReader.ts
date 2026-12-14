import JSZip from './jszip-shim';
import mammoth from './mammoth-shim';
import {parseSpreadsheetFile} from '../../lib/office-suite';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type FileKind =
  | 'pdf'
  | 'epub'
  | 'docx'
  | 'odt'
  | 'rtf'
  | 'spreadsheet'
  | 'pptx'
  | 'html'
  | 'gdoc-pointer'
  | 'text'
  | 'image'
  | 'audio'
  | 'video'
  | 'binary';

export interface DocBlock {
  type: 'h1' | 'h2' | 'h3' | 'p' | 'li' | 'quote';
  text: string;
}

export interface EpubChapter {
  title: string;
  blocks: DocBlock[];
}

export interface SpreadsheetTab {
  name: string;
  rows: string[][];
}

export interface PresentationSlide {
  index: number;
  lines: string[];
}

export interface ParsedDocument {
  kind: FileKind;
  formatLabel: string;
  plainText: string;
  blocks?: DocBlock[];
  epubMeta?: {title: string; author: string; chapters: EpubChapter[]};
  sheets?: SpreadsheetTab[];
  slides?: PresentationSlide[];
  pdfPageCount?: number;
  pdfPagesText?: string[];
  gdocMeta?: {url?: string; docId?: string; email?: string};
  hexPreview?: string;
}

export function detectFileKind(name: string, mimeType: string): FileKind {
  const ext = (name.split('.').pop() || '').toLowerCase();
  const mime = (mimeType || '').toLowerCase();

  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (ext === 'epub' || mime === 'application/epub+zip') return 'epub';
  if (
    ext === 'docx' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'docx';
  }
  if (ext === 'odt' || mime === 'application/vnd.oasis.opendocument.text') return 'odt';
  if (ext === 'rtf' || mime === 'application/rtf' || mime === 'text/rtf') return 'rtf';
  if (
    ['xlsx', 'xls', 'xlsm', 'xlsb', 'ods', 'csv', 'tsv'].includes(ext) ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime === 'text/csv'
  ) {
    return 'spreadsheet';
  }
  if (
    ext === 'pptx' ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return 'pptx';
  }
  if (['gdoc', 'gsheet', 'gslides'].includes(ext)) return 'gdoc-pointer';
  if (ext === 'html' || ext === 'htm' || mime === 'text/html') return 'html';
  if (
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'avif'].includes(ext)
  ) {
    return 'image';
  }
  if (
    mime.startsWith('audio/') ||
    ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac', 'webm'].includes(ext)
  ) {
    return 'audio';
  }
  if (
    mime.startsWith('video/') ||
    ['mp4', 'mov', 'm4v', 'ogv', 'mkv'].includes(ext)
  ) {
    return 'video';
  }
  if (
    mime.startsWith('text/') ||
    [
      'txt',
      'md',
      'markdown',
      'json',
      'xml',
      'yaml',
      'yml',
      'log',
      'ini',
      'cfg',
      'vcf',
      'ics',
      'js',
      'ts',
      'tsx',
      'jsx',
      'css',
      'py',
      'sql',
      'sh',
      'env',
    ].includes(ext)
  ) {
    return 'text';
  }
  return 'binary';
}

export function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return new ArrayBuffer(0);
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);

  if (header.includes(';base64')) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  const decoded = decodeURIComponent(body);
  return new TextEncoder().encode(decoded).buffer;
}

function htmlToSafeBlocks(htmlString: string): DocBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');
  const blocks: DocBlock[] = [];

  const walk = (node: Element) => {
    const tag = node.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript') return;

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const t = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) {
        blocks.push({
          type: tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : 'h3',
          text: t,
        });
      }
      return;
    }

    if (tag === 'p' || tag === 'blockquote' || tag === 'li' || tag === 'pre') {
      const t = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) {
        blocks.push({
          type: tag === 'li' ? 'li' : tag === 'blockquote' ? 'quote' : 'p',
          text: t,
        });
      }
      return;
    }

    if (tag === 'tr') {
      const cells = Array.from(node.querySelectorAll('th, td'))
        .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (cells.length > 0) {
        blocks.push({type: 'p', text: cells.join('  |  ')});
      }
      return;
    }

    Array.from(node.children).forEach(walk);
  };

  if (doc.body) {
    Array.from(doc.body.children).forEach(walk);
    if (blocks.length === 0) {
      const fallback = (doc.body.textContent || '').trim();
      if (fallback) {
        fallback
          .split(/\n{2,}/)
          .map((s) => s.replace(/\s+/g, ' ').trim())
          .filter(Boolean)
          .forEach((p) => blocks.push({type: 'p', text: p}));
      }
    }
  }

  return blocks;
}

function stripRtfToBlocks(rtf: string): DocBlock[] {
  // Deterministic offline RTF parser for clean paragraph extraction
  let text = rtf
    .replace(/\{\\\*\\[^}]+\}/g, '')
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\tab/g, '  ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/\\u(-?\d+)\??/g, (_, num) => {
      const code = parseInt(num, 10);
      return String.fromCharCode(code < 0 ? code + 65536 : code);
    })
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/\r/g, '');

  const paragraphs = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('Arial') && !l.startsWith('Calibri'));

  return paragraphs.map((p) => ({type: 'p', text: p}));
}

async function parseEpubBuffer(buffer: ArrayBuffer): Promise<ParsedDocument> {
  const zip = await JSZip.loadAsync(buffer);
  let title = 'EPUB Book';
  let author = '';
  const chapterPaths: string[] = [];

  const containerFile = zip.file('META-INF/container.xml');
  if (containerFile) {
    const containerXml = await containerFile.async('string');
    const parser = new DOMParser();
    const cDoc = parser.parseFromString(containerXml, 'application/xml');
    const rootfile = cDoc.querySelector('rootfile');
    const opfPath = rootfile?.getAttribute('full-path');

    if (opfPath && zip.file(opfPath)) {
      const opfDir = opfPath.includes('/')
        ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1)
        : '';
      const opfXml = await zip.file(opfPath)!.async('string');
      const opfDoc = parser.parseFromString(opfXml, 'application/xml');

      const titleEl = opfDoc.getElementsByTagNameNS('*', 'title')[0] || opfDoc.querySelector('title');
      const creatorEl =
        opfDoc.getElementsByTagNameNS('*', 'creator')[0] || opfDoc.querySelector('creator');
      if (titleEl?.textContent) title = titleEl.textContent.trim();
      if (creatorEl?.textContent) author = creatorEl.textContent.trim();

      const manifestMap = new Map<string, string>();
      Array.from(opfDoc.querySelectorAll('manifest > item')).forEach((item) => {
        const id = item.getAttribute('id');
        const href = item.getAttribute('href');
        if (id && href) manifestMap.set(id, opfDir + decodeURIComponent(href));
      });

      Array.from(opfDoc.querySelectorAll('spine > itemref')).forEach((ref) => {
        const idref = ref.getAttribute('idref');
        if (idref && manifestMap.has(idref)) {
          chapterPaths.push(manifestMap.get(idref)!);
        }
      });
    }
  }

  // Fallback: collect all xhtml/html entries alphabetically
  if (chapterPaths.length === 0) {
    zip.forEach((relPath, entry) => {
      if (!entry.dir && /\.(xhtml|html|htm)$/i.test(relPath)) {
        chapterPaths.push(relPath);
      }
    });
    chapterPaths.sort();
  }

  const chapters: EpubChapter[] = [];
  for (let i = 0; i < chapterPaths.length; i++) {
    const path = chapterPaths[i];
    const entry = zip.file(path);
    if (!entry) continue;
    const rawHtml = await entry.async('string');
    const blocks = htmlToSafeBlocks(rawHtml);
    if (blocks.length === 0) continue;

    const heading = blocks.find((b) => b.type === 'h1' || b.type === 'h2' || b.type === 'h3');
    chapters.push({
      title: heading ? heading.text.slice(0, 80) : `Section ${chapters.length + 1}`,
      blocks,
    });
  }

  const plainText = chapters
    .map((c) => `${c.title}\n${c.blocks.map((b) => b.text).join('\n')}`)
    .join('\n\n')
    .slice(0, 60000);

  return {
    kind: 'epub',
    formatLabel: 'EPUB E-Book',
    plainText,
    epubMeta: {title, author, chapters},
  };
}

async function parseOdtBuffer(buffer: ArrayBuffer): Promise<ParsedDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const contentFile = zip.file('content.xml');
  if (!contentFile) {
    return {kind: 'odt', formatLabel: 'OpenDocument Text', plainText: '', blocks: []};
  }
  const xml = await contentFile.async('string');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const blocks: DocBlock[] = [];

  const allNodes = doc.getElementsByTagName('*');
  for (let i = 0; i < allNodes.length; i++) {
    const el = allNodes[i];
    const local = el.localName;
    if (local === 'h' || local === 'p') {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) {
        blocks.push({type: local === 'h' ? 'h2' : 'p', text: txt});
      }
    }
  }

  return {
    kind: 'odt',
    formatLabel: 'OpenDocument (.odt)',
    plainText: blocks.map((b) => b.text).join('\n').slice(0, 60000),
    blocks,
  };
}

async function parsePptxBuffer(buffer: ArrayBuffer): Promise<ParsedDocument> {
  const zip = await JSZip.loadAsync(buffer);
  const slidePaths: string[] = [];
  zip.forEach((relPath) => {
    if (/^ppt\/slides\/slide\d+\.xml$/i.test(relPath)) {
      slidePaths.push(relPath);
    }
  });
  slidePaths.sort((a, b) => {
    const na = parseInt(a.match(/slide(\d+)/i)?.[1] || '0', 10);
    const nb = parseInt(b.match(/slide(\d+)/i)?.[1] || '0', 10);
    return na - nb;
  });

  const slides: PresentationSlide[] = [];
  const parser = new DOMParser();

  for (let i = 0; i < slidePaths.length; i++) {
    const xml = await zip.file(slidePaths[i])!.async('string');
    const doc = parser.parseFromString(xml, 'application/xml');
    const paragraphs = doc.getElementsByTagNameNS('*', 'p');
    const lines: string[] = [];

    for (let j = 0; j < paragraphs.length; j++) {
      const tNodes = paragraphs[j].getElementsByTagNameNS('*', 't');
      let line = '';
      for (let k = 0; k < tNodes.length; k++) {
        line += tNodes[k].textContent || '';
      }
      const trimmed = line.replace(/\s+/g, ' ').trim();
      if (trimmed) lines.push(trimmed);
    }
    slides.push({index: i + 1, lines});
  }

  return {
    kind: 'pptx',
    formatLabel: 'PowerPoint Presentation (.pptx)',
    plainText: slides
      .map((s) => `Slide ${s.index}\n${s.lines.join('\n')}`)
      .join('\n\n')
      .slice(0, 60000),
    slides,
  };
}

async function parsePdfBuffer(buffer: ArrayBuffer): Promise<ParsedDocument> {
  const loadingTask = pdfjsLib.getDocument({data: new Uint8Array(buffer)});
  const pdf = await loadingTask.promise;
  const pdfPagesText: string[] = [];
  const maxIndexPages = Math.min(pdf.numPages, 40);

  for (let p = 1; p <= maxIndexPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageStr = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pdfPagesText.push(pageStr);
  }

  return {
    kind: 'pdf',
    formatLabel: `PDF Document (${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'})`,
    plainText: pdfPagesText.join('\n\n').slice(0, 60000),
    pdfPageCount: pdf.numPages,
    pdfPagesText,
  };
}

export async function renderPdfPageToCanvas(
  buffer: ArrayBuffer,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.45,
): Promise<number> {
  const loadingTask = pdfjsLib.getDocument({data: new Uint8Array(buffer)});
  const pdf = await loadingTask.promise;
  const safePage = Math.max(1, Math.min(pageNumber, pdf.numPages));
  const page = await pdf.getPage(safePage);
  const viewport = page.getViewport({scale});
  const ctx = canvas.getContext('2d');
  if (!ctx) return pdf.numPages;

  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({canvasContext: ctx, viewport, canvas}).promise;
  return pdf.numPages;
}

export async function parseStoredFile(
  name: string,
  mimeType: string,
  dataUrl: string,
): Promise<ParsedDocument> {
  const kind = detectFileKind(name, mimeType);
  const buffer = dataUrlToArrayBuffer(dataUrl);

  try {
    if (kind === 'pdf') {
      return await parsePdfBuffer(buffer);
    }

    if (kind === 'epub') {
      return await parseEpubBuffer(buffer);
    }

    if (kind === 'docx') {
      const htmlRes = await mammoth.convertToHtml({arrayBuffer: buffer});
      const rawRes = await mammoth.extractRawText({arrayBuffer: buffer});
      return {
        kind: 'docx',
        formatLabel: 'Word / Google Doc (.docx)',
        plainText: (rawRes.value || '').slice(0, 60000),
        blocks: htmlToSafeBlocks(htmlRes.value || ''),
      };
    }

    if (kind === 'odt') {
      return await parseOdtBuffer(buffer);
    }

    if (kind === 'rtf') {
      const text = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
      const blocks = stripRtfToBlocks(text);
      return {
        kind: 'rtf',
        formatLabel: 'Rich Text Document (.rtf)',
        plainText: blocks.map((b) => b.text).join('\n').slice(0, 60000),
        blocks,
      };
    }

    if (kind === 'spreadsheet') {
      const parsedSheets = await parseSpreadsheetFile(name, new Uint8Array(buffer));
      const sheets: SpreadsheetTab[] = parsedSheets.map((s) => ({
        name: s.name,
        rows: s.rows.slice(0, 500),
      }));
      const plainText = sheets
        .map(
          (s) =>
            `Sheet: ${s.name}\n` +
            s.rows
              .slice(0, 100)
              .map((r) => r.join('\t'))
              .join('\n'),
        )
        .join('\n\n')
        .slice(0, 60000);
      return {
        kind: 'spreadsheet',
        formatLabel: `Spreadsheet (${sheets.length} ${sheets.length === 1 ? 'sheet' : 'sheets'})`,
        plainText,
        sheets,
      };
    }

    if (kind === 'pptx') {
      return await parsePptxBuffer(buffer);
    }

    if (kind === 'gdoc-pointer') {
      const text = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
      let gdocMeta: {url?: string; docId?: string; email?: string} = {};
      try {
        const parsed = JSON.parse(text) as Record<string, string>;
        gdocMeta = {
          url: parsed.url,
          docId: parsed.doc_id || parsed.resource_id,
          email: parsed.email,
        };
      } catch {
        // Not JSON
      }
      return {
        kind: 'gdoc-pointer',
        formatLabel: 'Google Drive Link Shortcut',
        plainText: text,
        gdocMeta,
      };
    }

    if (kind === 'html') {
      const html = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
      const blocks = htmlToSafeBlocks(html);
      return {
        kind: 'html',
        formatLabel: 'HTML Document',
        plainText: blocks.map((b) => b.text).join('\n').slice(0, 60000),
        blocks,
      };
    }

    if (kind === 'text') {
      const text = new TextDecoder('utf-8', {fatal: false}).decode(buffer);
      return {
        kind: 'text',
        formatLabel: 'Plain Text / Document',
        plainText: text,
      };
    }

    if (kind === 'image' || kind === 'audio' || kind === 'video') {
      return {
        kind,
        formatLabel:
          kind === 'image' ? 'Image File' : kind === 'audio' ? 'Audio File' : 'Video File',
        plainText: '',
      };
    }

    // Binary / Unknown Universal Inspector
    const bytes = new Uint8Array(buffer).slice(0, 512);
    const hexLines: string[] = [];
    for (let offset = 0; offset < bytes.length; offset += 16) {
      const slice = bytes.slice(offset, offset + 16);
      const hex = Array.from(slice)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ')
        .padEnd(47, ' ');
      const ascii = Array.from(slice)
        .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'))
        .join('');
      hexLines.push(`${offset.toString(16).padStart(4, '0')}  ${hex}  ${ascii}`);
    }

    return {
      kind: 'binary',
      formatLabel: 'Binary File Inspector',
      plainText: '',
      hexPreview: hexLines.join('\n'),
    };
  } catch (err) {
    return {
      kind: 'text',
      formatLabel: 'Fallback Text Reader',
      plainText: `Could not decode structured layout (${err instanceof Error ? err.message : 'corrupted archive'}). Showing raw decoded text:\n\n${new TextDecoder('utf-8', {fatal: false}).decode(buffer).slice(0, 12000)}`,
    };
  }
}

export async function extractIndexableTextFromUpload(
  name: string,
  mimeType: string,
  dataUrl: string,
): Promise<string> {
  const kind = detectFileKind(name, mimeType);
  if (kind === 'image' || kind === 'audio' || kind === 'video' || kind === 'binary') {
    return '';
  }
  const parsed = await parseStoredFile(name, mimeType, dataUrl);
  return parsed.plainText.slice(0, 50000);
}
