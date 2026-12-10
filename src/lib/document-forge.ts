import { buildPptxBytes, type SlideItem } from './office-suite';
import { exportBinaryFile } from './pda-db';
import { createZipArchive } from './zip-suite';

export interface ForgeConceptSlide {
  heading: string;
  bullets: string[];
  citations?: string[];
}

export interface ForgeQuoteExcerpt {
  text: string;
  citation: string;
}

export interface ForgeDocumentInput {
  title: string;
  subtitle?: string;
  author?: string;
  summary: string;
  sections: ForgeConceptSlide[];
  excerpts?: ForgeQuoteExcerpt[];
  sources: string[];
}

const enc = new TextEncoder();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizePdfAscii(str: string): string {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteral(str: string): string {
  return sanitizePdfAscii(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur = `${cur} ${w}`;
    } else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

/**
 * 1) Real .pptx Slide Deck with title slide, concise 3-5 bullet concept slides,
 *    [Source, p. X] citations in slide footers, and a closing Cited Sources slide.
 */
export async function generateForgePptxBytes(doc: ForgeDocumentInput): Promise<Uint8Array> {
  const title = doc.title.trim() || 'Source Notebook Brief';
  const slides: SlideItem[] = [
    {
      id: 'forge-s1',
      title,
      bullets: [
        doc.subtitle || 'Pocket PDA — Mark IV Source Notebook Brief',
        doc.author ? `Prepared by ${doc.author}` : `Sources cited: ${doc.sources.length}`,
        ...wrapLine(doc.summary, 78).slice(0, 3),
      ].filter(Boolean),
      notes: doc.sources.length ? `Sources: ${doc.sources.slice(0, 4).join(' ; ')}` : 'Pocket PDA — Mark IV',
    },
  ];

  doc.sections.forEach((sec, idx) => {
    const bullets = sec.bullets.slice(0, 5).map(b => b.trim()).filter(Boolean);
    const cites = sec.citations?.length ? sec.citations : doc.sources.slice(0, 2);
    slides.push({
      id: `forge-c${idx + 1}`,
      title: sec.heading.trim() || `Key Concept ${idx + 1}`,
      bullets: bullets.length ? bullets : ['Key concept extracted from pinned study sources.'],
      notes: cites.length ? `Sources: ${cites.join(' ')}` : '',
    });
  });

  if (doc.sources.length > 0) {
    slides.push({
      id: 'forge-sources',
      title: 'Cited Sources',
      bullets: doc.sources.slice(0, 8),
      notes: 'All citations link directly to local books/pages inside Pocket PDA.',
    });
  }

  return buildPptxBytes(slides);
}

/**
 * 2) Genuine OpenXML .docx archive (built on ZIP layer — compatible with MS Word,
 *    Google Docs, LibreOffice Writer, OneDrive, and school LMS uploads).
 */
export async function generateForgeDocxBytes(doc: ForgeDocumentInput): Promise<Uint8Array> {
  const title = doc.title.trim() || 'Source Notebook Study Brief';

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const wordRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/><w:color w:val="263E37"/></w:rPr>
    <w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Title">
    <w:name w:val="Title"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="40"/><w:color w:val="1F3D34"/></w:rPr>
    <w:pPr><w:spacing w:after="100"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="36594D"/></w:rPr>
    <w:pPr><w:spacing w:before="220" w:after="80"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="45695A"/></w:rPr>
    <w:pPr><w:spacing w:before="160" w:after="60"/></w:pPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Quote">
    <w:name w:val="Quote"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:i/><w:color w:val="4A5952"/></w:rPr>
    <w:pPr><w:ind w:left="480"/><w:spacing w:before="80" w:after="80"/></w:pPr>
  </w:style>
</w:styles>`;

  const wPara = (text: string, style = 'Normal', boldPrefix?: string) => {
    const pStyle = style !== 'Normal' ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
    const prefixRun = boldPrefix ? `<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${escapeXml(boldPrefix)}</w:t></w:r>` : '';
    return `<w:p>${pStyle}${prefixRun}<w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  };

  const blocks: string[] = [];
  blocks.push(wPara(title, 'Title'));
  if (doc.subtitle || doc.author) {
    blocks.push(wPara([doc.subtitle, doc.author].filter(Boolean).join(' • '), 'Normal'));
  }

  blocks.push(wPara('Overview & Grounded Summary', 'Heading1'));
  for (const p of doc.summary.split(/\n{2,}/).map(s => s.trim()).filter(Boolean)) {
    blocks.push(wPara(p, 'Normal'));
  }

  if (doc.sections.length > 0) {
    blocks.push(wPara('Key Concepts & Sections', 'Heading1'));
    for (const sec of doc.sections) {
      blocks.push(wPara(sec.heading, 'Heading2'));
      for (const bullet of sec.bullets) {
        blocks.push(wPara(`• ${bullet}`, 'Normal'));
      }
      if (sec.citations?.length) {
        blocks.push(wPara(sec.citations.join(' '), 'Normal', 'Sources: '));
      }
    }
  }

  if (doc.excerpts && doc.excerpts.length > 0) {
    blocks.push(wPara('Quoted Source Excerpts', 'Heading1'));
    for (const ex of doc.excerpts) {
      blocks.push(wPara(`"${ex.text}"`, 'Quote'));
      blocks.push(wPara(ex.citation, 'Normal', 'Citation: '));
    }
  }

  blocks.push(wPara('Cited Sources', 'Heading1'));
  if (doc.sources.length === 0) {
    blocks.push(wPara('(No external sources selected.)', 'Normal'));
  } else {
    doc.sources.forEach((src, i) => {
      blocks.push(wPara(`${i + 1}. ${src}`, 'Normal'));
    });
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${blocks.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return createZipArchive([
    { name: '[Content_Types].xml', bytes: enc.encode(contentTypes) },
    { name: '_rels/.rels', bytes: enc.encode(rootRels) },
    { name: 'word/document.xml', bytes: enc.encode(documentXml) },
    { name: 'word/styles.xml', bytes: enc.encode(stylesXml) },
    { name: 'word/_rels/document.xml.rels', bytes: enc.encode(wordRels) },
  ]);
}

/**
 * 3) Clean, multi-page typeset Printable Study PDF (PDF 1.4, US Letter 612x792pt,
 *    proper margins, headings, page numbers, and [Source, p. X] citations).
 */
export function generateForgePdfBytes(doc: ForgeDocumentInput): Uint8Array {
  type PdfLine = { text: string; size: number; bold: boolean; indent: number; spacingAfter: number };
  const lines: PdfLine[] = [];
  const pushWrapped = (text: string, size: number, bold: boolean, indent = 0, spacingAfter = 4) => {
    const maxChars = Math.max(38, Math.floor((504 - indent) / (size * 0.54)));
    const wrapped = wrapLine(text, maxChars);
    wrapped.forEach((w, idx) => {
      lines.push({
        text: w,
        size,
        bold,
        indent,
        spacingAfter: idx === wrapped.length - 1 ? spacingAfter : 2,
      });
    });
  };

  pushWrapped(doc.title.trim() || 'Source Notebook Brief', 18, true, 0, 6);
  if (doc.subtitle || doc.author) {
    pushWrapped([doc.subtitle, doc.author].filter(Boolean).join(' | '), 10, false, 0, 12);
  }

  pushWrapped('Grounded Summary', 13, true, 0, 6);
  for (const para of doc.summary.split(/\n{2,}/).map(s => s.trim()).filter(Boolean)) {
    pushWrapped(para, 10.5, false, 0, 8);
  }

  if (doc.sections.length > 0) {
    pushWrapped('Key Concepts & Sections', 13, true, 0, 6);
    for (const sec of doc.sections) {
      pushWrapped(sec.heading, 11.5, true, 0, 4);
      for (const b of sec.bullets) {
        pushWrapped(`* ${b}`, 10.5, false, 12, 3);
      }
      if (sec.citations?.length) {
        pushWrapped(`Citations: ${sec.citations.join(' ')}`, 9.5, false, 12, 8);
      }
    }
  }

  if (doc.excerpts && doc.excerpts.length > 0) {
    pushWrapped('Quoted Source Excerpts', 13, true, 0, 6);
    for (const ex of doc.excerpts) {
      pushWrapped(`"${ex.text}"`, 10, false, 16, 2);
      pushWrapped(ex.citation, 9.5, true, 16, 8);
    }
  }

  pushWrapped('Cited Sources', 13, true, 0, 6);
  if (doc.sources.length === 0) {
    pushWrapped('(No sources attached.)', 10, false, 0, 6);
  } else {
    doc.sources.forEach((s, i) => {
      pushWrapped(`${i + 1}. ${s}`, 10, false, 8, 4);
    });
  }

  // Paginate lines cleanly (US Letter: 612 x 792, top=738, bottom=66)
  const pages: Array<Array<{ y: number; line: PdfLine }>> = [[]];
  let cursorY = 738;
  for (const line of lines) {
    const step = line.size * 1.28 + line.spacingAfter;
    if (cursorY - line.size < 68) {
      pages.push([]);
      cursorY = 738;
    }
    pages[pages.length - 1].push({ y: Math.round(cursorY * 10) / 10, line });
    cursorY -= step;
  }

  const totalPages = pages.length;
  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // 3: Font Regular (/F1 Helvetica)
  // 4: Font Bold (/F2 Helvetica-Bold)
  // 5..4+2N: pairs of (Page obj, Content stream obj)
  const objects: string[] = [];
  const pageObjIds: number[] = [];

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const pageObjId = 5 + pIdx * 2;
    const contentObjId = pageObjId + 1;
    pageObjIds.push(pageObjId);

    const ops: string[] = [];
    for (const item of pages[pIdx]) {
      const font = item.line.bold ? '/F2' : '/F1';
      const x = 54 + item.line.indent;
      ops.push(`BT ${font} ${item.line.size} Tf ${x} ${item.y} Td (${escapePdfLiteral(item.line.text)}) Tj ET`);
    }
    // Page footer rule + centered page number + doc title
    const footerTitle = escapePdfLiteral((doc.title || 'Pocket PDA Study Brief').slice(0, 48));
    ops.push('0.8 w 54 48 m 558 48 l S');
    ops.push(`BT /F1 8.5 Tf 54 34 Td (Pocket PDA -- Mark IV | ${footerTitle}) Tj ET`);
    ops.push(`BT /F1 8.5 Tf 488 34 Td (Page ${pIdx + 1} of ${totalPages}) Tj ET`);

    const streamStr = ops.join('\n');
    const streamByteLen = enc.encode(streamStr).length;

    objects[pageObjId] = `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`;
    objects[contentObjId] = `${contentObjId} 0 obj\n<< /Length ${streamByteLen} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
  }

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  const chunks: Uint8Array[] = [enc.encode('%PDF-1.4\n')];
  const offsets: number[] = [0];
  let bytePos = chunks[0].length;
  const maxObjId = 4 + totalPages * 2;

  for (let id = 1; id <= maxObjId; id++) {
    offsets[id] = bytePos;
    const part = enc.encode(objects[id]);
    chunks.push(part);
    bytePos += part.length;
  }

  const xrefPos = bytePos;
  const xrefLines = [`xref\n0 ${maxObjId + 1}\n0000000000 65535 f \n`];
  for (let id = 1; id <= maxObjId; id++) {
    xrefLines.push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  xrefLines.push(`trailer\n<< /Size ${maxObjId + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);
  chunks.push(enc.encode(xrefLines.join('')));

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export async function exportForgeDocument(
  format: 'pdf' | 'docx' | 'pptx',
  baseFilename: string,
  doc: ForgeDocumentInput
): Promise<void> {
  const safeBase = (baseFilename || 'pocket-pda-export').replace(/\.(pdf|docx|pptx)$/i, '');
  if (format === 'pdf') {
    exportBinaryFile(`${safeBase}.pdf`, 'application/pdf', generateForgePdfBytes(doc));
    return;
  }
  if (format === 'docx') {
    const bytes = await generateForgeDocxBytes(doc);
    exportBinaryFile(
      `${safeBase}.docx`,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      bytes
    );
    return;
  }
  const bytes = await generateForgePptxBytes(doc);
  exportBinaryFile(
    `${safeBase}.pptx`,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    bytes
  );
}
