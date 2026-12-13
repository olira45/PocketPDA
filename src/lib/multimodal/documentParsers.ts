import JSZip from './jszip-shim';
import { cleanTextForNarration } from './audiobookSpeechEngine';

export interface ParsedDocumentSection {
  label: string;
  text: string;
}

export interface PdfLayoutOptions {
  /** Automatically detect 2-column reference layouts (e.g. Britannica, Webster's, Roget's) and read Column 1 top-to-bottom before Column 2 */
  detectColumns: boolean;
  /** Percentage of top & bottom page height to crop out (drops running headers and page numbers) */
  cropMarginPercent: number;
  /** Rejoin words split with a trailing hyphen across PDF line breaks */
  stitchHyphens: boolean;
}

export const DEFAULT_PDF_LAYOUT_OPTIONS: PdfLayoutOptions = {
  detectColumns: true,
  cropMarginPercent: 8,
  stitchHyphens: true,
};

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

function rebuildLinesFromItems(
  items: PositionedTextItem[],
  stitchHyphens: boolean
): string {
  if (items.length === 0) return '';

  // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right
  const sorted = [...items].sort((a, b) => {
    const dy = b.y - a.y;
    if (Math.abs(dy) > 3.5) return dy;
    return a.x - b.x;
  });

  const lines: Array<{ y: number; avgHeight: number; text: string }> = [];
  for (const item of sorted) {
    const trimmed = item.str.replace(/\s+/g, ' ');
    if (!trimmed.trim()) continue;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - item.y) <= Math.max(4, last.avgHeight * 0.55)) {
      const needsSpace =
        last.text.length > 0 &&
        !last.text.endsWith(' ') &&
        !trimmed.startsWith(' ');
      last.text += (needsSpace ? ' ' : '') + trimmed;
    } else {
      lines.push({
        y: item.y,
        avgHeight: Math.max(8, item.height || 10),
        text: trimmed.trim(),
      });
    }
  }

  // Merge lines into paragraphs & stitch broken line-end hyphens
  const paragraphs: string[] = [];
  let current = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const prev = i > 0 ? lines[i - 1] : null;
    const verticalGap = prev ? prev.y - line.y : 0;
    const isParagraphBreak = prev && verticalGap > prev.avgHeight * 1.75;

    if (isParagraphBreak && current.trim()) {
      paragraphs.push(current.trim());
      current = line.text;
      continue;
    }

    if (
      stitchHyphens &&
      current.endsWith('-') &&
      /[a-zA-Z]-$/.test(current) &&
      /^[a-z]/.test(line.text)
    ) {
      // Stitch hyphenated word across line wrap ("encyclo-" + "pedia" -> "encyclopedia")
      current = current.slice(0, -1) + line.text;
    } else {
      current = current ? `${current} ${line.text}` : line.text;
    }
  }

  if (current.trim()) {
    paragraphs.push(current.trim());
  }

  return paragraphs.join('\n\n');
}

