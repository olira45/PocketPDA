export interface ZipArchiveEntry {
  name: string;
  isDir: boolean;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  bytes: Uint8Array;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export const MAX_ZIP_ENTRIES = 2000;
export const MAX_ENTRY_UNCOMPRESSED_BYTES = 32 * 1024 * 1024; // 32 MB
export const MAX_TOTAL_UNCOMPRESSED_BYTES = 128 * 1024 * 1024; // 128 MB

function assertSafeZipEntryName(rawName: string): string {
  if (!rawName || rawName.includes('\0')) {
    throw new Error('Rejected unsafe ZIP entry name (null byte or empty path).');
  }
  if (rawName.startsWith('/') || rawName.startsWith('\\') || /^[A-Za-z]:/.test(rawName)) {
    throw new Error(`Rejected unsafe ZIP entry path (absolute or drive-prefixed): ${rawName}`);
  }
  const segments = rawName.split(/[\\/]+/);
  if (segments.some((seg) => seg === '..')) {
    throw new Error(`Rejected unsafe ZIP entry path (directory traversal): ${rawName}`);
  }
  return rawName;
}

async function streamTransform(
  bytes: Uint8Array,
  kind: 'deflate-raw',
  mode: 'compress' | 'decompress',
  maxOutputBytes?: number
): Promise<Uint8Array> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const inputStream = new Blob([copy.buffer]).stream();
  const transformer =
    mode === 'compress' ? new CompressionStream(kind) : new DecompressionStream(kind);
  const transformed = inputStream.pipeThrough(transformer as TransformStream<Uint8Array, Uint8Array>);
  if (typeof maxOutputBytes === 'number') {
    const reader = transformed.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          total += value.byteLength;
          if (total > maxOutputBytes) {
            await reader.cancel();
            throw new Error(`ZIP entry exceeds maximum allowed uncompressed size (${maxOutputBytes} bytes).`);
          }
          chunks.push(value);
        }
      }
    } finally {
      reader.releaseLock();
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  }
  const buf = await new Response(transformed).arrayBuffer();
  return new Uint8Array(buf);
}

