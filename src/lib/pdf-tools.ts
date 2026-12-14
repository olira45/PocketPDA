import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Book } from './library-db';
import { isPdfBytes, openVirtualDocument } from './document-adapter';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function readPdf(file: File): Promise<Pick<Book, 'title' | 'author' | 'totalPages' | 'cover'>> {
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const meta = await pdf.getMetadata().catch(() => ({ info: {} as Record<string, string> }));
  const info = (meta?.info ?? {}) as Record<string, string>;
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(900 / base.width, 1200 / base.height, 1.1);
  const scaled = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(scaled.width);
  canvas.height = Math.ceil(scaled.height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare a cover preview for this PDF.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: scaled }).promise;
  const cover = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      blob => (blob ? resolve(blob) : reject(new Error('Could not save the cover preview.'))),
      'image/jpeg',
      0.84
    )
  );
  const totalPages = pdf.numPages;
  await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
  return {
    title: info.Title?.trim() || file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
    author: info.Author?.trim() || '',
    totalPages,
    cover,
  };
}

export async function openPdf(book: Book) {
  if (book.pdf.type === 'application/vnd.pocket-vault-epub+json') {
    const meta = JSON.parse(await book.pdf.text()) as { vaultFile: string };
    let resp = await fetch(`/books/${meta.vaultFile}`, { cache: 'default' }).catch(() => null);
    if (!resp || !resp.ok || (resp.headers.get('content-type') || '').includes('text/html')) {
      const relUrl = new URL(`books/${meta.vaultFile}`, document.baseURI).toString();
      resp = await fetch(relUrl, { cache: 'no-store' });
    }
    if (!resp.ok || (resp.headers.get('content-type') || '').includes('text/html')) {
      throw new Error(`Vault file ${meta.vaultFile} is unavailable offline. Refresh once while connected.`);
    }
    const epubBlob = await resp.blob();
    return (await openVirtualDocument({ ...book, pdf: epubBlob })) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
  }
  const bytes = new Uint8Array(await book.pdf.arrayBuffer());
  if (!isPdfBytes(bytes)) {
    return (await openVirtualDocument(book)) as unknown as ReturnType<typeof pdfjs.getDocument>['promise'];
  }
  return pdfjs.getDocument({ data: bytes.slice(0) }).promise;
}

export async function extractPdfTextFromFile(file: File, maxPages = 20): Promise<string> {
  const bytes = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const pageCount = Math.min(pdf.numPages, maxPages);
  const chunks: string[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = (content.items as Array<{ str?: string }>)
      .map(it => (typeof it.str === 'string' ? it.str : ''))
      .filter(Boolean);
    if (lines.length) chunks.push(lines.join(' '));
  }
  await (pdf as unknown as { destroy?: () => Promise<void> }).destroy?.();
  return chunks.join('\n\n');
}
