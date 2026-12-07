import { useState } from 'react';
import { BarChart3, RotateCcw, Share2, X } from 'lucide-react';
import { toLocalDateIso } from '../lib/pda-db';
import { useTheme } from '../lib/theme';
import {
  FEATURE_LABELS,
  buildUsageSummaryText,
  formatDurationCompact,
  loadUsageStore,
  resetUsageStore,
  type TrackedFeature,
} from '../lib/usage-tracker';

interface UsageInsightsModalProps {
  onClose: () => void;
  onShareSummary?: (title: string, text: string) => void;
}

export default function UsageInsightsModal({ onClose, onShareSummary }: UsageInsightsModalProps) {
  const { isDark } = useTheme();
  const [store, setStore] = useState(loadUsageStore);
  const today = toLocalDateIso();
  const todayMap = store.dailyByDate[today] || {};

  const rows = (Object.keys(FEATURE_LABELS) as TrackedFeature[])
    .map(f => ({
      id: f,
      label: FEATURE_LABELS[f],
      total: store.totalByFeature[f] || 0,
      today: todayMap[f] || 0,
    }))
    .sort((a, b) => b.total - a.total);

  const totalAll = rows.reduce((acc, r) => acc + r.total, 0);
  const todayAll = rows.reduce((acc, r) => acc + r.today, 0);
  const top = rows[0];
  const maxSec = Math.max(1, top?.total || 1);

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 size={18} className="text-[#45695a]" />
            <div>
              <h2 className="font-display text-lg">Usage Insights</h2>
              <p className={`text-[10px] ${subText}`}>On-device active time tracker · pauses when idle or backgrounded</p>
            </div>
          </div>
          <button type="button" aria-label="Close Usage Insights" onClick={onClose} className="rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>Total Active</p>
            <p className="mt-0.5 font-display text-lg">{formatDurationCompact(totalAll)}</p>
          </div>
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>Today</p>
            <p className="mt-0.5 font-display text-lg">{formatDurationCompact(todayAll)}</p>
          </div>
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>Most Used</p>
            <p className="mt-1 truncate text-xs font-bold text-[#45695a]">{top && top.total > 0 ? top.label.split('&')[0].trim() : '—'}</p>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5 text-xs">
          {rows.map(r => {
            const pct = Math.round((r.total / maxSec) * 100);
            return (
              <div key={r.id} className="rounded-2xl border border-current/12 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{r.label}</span>
                  <span className={subText}>
                    <strong>{formatDurationCompact(r.total)}</strong>
                    {r.today > 0 ? ` · ${formatDurationCompact(r.today)} today` : ''}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-current/10">
                  <div className="h-full rounded-full bg-[#45695a]" style={{ width: `${Math.max(r.total > 0 ? 4 : 0, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-3">
          <button
            type="button"
            onClick={() => {
              resetUsageStore();
              setStore(loadUsageStore());
            }}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold"
          >
            <RotateCcw size={12} /> Reset Stats
          </button>
          {onShareSummary && (
            <button
              type="button"
              onClick={() => onShareSummary('Pocket PDA Usage Insights', buildUsageSummaryText())}
              className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              <Share2 size={12} /> Share Report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
