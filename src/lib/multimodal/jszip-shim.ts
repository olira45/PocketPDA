import { crc32, readZipArchive } from '../zip-suite';

export interface JSZipFileObj {
  name: string;
  dir: boolean;
  async(type: 'string' | 'uint8array' | 'arraybuffer'): Promise<any>;
}

export default class JSZip {
  private entries = new Map<string, Uint8Array>();

  file(name: string): JSZipFileObj | null;
  file(name: string, data: string | Uint8Array): this;
  file(name: string, data?: string | Uint8Array): JSZipFileObj | null | this {
    if (data !== undefined) {
      const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
      this.entries.set(name, bytes);
      return this;
    }
    const found = this.entries.get(name);
    if (!found) return null as unknown as JSZipFileObj;
    return {
      name,
      dir: name.endsWith('/'),
      async: async (type: 'string' | 'uint8array' | 'arraybuffer') => {
        if (type === 'string') return new TextDecoder().decode(found);
        if (type === 'arraybuffer') {
          const copy = new Uint8Array(found.byteLength);
          copy.set(found);
          return copy.buffer;
        }
        return found;
      },
    };
  }

  forEach(cb: (relPath: string, file: JSZipFileObj) => void): void {
    for (const [name, bytes] of this.entries.entries()) {
      cb(name, {
        name,
        dir: name.endsWith('/'),
        async: async (type: 'string' | 'uint8array' | 'arraybuffer') => {
          if (type === 'string') return new TextDecoder().decode(bytes);
          if (type === 'arraybuffer') {
            const copy = new Uint8Array(bytes.byteLength);
            copy.set(bytes);
            return copy.buffer;
          }
          return bytes;
        },
      });
    }
  }

  get files(): Record<string, JSZipFileObj> {
    const out: Record<string, JSZipFileObj> = {};
    this.forEach((rel, f) => { out[rel] = f; });
    return out;
  }

  static async loadAsync(input: Blob | ArrayBuffer | Uint8Array): Promise<JSZip> {
    const zip = new JSZip();
    let bytes: Uint8Array;
    if (input instanceof Uint8Array) bytes = input;
    else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
    else bytes = new Uint8Array(await input.arrayBuffer());
    const entries = await readZipArchive(bytes);
    for (const e of entries) {
      if (!e.isDir) zip.entries.set(e.name, e.bytes);
    }
    return zip;
  }

  async generateAsync(_opts?: { type?: string }): Promise<Blob> {
    const enc = new TextEncoder();
    const localChunks: Uint8Array[] = [];
    const centralChunks: Uint8Array[] = [];
    let offset = 0;

    for (const [name, data] of this.entries.entries()) {
      const nameBytes = enc.encode(name);
      const crc = crc32(data);
      const localHdr = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(localHdr.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true);
      ldv.setUint16(8, 0, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, data.length, true);
      ldv.setUint32(22, data.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      localHdr.set(nameBytes, 30);

      const centralHdr = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(centralHdr.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, data.length, true);
      cdv.setUint32(24, data.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      centralHdr.set(nameBytes, 46);

      localChunks.push(localHdr, data);
      centralChunks.push(centralHdr);
      offset += localHdr.length + data.length;
    }

    const centralSize = centralChunks.reduce((sum, c) => sum + c.length, 0);
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, this.entries.size, true);
    edv.setUint16(10, this.entries.size, true);
    edv.setUint32(12, centralSize, true);
    edv.setUint32(16, offset, true);

    return new Blob([...localChunks, ...centralChunks, eocd] as BlobPart[], { type: 'application/zip' });
  }
}
