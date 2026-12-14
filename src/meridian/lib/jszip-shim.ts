import BaseJSZip, { type JSZipFileObj } from '../../lib/multimodal/jszip-shim';

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

class FolderScope {
  constructor(private readonly root: JSZip, private readonly prefix: string) {}

  file(name: string): JSZipFileObj | null;
  file(name: string, data: string | Uint8Array): this;
  file(name: string, data?: string | Uint8Array): JSZipFileObj | null | this {
    const full = `${this.prefix}${name}`;
    if (data !== undefined) {
      this.root.file(full, data);
      return this;
    }
    return this.root.file(full);
  }

  folder(name: string): FolderScope {
    const clean = name.replace(/^\/+|\/+$/g, '');
    return new FolderScope(this.root, `${this.prefix}${clean ? clean + '/' : ''}`);
  }
}

export default class JSZip {
  private inner: BaseJSZip;

  constructor(inner?: BaseJSZip) {
    this.inner = inner ?? new BaseJSZip();
  }

  file(name: string): JSZipFileObj | null;
  file(name: string, data: string | Uint8Array): this;
  file(name: string, data?: string | Uint8Array): JSZipFileObj | null | this {
    if (data !== undefined) {
      this.inner.file(name, data);
      return this;
    }
    return this.inner.file(name);
  }

  folder(name: string): FolderScope {
    const clean = name.replace(/^\/+|\/+$/g, '');
    return new FolderScope(this, clean ? `${clean}/` : '');
  }

  forEach(cb: (relPath: string, file: JSZipFileObj) => void): void {
    this.inner.forEach(cb);
  }

  get files(): Record<string, JSZipFileObj> {
    return this.inner.files;
  }

  static async loadAsync(input: Blob | ArrayBuffer | Uint8Array): Promise<JSZip> {
    const loaded = await BaseJSZip.loadAsync(input);
    return new JSZip(loaded);
  }

  async generateAsync(opts?: { type?: 'blob' | 'base64' | 'uint8array'; mimeType?: string }): Promise<any> {
    const blob = await this.inner.generateAsync({ type: 'blob' });
    const kind = opts?.type ?? 'blob';
    if (kind === 'base64') {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return uint8ToBase64(bytes);
    }
    if (kind === 'uint8array') {
      return new Uint8Array(await blob.arrayBuffer());
    }
    if (opts?.mimeType) {
      return new Blob([blob], { type: opts.mimeType });
    }
    return blob;
  }
}
