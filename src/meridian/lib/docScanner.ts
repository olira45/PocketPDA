import JSZip from './jszip-shim';
import {createWorker, type Worker} from './tesseract-shim';
import type {CaptureResolution} from '../types/pda';
import {RESOLUTION_SPECS} from './performanceEngine';

export type ScanFilterMode = 'original' | 'crisp' | 'bw';

let cachedOcrWorker: Worker | null = null;
let workerInitPromise: Promise<Worker> | null = null;

async function getOcrWorker(onProgress?: (pct: number, status: string) => void): Promise<Worker> {
  if (cachedOcrWorker) return cachedOcrWorker;
  if (workerInitPromise) return workerInitPromise;

  workerInitPromise = createWorker('eng', 1, {
    logger: (m) => {
      if (onProgress && typeof m.progress === 'number') {
        const pct = Math.round(m.progress * 100);
        const label =
          m.status === 'recognizing text'
            ? 'Reading wording from notes...'
            : m.status === 'loading tesseract core'
              ? 'Loading offline OCR engine...'
              : m.status === 'loading language traineddata'
                ? 'Loading English dictionary...'
                : 'Preparing scanner...';
        onProgress(pct, label);
      }
    },
  }).then((worker) => {
    cachedOcrWorker = worker;
    workerInitPromise = null;
    return worker;
  }).catch((err) => {
    workerInitPromise = null;
    throw err;
  });

  return workerInitPromise;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode captured image.'));
    img.src = src;
  });
}

/**
 * Enhances a scanned page image with optional rotation, resolution scaling,
 * and document contrast filters while preserving crisp readability.
 */
export async function processScanImage(
  sourceDataUrl: string,
  options: {
    filter: ScanFilterMode;
    rotationDeg: number;
    resolution: CaptureResolution;
  },
): Promise<{dataUrl: string; width: number; height: number}> {
  const img = await loadImage(sourceDataUrl);
  const spec = RESOLUTION_SPECS[options.resolution] ?? RESOLUTION_SPECS['1080p'];
  const maxLongEdge = Math.max(spec.width, spec.height);

  const normRot = ((options.rotationDeg % 360) + 360) % 360;
  const swapped = normRot === 90 || normRot === 270;
  const rawW = swapped ? img.naturalHeight : img.naturalWidth;
  const rawH = swapped ? img.naturalWidth : img.naturalHeight;

  const scale = Math.min(1, maxLongEdge / Math.max(rawW, rawH, 1));
  const outW = Math.max(1, Math.round(rawW * scale));
  const outH = Math.max(1, Math.round(rawH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {dataUrl: sourceDataUrl, width: rawW, height: rawH};
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  ctx.save();
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  const drawW = swapped ? outH : outW;
  const drawH = swapped ? outW : outH;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (options.filter !== 'original') {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const d = imgData.data;

    if (options.filter === 'crisp') {
      // Gentle document contrast & paper brightening
      const contrast = 1.28;
      const intercept = 128 * (1 - contrast) + 8;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.max(0, Math.min(255, d[i] * contrast + intercept));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] * contrast + intercept));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] * contrast + intercept));
      }
    } else if (options.filter === 'bw') {
      // High-contrast grayscale optimized for dark ink on light paper
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const boosted = Math.max(0, Math.min(255, (lum - 135) * 2.1 + 148));
        d[i] = boosted;
        d[i + 1] = boosted;
        d[i + 2] = boosted;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const quality = options.resolution === '1080p' ? 0.9 : options.resolution === '720p' ? 0.86 : 0.8;
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width: outW,
    height: outH,
  };
}

/**
 * Prepares a high-contrast grayscale canvas specifically tuned for offline Tesseract OCR
 * without altering the user's saved photo.
 */
