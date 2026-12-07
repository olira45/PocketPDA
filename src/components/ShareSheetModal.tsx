import { useState } from 'react';
import { Cloud, Copy, Download, Mail, QrCode, Share2, Smartphone, X } from 'lucide-react';
import { loadCloudSyncConfig } from '../lib/cloud-sync';
import { bytesToBase64, exportBinaryFile, exportDownloadFile, isRunningInAndroidApp } from '../lib/pda-db';
import { generateQrSvg } from '../lib/qr-code';
import { useTheme } from '../lib/theme';

export interface SharePayload {
  title: string;
  text?: string;
  filename?: string;
  mimeType?: string;
  bytes?: Uint8Array;
}

interface ShareSheetModalProps {
  payload: SharePayload;
  onClose: () => void;
}

export default function ShareSheetModal({ payload, onClose }: ShareSheetModalProps) {
  const { isDark } = useTheme();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const qrContent = (payload.text || payload.title || '').trim().slice(0, 260);
  const qrSvg = showQr && qrContent ? generateQrSvg(qrContent, 200) : '';

  const fileBytes =
    payload.bytes ??
    (payload.text !== undefined ? new TextEncoder().encode(payload.text) : undefined);
  const filename = payload.filename || `${payload.title.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'pocket-pda'}.txt`;
  const mimeType = payload.mimeType || 'text/plain;charset=utf-8';

  async function shareSystem() {
    setNotice('');
    if (isRunningInAndroidApp() && window.AndroidBridge?.shareFileOrText) {
      const b64 = fileBytes ? bytesToBase64(fileBytes) : '';
      const ok = window.AndroidBridge.shareFileOrText(
        payload.title,
        payload.text || payload.title,
        filename,
        mimeType,
        b64
      );
      if (ok) {
        setNotice('Opened Android Share Sheet (Quick Share, Drive, OneDrive, Email).');
        return;
      }
    }

    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        if (fileBytes && typeof File !== 'undefined' && navigator.canShare) {
          const copy = new Uint8Array(fileBytes.byteLength);
          copy.set(fileBytes);
          const f = new File([copy.buffer], filename, { type: mimeType.split(';')[0] });
          if (navigator.canShare({ files: [f] })) {
            await navigator.share({ title: payload.title, text: payload.text, files: [f] });
            setNotice('Shared via system share sheet.');
            return;
          }
        }
        await navigator.share({ title: payload.title, text: payload.text || filename });
        setNotice('Shared via system share sheet.');
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }

    saveLocally();
    setNotice('System share sheet is unavailable here; saved file to device instead.');
  }

  function saveLocally() {
    if (payload.bytes) {
      exportBinaryFile(filename, mimeType, payload.bytes);
    } else {
      exportDownloadFile(filename, mimeType, payload.text || '');
    }
    setNotice(`Saved "${filename}" (pick Google Drive or OneDrive in your device file picker if prompted).`);
  }

  async function sendToCloud(provider: 'google' | 'onedrive') {
    setBusy(true);
    setNotice('');
    const cfg = loadCloudSyncConfig();
    try {
      if (provider === 'google' && cfg.googleAccessToken.trim() && fileBytes) {
        const boundary = 'pocket_share_bound_911';
        const meta = JSON.stringify({ name: filename, mimeType: mimeType.split(';')[0] });
        const copy = new Uint8Array(fileBytes.byteLength);
        copy.set(fileBytes);
        const body = new Blob([
          `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
          `--${boundary}\r\nContent-Type: ${mimeType.split(';')[0]}\r\n\r\n`,
          copy.buffer,
          `\r\n--${boundary}--`,
        ]);
        const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.googleAccessToken.trim()}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body,
        });
        if (res.ok) {
          setNotice(`Uploaded "${filename}" directly to Google Drive.`);
          return;
        }
      }

      if (provider === 'onedrive' && cfg.onedriveAccessToken.trim() && fileBytes) {
        const copy = new Uint8Array(fileBytes.byteLength);
        copy.set(fileBytes);
        const res = await fetch(
          `https://graph.microsoft.com/v1.0/me/drive/root:/PocketPDA/${encodeURIComponent(filename)}:/content`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${cfg.onedriveAccessToken.trim()}`,
              'Content-Type': mimeType.split(';')[0],
            },
            body: copy.buffer,
          }
        );
        if (res.ok) {
          setNotice(`Uploaded "${filename}" directly to OneDrive (/PocketPDA/${filename}).`);
          return;
        }
      }
    } catch {}
    finally {
      setBusy(false);
    }

    // Fallback: Android Share Sheet / Document Picker or download + open Drive/OneDrive web
    if (isRunningInAndroidApp() && window.AndroidBridge?.shareFileOrText) {
      const b64 = fileBytes ? bytesToBase64(fileBytes) : '';
      window.AndroidBridge.shareFileOrText(payload.title, payload.text || payload.title, filename, mimeType, b64);
      setNotice(`Choose ${provider === 'google' ? 'Google Drive' : 'OneDrive'} from the Android share/save menu.`);
      return;
    }

    saveLocally();
    const webUrl = provider === 'google' ? 'https://drive.google.com/' : 'https://onedrive.live.com/';
    window.open(webUrl, '_blank', 'noopener');
    setNotice(
      `Saved "${filename}" locally and opened ${provider === 'google' ? 'Google Drive' : 'OneDrive'} so you can drop it into your school or personal folder.`
    );
  }

  function sendEmail() {
    setNotice('');
    if (isRunningInAndroidApp() && window.AndroidBridge?.shareFileOrText && payload.bytes) {
      window.AndroidBridge.shareFileOrText(
        payload.title,
        payload.text || `Attached from Pocket PDA: ${filename}`,
        filename,
        mimeType,
        bytesToBase64(payload.bytes)
      );
      setNotice('Choose your email app (Gmail / Outlook) to attach and send.');
      return;
    }
    const body = (payload.text || `Shared from Pocket PDA (${filename}).`).slice(0, 1800);
    window.location.href = `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodeURIComponent(body)}`;
    if (payload.bytes) {
      saveLocally();
      setNotice('Opened email compose and saved binary file so you can attach it.');
    }
  }

  async function copyText() {
    const txt = payload.text || payload.title;
    try {
      await navigator.clipboard.writeText(txt);
      setNotice('Copied text to clipboard.');
    } catch {
      setNotice('Could not copy automatically.');
    }
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Share2 size={18} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg">Share &amp; Export</h2>
              <p className="truncate text-[10px] opacity-70">{filename}</p>
            </div>
          </div>
          <button type="button" aria-label="Close Share" onClick={onClose} className="rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        {notice && (
          <p className="mb-3 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-medium text-[#45695a]">
            {notice}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <button
            type="button"
            disabled={busy}
            onClick={() => void shareSystem()}
            className="col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#45695a] px-4 py-3 font-semibold text-white"
          >
            <Smartphone size={15} /> Quick Share / System Share Sheet
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendToCloud('google')}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2.5 font-semibold hover:bg-black/5"
          >
            <Cloud size={14} /> Google Drive
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void sendToCloud('onedrive')}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2.5 font-semibold hover:bg-black/5"
          >
            <Cloud size={14} /> OneDrive
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={sendEmail}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2.5 font-semibold hover:bg-black/5"
          >
            <Mail size={14} /> Email
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={saveLocally}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2.5 font-semibold hover:bg-black/5"
          >
            <Download size={14} /> Save File
          </button>
          {payload.text && (
            <button
              type="button"
              onClick={() => void copyText()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5"
            >
              <Copy size={14} /> Copy Text
            </button>
          )}
          {qrContent && (
            <button
              type="button"
              onClick={() => setShowQr(s => !s)}
              className={`${payload.text ? '' : 'col-span-2 '}inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5`}
            >
              <QrCode size={14} /> {showQr ? 'Hide QR Code' : 'Offline QR Code'}
            </button>
          )}
        </div>

        {showQr && qrSvg && (
          <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl border border-current/15 bg-white p-4 text-[#263e37]">
            <div dangerouslySetInnerHTML={{ __html: qrSvg }} className="overflow-hidden rounded-lg" />
            <p className="text-center text-[11px] opacity-75">
              Scan offline on any camera ({qrContent.length} chars)
            </p>
            <button
              type="button"
              onClick={() => exportDownloadFile(`${filename.replace(/\.[^.]+$/, '')}-qr.svg`, 'image/svg+xml', qrSvg)}
              className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
            >
              <Download size={11} /> Save QR (.svg)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
