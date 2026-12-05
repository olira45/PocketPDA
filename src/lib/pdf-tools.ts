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
  const viewport = page.getViewport({ scale: 1.1 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(900, Math.ceil(viewport.width));
  canvas.height = Math.min(1200, Math.ceil(viewport.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare a cover preview for this PDF.');
  const scale = Math.min(canvas.width / viewport.width, canvas.height / viewport.height);
  const scaled = page.getViewport({ scale });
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