export async function extractSectionsFromPdfAdvanced(
  file: File,
  options: Partial<PdfLayoutOptions> = {},
  onProgress?: (pct: number, status: string) => void
): Promise<ParsedDocumentSection[]> {
  const cfg: PdfLayoutOptions = {
    ...DEFAULT_PDF_LAYOUT_OPTIONS,
    ...options,
  };

  onProgress?.(8, 'Starting spatial on-device PDF layout analyzer...');
  const pdfjs = await import('pdfjs-dist');
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const totalPages = pdf.numPages;
  const sections: ParsedDocumentSection[] = [];
  let twoColumnPagesDetected = 0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const pageWidth = viewport.width || 612;
    const pageHeight = viewport.height || 792;
    const marginRatio = Math.max(0, Math.min(20, cfg.cropMarginPercent)) / 100;
    const minY = pageHeight * marginRatio;
    const maxY = pageHeight * (1 - marginRatio);

    const content = await page.getTextContent();
    const rawItems: PositionedTextItem[] = [];

    for (const raw of content.items) {
      if (!('str' in raw) || !raw.str.trim()) continue;
      const transform = raw.transform as number[];
      const x = transform?.[4] ?? 0;
      const y = transform?.[5] ?? 0;
      const height = Math.abs(transform?.[3] ?? raw.height ?? 10);
      const width = raw.width ?? 0;

      // Crop top/bottom running headers & page numbers using actual Y coordinates
      if (marginRatio > 0 && (y < minY || y > maxY)) {
        continue;
      }

      rawItems.push({ str: raw.str, x, y, width, height });
    }

    let pageText = '';
    if (cfg.detectColumns && rawItems.length >= 16) {
      const mid = pageWidth * 0.5;
      const gutterLeft = pageWidth * 0.45;
      const gutterRight = pageWidth * 0.55;

      const leftItems: PositionedTextItem[] = [];
      const rightItems: PositionedTextItem[] = [];
      let spanningCenterCount = 0;

      for (const item of rawItems) {
        const rightEdge = item.x + item.width;
        if (item.x < gutterLeft && rightEdge > gutterRight) {
          spanningCenterCount++;
        }
        if (item.x + item.width * 0.35 < mid) {
          leftItems.push(item);
        } else {
          rightItems.push(item);
        }
      }

      const isTwoColumn =
        leftItems.length >= 6 &&
        rightItems.length >= 6 &&
        spanningCenterCount / rawItems.length < 0.14;

      if (isTwoColumn) {
        twoColumnPagesDetected++;
        const col1 = rebuildLinesFromItems(leftItems, cfg.stitchHyphens);
        const col2 = rebuildLinesFromItems(rightItems, cfg.stitchHyphens);
        pageText = [col1, col2].filter(Boolean).join('\n\n');
      } else {
        pageText = rebuildLinesFromItems(rawItems, cfg.stitchHyphens);
      }
    } else {
      pageText = rebuildLinesFromItems(rawItems, cfg.stitchHyphens);
    }

    const cleaned = cleanTextForNarration(pageText);
    if (cleaned.length > 20) {
      sections.push({ label: `Page ${pageNum}`, text: cleaned });
    }

    if (pageNum % 10 === 0 || pageNum === totalPages) {
      const pct = 15 + Math.round((pageNum / totalPages) * 65);
      const colNote =
        twoColumnPagesDetected > 0
          ? ` (${twoColumnPagesDetected} 2-col pages reordered)`
          : '';
      onProgress?.(
        pct,
        `Analyzing PDF page ${pageNum} of ${totalPages}${colNote}...`
      );
    }
  }

  return sections;
}

// ---------- Word Document (.DOCX) Parser (Unzips word/document.xml, honors Headings, skips deletions & footnotes) ----------
export async function extractSectionsFromDocx(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<ParsedDocumentSection[]> {
  onProgress?.(18, 'Unpacking Word (.docx) XML locally...');
  const zip = await JSZip.loadAsync(file);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Could not locate word/document.xml inside this .docx file.');
  }

  const xmlText = await docFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
  const sections: ParsedDocumentSection[] = [];
  let currentLabel = 'Section 1';
  let currentParagraphs: string[] = [];

  const flushSection = () => {
    const joined = cleanTextForNarration(currentParagraphs.join('\n\n'));
    if (joined.length > 20) {
      sections.push({ label: currentLabel, text: joined });
    }
    currentParagraphs = [];
  };

  for (const p of paragraphs) {
    // Check paragraph style for Heading 1 / Heading 2 / Title
    const pStyleEl = p.getElementsByTagName('w:pStyle')[0];
    const styleVal = pStyleEl?.getAttribute('w:val') ?? '';
    const isHeading = /^(Heading|Title|Subtitle|TOC)/i.test(styleVal);

    // Collect visible w:t text runs while skipping w:delText (track changes deletions)
    const runs = Array.from(p.getElementsByTagName('w:t'));
    const textParts: string[] = [];
    for (const run of runs) {
      let ancestor: Node | null = run.parentNode;
      let insideDeleted = false;
      while (ancestor && ancestor !== p) {
        if (
          ancestor.nodeName === 'w:del' ||
          ancestor.nodeName === 'w:delText' ||
          ancestor.nodeName === 'w:footnoteReference'
        ) {
          insideDeleted = true;
          break;
        }
        ancestor = ancestor.parentNode;
      }
      if (!insideDeleted && run.textContent) {
        textParts.push(run.textContent);
      }
    }

    const paraText = textParts.join('').replace(/\s+/g, ' ').trim();
    if (!paraText) continue;

    if (isHeading && paraText.length <= 90) {
      if (currentParagraphs.length > 0) {
        flushSection();
      }
      currentLabel = paraText;
    } else {
      currentParagraphs.push(paraText);
    }
  }

  flushSection();
  onProgress?.(78, `Parsed ${sections.length} Word sections locally...`);
  return sections;
}

