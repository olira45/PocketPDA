import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Book } from './library-db';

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
  return pdfjs.getDocument({ data: await book.pdf.arrayBuffer() }).promise;
}
