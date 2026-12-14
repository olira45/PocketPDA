import { extractDocumentDetailsFromBlob } from '../../lib/document-adapter';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const mammoth = {
  async convertToHtml({ arrayBuffer }: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }> {
    const details = await extractDocumentDetailsFromBlob(new Blob([arrayBuffer]), 'document.docx');
    const paras = details.pages.flat().map((p) => `<p>${escapeHtml(p)}</p>`);
    return { value: paras.join('\n') };
  },
  async extractRawText({ arrayBuffer }: { arrayBuffer: ArrayBuffer }): Promise<{ value: string }> {
    const details = await extractDocumentDetailsFromBlob(new Blob([arrayBuffer]), 'document.docx');
    return { value: details.fullText || details.pages.flat().join('\n\n') };
  },
};

export default mammoth;