// ---------- OpenDocument Text (.ODT) Parser ----------
export async function extractSectionsFromOdt(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<ParsedDocumentSection[]> {
  onProgress?.(20, 'Unpacking OpenDocument (.odt) locally...');
  const zip = await JSZip.loadAsync(file);
  const contentFile = zip.file('content.xml');
  if (!contentFile) {
    throw new Error('Could not locate content.xml inside this .odt file.');
  }
  const xmlText = await contentFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const body = xmlDoc.getElementsByTagName('office:text')[0] ?? xmlDoc.documentElement;

  const sections: ParsedDocumentSection[] = [];
  let currentLabel = 'Section 1';
  let buffer: string[] = [];

  const flush = () => {
    const joined = cleanTextForNarration(buffer.join('\n\n'));
    if (joined.length > 20) sections.push({ label: currentLabel, text: joined });
    buffer = [];
  };

  for (const child of Array.from(body.childNodes)) {
    if (child.nodeType !== 1) continue;
    const el = child as Element;
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (el.nodeName === 'text:h' && text.length <= 90) {
      if (buffer.length > 0) flush();
      currentLabel = text;
    } else if (el.nodeName === 'text:p' || el.nodeName === 'text:list') {
      buffer.push(text);
    }
  }
  flush();
  onProgress?.(78, `Parsed ${sections.length} ODT sections locally...`);
  return sections;
}

// ---------- Rich Text Format (.RTF) Parser ----------
export function extractSectionsFromRtf(rawRtf: string): ParsedDocumentSection[] {
  const text = rawRtf
    .replace(/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|header|footer|footnote)[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gi, ' ')
    .replace(/\\par[d]?\b/gi, '\n\n')
    .replace(/\\line\b/gi, '\n')
    .replace(/\\tab\b/gi, ' ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/\\[a-z]+-?\d*\s?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const cleaned = cleanTextForNarration(text);
  return cleaned ? [{ label: 'RTF Document', text: cleaned }] : [];
}

// ---------- PowerPoint (.PPTX) Parser (Extracts Slide Content + Hidden Speaker Notes!) ----------
export async function extractSectionsFromPptx(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<ParsedDocumentSection[]> {
  onProgress?.(15, 'Unpacking PowerPoint (.pptx) slides & speaker notes...');
  const zip = await JSZip.loadAsync(file);
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const nA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      const nB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] ?? '0', 10);
      return nA - nB;
    });

  const parser = new DOMParser();
  const extractDrawingText = (xml: string): string[] => {
    const doc = parser.parseFromString(xml, 'application/xml');
    const paras = Array.from(doc.getElementsByTagName('a:p'));
    const lines: string[] = [];
    for (const p of paras) {
      const runs = Array.from(p.getElementsByTagName('a:t'))
        .map((t) => t.textContent ?? '')
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
      if (runs) lines.push(runs);
    }
    return lines;
  };

  const sections: ParsedDocumentSection[] = [];
  for (let i = 0; i < slidePaths.length; i++) {
    const slidePath = slidePaths[i];
    const slideNum = parseInt(
      slidePath.match(/slide(\d+)\.xml/i)?.[1] ?? String(i + 1),
      10
    );
    const slideXml = await zip.files[slidePath].async('string');
    const slideLines = extractDrawingText(slideXml);

    // Check for matching Speaker Notes (ppt/notesSlides/notesSlideN.xml)
    const notesFile = zip.file(`ppt/notesSlides/notesSlide${slideNum}.xml`);
    let notesText = '';
    if (notesFile) {
      const notesXml = await notesFile.async('string');
      const notesLines = extractDrawingText(notesXml).filter(
        (l) => l !== String(slideNum)
      );
      if (notesLines.length > 0) {
        notesText = `Speaker Notes: ${notesLines.join(' ')}`;
      }
    }

    const slideTitle =
      slideLines[0] && slideLines[0].length <= 75
        ? `Slide ${slideNum}: ${slideLines[0]}`
        : `Slide ${slideNum}`;

    const combined = cleanTextForNarration(
      [slideLines.join('. '), notesText].filter(Boolean).join('\n\n')
    );

    if (combined.length > 10) {
      sections.push({ label: slideTitle, text: combined });
    }

    if (i % 5 === 0 || i === slidePaths.length - 1) {
      const pct = 20 + Math.round(((i + 1) / Math.max(1, slidePaths.length)) * 60);
      onProgress?.(
        pct,
        `Reading Slide ${slideNum} of ${slidePaths.length} (with Speaker Notes)...`
      );
    }
  }

  return sections;
}

