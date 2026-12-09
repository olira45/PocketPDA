import { buildFullSnapshot, restoreFullSnapshot, type FullPocketSnapshot } from './cloud-sync';
import type { Book } from './library-db';

export interface ShelfBookmark {
  title: string;
  author: string;
  genre: string;
  totalPages: number;
  currentPage: number;
  lastReadAt: number | null;
  notesRaw?: string | null;
}

const SHELF_BOOKMARKS_KEY = 'pocket-library-shelf-bookmarks-v1';

export function loadShelfBookmarks(): ShelfBookmark[] {
  try {
    const raw = localStorage.getItem(SHELF_BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ShelfBookmark[]) : [];
  } catch {
    return [];
  }
}

export function saveShelfBookmarks(items: ShelfBookmark[]): void {
  try {
    localStorage.setItem(SHELF_BOOKMARKS_KEY, JSON.stringify(items.slice(0, 500)));
  } catch {}
}

export function findMatchingShelfBookmark(title: string, totalPages?: number): ShelfBookmark | undefined {
  const cleanTitle = title.trim().toLowerCase();
  const list = loadShelfBookmarks();
  return (
    list.find(b => b.title.trim().toLowerCase() === cleanTitle && (!totalPages || b.totalPages === totalPages)) ||
    list.find(b => b.title.trim().toLowerCase() === cleanTitle)
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeDeskSyncCode(snapshot: FullPocketSnapshot): Promise<string> {
  const json = JSON.stringify(snapshot);
  const rawBytes = new TextEncoder().encode(json);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return `PPDA3G.${bytesToBase64Url(new Uint8Array(buf))}`;
    } catch {}
  }
  return `PPDA3R.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeDeskSyncCode(code: string): Promise<string> {
  const clean = code.trim();
  if (clean.startsWith('{')) return clean;
  if (clean.startsWith('PPDA3G.')) {
    const bytes = base64UrlToBytes(clean.slice(7));
    if (typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await writer.write(copy);
      await writer.close();
      return await new Response(ds.readable).text();
    }
    throw new Error('This browser cannot decompress gzip sync codes. Use .json Snapshot file.');
  }
  if (clean.startsWith('PPDA3R.')) {
    return new TextDecoder().decode(base64UrlToBytes(clean.slice(7)));
  }
  throw new Error('Unrecognized Sync Code format (expected PPDA3G… or PPDA3R…).');
}

export async function createCarryAnywhereSyncCode(booksOverride?: Book[]): Promise<{
  code: string;
  bytes: number;
  booksCount: number;
}> {
  const snap = await buildFullSnapshot(booksOverride);
  const code = await encodeDeskSyncCode(snap);
  return { code, bytes: code.length, booksCount: snap.books.length };
}

export async function importCarryAnywhereSyncCode(code: string, booksOverride?: Book[]): Promise<string> {
  const json = await decodeDeskSyncCode(code);
  return restoreFullSnapshot(json, booksOverride);
}

// Zero-Server WebRTC 2-Step Offer / Answer Direct Transfer (works over local Wi-Fi or P2P)
export interface PeerSyncSession {
  close: () => void;
  createOfferCode: () => Promise<string>;
  acceptOfferAndCreateAnswerCode: (offerCode: string) => Promise<string>;
  acceptAnswerCode: (answerCode: string) => Promise<void>;
}

export function createServerlessPeerSync(handlers: {
  onStatus: (msg: string) => void;
  onSnapshotReceived: (jsonText: string) => void;
  getOutgoingPayload: () => Promise<string>;
}): PeerSyncSession {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('Direct peer-to-peer WebRTC is not available in this browser.');
  }
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  let closed = false;

  const waitForIceGather = () =>
    new Promise<void>(resolve => {
      if (pc.iceGatheringState === 'complete') { resolve(); return; }
      const timer = window.setTimeout(resolve, 2500);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timer);
          resolve();
        }
      };
    });

  const wireChannel = (dc: RTCDataChannel, isSender: boolean) => {
    const chunks: string[] = [];
    dc.onopen = async () => {
      if (isSender) {
        handlers.onStatus('Connected! Sending desk snapshot…');
        const payload = await handlers.getOutgoingPayload();
        const chunkSize = 14000;
        for (let i = 0; i < payload.length; i += chunkSize) {
          dc.send(payload.slice(i, i + chunkSize));
        }
        dc.send('__PPDA_EOF__');
        handlers.onStatus('Desk sent directly to paired device.');
      } else {
        handlers.onStatus('Connected! Receiving desk snapshot…');
      }
    };
    dc.onmessage = ev => {
      const msg = String(ev.data || '');
      if (msg === '__PPDA_EOF__') {
        handlers.onSnapshotReceived(chunks.join(''));
        return;
      }
      chunks.push(msg);
    };
  };

  pc.ondatachannel = ev => wireChannel(ev.channel, false);

  return {
    close: () => {
      if (!closed) { closed = true; pc.close(); }
    },
    createOfferCode: async () => {
      const dc = pc.createDataChannel('pocket-desk');
      wireChannel(dc, true);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGather();
      return 'P2P1.' + bytesToBase64Url(new TextEncoder().encode(JSON.stringify(pc.localDescription)));
    },
    acceptOfferAndCreateAnswerCode: async (offerCode: string) => {
      const raw = offerCode.trim().replace(/^P2P1\./, '');
      const desc = JSON.parse(new TextDecoder().decode(base64UrlToBytes(raw))) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(desc);
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      await waitForIceGather();
      return 'P2P2.' + bytesToBase64Url(new TextEncoder().encode(JSON.stringify(pc.localDescription)));
    },
    acceptAnswerCode: async (answerCode: string) => {
      const raw = answerCode.trim().replace(/^P2P2\./, '');
      const desc = JSON.parse(new TextDecoder().decode(base64UrlToBytes(raw))) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(desc);
    },
  };
}
