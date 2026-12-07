import { createZipArchive, readZipArchive } from './zip-suite';

export interface SheetData {
  name: string;
  rows: string[][];
}

export interface SlideItem {
  id: string;
  title: string;
  bullets: string[];
  notes: string;
}

const textDecoder = new TextDecoder('utf-8', { fatal: false });
const textEncoder = new TextEncoder();

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseDelimitedText(text: string, delimiter?: string): string[][] {
  const sep = delimiter || (text.includes('\t') && !text.includes(',') ? '\t' : ',');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && text[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.length > 0 ? rows : [['']];
}

export function serializeDelimited(rows: string[][], sep = ','): string {
  return rows
    .map(r =>
      r
        .map(cell => {
          const val = cell ?? '';
          if (val.includes(sep) || val.includes('"') || val.includes('\n')) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return val;
        })
        .join(sep)
    )
    .join('\n');
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

function indexToColRef(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export async function parseSpreadsheetFile(filename: string, bytes: Uint8Array): Promise<SheetData[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) {
    return [{ name: filename.replace(/\.csv$/i, '') || 'Sheet1', rows: parseDelimitedText(textDecoder.decode(bytes), ',') }];
  }
  if (lower.endsWith('.tsv')) {
    return [{ name: filename.replace(/\.tsv$/i, '') || 'Sheet1', rows: parseDelimitedText(textDecoder.decode(bytes), '\t') }];
  }

  if (lower.endsWith('.xlsx')) {
    const entries = await readZipArchive(bytes);
    const byName = new Map(entries.map(e => [e.name, e.bytes]));
    const parser = new DOMParser();

    // Shared strings
    const sharedStrings: string[] = [];
    const ssBytes = byName.get('xl/sharedStrings.xml');
    if (ssBytes) {
      const ssDoc = parser.parseFromString(textDecoder.decode(ssBytes), 'application/xml');
      const siNodes = Array.from(ssDoc.getElementsByTagName('si'));
      for (const si of siNodes) {
        const tNodes = Array.from(si.getElementsByTagName('t'));
        sharedStrings.push(tNodes.map(t => t.textContent || '').join(''));
      }
    }

    // Workbook sheet names & rels
    const sheetMeta: Array<{ name: string; target: string }> = [];
    const wbBytes = byName.get('xl/workbook.xml');
    const relsBytes = byName.get('xl/_rels/workbook.xml.rels');
    const relMap = new Map<string, string>();
    if (relsBytes) {
      const relDoc = parser.parseFromString(textDecoder.decode(relsBytes), 'application/xml');
      Array.from(relDoc.getElementsByTagName('Relationship')).forEach(el => {
        const id = el.getAttribute('Id') || '';
        const target = (el.getAttribute('Target') || '').replace(/^\/+/, '');
        if (id && target) {
          relMap.set(id, target.startsWith('xl/') ? target : `xl/${target}`);
        }
      });
    }
    if (wbBytes) {
      const wbDoc = parser.parseFromString(textDecoder.decode(wbBytes), 'application/xml');
      Array.from(wbDoc.getElementsByTagName('sheet')).forEach((s, idx) => {
        const name = s.getAttribute('name') || `Sheet${idx + 1}`;
        const rid = s.getAttribute('r:id') || s.getAttribute('id') || '';
        const target = relMap.get(rid) || `xl/worksheets/sheet${idx + 1}.xml`;
        sheetMeta.push({ name, target });
      });
    }

    if (sheetMeta.length === 0) {
      entries
        .filter(e => e.name.startsWith('xl/worksheets/') && e.name.endsWith('.xml'))
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach((e, idx) => sheetMeta.push({ name: `Sheet${idx + 1}`, target: e.name }));
    }

    const sheets: SheetData[] = [];
    for (const meta of sheetMeta) {
      const wsBytes = byName.get(meta.target);
      if (!wsBytes) continue;
      const wsDoc = parser.parseFromString(textDecoder.decode(wsBytes), 'application/xml');
      const rowNodes = Array.from(wsDoc.getElementsByTagName('row'));
      const rows: string[][] = [];
      let maxCols = 1;

      for (const rNode of rowNodes) {
        const cells = Array.from(rNode.getElementsByTagName('c'));
        const rowArr: string[] = [];
        cells.forEach((cNode, cIdx) => {
          const ref = cNode.getAttribute('r') || '';
          const colIdx = ref ? colRefToIndex(ref) : cIdx;
          const type = cNode.getAttribute('t') || '';
          let val = '';
          if (type === 's') {
            const v = cNode.getElementsByTagName('v')[0]?.textContent;
            val = v !== null && v !== undefined ? sharedStrings[Number(v)] ?? '' : '';
          } else if (type === 'inlineStr') {
            val = Array.from(cNode.getElementsByTagName('t')).map(t => t.textContent || '').join('');
          } else {
            val = cNode.getElementsByTagName('v')[0]?.textContent || '';
          }
          rowArr[colIdx] = val;
          if (colIdx + 1 > maxCols) maxCols = colIdx + 1;
        });
        rows.push(rowArr);
      }

      const normalized = rows.map(r => {
        const out = new Array<string>(maxCols).fill('');
        for (let i = 0; i < r.length; i++) out[i] = r[i] ?? '';
        return out;
      });
      sheets.push({ name: meta.name, rows: normalized.length ? normalized : [['']] });
    }
    return sheets.length ? sheets : [{ name: 'Sheet1', rows: [['']] }];
  }

  if (lower.endsWith('.ods')) {
    const entries = await readZipArchive(bytes);
    const contentBytes = entries.find(e => e.name === 'content.xml')?.bytes;
    if (!contentBytes) throw new Error('Invalid .ods spreadsheet (missing content.xml).');
    const doc = new DOMParser().parseFromString(textDecoder.decode(contentBytes), 'application/xml');
    const tables = Array.from(doc.getElementsByTagName('table:table'));
    const sheets: SheetData[] = tables.map((tbl, idx) => {
      const name = tbl.getAttribute('table:name') || `Sheet${idx + 1}`;
      const rowNodes = Array.from(tbl.getElementsByTagName('table:table-row'));
      const rows: string[][] = [];
      let maxCols = 1;
      for (const rNode of rowNodes.slice(0, 500)) {
        const rowArr: string[] = [];
        const cellNodes = Array.from(rNode.getElementsByTagName('table:table-cell'));
        for (const cNode of cellNodes) {
          const rep = Math.min(25, Number(cNode.getAttribute('table:number-columns-repeated') || '1') || 1);
          const pNodes = Array.from(cNode.getElementsByTagName('text:p'));
          const textVal = pNodes.map(p => p.textContent || '').join(' ').trim();
          for (let k = 0; k < rep; k++) {
            if (!textVal && k > 0 && rowArr.length > 20) break;
            rowArr.push(textVal);
          }
        }
        while (rowArr.length > 1 && rowArr[rowArr.length - 1] === '') rowArr.pop();
        if (rowArr.some(Boolean)) {
          maxCols = Math.max(maxCols, rowArr.length);
          rows.push(rowArr);
        }
      }
      return {
        name,
        rows: (rows.length ? rows : [['']]).map(r => {
          const out = new Array<string>(maxCols).fill('');
          for (let i = 0; i < r.length; i++) out[i] = r[i] ?? '';
          return out;
        }),
      };
    });
    return sheets.length ? sheets : [{ name: 'Sheet1', rows: [['']] }];
  }

  // Legacy .xls (XML-2003 SpreadsheetML or binary printable extraction)
  const asText = textDecoder.decode(bytes);
  if (asText.includes('<Workbook') || asText.includes('<Worksheet')) {
    const doc = new DOMParser().parseFromString(asText, 'application/xml');
    const wsList = Array.from(doc.getElementsByTagName('Worksheet'));
    const sheets: SheetData[] = wsList.map((ws, idx) => {
      const name = ws.getAttribute('ss:Name') || `Sheet${idx + 1}`;
      const rows = Array.from(ws.getElementsByTagName('Row')).map(r =>
        Array.from(r.getElementsByTagName('Data')).map(d => d.textContent || '')
      );
      return { name, rows: rows.length ? rows : [['']] };
    });
    if (sheets.length) return sheets;
  }

  const extracted = asText.match(/[A-Za-z0-9.,:;!?@#%&()_+\-/ ]{3,}/g) || [];
  const rows = extracted.slice(0, 200).map(line => [line.trim()]);
  return [{ name: 'Extracted XLS', rows: rows.length ? rows : [['Legacy binary .xls imported (inspect values below)']] }];
}

export async function buildXlsxBytes(sheets: SheetData[]): Promise<Uint8Array> {
  const safeSheets = sheets.length ? sheets : [{ name: 'Sheet1', rows: [['']] }];
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name.slice(0, 31) || `Sheet${i + 1}`)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
</Relationships>`;

  const files: Array<{ name: string; bytes: Uint8Array }> = [
    { name: '[Content_Types].xml', bytes: textEncoder.encode(contentTypes) },
    { name: '_rels/.rels', bytes: textEncoder.encode(rootRels) },
    { name: 'xl/workbook.xml', bytes: textEncoder.encode(wbXml) },
    { name: 'xl/_rels/workbook.xml.rels', bytes: textEncoder.encode(wbRels) },
  ];

  safeSheets.forEach((sheet, idx) => {
    const rowXml = sheet.rows
      .map((row, rIdx) => {
        const cells = row
          .map((val, cIdx) => {
            const ref = `${indexToColRef(cIdx)}${rIdx + 1}`;
            const trimmed = (val ?? '').trim();
            if (trimmed !== '' && !Number.isNaN(Number(trimmed)) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
              return `<c r="${ref}"><v>${trimmed}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val ?? '')}</t></is></c>`;
          })
          .join('');
        return `<row r="${rIdx + 1}">${cells}</row>`;
      })
      .join('');
    const wsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowXml}</sheetData>
</worksheet>`;
    files.push({ name: `xl/worksheets/sheet${idx + 1}.xml`, bytes: textEncoder.encode(wsXml) });
  });

  return createZipArchive(files);
}