// ---------- Spoken-Friendly Spreadsheet Formatters (.CSV & .XLSX) ----------
function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function formatTableRowsForSpeech(
  rows: string[][],
  sheetLabel: string
): ParsedDocumentSection[] {
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim().length > 0));
  if (nonEmpty.length === 0) return [];

  const headers = nonEmpty[0];
  const spokenLines: string[] = [];

  for (let rIdx = 1; rIdx < nonEmpty.length; rIdx++) {
    const row = nonEmpty[rIdx];
    const pairs: string[] = [];
    for (let cIdx = 0; cIdx < row.length; cIdx++) {
      const val = row[cIdx]?.trim();
      if (!val) continue;
      const header = headers[cIdx]?.trim() || `Column ${cIdx + 1}`;
      pairs.push(`${header}: ${val}`);
    }
    if (pairs.length > 0) {
      spokenLines.push(`Row ${rIdx + 1} — ${pairs.join('. ')}.`);
    }
  }

  if (spokenLines.length === 0) {
    spokenLines.push(headers.join(', '));
  }

  // Group every ~12 rows into a section so playback stays snappy
  const sections: ParsedDocumentSection[] = [];
  const ROWS_PER_SECTION = 12;
  for (let i = 0; i < spokenLines.length; i += ROWS_PER_SECTION) {
    const slice = spokenLines.slice(i, i + ROWS_PER_SECTION);
    const startRow = i + 2;
    const endRow = i + slice.length + 1;
    sections.push({
      label: `${sheetLabel} (Rows ${startRow}–${endRow})`,
      text: slice.join('\n\n'),
    });
  }
  return sections;
}

export function extractSectionsFromCsv(
  rawCsv: string,
  sheetLabel = 'Spreadsheet'
): ParsedDocumentSection[] {
  const lines = rawCsv.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim());
  const rows = lines.map(parseCsvRow);
  return formatTableRowsForSpeech(rows, sheetLabel);
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

export async function extractSectionsFromXlsx(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<ParsedDocumentSection[]> {
  onProgress?.(18, 'Unpacking Excel (.xlsx) workbook locally...');
  const zip = await JSZip.loadAsync(file);
  const parser = new DOMParser();

  // Read shared strings table if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssDoc = parser.parseFromString(
      await ssFile.async('string'),
      'application/xml'
    );
    const siList = Array.from(ssDoc.getElementsByTagName('si'));
    for (const si of siList) {
      const txt = Array.from(si.getElementsByTagName('t'))
        .map((t) => t.textContent ?? '')
        .join('');
      sharedStrings.push(txt);
    }
  }

  const sheetPaths = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort();

  const sections: ParsedDocumentSection[] = [];
  for (let sIdx = 0; sIdx < sheetPaths.length; sIdx++) {
    const xml = await zip.files[sheetPaths[sIdx]].async('string');
    const doc = parser.parseFromString(xml, 'application/xml');
    const rowEls = Array.from(doc.getElementsByTagName('row'));
    const rows: string[][] = [];

    for (const rowEl of rowEls) {
      const cellEls = Array.from(rowEl.getElementsByTagName('c'));
      const rowArr: string[] = [];
      for (const c of cellEls) {
        const ref = c.getAttribute('r') ?? '';
        const colIdx = ref ? colRefToIndex(ref) : rowArr.length;
        const type = c.getAttribute('t');
        let value = '';
        if (type === 's') {
          const idx = parseInt(
            c.getElementsByTagName('v')[0]?.textContent ?? '-1',
            10
          );
          value = sharedStrings[idx] ?? '';
        } else if (type === 'inlineStr') {
          value = Array.from(c.getElementsByTagName('t'))
            .map((t) => t.textContent ?? '')
            .join('');
        } else {
          value = c.getElementsByTagName('v')[0]?.textContent ?? '';
        }
        rowArr[colIdx] = value.trim();
      }
      rows.push(rowArr);
    }

    sections.push(...formatTableRowsForSpeech(rows, `Sheet ${sIdx + 1}`));
  }

  onProgress?.(78, `Formatted ${sections.length} spreadsheet sections for speech...`);
  return sections;
}
