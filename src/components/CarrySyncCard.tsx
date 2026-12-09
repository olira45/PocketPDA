import { useMemo, useRef, useState } from 'react';
import { Check, Copy, QrCode, Radio, Upload } from 'lucide-react';
import { buildFullSnapshot, restoreFullSnapshot } from '../lib/cloud-sync';
import {
  createCarryAnywhereSyncCode,
  createServerlessPeerSync,
  importCarryAnywhereSyncCode,
  loadShelfBookmarks,
  type PeerSyncSession,
} from '../lib/desk-sync';
import { useI18n } from '../lib/i18n';
import type { Book } from '../lib/library-db';
import { generateQrSvg } from '../lib/qr-code';
import { useTheme } from '../lib/theme';

interface CarrySyncCardProps {
  books?: Book[];
  onRestored: (msg: string) => void;
}

const MAX_QR_CHARS = 1200;

export function CarrySyncCard({ books, onRestored }: CarrySyncCardProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [syncCodeInput, setSyncCodeInput] = useState('');
  const [status, setStatus] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'selected'>('idle');
  const [qrOpen, setQrOpen] = useState(false);
  const [qrPayload, setQrPayload] = useState('');
  const [qrLabel, setQrLabel] = useState('');
  const [p2pOpen, setP2pOpen] = useState(false);
  const [offerOut, setOfferOut] = useState('');
  const [offerIn, setOfferIn] = useState('');
  const [answerOut, setAnswerOut] = useState('');
  const [answerIn, setAnswerIn] = useState('');
  const peerRef = useRef<PeerSyncSession | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const shelfMarks = loadShelfBookmarks();
  const inputCls = isDark
    ? 'border-white/25 bg-[#111c17] text-[#f0efe6] placeholder:text-[#9cb0a5]'
    : 'border-[#d6d0be] bg-white text-[#263e37] placeholder:text-[#7f8d85]';
  const outlineBtnCls = isDark
    ? 'border-white/30 bg-white/[0.06] text-[#eef2ec] hover:bg-white/[0.12]'
    : 'border-[#45695a]/35 bg-white/70 text-[#223932] hover:bg-white';

  const qrSvg = useMemo(() => {
    const clean = qrPayload.trim();
    if (!clean || clean.length > MAX_QR_CHARS) return '';
    try {
      return generateQrSvg(clean, 210);
    } catch {
      return '';
    }
  }, [qrPayload]);

  async function copyTextWithFallback(text: string): Promise<boolean> {
    let copiedOk = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        copiedOk = true;
      }
    } catch {
      copiedOk = false;
    }

    // Always visibly fill & select inside the textarea so Android WebViews never fail silently
    await new Promise<void>(resolve => {
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.select();
          el.setSelectionRange(0, text.length);
          if (!copiedOk) {
            try {
              copiedOk = document.execCommand('copy');
            } catch {
              copiedOk = false;
            }
          }
        }
        resolve();
      });
    });
    return copiedOk;
  }

  async function handleCopySyncCode() {
    setStatus('');
    try {
      const res = await createCarryAnywhereSyncCode(books);
      setSyncCodeInput(res.code);
      const ok = await copyTextWithFallback(res.code);
      setCopyState(ok ? 'copied' : 'selected');
      window.setTimeout(() => setCopyState('idle'), 3000);
      setStatus(
        ok
          ? `Copied! Sync Code ready (${(res.bytes / 1024).toFixed(1)} KB, ${res.booksCount} book bookmarks).`
          : `Sync Code auto-filled & selected below (${(res.bytes / 1024).toFixed(1)} KB) — tap Copy in your menu if clipboard was blocked.`
      );
      if (res.code.length <= MAX_QR_CHARS) {
        setQrPayload(res.code);
        setQrLabel('Compact Sync Code');
      }
    } catch (e) {
      setStatus((e as Error).message || 'Could not generate Sync Code.');
    }
  }

  async function handleShowQr() {
    if (qrOpen) {
      setQrOpen(false);
      return;
    }
    const candidate = (offerOut || answerOut || syncCodeInput).trim();
    if (candidate) {
      setQrPayload(candidate);
      setQrLabel(offerOut ? 'P2P Offer Code' : answerOut ? 'P2P Answer Code' : 'Current Sync Code');
      setQrOpen(true);
      return;
    }
    try {
      const res = await createCarryAnywhereSyncCode(books);
      setSyncCodeInput(res.code);
      setQrPayload(res.code);
      setQrLabel('Compact Sync Code');
      setQrOpen(true);
    } catch (e) {
      setStatus((e as Error).message || 'Could not build QR code.');
    }
  }

  async function handleImportSyncCode() {
    if (!syncCodeInput.trim()) return;
    setStatus('');
    try {
      const msg = await importCarryAnywhereSyncCode(syncCodeInput, books);
      setSyncCodeInput('');
      setStatus(msg);
      onRestored(msg);
    } catch (e) {
      setStatus((e as Error).message || 'Invalid Sync Code or JSON.');
    }
  }

  function ensurePeer(): PeerSyncSession {
    peerRef.current?.close();
    const session = createServerlessPeerSync({
      onStatus: msg => setStatus(msg),
      onSnapshotReceived: json => {
        void restoreFullSnapshot(json, books)
          .then(msg => { setStatus(msg); onRestored(msg); })
          .catch(err => setStatus((err as Error).message || 'Could not apply received desk.'));
      },
      getOutgoingPayload: async () => JSON.stringify(await buildFullSnapshot(books)),
    });
    peerRef.current = session;
    return session;
  }

  return (
    <div className={`space-y-2.5 rounded-2xl border p-3.5 text-xs ${isDark ? 'border-[#7ec4a2]/35 bg-[#1e3129] text-[#eef2ec]' : 'border-[#45695a]/30 bg-[#45695a]/[0.06] text-[#223932]'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">{t('crossDeviceSyncTitle')}</p>
        {shelfMarks.length > 0 && (
          <span className="rounded-full bg-[#45695a]/20 px-2 py-0.5 text-[10px] font-bold text-[#25503f] dark:bg-[#45695a]/45 dark:text-[#c7f0da]">
            {shelfMarks.length} {t('booksCountWord')} bookmarks
          </span>
        )}
      </div>
      <p className={`text-[11px] ${isDark ? 'text-[#c3d3c8]' : 'text-[#4d6258]'}`}>{t('crossDeviceSyncSub')}</p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleCopySyncCode()}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold text-white shadow-sm transition ${
            copyState === 'copied' ? 'bg-[#2c7a56]' : 'bg-[#45695a] hover:bg-[#3a5c4e]'
          }`}
        >
          {copyState !== 'idle' ? <Check size={13} /> : <Copy size={13} />}
          {copyState === 'copied' ? 'Copied!' : copyState === 'selected' ? 'Selected Below!' : t('copySyncCode')}
        </button>

        <button
          type="button"
          onClick={() => void handleImportSyncCode()}
          disabled={!syncCodeInput.trim()}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold disabled:opacity-45 ${outlineBtnCls}`}
        >
          <Upload size={13} /> {t('importSyncCode')}
        </button>

        <button
          type="button"
          onClick={() => void handleShowQr()}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold ${outlineBtnCls}`}
        >
          <QrCode size={13} /> {qrOpen ? 'Hide QR' : 'QR Code'}
        </button>

        <button
          type="button"
          onClick={() => setP2pOpen(v => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold ${outlineBtnCls}`}
        >
          <Radio size={13} /> {t('p2pWirelessSync')}
        </button>
      </div>

      <textarea
        ref={textareaRef}
        rows={2}
        value={syncCodeInput}
        onChange={e => setSyncCodeInput(e.target.value)}
        placeholder={t('pasteSyncCodePlaceholder')}
        className={`w-full rounded-xl border p-2 font-mono text-[10px] outline-none ${inputCls}`}
      />

      {qrOpen && (
        <div className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center ${isDark ? 'border-white/20 bg-[#14221c]' : 'border-[#45695a]/25 bg-white/80'}`}>
          {qrSvg ? (
            <>
              <p className="text-[11px] font-bold">{qrLabel} · Scan with Camera</p>
              {/* Bright white quiet-zone border guarantees reliable phone scanning in Night Mode */}
              <div
                className="inline-block rounded-2xl bg-white p-3.5 shadow-md ring-1 ring-black/10"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <p className={`max-w-xs text-[10px] ${isDark ? 'text-[#c3d3c8]' : 'text-[#4d6258]'}`}>
                Crisp QR for short pairing &amp; sync codes ({qrPayload.length} chars). For large full-desk backups, use .pocketpda / .json export below.
              </p>
            </>
          ) : (
            <p className={`max-w-sm text-[11px] leading-relaxed ${isDark ? 'text-[#d3e2d8]' : 'text-[#395046]'}`}>
              This full-desk Sync Code is {qrPayload.length.toLocaleString()} characters—too dense for a single QR square. Use <strong>Copy Sync Code</strong> above or export a <strong>.pocketpda / .json</strong> backup file below. (Short pairing codes &amp; P2P codes fit inside QR cleanly.)
            </p>
          )}
        </div>
      )}

      {p2pOpen && (
        <div className="space-y-2 rounded-xl border border-current/20 p-2.5 text-[11px]">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                void ensurePeer()
                  .createOfferCode()
                  .then(code => {
                    setOfferOut(code);
                    setQrPayload(code);
                    setQrLabel('P2P Offer Code');
                  })
                  .catch(e => setStatus(String(e)))
              }
              className="rounded-full bg-[#45695a] px-2.5 py-1 font-semibold text-white"
            >
              {t('createOfferCode')}
            </button>
            <button
              type="button"
              disabled={!offerIn.trim()}
              onClick={() =>
                void ensurePeer()
                  .acceptOfferAndCreateAnswerCode(offerIn)
                  .then(code => {
                    setAnswerOut(code);
                    setQrPayload(code);
                    setQrLabel('P2P Answer Code');
                  })
                  .catch(e => setStatus(String(e)))
              }
              className={`rounded-full border px-2.5 py-1 font-semibold disabled:opacity-45 ${outlineBtnCls}`}
            >
              {t('acceptOfferCreateAnswer')}
            </button>
            <button
              type="button"
              disabled={!answerIn.trim() || !peerRef.current}
              onClick={() => void peerRef.current?.acceptAnswerCode(answerIn).catch(e => setStatus(String(e)))}
              className={`rounded-full border px-2.5 py-1 font-semibold disabled:opacity-45 ${outlineBtnCls}`}
            >
              {t('finishP2pConnect')}
            </button>
          </div>
          {offerOut && <input readOnly value={offerOut} onClick={e => e.currentTarget.select()} className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} placeholder="Offer code" />}
          <input value={offerIn} onChange={e => setOfferIn(e.target.value)} placeholder="Receiver: paste Offer P2P1… here" className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} />
          {answerOut && <input readOnly value={answerOut} onClick={e => e.currentTarget.select()} className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} placeholder="Answer code" />}
          <input value={answerIn} onChange={e => setAnswerIn(e.target.value)} placeholder="Sender: paste Answer P2P2… here" className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} />
        </div>
      )}

      {status && <p className="text-[11px] font-semibold text-[#25503f] dark:text-[#a8e6c5]">{status}</p>}
    </div>
  );
}
