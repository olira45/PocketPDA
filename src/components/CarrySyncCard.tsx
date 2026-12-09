import { useRef, useState } from 'react';
import { Check, Copy, Radio, Upload } from 'lucide-react';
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
import { useTheme } from '../lib/theme';

interface CarrySyncCardProps {
  books?: Book[];
  onRestored: (msg: string) => void;
}

export function CarrySyncCard({ books, onRestored }: CarrySyncCardProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [syncCodeInput, setSyncCodeInput] = useState('');
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState(false);
  const [p2pOpen, setP2pOpen] = useState(false);
  const [offerOut, setOfferOut] = useState('');
  const [offerIn, setOfferIn] = useState('');
  const [answerOut, setAnswerOut] = useState('');
  const [answerIn, setAnswerIn] = useState('');
  const peerRef = useRef<PeerSyncSession | null>(null);

  const shelfMarks = loadShelfBookmarks();
  const inputCls = isDark ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]' : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  async function handleCopySyncCode() {
    setStatus('');
    try {
      const res = await createCarryAnywhereSyncCode(books);
      await navigator.clipboard?.writeText(res.code).catch(() => {});
      setSyncCodeInput(res.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
      setStatus(`Sync Code ready (${(res.bytes / 1024).toFixed(1)} KB, includes ${res.booksCount} book bookmarks).`);
    } catch (e) {
      setStatus((e as Error).message || 'Could not generate Sync Code.');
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
    <div className="space-y-2.5 rounded-2xl border border-[#45695a]/30 bg-[#45695a]/[0.06] p-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">{t('crossDeviceSyncTitle')}</p>
        {shelfMarks.length > 0 && (
          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">
            {shelfMarks.length} {t('booksCountWord')} bookmarks
          </span>
        )}
      </div>
      <p className="text-[11px] opacity-80">{t('crossDeviceSyncSub')}</p>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void handleCopySyncCode()} className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 font-semibold text-white">
          {copied ? <Check size={13} /> : <Copy size={13} />} {t('copySyncCode')}
        </button>
        <button type="button" onClick={() => void handleImportSyncCode()} disabled={!syncCodeInput.trim()} className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3.5 py-1.5 font-semibold disabled:opacity-45">
          <Upload size={13} /> {t('importSyncCode')}
        </button>
        <button type="button" onClick={() => setP2pOpen(v => !v)} className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3.5 py-1.5 font-semibold">
          <Radio size={13} /> {t('p2pWirelessSync')}
        </button>
      </div>

      <textarea
        rows={2}
        value={syncCodeInput}
        onChange={e => setSyncCodeInput(e.target.value)}
        placeholder={t('pasteSyncCodePlaceholder')}
        className={`w-full rounded-xl border p-2 font-mono text-[10px] outline-none ${inputCls}`}
      />

      {p2pOpen && (
        <div className="space-y-2 rounded-xl border border-current/15 p-2.5 text-[11px]">
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => void ensurePeer().createOfferCode().then(setOfferOut).catch(e => setStatus(String(e)))} className="rounded-full bg-[#45695a] px-2.5 py-1 font-semibold text-white">
              {t('createOfferCode')}
            </button>
            <button type="button" disabled={!offerIn.trim()} onClick={() => void ensurePeer().acceptOfferAndCreateAnswerCode(offerIn).then(setAnswerOut).catch(e => setStatus(String(e)))} className="rounded-full border border-current/25 px-2.5 py-1 font-semibold disabled:opacity-45">
              {t('acceptOfferCreateAnswer')}
            </button>
            <button type="button" disabled={!answerIn.trim() || !peerRef.current} onClick={() => void peerRef.current?.acceptAnswerCode(answerIn).catch(e => setStatus(String(e)))} className="rounded-full border border-current/25 px-2.5 py-1 font-semibold disabled:opacity-45">
              {t('finishP2pConnect')}
            </button>
          </div>
          {offerOut && <input readOnly value={offerOut} onClick={e => e.currentTarget.select()} className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} placeholder="Offer code" />}
          <input value={offerIn} onChange={e => setOfferIn(e.target.value)} placeholder="Receiver: paste Offer P2P1… here" className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} />
          {answerOut && <input readOnly value={answerOut} onClick={e => e.currentTarget.select()} className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} placeholder="Answer code" />}
          <input value={answerIn} onChange={e => setAnswerIn(e.target.value)} placeholder="Sender: paste Answer P2P2… here" className={`w-full rounded-lg border px-2 py-1 font-mono text-[10px] ${inputCls}`} />
        </div>
      )}

      {status && <p className="text-[11px] font-semibold text-[#2f5d4b] dark:text-[#9ad4b5]">{status}</p>}
    </div>
  );
}