export async function readZipArchive(bytes: Uint8Array): Promise<ZipArchiveEntry[]> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Find End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid or unsupported ZIP archive.');

  const totalEntries = dv.getUint16(eocdOffset + 10, true);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error(`ZIP archive entry count (${totalEntries}) exceeds safety limit of ${MAX_ZIP_ENTRIES}.`);
  }
  const cdOffset = dv.getUint32(eocdOffset + 16, true);
  if (cdOffset > bytes.length) {
    throw new Error('Invalid ZIP central directory offset.');
  }
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const entries: ZipArchiveEntry[] = [];
  let totalUncompressedBytes = 0;

  let ptr = cdOffset;
  for (let idx = 0; idx < totalEntries && ptr + 46 <= bytes.length; idx++) {
    if (entries.length >= MAX_ZIP_ENTRIES) {
      throw new Error(`ZIP archive exceeds maximum entry limit of ${MAX_ZIP_ENTRIES}.`);
    }
    if (dv.getUint32(ptr, true) !== 0x02014b50) break;
    const method = dv.getUint16(ptr + 10, true);
    const compressedSize = dv.getUint32(ptr + 20, true);
    const uncompressedSize = dv.getUint32(ptr + 24, true);
    const nameLen = dv.getUint16(ptr + 28, true);
    const extraLen = dv.getUint16(ptr + 30, true);
    const commentLen = dv.getUint16(ptr + 32, true);
    const localHeaderOffset = dv.getUint32(ptr + 42, true);

    if (ptr + 46 + nameLen + extraLen + commentLen > bytes.length) {
      throw new Error('Malformed ZIP central directory entry exceeds archive bounds.');
    }
    const nameBytes = bytes.subarray(ptr + 46, ptr + 46 + nameLen);
    const name = assertSafeZipEntryName(decoder.decode(nameBytes));
    ptr += 46 + nameLen + extraLen + commentLen;

    const isDir = name.endsWith('/');
    if (isDir) {
      entries.push({ name, isDir: true, method, compressedSize, uncompressedSize, bytes: new Uint8Array(0) });
      continue;
    }

    if (uncompressedSize > MAX_ENTRY_UNCOMPRESSED_BYTES) {
      throw new Error(`ZIP entry "${name}" declares ${uncompressedSize} bytes, exceeding the 32 MB entry limit.`);
    }
    if (totalUncompressedBytes + uncompressedSize > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error(`ZIP archive declared uncompressed size exceeds the 128 MB total limit.`);
    }

    if (localHeaderOffset + 30 > bytes.length || dv.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      continue;
    }
    const lhNameLen = dv.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = dv.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    if (dataStart < 0 || compressedSize < 0 || dataStart + compressedSize > bytes.length) {
      throw new Error(`ZIP entry "${name}" compressed payload exceeds archive bounds.`);
    }
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let outBytes: Uint8Array;
    if (method === 0) {
      if (rawSlice.length > MAX_ENTRY_UNCOMPRESSED_BYTES) {
        throw new Error(`ZIP entry "${name}" exceeds the 32 MB entry limit.`);
      }
      outBytes = new Uint8Array(rawSlice);
    } else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('This browser does not support DecompressionStream for deflated ZIP entries.');
      }
      const remainingBudget = MAX_TOTAL_UNCOMPRESSED_BYTES - totalUncompressedBytes;
      const entryCap = Math.min(MAX_ENTRY_UNCOMPRESSED_BYTES, remainingBudget);
      outBytes = await streamTransform(rawSlice, 'deflate-raw', 'decompress', entryCap);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) for ${name}.`);
    }

    if (outBytes.length > MAX_ENTRY_UNCOMPRESSED_BYTES) {
      throw new Error(`ZIP entry "${name}" decompressed size (${outBytes.length} bytes) exceeds 32 MB limit.`);
    }
    totalUncompressedBytes += outBytes.length;
    if (totalUncompressedBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error(`ZIP archive total decompressed size exceeds 128 MB limit.`);
    }

    entries.push({
      name,
      isDir: false,
      method,
      compressedSize,
      uncompressedSize: outBytes.length,
      bytes: outBytes,
    });
  }
  return entries;
}

export async function createZipArchive(files: Array<{ name: string; bytes: Uint8Array }>): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const canDeflate = typeof CompressionStream !== 'undefined';

  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const cleanName = file.name.replace(/^\/+/, '') || 'file';
    const nameBytes = encoder.encode(cleanName);
    const raw = file.bytes;
    const crc = crc32(raw);

    let method = 0;
    let payload = raw;
    if (canDeflate && raw.length > 32) {
      try {
        const deflated = await streamTransform(raw, 'deflate-raw', 'compress');
        if (deflated.length < raw.length) {
          method = 8;
          payload = deflated;
        }
      } catch {
        method = 0;
        payload = raw;
      }
    }

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(lh.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, 0x0800, true); // UTF-8
    ldv.setUint16(8, method, true);
    ldv.setUint16(10, 0, true);
    ldv.setUint16(12, 0x5421, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, payload.length, true);
    ldv.setUint32(22, raw.length, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    // Central directory header (46 bytes + name)
    const cd = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(cd.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0x0800, true);
    cdv.setUint16(10, method, true);
    cdv.setUint16(12, 0, true);
    cdv.setUint16(14, 0x5421, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, payload.length, true);
    cdv.setUint32(24, raw.length, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    localParts.push(lh, payload);
    cdParts.push(cd);
    offset += lh.length + payload.length;
  }

  const cdSize = cdParts.reduce((a, p) => a + p.length, 0);
  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, files.length, true);
  edv.setUint16(10, files.length, true);
  edv.setUint32(12, cdSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const totalSize = offset + cdSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const p of localParts) {
    out.set(p, cursor);
    cursor += p.length;
  }
  for (const p of cdParts) {
    out.set(p, cursor);
    cursor += p.length;
  }
  out.set(eocd, cursor);
  return out;
}