async function buildOcrPreprocessedCanvas(sourceDataUrl: string): Promise<HTMLCanvasElement> {
  const img = await loadImage(sourceDataUrl);
  // Upscale small captures so fine handwriting/printed text gives Tesseract clear glyph edges
  const longest = Math.max(img.naturalWidth, img.naturalHeight, 1);
  const targetLongest = Math.max(1200, Math.min(2200, longest));
  const scale = targetLongest / longest;

  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const enhanced = Math.max(0, Math.min(255, (lum - 128) * 1.65 + 138));
    d[i] = enhanced;
    d[i + 1] = enhanced;
    d[i + 2] = enhanced;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Runs 100% client-side offline OCR (Tesseract WebAssembly — zero AI servers)
 * to extract clean editable wording from photos of class notes or stylus handwriting.
 */
export async function runOfflineOCR(
  imageDataUrl: string,
  onProgress?: (pct: number, status: string) => void,
): Promise<{text: string; confidence: number}> {
  onProgress?.(5, 'Enhancing page contrast for OCR...');
  const ocrCanvas = await buildOcrPreprocessedCanvas(imageDataUrl);
  const worker = await getOcrWorker(onProgress);
  onProgress?.(20, 'Reading wording from image...');
  const result = await worker.recognize(ocrCanvas);
  const cleaned = (result.data.text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  onProgress?.(100, 'Complete');
  return {
    text: cleaned,
    confidence: Math.round(result.data.confidence || 0),
  };
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildParagraphXml(text: string, opts?: {bold?: boolean; sizeHalfPt?: number; colorHex?: string; spacingAfter?: number}): string {
  const safe = escapeXml(text);
  const rPrParts: string[] = [];
  if (opts?.bold) rPrParts.push('<w:b/>');
  if (opts?.sizeHalfPt) {
    rPrParts.push(`<w:sz w:val="${opts.sizeHalfPt}"/><w:szCs w:val="${opts.sizeHalfPt}"/>`);
  }
  if (opts?.colorHex) {
    rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
  }
  const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
  const spacing = `<w:spacing w:after="${opts?.spacingAfter ?? 140}" w:line="276" w:lineRule="auto"/>`;

  return `<w:p><w:pPr>${spacing}</w:pPr><w:r>${rPr}<w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
}

/**
 * Generates a real Microsoft Word (.docx) OpenXML document 100% offline in the browser.
 * Opens natively in Microsoft Word, Google Docs, Apple Pages, LibreOffice, and Meridian's Universal Reader.
 */
export async function buildWordDocx(
  title: string,
  bodyText: string,
  subtitle?: string,
): Promise<{blob: Blob; dataUrl: string; sizeBytes: number}> {
  const zip = new JSZip();
  const cleanTitle = title.trim() || 'Scanned Notes';
  const sub = subtitle || `Created with Meridian PDA · ${new Date().toLocaleString()}`;

  const lines = bodyText.replace(/\r\n/g, '\n').split('\n');
  const bodyParagraphs: string[] = [
    buildParagraphXml(cleanTitle, {bold: true, sizeHalfPt: 34, colorHex: '0F172A', spacingAfter: 80}),
    buildParagraphXml(sub, {sizeHalfPt: 18, colorHex: '64748B', spacingAfter: 240}),
  ];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      bodyParagraphs.push('<w:p/>');
    } else if (trimmed.startsWith('## ')) {
      bodyParagraphs.push(
        buildParagraphXml(trimmed.slice(3), {bold: true, sizeHalfPt: 26, colorHex: '1E293B', spacingAfter: 120}),
      );
    } else if (trimmed.startsWith('# ')) {
      bodyParagraphs.push(
        buildParagraphXml(trimmed.slice(2), {bold: true, sizeHalfPt: 30, colorHex: '0F172A', spacingAfter: 140}),
      );
    } else {
      bodyParagraphs.push(buildParagraphXml(line, {sizeHalfPt: 22, colorHex: '1E293B', spacingAfter: 120}));
    }
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const wordRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.folder('_rels')?.file('.rels', relsXml);
  const wordDir = zip.folder('word');
  wordDir?.file('document.xml', documentXml);
  wordDir?.folder('_rels')?.file('document.xml.rels', wordRelsXml);

  const base64 = await zip.generateAsync({type: 'base64'});
  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const dataUrl = `data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,${base64}`;

  return {blob, dataUrl, sizeBytes: blob.size};
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