export async function parsePresentationFile(filename: string, bytes: Uint8Array): Promise<SlideItem[]> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pptx')) {
    const entries = await readZipArchive(bytes);
    const byName = new Map(entries.map(e => [e.name, e.bytes]));
    const slideEntries = entries
      .filter(e => /^ppt\/slides\/slide\d+\.xml$/i.test(e.name))
      .sort((a, b) => {
        const na = Number(a.name.match(/slide(\d+)/i)?.[1] || 0);
        const nb = Number(b.name.match(/slide(\d+)/i)?.[1] || 0);
        return na - nb;
      });
    const parser = new DOMParser();
    const slides: SlideItem[] = slideEntries.map((entry, idx) => {
      const doc = parser.parseFromString(textDecoder.decode(entry.bytes), 'application/xml');
      const pNodes = Array.from(doc.getElementsByTagName('a:p'));
      const lines = pNodes
        .map(p => Array.from(p.getElementsByTagName('a:t')).map(t => t.textContent || '').join('').trim())
        .filter(Boolean);
      const title = lines[0] || `Slide ${idx + 1}`;
      const bullets = lines.slice(1);

      const numMatch = entry.name.match(/slide(\d+)\.xml/i)?.[1];
      const notesBytes = numMatch ? byName.get(`ppt/notesSlides/notesSlide${numMatch}.xml`) : undefined;
      let notes = '';
      if (notesBytes) {
        const nDoc = parser.parseFromString(textDecoder.decode(notesBytes), 'application/xml');
        notes = Array.from(nDoc.getElementsByTagName('a:t'))
          .map(t => t.textContent || '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
      }
      return { id: `slide-${idx + 1}`, title, bullets, notes };
    });
    return slides.length ? slides : [{ id: 'slide-1', title: filename, bullets: ['Empty presentation'], notes: '' }];
  }

  if (lower.endsWith('.odp')) {
    const entries = await readZipArchive(bytes);
    const contentBytes = entries.find(e => e.name === 'content.xml')?.bytes;
    if (!contentBytes) throw new Error('Invalid .odp presentation.');
    const doc = new DOMParser().parseFromString(textDecoder.decode(contentBytes), 'application/xml');
    const pages = Array.from(doc.getElementsByTagName('draw:page'));
    return pages.map((pg, idx) => {
      const lines = Array.from(pg.getElementsByTagName('text:p'))
        .map(p => p.textContent?.trim() || '')
        .filter(Boolean);
      return {
        id: `slide-${idx + 1}`,
        title: lines[0] || `Slide ${idx + 1}`,
        bullets: lines.slice(1),
        notes: '',
      };
    });
  }

  throw new Error('Unsupported presentation format.');
}

