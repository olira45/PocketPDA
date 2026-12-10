import { useState } from 'react';
import { CheckCircle2, Copy, Mail, MessageSquare, Send, ShieldCheck, X } from 'lucide-react';
import { APP_VERSION } from '../lib/pda-db';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { loadOtaOrigin } from '../lib/update-checker';
import { buildFeedbackExportPayload } from '../lib/export-bridge';
import { ExportBridgeButton } from './ExportBridgeButton';
import type { SharePayload } from './ShareSheetModal';

interface FeedbackModalProps {
  currentRoom: string;
  onClose: () => void;
  onShare?: (payload: SharePayload) => void;
}

export default function FeedbackModal({ currentRoom, onClose, onShare }: FeedbackModalProps) {
  const { lang } = useI18n();
  const { themeMode, isDark } = useTheme();
  const [category, setCategory] = useState<'bug' | 'layout' | 'idea' | 'praise'>('bug');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');

  const safeContext = {
    room: currentRoom || 'Home',
    version: `v${APP_VERSION}`,
    theme: themeMode,
    lang,
  };

  async function sendToFounderDropbox() {
    const clean = message.trim();
    if (!clean) {
      setErr('Please type a quick note first.');
      return;
    }
    setBusy(true);
    setErr('');
    setStatus('');
    try {
      const origin = loadOtaOrigin().replace(/\/+$/, '');
      const resp = await fetch(`${origin}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          message: clean,
          context: safeContext,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as { ok?: boolean; id?: string };
      if (!json.ok) throw new Error('Dropbox rejected submission');
      setStatus(`Sent to Omar's Founder Dropbox (${json.id || 'saved'}). Thank you for testing!`);
      setMessage('');
    } catch {
      setErr('Could not reach Founder Dropbox right now (offline?). Tap Email olira@cbu.edu or Copy instead.');
    } finally {
      setBusy(false);
    }
  }

  function emailFounder() {
    const subject = `[Pocket PDA ${safeContext.version}] Tester Feedback (${category})`;
    const body = [
      `Category: ${category}`,
      `Context: Room=${safeContext.room} | Version=${safeContext.version} | Theme=${safeContext.theme} | Lang=${safeContext.lang}`,
      '',
      message.trim() || '(Write your notes here)',
    ].join('\n');
    window.location.href = `mailto:olira@cbu.edu?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus('Opened email draft addressed to olira@cbu.edu.');
  }

  async function copyFeedback() {
    const text = `[Pocket PDA ${safeContext.version} · ${category}]\nRoom: ${safeContext.room} | Theme: ${safeContext.theme} | Lang: ${safeContext.lang}\n\n${message.trim()}`;
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied feedback + safe context to clipboard.');
    } catch {
      setErr('Could not copy automatically.');
    }
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        data-testid="modal-tester-feedback"
        onClick={e => e.stopPropagation()}
        className={`max-h-[90dvh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-[#45695a]" />
            <div>
              <h2 className="font-display text-lg font-bold">Tester Feedback</h2>
              <p className="text-[11px] opacity-75">Send bug reports or ideas straight to Omar</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 p-2.5 text-[11px]">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[#45695a]" />
          <div>
            <p className="font-bold">Privacy Guard Active</p>
            <p className="opacity-85">
              Auto-attaches only: <strong>{safeContext.room}</strong> · <strong>{safeContext.version}</strong> ·{' '}
              <strong>{safeContext.theme}</strong> · <strong>{safeContext.lang.toUpperCase()}</strong>. Never attaches private notes, tasks, or keys.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 text-[11px] font-bold">
          {(
            [
              ['bug', 'Bug'],
              ['layout', 'Layout'],
              ['idea', 'Idea'],
              ['praise', 'Praise'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCategory(id)}
              className={`rounded-xl border py-1.5 transition ${
                category === id ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20 opacity-80'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <textarea
          rows={4}
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="What happened, or what would feel smoother?"
          className={`w-full rounded-xl border p-3 text-xs outline-none ${inputCls}`}
        />

        {status && (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 size={14} /> {status}
          </p>
        )}
        {err && (
          <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {err}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            disabled={busy}
            data-testid="button-send-feedback-dropbox"
            onClick={() => void sendToFounderDropbox()}
            className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2.5 font-bold text-white shadow-sm hover:bg-[#375548] disabled:opacity-50"
          >
            <Send size={13} /> {busy ? 'Sending…' : "Send to Founder's Dropbox"}
          </button>
          <button
            type="button"
            onClick={emailFounder}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5"
          >
            <Mail size={13} /> Email olira@cbu.edu
          </button>
          <button
            type="button"
            onClick={() => void copyFeedback()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5"
          >
            <Copy size={13} /> Copy Feedback
          </button>
        </div>

        {onShare && (
          <div className="flex justify-end border-t border-current/10 pt-2">
            <ExportBridgeButton
              compact
              onSelectFormat={format => {
                onClose();
                onShare(
                  buildFeedbackExportPayload({
                    category,
                    message: message.trim() || '(No message entered)',
                    context: safeContext,
                    format,
                    dateIso: new Date().toISOString().slice(0, 10),
                  })
                );
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
