import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import { downscaleImageFileToJpeg, parseNumbersFromScannedText, scanPhotoImage } from '../lib/camera-measure';
import { useI18n } from '../lib/i18n';
import { callAndroidAsync, isRunningInAndroidApp, loadGeminiApiKey, loadStudyPrefs } from '../lib/pda-db';
import { useTheme } from '../lib/theme';

interface PhotoScanSheetProps {
  title?: string;
  focus?: 'numbers-table' | 'study-notes';
  onClose: () => void;
  onApplyExtracted: (extractedText: string, photoDataUrl?: string) => void;
}

async function shrinkDataUrlForSync(rawUrl: string, maxDim = 960): Promise<{ dataUrl: string; base64: string }> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return { dataUrl: rawUrl, base64: rawUrl.includes(',') ? rawUrl.split(',')[1] || '' : rawUrl };
  }
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * ratio));
      canvas.height = Math.max(1, Math.round(img.height * ratio));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: rawUrl, base64: rawUrl.includes(',') ? rawUrl.split(',')[1] || '' : rawUrl });
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      resolve({ dataUrl, base64: dataUrl.split(',')[1] || '' });
    };
    img.onerror = () => resolve({ dataUrl: rawUrl, base64: rawUrl.includes(',') ? rawUrl.split(',')[1] || '' : rawUrl });
    img.src = rawUrl;
  });
}

export function PhotoScanSheet({ title, focus = 'study-notes', onClose, onApplyExtracted }: PhotoScanSheetProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function processPhotoData(dataUrl: string, base64: string) {
    setPreviewUrl(dataUrl);
    const prefs = loadStudyPrefs();
    const res = await scanPhotoImage({ base64, focus, apiKey: loadGeminiApiKey(), localOnly: prefs.localOnly });
    if (res.error) setStatus(res.error);
    else if (res.extractedText) setStatus(`${res.modeLabel} extracted text cleanly.`);
    else setStatus(`${res.modeLabel} — type or paste notes below (Android APK includes offline ML Kit OCR).`);
    if (res.extractedText) setText(res.extractedText);
  }

  async function handleFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus('');
    try {
      const shrunk = await downscaleImageFileToJpeg(file, 960);
      await processPhotoData(shrunk.dataUrl, shrunk.base64);
    } catch (e) {
      setStatus((e as Error).message || 'Could not scan photo.');
    } finally {
      setBusy(false);
    }
  }

  async function triggerCapture(source: 'camera' | 'gallery') {
    if (isRunningInAndroidApp() && window.AndroidBridge?.pickOrCapturePhoto) {
      setBusy(true);
      setStatus('');
      try {
        const res = await callAndroidAsync<{ ok?: boolean; dataUrl?: string; error?: string }>(
          reqId => window.AndroidBridge?.pickOrCapturePhoto?.(reqId, source),
          45000
        );
        if (res.ok && res.dataUrl) {
          const shrunk = await shrinkDataUrlForSync(res.dataUrl, 960);
          await processPhotoData(shrunk.dataUrl, shrunk.base64);
        } else if (res.error && !res.error.includes('cancelled') && !res.error.includes('No photo')) {
          setStatus(res.error);
        }
      } catch (e) {
        setStatus((e as Error).message || 'Could not capture photo.');
      } finally {
        setBusy(false);
      }
      return;
    }
    if (source === 'camera') camRef.current?.click();
    else galRef.current?.click();
  }

  const parsed = parseNumbersFromScannedText(text);
  const cardCls = isDark ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark ? 'border-white/15 bg-black/25 text-[#e6e4d8]' : 'border-[#dfd9c7] bg-white text-[#263e37]';

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={e => e.stopPropagation()} className={`w-full max-w-md space-y-3 rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl ${cardCls}`}>
        <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => void handleFile(e.target.files)} />
        <input ref={galRef} type="file" accept="image/*" className="hidden" onChange={e => void handleFile(e.target.files)} />
        <div className="flex items-center justify-between">
          <p className="inline-flex items-center gap-1.5 font-display text-base font-bold"><Sparkles size={15} className="text-[#45695a]" /> {title || t('scanPhoto')}</p>
          <button type="button" onClick={onClose}><X size={17} /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void triggerCapture('camera')} className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white">
            <Camera size={13} /> {busy ? 'Scanning…' : 'Take Photo'}
          </button>
          <button type="button" disabled={busy} onClick={() => void triggerCapture('gallery')} className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3.5 py-1.5 text-xs font-semibold">
            <ImageIcon size={13} /> Choose Photo
          </button>
        </div>
        {previewUrl && <img src={previewUrl} alt="Scan preview" className="max-h-40 w-full rounded-xl border border-current/15 object-cover" />}
        {status && <p className="text-[11px] font-semibold opacity-75">{status}</p>}
        <textarea rows={4} value={text} onChange={e => setText(e.target.value)} placeholder="Extracted text or numbers (or type quick notes offline)…" className={`w-full rounded-xl border p-2.5 text-xs ${inputCls}`} />
        {parsed.numbers.length > 0 && <p className="text-[11px] opacity-75">{parsed.summary}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full border border-current/25 px-4 py-1.5 text-xs font-semibold">{t('cancel')}</button>
          <button type="button" disabled={!text.trim() && !previewUrl} onClick={() => { onApplyExtracted(text.trim(), previewUrl || undefined); onClose(); }} className="rounded-full bg-[#45695a] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-45">
            {t('insertIntoNote')}
          </button>
        </div>
      </div>
    </div>
  );
}
