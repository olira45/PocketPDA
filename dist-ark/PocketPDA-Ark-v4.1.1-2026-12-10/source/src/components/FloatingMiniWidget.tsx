import React, { useEffect, useState } from 'react';
import { BookOpen, Camera, ExternalLink, FileText, Sparkles, X } from 'lucide-react';
import { computeFrameWidgetSummary, loadFrameState, saveMiniWidgetPopped, type FrameState } from '../lib/modular-frame';
import { useTheme } from '../lib/theme';

interface FloatingMiniWidgetProps {
  nextTaskTitle?: string;
  onSnapScan: () => void;
  onQuickNote: () => void;
  onOpenWednesday: () => void;
  onOpenBible: () => void;
}

export const FloatingMiniWidget: React.FC<FloatingMiniWidgetProps> = ({
  nextTaskTitle,
  onSnapScan,
  onQuickNote,
  onOpenWednesday,
  onOpenBible,
}) => {
  const { isDark } = useTheme();
  const [frame, setFrame] = useState<FrameState>(loadFrameState);
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    const refresh = () => setFrame(loadFrameState());
    window.addEventListener('pocket-frame-changed', refresh);
    window.addEventListener('pocket-live-sync-applied', refresh);
    return () => {
      window.removeEventListener('pocket-frame-changed', refresh);
      window.removeEventListener('pocket-live-sync-applied', refresh);
    };
  }, []);

  let palmSolved = 0;
  let palmSymbols = 0;
  try {
    const raw = localStorage.getItem('pocket-palm-folio-trilogy-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { solvedTrials?: Record<number, boolean>; unlockedSymbols?: string[] };
      palmSolved = Object.values(parsed.solvedTrials || {}).filter(Boolean).length;
      palmSymbols = Array.isArray(parsed.unlockedSymbols) ? parsed.unlockedSymbols.length : 0;
    }
  } catch {}

  const summary = computeFrameWidgetSummary(frame, { nextTaskTitle, palmSolved, palmSymbols });

  async function openDesktopWindow() {
    if (typeof window === 'undefined') return;
    const launchAction = (query: string) => {
      try {
        window.focus();
        window.history.pushState({}, '', query);
        window.dispatchEvent(new PopStateEvent('popstate'));
      } catch {
        window.location.href = query;
      }
    };
    const docPip = (window as unknown as {
      documentPictureInPicture?: { requestWindow: (opts: { width: number; height: number }) => Promise<Window> };
    }).documentPictureInPicture;
    if (docPip?.requestWindow) {
      try {
        const pipWin = await docPip.requestWindow({ width: 320, height: 220 });
        pipWin.document.title = 'Pocket PDA · Desk Frame';
        pipWin.document.body.style.cssText = 'margin:0;padding:12px;font-family:system-ui,sans-serif;background:#f6f4ec;color:#263e37;';
        const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
        pipWin.document.body.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <strong style="font-size:12px;letter-spacing:.05em;text-transform:uppercase;">Pocket PDA · ${esc(summary.badge)}</strong>
          </div>
          <p style="margin:8px 0 12px;font-size:12px;line-height:1.4;opacity:.9;">${esc(summary.body)}</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <button id="pip-scan" style="padding:7px;border:0;border-radius:10px;background:#45695a;color:#fff;font-weight:700;font-size:11px;cursor:pointer;">Snap &amp; Scan</button>
            <button id="pip-note" style="padding:7px;border:1px solid #c7c1ae;border-radius:10px;background:#fffdf7;color:#263e37;font-weight:700;font-size:11px;cursor:pointer;">Quick Note</button>
            <button id="pip-wed" style="padding:7px;border:1px solid #c7c1ae;border-radius:10px;background:#fffdf7;color:#263e37;font-weight:700;font-size:11px;cursor:pointer;">Wednesday</button>
            <button id="pip-bible" style="padding:7px;border:1px solid #c7c1ae;border-radius:10px;background:#fffdf7;color:#263e37;font-weight:700;font-size:11px;cursor:pointer;">Bible</button>
          </div>
        `;
        pipWin.document.getElementById('pip-scan')?.addEventListener('click', () => launchAction('/?action=scan-note'));
        pipWin.document.getElementById('pip-note')?.addEventListener('click', () => launchAction('/?action=quick-note'));
        pipWin.document.getElementById('pip-wed')?.addEventListener('click', () => launchAction('/?action=wednesday'));
        pipWin.document.getElementById('pip-bible')?.addEventListener('click', () => launchAction('/?action=bible'));
        return;
      } catch {}
    }
    const pop = window.open(
      '/?mini=1',
      'PocketPdaMiniWidget',
      'width=340,height=260,menubar=no,toolbar=no,location=no,status=no'
    );
    if (pop) pop.focus();
  }

  return (
    <aside
      data-testid="floating-corner-mini-widget"
      className={`fixed bottom-4 left-4 z-[45] w-[min(86vw,290px)] rounded-2xl border p-3 shadow-2xl backdrop-blur-md transition ${
        isDark
          ? 'border-white/20 bg-[#18261f]/95 text-[#e6e4d8]'
          : 'border-[#dcd7c5] bg-[#fffdf7]/95 text-[#263e37]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMinimized(m => !m)}
          className="flex min-w-0 items-center gap-1.5 text-left"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#45695a]" />
          <span className="truncate text-[11px] font-black uppercase tracking-wider">
            Pocket PDA · {summary.badge}
          </span>
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openDesktopWindow}
            title="Pop out desktop window (Pixelbook)"
            className="rounded-md p-1 opacity-70 hover:bg-black/10 hover:opacity-100"
          >
            <ExternalLink size={12} />
          </button>
          <button
            type="button"
            onClick={() => saveMiniWidgetPopped(false)}
            title="Dock mini-widget back into Today screen"
            className="rounded-md p-1 opacity-70 hover:bg-black/10 hover:opacity-100"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          <p className="mt-1.5 line-clamp-2 text-xs leading-snug opacity-85">{summary.body}</p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={onSnapScan}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#45695a] px-2 py-1.5 text-white hover:bg-[#375548]"
            >
              <Camera size={11} /> Snap &amp; Scan
            </button>
            <button
              type="button"
              onClick={onQuickNote}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-current/20 px-2 py-1.5 hover:bg-black/5"
            >
              <FileText size={11} /> Quick Note
            </button>
            <button
              type="button"
              onClick={onOpenWednesday}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-current/20 px-2 py-1.5 hover:bg-black/5"
            >
              <Sparkles size={11} /> Wednesday
            </button>
            <button
              type="button"
              onClick={onOpenBible}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-current/20 px-2 py-1.5 hover:bg-black/5"
            >
              <BookOpen size={11} /> Bible
            </button>
          </div>
        </>
      )}
    </aside>
  );
};
