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

  function openDesktopWindow() {
    if (typeof window === 'undefined') return;
    const pop = window.open(
      '/?tab=today',
      'PocketPdaMiniWidget',
      'width=360,height=320,menubar=no,toolbar=no,location=no,status=no'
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
