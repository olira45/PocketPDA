import { useState, type ReactNode } from 'react';
import { Bell, Calendar as CalendarIcon, CheckSquare } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { addDaysIso, type TimeHorizonChoice } from '../lib/schedule-unified';

interface HorizonRoutePickerProps {
  todayIso: string;
  onSelect: (horizon: TimeHorizonChoice, dateIso?: string) => void;
  compact?: boolean;
  isDark?: boolean;
  extraButtons?: ReactNode;
}

export function HorizonRoutePicker({
  todayIso,
  onSelect,
  compact = false,
  isDark = false,
  extraButtons,
}: HorizonRoutePickerProps) {
  const { t } = useI18n();
  const [pickingDate, setPickingDate] = useState(false);
  const [dateVal, setDateVal] = useState(() => addDaysIso(todayIso, 2));

  const pad = compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-[11px]';
  const inputCls = isDark
    ? 'border-white/20 bg-[#121c17] text-[#e6e4d8]'
    : 'border-[#d6d0be] bg-white text-[#263e37]';

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => {
          setPickingDate(false);
          onSelect('today-task');
        }}
        className={`inline-flex items-center gap-1 rounded-lg bg-[#b45309] font-semibold text-white transition hover:opacity-90 ${pad}`}
      >
        <CheckSquare size={11} /> {t('todayTaskChoice')}
      </button>

      <button
        type="button"
        onClick={() => {
          setPickingDate(false);
          onSelect('tomorrow-reminder');
        }}
        className={`inline-flex items-center gap-1 rounded-lg bg-[#9f4e3f] font-semibold text-white transition hover:opacity-90 ${pad}`}
      >
        <Bell size={11} /> {t('tomorrowReminderChoice')}
      </button>

      {!pickingDate ? (
        <button
          type="button"
          onClick={() => setPickingDate(true)}
          className={`inline-flex items-center gap-1 rounded-lg bg-[#45695a] font-semibold text-white transition hover:opacity-90 ${pad}`}
        >
          <CalendarIcon size={11} /> {t('pickDateCalendarChoice')}
        </button>
      ) : (
        <span className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#45695a]/40 bg-[#45695a]/10 px-1.5 py-0.5">
          <input
            type="date"
            value={dateVal}
            min={todayIso}
            onChange={e => setDateVal(e.target.value)}
            className={`rounded border px-1.5 py-0.5 text-[11px] outline-none ${inputCls}`}
          />
          <button
            type="button"
            onClick={() => {
              onSelect('calendar-date', dateVal);
              setPickingDate(false);
            }}
            className="rounded-md bg-[#45695a] px-2 py-0.5 text-[10px] font-semibold text-white"
          >
            {t('save')}
          </button>
          <button
            type="button"
            onClick={() => setPickingDate(false)}
            className="px-1 text-[10px] opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </span>
      )}

      {extraButtons}
    </div>
  );
}
