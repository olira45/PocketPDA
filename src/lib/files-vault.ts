import { readZipArchive } from './zip-suite';

export type VaultFileCategory =
  | 'spreadsheet'
  | 'slides'
  | 'archive'
  | 'document'
  | 'image'
  | 'audio'
  | 'video'
  | 'other';

export interface VaultFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  category: VaultFileCategory;
  data: Uint8Array;
  source: string;
  createdAt: number;
}

const VAULT_DB = 'pocket-library-files-v1';
const VAULT_STORE = 'files';

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(VAULT_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(VAULT_STORE)) {
        req.result.createObjectStore(VAULT_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function classifyVaultFile(name: string, mime = ''): VaultFileCategory {
  const lower = name.toLowerCase();
  if (/\.(xlsx|xls|csv|tsv|ods)$/.test(lower) || mime.includes('spreadsheet') || mime.includes('excel') || mime.includes('csv')) {
    return 'spreadsheet';
  }
  if (/\.(pptx|odp)$/.test(lower) || mime.includes('presentation') || mime.includes('powerpoint')) {
    return 'slides';
  }
  if (lower.endsWith('.zip') || mime.includes('zip')) {
    return 'archive';
  }
  if (/\.(png|jpg|jpeg|webp|gif|svg|heic|heif|psd|bmp|avif)$/.test(lower) || mime.startsWith('image/')) {
    return 'image';
  }
  if (/\.(mp3|wav|ogg|m4a|flac|aac)$/.test(lower) || mime.startsWith('audio/')) {
    return 'audio';
  }
  if (/\.(mp4|webm|mov|avi|wmv|mkv|asf)$/.test(lower) || mime.startsWith('video/')) {
    return 'video';
  }
  if (/\.(pdf|txt|md|json|ics|xml|html|rtf|docx|odt)$/.test(lower) || mime.startsWith('text/')) {
    return 'document';
  }
  return 'other';
}

export async function listVaultFiles(): Promise<VaultFile[]> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE, 'readonly');
    const req = tx.objectStore(VAULT_STORE).getAll();
    req.onsuccess = () => {
      const list = ((req.result as VaultFile[]) || []).sort((a, b) => b.createdAt - a.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveVaultFile(file: Omit<VaultFile, 'id' | 'createdAt' | 'size' | 'category'> & { id?: string; category?: VaultFileCategory }): Promise<VaultFile> {
  const item: VaultFile = {
    id: file.id || crypto.randomUUID(),
    name: file.name,
    mimeType: file.mimeType || 'application/octet-stream',
    size: file.data.length,
    category: file.category || classifyVaultFile(file.name, file.mimeType),
    data: file.data,
    source: file.source || 'imported',
    createdAt: Date.now(),
  };
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE, 'readwrite');
    tx.objectStore(VAULT_STORE).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteVaultFile(id: string): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VAULT_STORE, 'readwrite');
    tx.objectStore(VAULT_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface FileInspectionReport {
  name: string;
  mimeType: string;
  sizeLabel: string;
  magicHex: string;
  detectedFormat: string;
  sha256: string;
  zipContents: string[];
  readableText: string;
}

function asciiAt(bytes: Uint8Array, start: number, len: number): string {
  if (bytes.length < start + len) return '';
  let out = '';
  for (let i = start; i < start + len; i++) out += String.fromCharCode(bytes[i]);
  return out;
}

function detectMagicFormat(bytes: Uint8Array, name: string): string {
  const lower = name.toLowerCase();
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'PNG Image';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'JPEG Image';
  }
  if (asciiAt(bytes, 0, 6) === 'GIF87a' || asciiAt(bytes, 0, 6) === 'GIF89a') {
    return 'GIF Image';
  }
  if (asciiAt(bytes, 0, 4) === 'RIFF') {
    const sub = asciiAt(bytes, 8, 4);
    if (sub === 'WEBP') return 'WebP Image';
    if (sub === 'WAVE') return 'WAV Audio (RIFF)';
    if (sub === 'AVI ') return 'AVI Video (RIFF — legacy codec)';
    return `RIFF Container (${sub.trim() || 'unknown'})`;
  }
  if (asciiAt(bytes, 0, 3) === 'ID3' || (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2))) {
    return 'MP3 Audio';
  }
  if (asciiAt(bytes, 0, 4) === 'OggS') return 'OGG Audio / Media';
  if (asciiAt(bytes, 0, 4) === 'fLaC') return 'FLAC Audio';
  if (bytes.length >= 12 && asciiAt(bytes, 4, 4) === 'ftyp') {
    const brand = asciiAt(bytes, 8, 4).toLowerCase();
    if (/heic|heix|hevc|mif1|msf1/.test(brand)) return `HEIC/HEIF Image (${brand.trim()})`;
    if (brand.startsWith('m4a')) return 'M4A Audio (MP4)';
    if (brand.startsWith('qt')) return 'QuickTime MOV Video';
    return `MP4 / ISOBMFF Media (${brand.trim()})`;
  }
  if (bytes.length >= 8 && bytes[0] === 0x30 && bytes[1] === 0x26 && bytes[2] === 0xb2 && bytes[3] === 0x75 && bytes[4] === 0x8e && bytes[5] === 0x66 && bytes[6] === 0xcf && bytes[7] === 0x11) {
    return 'WMV / ASF Media (legacy Windows codec)';
  }
  if (bytes.length >= 4 && bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return lower.endsWith('.webm') ? 'WebM Video (Matroska)' : 'MKV / Matroska Video';
  }
  if (asciiAt(bytes, 0, 4) === '8BPS') return 'Adobe PSD Document';
  if (asciiAt(bytes, 0, 5) === '%PDF-') return 'PDF Document';
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    if (lower.endsWith('.epub')) return 'EPUB Book (ZIP)';
    if (lower.endsWith('.xlsx')) return 'Excel Workbook (ZIP/OOXML)';
    if (lower.endsWith('.pptx')) return 'PowerPoint Deck (ZIP/OOXML)';
    if (lower.endsWith('.docx')) return 'Word Document (ZIP/OOXML)';
    if (/\.(odt|ods|odp)$/.test(lower)) return 'OpenDocument Package (ZIP)';
    return 'ZIP Archive';
  }
  if (/\.(txt|md|json|csv|tsv|ics|xml|html|svg|yaml|yml|ini|log)$/.test(lower)) {
    return 'Plain Text / Structured File';
  }
  return 'Unknown Binary Format';
}