export async function buildPptxBytes(slides: SlideItem[]): Promise<Uint8Array> {
  const safeSlides = slides.length ? slides : [{ id: 's1', title: 'Pocket PDA Deck', bullets: ['Created on Pocket PDA'], notes: '' }];

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  ${safeSlides
    .map(
      (_, i) =>
        `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  const presXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>
    ${safeSlides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('\n    ')}
  </p:sldIdLst>
  <p:sldSz cx="9144000" cy="6858000" type="screen4x3"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  const presRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
  ${safeSlides
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`
    )
    .join('\n  ')}
</Relationships>`;

  const slideMasterXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`;

  const slideMasterRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

  const slideLayoutXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="titleAndObj" preserve="1">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`;

  const slideLayoutRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  const slideRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;

  const files: Array<{ name: string; bytes: Uint8Array }> = [
    { name: '[Content_Types].xml', bytes: textEncoder.encode(contentTypes) },
    { name: '_rels/.rels', bytes: textEncoder.encode(rootRels) },
    { name: 'ppt/presentation.xml', bytes: textEncoder.encode(presXml) },
    { name: 'ppt/_rels/presentation.xml.rels', bytes: textEncoder.encode(presRels) },
    { name: 'ppt/slideMasters/slideMaster1.xml', bytes: textEncoder.encode(slideMasterXml) },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', bytes: textEncoder.encode(slideMasterRels) },
    { name: 'ppt/slideLayouts/slideLayout1.xml', bytes: textEncoder.encode(slideLayoutXml) },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', bytes: textEncoder.encode(slideLayoutRels) },
  ];

  safeSlides.forEach((slide, i) => {
    const bulletXml = (slide.bullets.length ? slide.bullets : [''])
      .map(
        b =>
          `<a:p><a:r><a:rPr lang="en-US" sz="2000"/><a:t>${escapeXml(b)}</a:t></a:r></a:p>`
      )
      .join('');
    const footerText = (slide.notes || '').trim();
    const footerShape = footerText
      ? `<p:sp>
        <p:nvSpPr><p:cNvPr id="4" name="CitationFooter"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="6180000"/><a:ext cx="7772400" cy="480000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="1200" i="1"/><a:t>${escapeXml(footerText.slice(0, 220))}</a:t></a:r></a:p></p:txBody>
      </p:sp>`
      : '';
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr/>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="457200"/><a:ext cx="7772400" cy="1143000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="3200" b="1"/><a:t>${escapeXml(slide.title)}</a:t></a:r></a:p></p:txBody>
      </p:sp>
      <p:sp>
        <p:nvSpPr><p:cNvPr id="3" name="Content"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>
        <p:spPr><a:xfrm><a:off x="685800" y="1752600"/><a:ext cx="7772400" cy="4343400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr>
        <p:txBody><a:bodyPr/><a:lstStyle/>${bulletXml}</p:txBody>
      </p:sp>
      ${footerShape}
    </p:spTree>
  </p:cSld>
</p:sld>`;
    files.push({ name: `ppt/slides/slide${i + 1}.xml`, bytes: textEncoder.encode(slideXml) });
    files.push({ name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, bytes: textEncoder.encode(slideRels) });
  });

  return createZipArchive(files);
}
