import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Cloud, Copy, KeyRound, Link2, QrCode, RefreshCw, ShieldCheck, Unlink, WifiOff } from 'lucide-react';
import {
  generateLiveSyncKey,
  linkLiveSyncDevice,
  loadLiveSyncKey,
  normalizeLiveSyncKey,
  subscribeLiveSyncStatus,
  syncNowLive,
  unlinkLiveSyncDevice,
  type LiveSyncStatus,
} from '../lib/live-sync';
import { generateQrSvg } from '../lib/qr-code';
import { useTheme } from '../lib/theme';

interface LiveSyncCardProps {
  onSyncApplied?: (msg: string) => void;
}

export function LiveSyncCard({ onSyncApplied }: LiveSyncCardProps) {
  const { isDark } = useTheme();
  const [syncStatus, setSyncStatus] = useState<LiveSyncStatus>(() => ({
    linked: Boolean(loadLiveSyncKey()),
    state: loadLiveSyncKey() ? 'connecting' : 'unlinked',
    lastSyncedAt: null,
    lastError: '',
    deviceId: '',
  }));
  const [savedKey, setSavedKey] = useState(() => loadLiveSyncKey());
  const [joinInput, setJoinInput] = useState('');
  const [showPairQr, setShowPairQr] = useState(false);
  const [copied, setCopied] = useState<'idle' | 'copied' | 'selected'>('idle');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const keyInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => subscribeLiveSyncStatus(setSyncStatus), []);

  const qrSvg = useMemo(() => {
    if (!savedKey) return '';
    try {
      return generateQrSvg(savedKey, 200);
    } catch {
      return '';
    }
  }, [savedKey]);

  const cardCls = isDark
    ? 'border-[#84c9a8]/40 bg-[#1a2e25] text-[#f0f3ec]'
    : 'border-[#45695a]/35 bg-[#f2f7f3] text-[#1f352d]';
  const subCls = isDark ? 'text-[#c2d4c8]' : 'text-[#496056]';
  const inputCls = isDark
    ? 'border-white/25 bg-[#111c17] text-[#f3f2ea] placeholder:text-[#96aaa0]'
    : 'border-[#c9d6cc] bg-white text-[#1f352d] placeholder:text-[#7c8e85]';
  const outlineBtn = isDark
    ? 'border-white/30 bg-white/[0.06] text-[#eef2ec] hover:bg-white/[0.12]'
    : 'border-[#45695a]/35 bg-white text-[#223932] hover:bg-[#edf3ee]';

  async function copyKeyReliable(text: string) {
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    await new Promise<void>(resolve => {
      window.requestAnimationFrame(() => {
        const el = keyInputRef.current;
        if (el) {
          el.focus();
          el.select();
          el.setSelectionRange(0, text.length);
          if (!ok) {
            try {
              ok = document.execCommand('copy');
            } catch {
              ok = false;
            }
          }
        }
        resolve();
      });
    });
    setCopied(ok ? 'copied' : 'selected');
    window.setTimeout(() => setCopied('idle'), 3000);
  }

  async function handleEnableNewKey() {
    setBusy(true);
    setFeedback('');
    try {
      const freshKey = generateLiveSyncKey();
      const st = await linkLiveSyncDevice(freshKey);
      setSavedKey(freshKey);
      setShowPairQr(true);
      setFeedback(
        st.state === 'error'
          ? `Sync Key saved locally, waiting to connect: ${st.lastError}`
          : 'Live Encrypted Sync enabled! Scan this QR code or paste this Sync Key once on your other device.'
      );
    } catch (e) {
      setFeedback((e as Error).message || 'Could not enable Live Sync.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinExisting() {
    const norm = normalizeLiveSyncKey(joinInput);
    if (!norm) {
      setFeedback('Enter a valid Sync Key (format: PPDA-XXXX-XXXX-…).');
      return;
    }
    setBusy(true);
    setFeedback('');
    try {
      const st = await linkLiveSyncDevice(norm);
      setSavedKey(norm);
      setJoinInput('');
      setShowPairQr(false);
      if (st.state === 'error') {
        setFeedback(`Device linked, retrying connection: ${st.lastError}`);
      } else {
        const msg = 'Device linked forever! Newer encrypted items merged cleanly from Cloudflare.';
        setFeedback(msg);
        onSyncApplied?.(msg);
      }
    } catch (e) {
      setFeedback((e as Error).message || 'Could not link device.');
    } finally {
      setBusy(false);
    }
  }

  async function handleManualSyncNow() {
    setBusy(true);
    setFeedback('');
    try {
      const st = await syncNowLive({ fullPull: true, pushAllAfterPull: true });
      if (st.state === 'error') {
        setFeedback(st.lastError);
      } else {
        const msg = 'Pulled newer changes & pushed encrypted updates cleanly.';
        setFeedback(msg);
        onSyncApplied?.(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  function handleUnlink() {
    unlinkLiveSyncDevice();
    setSavedKey('');
    setShowPairQr(false);
    setFeedback('Unlinked this device from Live Sync. All your local books, notes, and schedules remain untouched.');
  }

  const lastSyncedLabel = syncStatus.lastSyncedAt
    ? new Date(syncStatus.lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : 'Not synced yet';

  return (
    <div data-testid="card-live-cloud-sync" className={`space-y-3 rounded-2xl border p-4 text-xs shadow-sm ${cardCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#45695a] text-white">
            <Cloud size={16} />
          </span>
          <div>
            <p className="text-sm font-bold leading-tight">Link Once, Pick Up Anywhere (Live Sync)</p>
            <p className={`text-[11px] ${subCls}`}>
              Zero-knowledge AES-256-GCM encrypted · $0 Free Cloudflare SQLite Locker
            </p>
          </div>
        </div>

        {syncStatus.linked && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              syncStatus.state === 'live'
                ? 'bg-emerald-600/20 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200'
                : syncStatus.state === 'offline'
                  ? 'bg-amber-600/20 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200'
                  : 'bg-[#45695a]/20 text-[#264b3b] dark:text-[#b4e8cb]'
            }`}
          >
            {syncStatus.state === 'offline' ? <WifiOff size={11} /> : <ShieldCheck size={11} />}
            {syncStatus.state === 'live'
              ? `Live · ${lastSyncedLabel}`
              : syncStatus.state === 'syncing'
                ? 'Syncing…'
                : syncStatus.state === 'offline'
                  ? 'Offline (Queued)'
                  : 'Connected'}
          </span>
        )}
      </div>

      {!savedKey ? (
        <div className="space-y-2.5">
          <p className={`text-[11px] leading-relaxed ${subCls}`}>
            Pair your Pixel and Pixelbook Go <strong>one single time</strong>. Conversations with Wednesday, Today&apos;s schedule/tasks/reminders, notes, Stillness logs, and reading page numbers stay encrypted and synced live—even if your phone battery dies before class. Heavy PDF books stay local.
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnableNewKey()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#3a5c4e] disabled:opacity-50"
          >
            <KeyRound size={14} /> {busy ? 'Setting Up Encrypted Vault…' : 'Create Private Sync Key & Enable Live Sync'}
          </button>

          <div className="border-t border-current/15 pt-2.5">
            <p className="mb-1.5 text-[11px] font-semibold">Already enabled on another device? Paste your Sync Key once:</p>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={joinInput}
                onChange={e => setJoinInput(e.target.value)}
                placeholder="PPDA-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                className={`min-w-0 flex-1 rounded-xl border px-3 py-2 font-mono text-[11px] outline-none ${inputCls}`}
              />
              <button
                type="button"
                disabled={busy || !joinInput.trim()}
                onClick={() => void handleJoinExisting()}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-45"
              >
                <Link2 size={13} /> Link
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <p className={`text-[11px] leading-relaxed ${subCls}`}>
            Encrypted end-to-end before leaving this device. Pulls newer remote items first on wake so a sleeping laptop never overwrites newer Pixel edits.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleManualSyncNow()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 font-semibold text-white shadow-sm hover:bg-[#3a5c4e] disabled:opacity-50"
            >
              <RefreshCw size={12} className={busy || syncStatus.state === 'syncing' ? 'animate-spin' : ''} /> Sync Now
            </button>

            <button
              type="button"
              onClick={() => setShowPairQr(v => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold ${outlineBtn}`}
            >
              <QrCode size={13} /> {showPairQr ? 'Hide Pairing Key & QR' : 'Pair Another Device (QR / Key)'}
            </button>

            <button
              type="button"
              onClick={handleUnlink}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold opacity-80 hover:opacity-100 ${outlineBtn}`}
            >
              <Unlink size={12} /> Unlink
            </button>
          </div>

          {showPairQr && (
            <div className={`space-y-2.5 rounded-2xl border p-3 ${isDark ? 'border-white/20 bg-[#122019]' : 'border-[#45695a]/25 bg-white'}`}>
              <p className="text-[11px] font-bold">Your Private Sync Key (Keep Private — Never Leaves Your Devices)</p>
              <div className="flex gap-1.5">
                <input
                  ref={keyInputRef}
                  readOnly
                  value={savedKey}
                  onClick={e => e.currentTarget.select()}
                  className={`min-w-0 flex-1 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] outline-none ${inputCls}`}
                />
                <button
                  type="button"
                  onClick={() => void copyKeyReliable(savedKey)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-white ${
                    copied === 'copied' ? 'bg-[#2c7a56]' : 'bg-[#45695a]'
                  }`}
                >
                  {copied !== 'idle' ? <Check size={12} /> : <Copy size={12} />}
                  {copied === 'copied' ? 'Copied!' : copied === 'selected' ? 'Selected!' : 'Copy Key'}
                </button>
              </div>
              {qrSvg && (
                <div className="flex flex-col items-center gap-1.5 pt-1 text-center">
                  <div
                    className="inline-block rounded-2xl bg-white p-3.5 shadow-md ring-1 ring-black/10"
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                  />
                  <p className={`text-[10px] ${subCls}`}>
                    Scan or paste this Sync Key once in Settings → Link Existing Device on your Pixel or Pixelbook Go.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {(feedback || syncStatus.lastError) && (
        <p className="text-[11px] font-semibold text-[#25503f] dark:text-[#a8e6c5]">
          {feedback || syncStatus.lastError}
        </p>
      )}
    </div>
  );
}