export async function inspectUnknownFile(name: string, mimeType: string, bytes: Uint8Array): Promise<FileInspectionReport> {
  const sizeLabel =
    bytes.length < 1024
      ? `${bytes.length} B`
      : bytes.length < 1048576
        ? `${(bytes.length / 1024).toFixed(1)} KB`
        : `${(bytes.length / 1048576).toFixed(2)} MB`;

  const magicHex = Array.from(bytes.subarray(0, 12))
    .map(b => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
  const detectedFormat = detectMagicFormat(bytes, name);

  let sha256 = 'Unavailable';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
      sha256 = Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 24) + '…';
    }
  } catch {}

  let zipContents: string[] = [];
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    try {
      const entries = await readZipArchive(bytes);
      zipContents = entries.map(e => `${e.name} (${e.uncompressedSize} B)`).slice(0, 80);
    } catch {}
  }

  let readableText = '';
  const lower = name.toLowerCase();
  if (
    mimeType.startsWith('text/') ||
    /\.(txt|md|json|csv|tsv|ics|xml|html|svg|yaml|yml|ini|log)$/.test(lower)
  ) {
    readableText = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, 80000));
  } else if (zipContents.length > 0 && /\.(docx|odt)$/i.test(lower)) {
    try {
      const entries = await readZipArchive(bytes);
      const xmlEntry = entries.find(e => e.name === 'word/document.xml' || e.name === 'content.xml');
      if (xmlEntry) {
        const xmlStr = new TextDecoder('utf-8', { fatal: false }).decode(xmlEntry.bytes);
        const doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
        readableText = Array.from(doc.getElementsByTagName('*'))
          .filter(el => el.localName === 't' || el.localName === 'p')
          .map(el => el.textContent || '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .slice(0, 40000);
      }
    } catch {}
  } else {
    const raw = new TextDecoder('latin1').decode(bytes.subarray(0, 60000));
    const printable = raw.match(/[A-Za-z0-9.,:;!?'"()\-_/ \n]{6,}/g) || [];
    readableText = printable.slice(0, 120).join('\n').slice(0, 24000);
  }

  return {
    name,
    mimeType: mimeType || 'application/octet-stream',
    sizeLabel,
    magicHex,
    detectedFormat,
    sha256,
    zipContents,
    readableText: readableText || '(No plain-text preview extracted; you can save or hand off to an external app.)',
  };
}
