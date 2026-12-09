import { useState } from 'react';
import { RotateCcw, Share2 } from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { toLocalDateIso } from '../lib/pda-db';
import { useI18n } from '../lib/i18n';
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
  const { t } = useI18n();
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
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('usageTitle')]}
      title={t('usageTitle')}
      subtitle={t('usageSubtitle')}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-3xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >

        <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>{t('totalActive')}</p>
            <p className="mt-0.5 font-display text-lg">{formatDurationCompact(totalAll)}</p>
          </div>
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>{t('todayLabel')}</p>
            <p className="mt-0.5 font-display text-lg">{formatDurationCompact(todayAll)}</p>
          </div>
          <div className="rounded-2xl border border-current/15 p-2.5">
            <p className={`text-[10px] font-bold uppercase ${subText}`}>{t('mostUsed')}</p>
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
    </SpatialRoomShell>
  );
}
