import { useI18n } from '../lib/i18n';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Bell, Calendar as CalendarIcon, Wind, Check, CheckSquare, ChevronDown, ChevronLeft, ChevronRight,
  Clock, Layers, LocateFixed, Pencil, Plus, Trash2, Upload, X,
} from 'lucide-react';
import { SpatialRoomShell, SlideOutCloset } from './SpatialRoomShell';
import {
  evaluateSabbathState,
  getMondayPreviewIso,
  grantSabbathEmergencyOverride,
  type SabbathState,
} from '../lib/sabbath';
import type { EventCategory, PdaEvent, PdaStore, PdaTask, ReminderKind, ReminderRepeat, TaskPriority } from '../lib/pda-db';
import { PRAYER_TEMPLATES } from '../lib/bible-prayer';
import {
  SCHEDULE_LAYER_META, addDaysIso, assignOverlapColumns, getMonthDayMarkers,
  getUnscheduledTasks, getWeekDates, localDateIsoFromDate, projectScheduleRange,
  projectUnifiedDayItems, type ScheduleFilterLayer, type ScheduleViewMode, type UnifiedDayItem,
} from '../lib/schedule-unified';
import { shouldIgnoreKeyboardShortcut } from '../lib/keyboard-hub';
import { useTheme } from '../lib/theme';

const HOUR_HEIGHT_PX = 52;
const VIEW_OPTIONS: ReadonlyArray<[ScheduleViewMode, string]> = [
  ['schedule', 'Schedule'], ['day', 'Day'], ['three-day', '3-Day'], ['week', 'Week'], ['month', 'Month'],
];

type RoomDoor = 'calendar' | 'tasks' | 'reminders';

export interface CalendarRoomProps {
  store: PdaStore;
  todayIso: string;
  selectedDate: string;
  initialSubTab?: 'calendar' | 'tasks' | 'reminders';
  onSelectDate: (iso: string) => void;
  onBack: () => void;
  onSaveEvent: (ev: Partial<PdaEvent>, withReminder: boolean) => void;
  onDeleteEvent: (id: string) => void;
  onSaveTask: (task: Partial<PdaTask>) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onSaveReminder: (rem: { id?: string; title: string; body: string; date: string; time: string; repeat: ReminderRepeat; kind: ReminderKind }) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onAddPresetReminder: (preset: 'daily-reading' | 'gentle-nudge' | 'focus-break' | 'hydrate-break') => void;
  onEnablePrayers: () => void;
  onSyncPrayerGps: () => void;
  prayerLocLabel: string;
  locBusy: boolean;
  isAndroid: boolean;
  importingCal: boolean;
  onImportPhoneCal: () => void;
  onImportCalFile: (files: FileList | null) => void;
  onImportTasksFile: (files: FileList | null) => void;
  onDownloadIcs: (item: UnifiedDayItem) => void;
}

export function CalendarRoom(props: CalendarRoomProps) {
  const { store, todayIso, selectedDate, initialSubTab = 'calendar', onSelectDate, onBack } = props;
  const { isDark } = useTheme();
  const [roomDoor, setRoomDoor] = useState<RoomDoor>(initialSubTab);
  const [viewMode, setViewMode] = useState<ScheduleViewMode>('week');
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [closetOpen, setClosetOpen] = useState(false);
  const [anytimeOpen, setAnytimeOpen] = useState(false);
  const [allDayExpanded, setAllDayExpanded] = useState(false);
  const [enabledLayers, setEnabledLayers] = useState<Set<ScheduleFilterLayer>>(
    () => new Set(SCHEDULE_LAYER_META.map(l => l.id))
  );
  const [showPrayerLayer, setShowPrayerLayer] = useState(false);
  const [detailItem, setDetailItem] = useState<UnifiedDayItem | null>(null);
  const [sabbathState, setSabbathState] = useState<SabbathState>(() => evaluateSabbathState());

  useEffect(() => {
    const refresh = () => setSabbathState(evaluateSabbathState());
    window.addEventListener('pocket-sabbath-changed', refresh);
    window.addEventListener('pocket-quiet-focus-changed', refresh);
    return () => {
      window.removeEventListener('pocket-sabbath-changed', refresh);
      window.removeEventListener('pocket-quiet-focus-changed', refresh);
    };
  }, []);

  // Tasks Side Door inline state
  const [taskFilter, setTaskFilter] = useState<'open' | 'completed' | 'all'>('open');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState(selectedDate);
  const [newTaskTime, setNewTaskTime] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('medium');
  const [newTaskWithAlarm, setNewTaskWithAlarm] = useState(false);

  // Reminders Side Door inline state
  const [newRemTitle, setNewRemTitle] = useState('');
  const [newRemBody, setNewRemBody] = useState('');
  const [newRemDate, setNewRemDate] = useState(selectedDate);
  const [newRemTime, setNewRemTime] = useState('09:00');
  const [newRemRepeat, setNewRemRepeat] = useState<ReminderRepeat>('none');

  const [addSheet, setAddSheet] = useState<{
    tab: 'event' | 'task' | 'reminder';
    id?: string;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    category: EventCategory;
    priority: TaskPriority;
    repeat: ReminderRepeat;
    notes: string;
    location: string;
    withReminder: boolean;
  } | null>(null);

  const gridScrollRef = useRef<HTMLDivElement>(null);
  const autoScrolledViewRef = useRef<string | null>(null);
  const calFileRef = useRef<HTMLInputElement>(null);
  const taskFileRef = useRef<HTMLInputElement>(null);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    setRoomDoor(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (roomDoor !== 'calendar' || (viewMode !== 'day' && viewMode !== 'three-day' && viewMode !== 'week')) {
      autoScrolledViewRef.current = null;
      return;
    }
    if (autoScrolledViewRef.current === viewMode) return;
    const el = gridScrollRef.current;
    if (el) {
      const nowTop = (nowMinutes / 60) * HOUR_HEIGHT_PX;
      el.scrollTop = Math.max(0, Math.round(nowTop - 140));
      autoScrolledViewRef.current = viewMode;
    }
  }, [roomDoor, viewMode, nowMinutes]);

  const cardBg = isDark ? 'border-white/15 bg-[#1c2a24]' : 'border-[#e0dccb] bg-white/95';
  const surfaceBg = isDark ? '#15201b' : '#f6f4ec';
  const subText = isDark ? 'text-[#c2c9bf]' : 'text-[#5b6d65]';
  const inputCls = isDark ? 'border-white/20 bg-[#15201b] text-[#e6e4d8]' : 'border-[#d6d2c1] bg-white text-[#263e37]';

  const anchorDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  }, [selectedDate]);

  const monthLabel = anchorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const quickJumpMonths = useMemo(() => {
    const list: Array<{ label: string; iso: string; isCurrent: boolean }> = [];
    const baseYear = anchorDate.getFullYear();
    const baseMonth = anchorDate.getMonth();
    for (let offset = -1; offset <= 5; offset += 1) {
      const dt = new Date(baseYear, baseMonth + offset, 1, 12, 0, 0, 0);
      const isJan = dt.getMonth() === 0;
      list.push({
        label: isJan ? `${dt.getFullYear()} · Jan` : dt.toLocaleDateString(undefined, { month: 'short' }),
        iso: localDateIsoFromDate(dt),
        isCurrent: offset === 0,
      });
    }
    return list;
  }, [anchorDate]);

  const stepNav = (dir: -1 | 1) => {
    if (viewMode === 'day') onSelectDate(addDaysIso(selectedDate, dir));
    else if (viewMode === 'three-day') onSelectDate(addDaysIso(selectedDate, dir * 3));
    else if (viewMode === 'week' || viewMode === 'schedule') onSelectDate(addDaysIso(selectedDate, dir * 7));
    else {
      const dt = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + dir, 1, 12, 0, 0, 0);
      onSelectDate(localDateIsoFromDate(dt));
    }
  };

  const gridDays = useMemo(() => {
    if (viewMode === 'day') return [selectedDate];
    if (viewMode === 'three-day') return [selectedDate, addDaysIso(selectedDate, 1), addDaysIso(selectedDate, 2)];
    return getWeekDates(selectedDate);
  }, [viewMode, selectedDate]);

  const calendarStore = useMemo(
    () =>
      showPrayerLayer
        ? store
        : {
            ...store,
            reminders: store.reminders.filter(
              r => r.kind !== 'prayer' && !r.id.startsWith('prayer-')
            ),
          },
    [store, showPrayerLayer]
  );

  const unscheduledTasks = useMemo(() => getUnscheduledTasks(calendarStore), [calendarStore]);
  const scheduleDays = useMemo(
    () => (viewMode === 'schedule' ? projectScheduleRange(calendarStore, selectedDate, 21, enabledLayers) : []),
    [viewMode, calendarStore, selectedDate, enabledLayers]
  );

  const monthGrid = useMemo(() => {
    if (viewMode !== 'month') return { cells: [] as Array<{ iso?: string; day?: number }>, markers: new Map() };
    const year = anchorDate.getFullYear();
    const month0 = anchorDate.getMonth();
    const firstWeekday = new Date(year, month0, 1).getDay();
    const daysInMonth = new Date(year, month0 + 1, 0).getDate();
    const cells: Array<{ iso?: string; day?: number }> = [];
    for (let i = 0; i < firstWeekday; i += 1) cells.push({});
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, iso: `${year}-${String(month0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
    }
    return { cells, markers: getMonthDayMarkers(calendarStore, year, month0, enabledLayers) };
  }, [viewMode, anchorDate, calendarStore, enabledLayers]);

  const monthSelectedAgenda = useMemo(
    () => (viewMode === 'month' ? projectUnifiedDayItems(calendarStore, selectedDate, enabledLayers) : []),
    [viewMode, calendarStore, selectedDate, enabledLayers]
  );

  // Live badge counts & filtered lists for Side Doors
  const openTasksCount = useMemo(() => store.tasks.filter(t => !t.completed).length, [store.tasks]);
  const completedTasksCount = useMemo(() => store.tasks.filter(t => t.completed).length, [store.tasks]);
  const activeRemindersCount = useMemo(() => store.reminders.filter(r => r.enabled).length, [store.reminders]);

  const filteredTasks = useMemo(() => {
    const priorityRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return [...store.tasks]
      .filter(t => (taskFilter === 'open' ? !t.completed : taskFilter === 'completed' ? t.completed : true))
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const da = a.dueDate || '9999-12-31';
        const db = b.dueDate || '9999-12-31';
        if (da !== db) return da.localeCompare(db);
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [store.tasks, taskFilter]);

  const customReminders = useMemo(
    () =>
      [...store.reminders]
        .filter(r => r.kind !== 'prayer' && !r.id.startsWith('prayer-'))
        .sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.triggerAt - b.triggerAt),
    [store.reminders]
  );

  const openUnifiedCreate = (tab: 'event' | 'task' | 'reminder' = 'event') => {
    setAddSheet({
      tab,
      title: '',
      date: selectedDate,
      startTime: '09:00',
      endTime: '10:00',
      category: 'study',
      priority: 'medium',
      repeat: 'none',
      notes: '',
      location: '',
      withReminder: true,
    });
  };

  const openEditTask = (t: PdaTask) => {
    setAddSheet({
      tab: 'task',
      id: t.id,
      title: t.title,
      date: t.dueDate || selectedDate,
      startTime: t.dueTime || '',
      endTime: '10:00',
      category: 'study',
      priority: t.priority,
      repeat: 'none',
      notes: t.notes || '',
      location: '',
      withReminder: false,
    });
  };

  const openEditFromItem = (item: UnifiedDayItem) => {
    setDetailItem(null);
    if (item.eventRef) {
      const ev = item.eventRef;
      setAddSheet({
        tab: 'event', id: ev.id, title: ev.title, date: ev.date, startTime: ev.startTime,
        endTime: ev.endTime, category: ev.category, priority: 'medium', repeat: 'none',
        notes: ev.notes || '', location: ev.location || '', withReminder: true,
      });
    } else if (item.taskRef) {
      openEditTask(item.taskRef);
    } else if (item.reminderRef && !item.isPrayer) {
      const r = item.reminderRef;
      const d = new Date(r.triggerAt);
      setAddSheet({
        tab: 'reminder', id: r.id, title: r.title, date: localDateIsoFromDate(d),
        startTime: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
        endTime: '10:00', category: 'study', priority: 'medium', repeat: r.repeat,
        notes: r.body || '', location: '', withReminder: true,
      });
    }
  };

  const handleSaveSheet = (e: FormEvent) => {
    e.preventDefault();
    if (!addSheet || !addSheet.title.trim()) return;
    if (addSheet.tab === 'event') {
      props.onSaveEvent(
        {
          id: addSheet.id, title: addSheet.title.trim(), date: addSheet.date,
          startTime: addSheet.startTime || '09:00', endTime: addSheet.endTime || '10:00',
          category: addSheet.category, location: addSheet.location.trim(), notes: addSheet.notes.trim(),
        },
        addSheet.withReminder
      );
    } else if (addSheet.tab === 'task') {
      props.onSaveTask({
        id: addSheet.id, title: addSheet.title.trim(), dueDate: addSheet.date,
        dueTime: addSheet.startTime, priority: addSheet.priority, notes: addSheet.notes.trim(),
      });
    } else {
      props.onSaveReminder({
        id: addSheet.id, title: addSheet.title.trim(), body: addSheet.notes.trim(),
        date: addSheet.date, time: addSheet.startTime || '09:00', repeat: addSheet.repeat, kind: 'custom',
      });
    }
    setAddSheet(null);
  };

  const handleQuickAddTask = (e: FormEvent) => {
    e.preventDefault();
    const title = newTaskTitle.trim();
    if (!title) return;
    props.onSaveTask({
      title,
      dueDate: newTaskDate,
      dueTime: newTaskTime,
      priority: newTaskPriority,
    });
    if (newTaskWithAlarm && newTaskDate) {
      props.onSaveReminder({
        title: `Task Due: ${title}`,
        body: `Priority: ${newTaskPriority}`,
        date: newTaskDate,
        time: newTaskTime || '09:00',
        repeat: 'none',
        kind: 'task',
      });
    }
    setNewTaskTitle('');
    setNewTaskTime('');
    setNewTaskWithAlarm(false);
  };

  const handleQuickAddReminder = (e: FormEvent) => {
    e.preventDefault();
    const title = newRemTitle.trim();
    if (!title) return;
    props.onSaveReminder({
      title,
      body: newRemBody.trim(),
      date: newRemDate || todayIso,
      time: newRemTime || '09:00',
      repeat: newRemRepeat,
      kind: 'custom',
    });
    setNewRemTitle('');
    setNewRemBody('');
  };

  const jumpToDateOnCalendar = (dateIso: string) => {
    onSelectDate(dateIso);
    setRoomDoor('calendar');
    setViewMode('day');
  };

  const toggleLayer = (id: ScheduleFilterLayer) => {
    setEnabledLayers(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // CalendarRoom keyboard hub (Pixelbook Go / desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailItem) { setDetailItem(null); e.preventDefault(); return; }
        if (addSheet) { setAddSheet(null); e.preventDefault(); return; }
        if (closetOpen) { setClosetOpen(false); e.preventDefault(); return; }
        return;
      }
      if (shouldIgnoreKeyboardShortcut(e)) return;
      if (roomDoor !== 'calendar' || detailItem || addSheet || closetOpen) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepNav(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepNav(1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const { t } = useI18n();
  const isTimedGrid = viewMode === 'day' || viewMode === 'three-day' || viewMode === 'week';

  const priorityChipCls = (p: TaskPriority) =>
    p === 'high'
      ? isDark ? 'bg-[#4f241d] text-[#f5b4a7]' : 'bg-[#fbede7] text-[#9b3d2c]'
      : p === 'medium'
        ? isDark ? 'bg-[#4a3812] text-[#f8d57e]' : 'bg-[#fef3c7] text-[#8a5b08]'
        : isDark ? 'bg-[#293c33] text-[#c7decb]' : 'bg-[#e8eadb] text-[#557567]';

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('scheduleRoomBreadcrumb'), roomDoor === 'calendar' ? t('calendar') : roomDoor === 'tasks' ? t('tasks') : t('reminders')]}
      title={t('scheduleTitle')}
      subtitle={t('scheduleSubtitle')}
      onBack={onBack}
      fixedHeightBody
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('pocket-open-stillness', { detail: { door: 'meditate', contextTitle: 'Schedule 2m Reset' } }))}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
            title="2-minute stillness reset before an exam or block"
          >
            <Wind size={13} /> 2m Reset
          </button>
          <button
            type="button"
            data-testid="button-calendar-layers"
            onClick={() => setClosetOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <Layers size={13} /> {t('layersLabel')}
          </button>
          {!sabbathState.sabbathActive && (
            <button
              type="button"
              data-testid="button-unified-add"
              onClick={() => openUnifiedCreate(roomDoor === 'tasks' ? 'task' : roomDoor === 'reminders' ? 'reminder' : 'event')}
              className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm"
            >
              <Plus size={14} /> {t('add')}
            </button>
          )}
        </div>
      }
    >
      {/* Hidden import inputs accessible from all doors */}
      <input ref={calFileRef} type="file" accept=".ics,.json,.txt" className="hidden" onChange={e => props.onImportCalFile(e.target.files)} />
      <input ref={taskFileRef} type="file" accept=".ics,.csv,.txt,.json" className="hidden" onChange={e => props.onImportTasksFile(e.target.files)} />

      {sabbathState.sabbathActive && (
        <div
          data-testid="calendar-sabbath-readonly-bar"
          className={`shrink-0 border-b px-3.5 py-2 text-xs sm:px-6 ${
            isDark
              ? 'border-[#5a8b76]/40 bg-[#16261f] text-[#d9efe2]'
              : 'border-[#45695a]/30 bg-[#f1f6f1] text-[#22352c]'
          }`}
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              Sabbath Rest · Read-Only Monday Calendar View (adding new work is paused)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => jumpToDateOnCalendar(getMondayPreviewIso(todayIso))}
                className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#375548]"
              >
                Jump to Monday ({getMondayPreviewIso(todayIso)})
              </button>
              <button
                type="button"
                onClick={() => grantSabbathEmergencyOverride()}
                className="rounded-full border border-amber-600/40 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-900 dark:text-amber-200"
              >
                Override Today
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3-Door Room Switcher: Calendar (Main Stage) | Tasks Side Door | Reminders Side Door */}
      <div className="shrink-0 border-b border-current/10 px-3.5 py-2 sm:px-6">
        <div className="mx-auto grid max-w-5xl grid-cols-3 gap-1.5 rounded-2xl border border-current/12 bg-black/[0.03] p-1 dark:bg-white/[0.04]">
          <button
            type="button"
            data-testid="door-calendar"
            onClick={() => setRoomDoor('calendar')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              roomDoor === 'calendar'
                ? 'bg-[#45695a] text-white shadow-sm'
                : 'opacity-80 hover:bg-black/5 hover:opacity-100'
            }`}
          >
            <CalendarIcon size={13} />
            <span>{t('calendar')}</span>
          </button>
          <button
            type="button"
            data-testid="door-tasks"
            onClick={() => setRoomDoor('tasks')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              roomDoor === 'tasks'
                ? 'bg-[#45695a] text-white shadow-sm'
                : 'opacity-80 hover:bg-black/5 hover:opacity-100'
            }`}
          >
            <CheckSquare size={13} />
            <span>{t('tasks')}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                roomDoor === 'tasks' ? 'bg-white/25 text-white' : 'bg-[#45695a]/15 text-[#45695a] dark:text-[#9ad4b5]'
              }`}
            >
              {openTasksCount}
            </span>
          </button>
          <button
            type="button"
            data-testid="door-reminders"
            onClick={() => setRoomDoor('reminders')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
              roomDoor === 'reminders'
                ? 'bg-[#45695a] text-white shadow-sm'
                : 'opacity-80 hover:bg-black/5 hover:opacity-100'
            }`}
          >
            <Bell size={13} />
            <span>{t('reminders')}</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                roomDoor === 'reminders' ? 'bg-white/25 text-white' : 'bg-[#45695a]/15 text-[#45695a] dark:text-[#9ad4b5]'
              }`}
            >
              {activeRemindersCount}
            </span>
          </button>
        </div>

        {/* Calendar-specific Date Navigation & 5-View Switcher */}
        {roomDoor === 'calendar' && (
          <>
            <div className="mx-auto mt-2 flex max-w-5xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Previous range" onClick={() => stepNav(-1)} className="rounded-full p-1.5 hover:bg-black/5">
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setMonthPickerOpen(v => !v)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-sm font-semibold hover:bg-black/5 sm:text-base"
                >
                  <span>{monthLabel}</span>
                  <ChevronDown size={14} className={`transition-transform ${monthPickerOpen ? 'rotate-180' : ''}`} />
                </button>
                <button type="button" aria-label="Next range" onClick={() => stepNav(1)} className="rounded-full p-1.5 hover:bg-black/5">
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectDate(todayIso)}
                  className="ml-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
                >
                  Today
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {VIEW_OPTIONS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`cal-view-${id}`}
                    onClick={() => setViewMode(id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      viewMode === id ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {monthPickerOpen && (
              <div className="mx-auto mt-2 flex max-w-5xl items-center gap-1.5 overflow-x-auto pb-1">
                {quickJumpMonths.map(m => (
                  <button
                    key={m.iso}
                    type="button"
                    onClick={() => {
                      onSelectDate(m.iso);
                      setMonthPickerOpen(false);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      m.isCurrent ? 'bg-[#45695a] text-white' : 'border border-current/15 hover:bg-black/5'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ==================== SIDE DOOR 1: TASKS WORKSPACE ==================== */}
      {roomDoor === 'tasks' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-24 sm:px-6">
          <div className="mx-auto max-w-5xl space-y-3">
            {/* Inline Quick Add Task Card */}
            <form onSubmit={handleQuickAddTask} className={`space-y-2.5 rounded-2xl border p-3.5 ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold">{t('addTaskTitle')}</p>
                <button
                  type="button"
                  onClick={() => taskFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
                >
                  <Upload size={11} /> Import Tasks
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={e => setNewTaskTitle(e.target.value)}
                  placeholder={t('taskTitlePh')}
                  className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="col-span-2 flex flex-col gap-0.5 sm:col-span-1">
                  <span className={`text-[10px] font-semibold ${subText}`}>{t('dueDateLabel')}</span>
                  <input
                    type="date"
                    aria-label="Task due date"
                    value={newTaskDate}
                    onChange={e => setNewTaskDate(e.target.value)}
                    className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </label>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-semibold ${subText}`}>{t('optionalTimeLabel')}</span>
                    {newTaskTime && (
                      <button
                        type="button"
                        onClick={() => setNewTaskTime('')}
                        className="text-[10px] font-semibold text-[#45695a] underline"
                      >
                        Any time
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type="time"
                      aria-label="Task due time (optional)"
                      value={newTaskTime}
                      onChange={e => setNewTaskTime(e.target.value)}
                      className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputCls} ${!newTaskTime ? 'text-transparent' : ''}`}
                    />
                    {!newTaskTime && (
                      <span className={`pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-[11px] font-medium ${subText}`}>
                        Any time
                      </span>
                    )}
                  </div>
                </div>
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] font-semibold ${subText}`}>{t('priorityLabel')}</span>
                  <select
                    aria-label="Task priority"
                    value={newTaskPriority}
                    onChange={e => setNewTaskPriority(e.target.value as TaskPriority)}
                    className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  >
                    <option value="low">{t('lowPriority')}</option>
                    <option value="medium">{t('mediumPriority')}</option>
                    <option value="high">{t('highPriority')}</option>
                  </select>
                </label>
              </div>
              <label className={`inline-flex cursor-pointer items-center gap-2 text-[11px] ${subText}`}>
                <input
                  type="checkbox"
                  checked={newTaskWithAlarm}
                  onChange={e => setNewTaskWithAlarm(e.target.checked)}
                  className="accent-[#45695a]"
                />
                <span>Also schedule a reminder alarm for this task</span>
              </label>
            </form>

            {/* Open vs Completed Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {([
                  ['open', `Open (${openTasksCount})`],
                  ['completed', `Completed (${completedTasksCount})`],
                  ['all', `All (${store.tasks.length})`],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTaskFilter(key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      taskFilter === key ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80 hover:opacity-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Tasks List */}
            {filteredTasks.length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-xs ${cardBg} ${subText}`}>
                {taskFilter === 'open'
                  ? 'All caught up — no open tasks right now.'
                  : taskFilter === 'completed'
                    ? 'No completed tasks yet.'
                    : 'No tasks yet. Add your first task above.'}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTasks.map(t => (
                  <div key={t.id} className={`flex items-start gap-2.5 rounded-2xl border p-3 text-xs ${cardBg}`}>
                    <button
                      type="button"
                      aria-label={t.completed ? 'Mark task incomplete' : 'Mark task complete'}
                      onClick={() => props.onToggleTask(t.id)}
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${
                        t.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                      }`}
                    >
                      {t.completed && <Check size={12} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className={`font-semibold ${t.completed ? 'line-through opacity-55' : ''}`}>{t.title}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${priorityChipCls(t.priority)}`}>
                          {t.priority}
                        </span>
                      </div>
                      <p className={`mt-0.5 text-[11px] ${subText}`}>
                        {t.dueDate ? `Due ${t.dueDate}${t.dueTime ? ` at ${t.dueTime}` : ''}` : 'Anytime (no due date)'}
                      </p>
                      {t.notes && <p className={`mt-1 text-[11px] opacity-80`}>{t.notes}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {t.dueDate && (
                        <button
                          type="button"
                          title="Jump to this date on Calendar"
                          onClick={() => jumpToDateOnCalendar(t.dueDate!)}
                          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-1 text-[10px] font-semibold hover:bg-black/5"
                        >
                          <CalendarIcon size={11} /> Day
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Edit task"
                        onClick={() => openEditTask(t)}
                        className="rounded-full p-1.5 opacity-70 hover:bg-black/5 hover:opacity-100"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete task"
                        onClick={() => props.onDeleteTask(t.id)}
                        className="rounded-full p-1.5 text-[#b24b3a] opacity-75 hover:bg-[#b24b3a]/10 hover:opacity-100"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SIDE DOOR 2: REMINDERS & PRAYER WINDOWS ==================== */}
      {roomDoor === 'reminders' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-24 sm:px-6">
          <div className="mx-auto max-w-5xl space-y-4">
            {/* Create Custom Reminder Form */}
            <form onSubmit={handleQuickAddReminder} className={`space-y-2.5 rounded-2xl border p-3.5 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold">Create Custom Reminder {props.isAndroid ? '(Syncs with Pixel Alarms)' : ''}</p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newRemTitle}
                  onChange={e => setNewRemTitle(e.target.value)}
                  placeholder="Reminder title (e.g. Evening Study Review, Take Medicine)"
                  className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <label className="col-span-2 flex flex-col gap-0.5 sm:col-span-1">
                  <span className={`text-[10px] font-semibold ${subText}`}>Date</span>
                  <input
                    type="date"
                    aria-label="Reminder date"
                    value={newRemDate}
                    onChange={e => setNewRemDate(e.target.value)}
                    className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] font-semibold ${subText}`}>Time</span>
                  <input
                    type="time"
                    aria-label="Reminder time"
                    value={newRemTime}
                    onChange={e => setNewRemTime(e.target.value)}
                    className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] font-semibold ${subText}`}>Repeat</span>
                  <select
                    aria-label="Reminder repeat"
                    value={newRemRepeat}
                    onChange={e => setNewRemRepeat(e.target.value as ReminderRepeat)}
                    className={`w-full min-w-0 rounded-xl border px-2.5 py-1.5 text-xs font-semibold outline-none ${inputCls}`}
                  >
                    <option value="none">One-Time</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </label>
              </div>
              <input
                type="text"
                value={newRemBody}
                onChange={e => setNewRemBody(e.target.value)}
                placeholder="Optional note or detail…"
                className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <span className={`self-center text-[10px] font-bold uppercase tracking-wider ${subText}`}>Quick Presets:</span>
                <button type="button" onClick={() => props.onAddPresetReminder('daily-reading')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5">+ Daily Reading</button>
                <button type="button" onClick={() => props.onAddPresetReminder('focus-break')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5">+ 25m Focus</button>
                <button type="button" onClick={() => props.onAddPresetReminder('hydrate-break')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5">+ Hydrate</button>
                <button type="button" onClick={() => props.onAddPresetReminder('gentle-nudge')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5">+ Gentle Nudge</button>
              </div>
            </form>

            {/* Custom & Scheduled Reminders List */}
            <div className="space-y-2">
              <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                Your Reminders ({customReminders.length})
              </p>
              {customReminders.length === 0 ? (
                <div className={`rounded-2xl border p-5 text-center text-xs ${cardBg} ${subText}`}>
                  No custom reminders set yet. Add one above or tap a quick preset.
                </div>
              ) : (
                customReminders.map(r => {
                  const dt = new Date(r.triggerAt);
                  const dateIso = localDateIsoFromDate(dt);
                  const timeStr = dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
                  return (
                    <div key={r.id} className={`flex items-center justify-between gap-2.5 rounded-2xl border p-3 text-xs ${cardBg}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={`font-semibold ${r.enabled ? '' : 'opacity-55'}`}>{r.title}</p>
                          <span className="rounded-full border border-current/15 px-2 py-0.5 text-[10px] font-semibold capitalize">
                            {r.repeat === 'none' ? 'Once' : r.repeat}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.enabled ? 'bg-[#45695a]/15 text-[#45695a] dark:text-[#9ad4b5]' : 'bg-black/10 opacity-60'}`}>
                            {r.enabled ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <p className={`mt-0.5 text-[11px] ${subText}`}>
                          {dateIso} · {timeStr}{r.body ? ` · ${r.body}` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => jumpToDateOnCalendar(dateIso)}
                          title="View date on Calendar"
                          className="rounded-full border border-current/20 px-2 py-1 text-[10px] font-semibold hover:bg-black/5"
                        >
                          Day
                        </button>
                        <button
                          type="button"
                          onClick={() => props.onToggleReminder(r.id)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                            r.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                          }`}
                        >
                          {r.enabled ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          aria-label="Delete reminder"
                          onClick={() => props.onDeleteReminder(r.id)}
                          className="rounded-full p-1.5 text-[#b24b3a] opacity-75 hover:bg-[#b24b3a]/10 hover:opacity-100"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Daily Solar Prayer Windows */}
            <div className={`space-y-2.5 rounded-2xl border p-3.5 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold">Daily Prayer Windows (5-Min-Prior Direct-to-God Alerts)</p>
                  {props.prayerLocLabel && <p className={`text-[11px] ${subText}`}>Solar Source: {props.prayerLocLabel}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={props.locBusy}
                    onClick={props.onSyncPrayerGps}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                  >
                    <LocateFixed size={11} /> {props.locBusy ? 'Syncing…' : 'Sync GPS Times'}
                  </button>
                  <button
                    type="button"
                    onClick={props.onEnablePrayers}
                    className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    Enable All 5 Prayers
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                {PRAYER_TEMPLATES.map(p => {
                  const active = store.reminders.find(r => r.id === `prayer-${p.key}`);
                  return (
                    <div key={p.key} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {p.name} <span className={`font-normal ${subText}`}>({p.translation})</span>
                        </p>
                        <p className={`text-[10px] ${subText}`}>
                          Window: {active?.prayerMeta?.prayerTime || 'Not synced yet'}
                        </p>
                      </div>
                      {active ? (
                        <button
                          type="button"
                          onClick={() => props.onToggleReminder(active.id)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            active.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
                          }`}
                        >
                          {active.enabled ? 'On' : 'Paused'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={props.onEnablePrayers}
                          className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold opacity-80"
                        >
                          Enable
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MAIN STAGE: CALENDAR 5-VIEW PLANNER ==================== */}
      {/* VIEW 1: SCHEDULE TIMELINE */}
      {roomDoor === 'calendar' && viewMode === 'schedule' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-24 sm:px-6">
          <div className="mx-auto max-w-5xl space-y-3">
            {/* Collapsible Anytime / Unscheduled Tasks pinned at top */}
            <div className={`rounded-2xl border p-3 ${cardBg}`}>
              <button
                type="button"
                data-testid="toggle-anytime-tasks"
                onClick={() => setAnytimeOpen(v => !v)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <span className="text-xs font-bold">Anytime / Unscheduled Tasks ({unscheduledTasks.length})</span>
                <ChevronDown size={15} className={`transition-transform ${anytimeOpen ? 'rotate-180' : ''}`} />
              </button>
              {anytimeOpen && (
                <div className="mt-2.5 space-y-1.5 border-t border-current/10 pt-2.5">
                  {unscheduledTasks.length === 0 ? (
                    <p className={`text-xs ${subText}`}>No undated tasks right now.</p>
                  ) : (
                    unscheduledTasks.map(t => (
                      <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-2.5 py-1.5 text-xs">
                        <button type="button" onClick={() => props.onToggleTask(t.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                          <span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${t.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'}`}>
                            {t.completed && <Check size={10} />}
                          </span>
                          <span className={`truncate font-medium ${t.completed ? 'line-through opacity-55' : ''}`}>{t.title}</span>
                        </button>
                        <button type="button" onClick={() => props.onDeleteTask(t.id)} aria-label="Delete task" className="p-1 text-[#b24b3a] opacity-75">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {scheduleDays.map(({ dateIso, items }, idx) => {
                const dt = new Date(`${dateIso}T12:00:00`);
                const prevIso = idx > 0 ? scheduleDays[idx - 1].dateIso : '';
                const showMonth = idx === 0 || prevIso.slice(0, 7) !== dateIso.slice(0, 7);
                const isToday = dateIso === todayIso;
                const weekdayShort = dt.toLocaleDateString(undefined, { weekday: 'short' });
                const monthShort = dt.toLocaleDateString(undefined, { month: 'short' });
                return (
                  <div key={dateIso} className="flex items-start gap-3">
                    {/* Pinned Left Date Rail (Google-Calendar style) */}
                    <button
                      type="button"
                      onClick={() => onSelectDate(dateIso)}
                      className="sticky top-2 flex w-12 shrink-0 flex-col items-center pt-1 text-center"
                    >
                      {showMonth && (
                        <span className={`mb-0.5 text-[9px] font-bold uppercase tracking-wider ${subText}`}>
                          {monthShort}
                        </span>
                      )}
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${isToday ? 'text-[#45695a] dark:text-[#8fd0b0]' : subText}`}>
                        {weekdayShort}
                      </span>
                      <span
                        className={`mt-0.5 grid h-8 w-8 place-items-center rounded-full text-sm font-bold transition ${
                          isToday
                            ? 'bg-[#45695a] text-white shadow-sm'
                            : 'border border-current/15 hover:border-[#45695a]'
                        }`}
                      >
                        {dt.getDate()}
                      </span>
                    </button>

                    {/* Right Unified Timeline Stack with Vertical Color Accent Bars */}
                    <div className={`min-w-0 flex-1 rounded-2xl border p-2.5 ${cardBg}`}>
                      {items.length === 0 ? (
                        <p className={`px-1 py-1.5 text-xs ${subText}`}>Clear schedule on this day.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {items.map(it => {
                            const horizonLabel =
                              it.layer === 'task'
                                ? 'Task'
                                : it.layer === 'reminder'
                                  ? (it.isPrayer ? 'Prayer' : 'Reminder')
                                  : 'Event';
                            return (
                              <div
                                key={it.key}
                                className="flex items-center gap-2 rounded-xl border border-current/10 px-2.5 py-2 text-xs"
                                style={{ borderLeftWidth: '4px', borderLeftColor: it.colorHex }}
                              >
                                {it.taskRef && (
                                  <button
                                    type="button"
                                    onClick={() => props.onToggleTask(it.taskRef!.id)}
                                    aria-label={`Toggle ${it.title}`}
                                    className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                                      it.completed ? 'border-[#b45309] bg-[#b45309] text-white' : 'border-[#b45309]'
                                    }`}
                                  >
                                    {it.completed && <Check size={10} />}
                                  </button>
                                )}
                                {it.reminderRef && !it.isPrayer && (
                                  <button
                                    type="button"
                                    onClick={() => props.onToggleReminder(it.reminderRef!.id)}
                                    aria-label={`Toggle reminder ${it.title}`}
                                    className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                                      !it.enabled ? 'border-[#9f4e3f] bg-[#9f4e3f] text-white' : 'border-[#9f4e3f]'
                                    }`}
                                  >
                                    {!it.enabled && <Check size={10} />}
                                  </button>
                                )}
                                <button type="button" onClick={() => setDetailItem(it)} className="min-w-0 flex-1 text-left">
                                  <p className={`truncate font-semibold ${it.completed || it.enabled === false ? 'line-through opacity-55' : ''}`}>{it.title}</p>
                                  <p className={`truncate text-[10px] ${subText}`}>
                                    {it.timeLabel}{it.subtitle ? ` · ${it.subtitle}` : ''}
                                  </p>
                                </button>
                                <span
                                  className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide"
                                  style={{
                                    backgroundColor: `${it.colorHex}1f`,
                                    color: it.colorHex,
                                  }}
                                >
                                  {horizonLabel}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* VIEWS 2, 3, 4: DAY / 3-DAY / WEEK SINGLE 2D STICKY SCROLL VIEWPORT */}
      {roomDoor === 'calendar' && isTimedGrid && (() => {
        const dayColumns = gridDays.map(dateIso => {
          const items = projectUnifiedDayItems(calendarStore, dateIso, enabledLayers);
          const allDay = items.filter(i => i.isAllDay);
          const timed = assignOverlapColumns(items.filter(i => !i.isAllDay));
          return { dateIso, allDay, timed };
        });
        const maxAllDay = Math.max(0, ...dayColumns.map(c => c.allDay.length));
        const visibleAllDayRows = allDayExpanded ? maxAllDay : Math.min(2, maxAllDay);
        const nowTop = (nowMinutes / 60) * HOUR_HEIGHT_PX;
        const minGridWidth = viewMode === 'week' ? 360 : viewMode === 'three-day' ? 360 : 320;

        return (
          <div
            ref={gridScrollRef}
            data-testid="timed-grid-viewport"
            className="flex-1 min-h-0 overflow-auto"
            style={{ overscrollBehavior: 'contain' }}
          >
            <div style={{ minWidth: `${minGridWidth}px` }}>
              {/* Sticky Day Headers + Collapsible All-Day Strip */}
              <div className="sticky top-0 z-30 border-b border-current/15" style={{ backgroundColor: surfaceBg }}>
                <div className="flex">
                  <div className="sticky left-0 z-40 w-[48px] shrink-0 border-r border-current/10 py-2 text-center text-[10px] font-bold opacity-60" style={{ backgroundColor: surfaceBg }}>
                    GMT
                  </div>
                  <div className="grid flex-1" style={{ gridTemplateColumns: `repeat(${dayColumns.length}, minmax(0, 1fr))` }}>
                    {dayColumns.map(col => {
                      const d = new Date(`${col.dateIso}T12:00:00`);
                      const isToday = col.dateIso === todayIso;
                      const isSel = col.dateIso === selectedDate;
                      const label =
                        viewMode === 'week'
                          ? d.toLocaleDateString(undefined, { weekday: 'narrow' })
                          : d.toLocaleDateString(undefined, { weekday: 'short' });
                      return (
                        <button
                          key={col.dateIso}
                          type="button"
                          onClick={() => onSelectDate(col.dateIso)}
                          className="border-r border-current/10 py-1.5 text-center last:border-r-0"
                        >
                          <span className={`block text-[10px] font-bold uppercase ${isToday ? 'text-[#45695a]' : subText}`}>{label}</span>
                          <span className={`mx-auto mt-0.5 grid h-6 w-6 place-items-center rounded-full text-xs font-bold ${isToday ? 'bg-[#45695a] text-white' : isSel ? 'border border-[#45695a]' : ''}`}>
                            {d.getDate()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {maxAllDay > 0 && (
                  <div className="flex border-t border-current/10 py-1">
                    <div className="sticky left-0 z-40 flex w-[48px] shrink-0 items-center justify-center border-r border-current/10 text-[9px] font-bold opacity-65" style={{ backgroundColor: surfaceBg }}>
                      ALL
                    </div>
                    <div className="grid flex-1 gap-1 px-1" style={{ gridTemplateColumns: `repeat(${dayColumns.length}, minmax(0, 1fr))` }}>
                      {dayColumns.map(col => {
                        const shown = col.allDay.slice(0, visibleAllDayRows);
                        const hidden = col.allDay.length - shown.length;
                        return (
                          <div key={col.dateIso} className="min-w-0 space-y-0.5">
                            {shown.map(it => (
                              <button
                                key={it.key}
                                type="button"
                                onClick={() => setDetailItem(it)}
                                className="block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-semibold text-white"
                                style={{ backgroundColor: it.colorHex }}
                              >
                                {it.title}
                              </button>
                            ))}
                            {hidden > 0 && (
                              <button type="button" onClick={() => setAllDayExpanded(true)} className="text-[10px] font-bold text-[#45695a] underline">
                                +{hidden} more
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 24-Hour Grid Body */}
              <div className="relative flex" style={{ height: `${24 * HOUR_HEIGHT_PX}px` }}>
                <div className="sticky left-0 z-20 w-[48px] shrink-0 border-r border-current/10" style={{ backgroundColor: surfaceBg }}>
                  {Array.from({ length: 24 }, (_, h) => (
                    <div key={h} className={`pr-1.5 text-right text-[10px] font-semibold ${subText}`} style={{ height: `${HOUR_HEIGHT_PX}px` }}>
                      {h === 0 ? '' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`}
                    </div>
                  ))}
                </div>

                <div className="relative grid flex-1" style={{ gridTemplateColumns: `repeat(${dayColumns.length}, minmax(0, 1fr))` }}>
                  {dayColumns.map(col => (
                    <div key={col.dateIso} className="relative border-r border-current/10 last:border-r-0">
                      {Array.from({ length: 24 }, (_, h) => (
                        <div key={h} className="border-b border-current/8" style={{ height: `${HOUR_HEIGHT_PX}px` }} />
                      ))}
                      {col.dateIso === todayIso && (
                        <div className="pointer-events-none absolute inset-x-0 z-10 flex items-center" style={{ top: `${nowTop}px` }}>
                          <span className="-ml-1 h-2 w-2 rounded-full bg-[#c94a38]" />
                          <span className="h-[2px] flex-1 bg-[#c94a38]" />
                        </div>
                      )}
                      {col.timed.map(({ item, colIndex, totalCols }) => {
                        const top = (item.startMinutes / 60) * HOUR_HEIGHT_PX;
                        const height = Math.max(20, (item.durationMinutes / 60) * HOUR_HEIGHT_PX);
                        const leftPct = (colIndex / totalCols) * 100;
                        const widthPct = 100 / totalCols;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className={`absolute z-[5] overflow-hidden rounded-lg border border-white/25 px-1.5 py-0.5 text-left text-white shadow-sm ${item.completed ? 'opacity-50' : ''}`}
                            style={{
                              top: `${top}px`,
                              height: `${height}px`,
                              left: `calc(${leftPct}% + 1px)`,
                              width: `calc(${widthPct}% - 2px)`,
                              backgroundColor: item.colorHex,
                            }}
                          >
                            <span className="block truncate text-[10px] font-bold leading-tight">
                              {viewMode === 'week' ? item.title : `${item.timeLabel} · ${item.title}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* VIEW 5: 7-COLUMN MONTH GRID + INSPECT AGENDA */}
      {roomDoor === 'calendar' && viewMode === 'month' && (
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 pb-24 sm:px-6">
          <div className="mx-auto grid max-w-5xl gap-4 lg:grid-cols-[1.25fr_1fr]">
            <div className={`rounded-2xl border p-3 ${cardBg}`}>
              <div className={`mb-1.5 grid grid-cols-7 text-center text-[10px] font-bold uppercase ${subText}`}>
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={`${d}-${i}`}>{d}</span>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthGrid.cells.map((cell, idx) => {
                  if (!cell.iso || !cell.day) return <div key={`m-empty-${idx}`} className="h-14" />;
                  const summary = monthGrid.markers.get(cell.iso);
                  const isSel = cell.iso === selectedDate;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => onSelectDate(cell.iso!)}
                      className={`flex h-14 flex-col items-stretch rounded-xl p-1 text-left transition ${
                        isSel ? 'ring-2 ring-[#45695a] bg-[#45695a]/10' : isToday ? 'border border-[#45695a]' : 'hover:bg-black/5'
                      }`}
                    >
                      <span className={`text-[11px] font-bold ${isToday ? 'text-[#45695a]' : ''}`}>{cell.day}</span>
                      <div className="mt-0.5 space-y-0.5 overflow-hidden">
                        {summary?.pills.slice(0, 2).map((p: { key: string; title: string; colorHex: string }) => (
                          <span key={p.key} className="block truncate rounded px-1 text-[9px] font-semibold text-white" style={{ backgroundColor: p.colorHex }}>
                            {p.title}
                          </span>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className={`rounded-2xl border p-3.5 ${cardBg}`}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold">
                  {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                </h2>
                <button type="button" onClick={() => setViewMode('day')} className="rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold">
                  Open Day Grid
                </button>
              </div>
              <div className="space-y-1.5">
                {monthSelectedAgenda.length === 0 ? (
                  <p className={`py-6 text-center text-xs ${subText}`}>Nothing scheduled on this day.</p>
                ) : (
                  monthSelectedAgenda.map(it => (
                    <button key={it.key} type="button" onClick={() => setDetailItem(it)} className="flex w-full items-center gap-2 rounded-xl border border-current/10 px-2.5 py-2 text-left text-xs">
                      <span className="h-3 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: it.colorHex }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{it.title}</p>
                        <p className={`text-[10px] ${subText}`}>{it.timeLabel}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Side Closet: Layers, Imports & Prayer Times */}
      <SlideOutCloset open={closetOpen} title="Layers, Imports & Prayer Alerts" subtitle="Filter calendar layers & device tools" onClose={() => setClosetOpen(false)}>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Schedule Layers</p>
            {SCHEDULE_LAYER_META.map(layer => (
              <label key={layer.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-current/12 px-3 py-2">
                <span className="flex items-center gap-2 font-semibold">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: layer.color }} />
                  {layer.label}
                </span>
                <input type="checkbox" checked={enabledLayers.has(layer.id)} onChange={() => toggleLayer(layer.id)} className="accent-[#45695a]" />
              </label>
            ))}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-current/12 px-3 py-2">
              <span className="flex items-center gap-2 font-semibold">
                <span className="h-3 w-3 rounded-full bg-[#7c4d8b]" />
                5 Daily Solar Prayers (Show on Grid)
              </span>
              <input
                type="checkbox"
                data-testid="toggle-calendar-prayer-layer"
                checked={showPrayerLayer}
                onChange={() => setShowPrayerLayer(v => !v)}
                className="accent-[#45695a]"
              />
            </label>
          </div>

          <div className="space-y-2 border-t border-current/10 pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Imports</p>
            <div className="flex flex-wrap gap-1.5">
              {props.isAndroid && (
                <button type="button" disabled={props.importingCal} onClick={props.onImportPhoneCal} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-semibold">
                  <Upload size={12} /> {props.importingCal ? 'Importing…' : 'Device Calendar'}
                </button>
              )}
              <button type="button" onClick={() => calFileRef.current?.click()} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-semibold">
                <Upload size={12} /> Import .ics Events
              </button>
              <button type="button" onClick={() => taskFileRef.current?.click()} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 font-semibold">
                <Upload size={12} /> Import Tasks
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-current/10 pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Quick Presets &amp; 5m-Prior Prayers</p>
            {props.prayerLocLabel && <p className={`text-[11px] ${subText}`}>Solar Source: {props.prayerLocLabel}</p>}
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => props.onAddPresetReminder('daily-reading')} className="rounded-full border border-current/20 px-2.5 py-1 font-semibold">+ Daily Reading</button>
              <button type="button" onClick={() => props.onAddPresetReminder('focus-break')} className="rounded-full border border-current/20 px-2.5 py-1 font-semibold">+ 25m Focus</button>
              <button type="button" disabled={props.locBusy} onClick={props.onSyncPrayerGps} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 font-semibold">
                <LocateFixed size={11} /> GPS Prayer Times
              </button>
              <button type="button" onClick={props.onEnablePrayers} className="rounded-full bg-[#45695a] px-3 py-1 font-semibold text-white">
                Enable All 5 Prayers
              </button>
            </div>
            <div className="space-y-1">
              {PRAYER_TEMPLATES.map(p => {
                const active = store.reminders.find(r => r.id === `prayer-${p.key}`);
                return (
                  <div key={p.key} className="flex items-center justify-between rounded-lg border border-current/10 px-2.5 py-1.5">
                    <span><strong>{p.name}</strong> ({p.translation})</span>
                    <span className="font-mono">{active?.prayerMeta?.prayerTime || '—'}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </SlideOutCloset>

      {/* Item Detail Sheet */}
      {detailItem && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" onClick={() => setDetailItem(null)}>
          <div className={`w-full max-w-md rounded-2xl border p-4 shadow-xl ${cardBg}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white" style={{ backgroundColor: detailItem.colorHex }}>
                  {detailItem.filterLayer}
                </span>
                <h3 className="mt-1 font-display text-lg leading-snug">{detailItem.title}</h3>
                <p className={`mt-0.5 flex items-center gap-1 text-xs ${subText}`}>
                  <Clock size={12} /> {detailItem.dateIso} · {detailItem.timeLabel}
                </p>
              </div>
              <button type="button" onClick={() => setDetailItem(null)} className="rounded-full p-1 hover:bg-black/5">
                <X size={16} />
              </button>
            </div>
            {detailItem.subtitle && <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed opacity-85">{detailItem.subtitle}</p>}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {(detailItem.eventRef || detailItem.taskRef || detailItem.reminderRef) && (
                <button type="button" onClick={() => props.onDownloadIcs(detailItem)} className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold">
                  .ics Alarm
                </button>
              )}
              {detailItem.taskRef && (
                <button type="button" onClick={() => { props.onToggleTask(detailItem.taskRef!.id); setDetailItem(null); }} className="rounded-full bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white">
                  {detailItem.completed ? 'Reopen Task' : 'Mark Complete'}
                </button>
              )}
              {detailItem.reminderRef && (
                <button type="button" onClick={() => { props.onToggleReminder(detailItem.reminderRef!.id); setDetailItem(null); }} className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold">
                  {detailItem.enabled ? 'Pause Alert' : 'Enable Alert'}
                </button>
              )}
              {(detailItem.eventRef || detailItem.taskRef || (detailItem.reminderRef && !detailItem.isPrayer)) && (
                <>
                  <button type="button" onClick={() => openEditFromItem(detailItem)} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold">
                    <Pencil size={12} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (detailItem.eventRef) props.onDeleteEvent(detailItem.eventRef.id);
                      else if (detailItem.taskRef) props.onDeleteTask(detailItem.taskRef.id);
                      else if (detailItem.reminderRef) props.onDeleteReminder(detailItem.reminderRef.id);
                      setDetailItem(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-[#b24b3a] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <Trash2 size={12} /> Delete
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Unified + Add Sheet (Event | Task | Reminder) */}
      {addSheet && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" onClick={() => setAddSheet(null)}>
          <form onSubmit={handleSaveSheet} className={`w-full max-w-md space-y-3 rounded-2xl border p-4 shadow-xl ${cardBg}`} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg">{addSheet.id ? 'Edit Schedule Item' : 'Add to Schedule'}</h3>
              <button type="button" onClick={() => setAddSheet(null)} className="rounded-full p-1 hover:bg-black/5">
                <X size={16} />
              </button>
            </div>
            {!addSheet.id && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['event', 'task', 'reminder'] as const).map(tab => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAddSheet(s => (s ? { ...s, tab } : s))}
                    className={`rounded-xl py-1.5 text-xs font-semibold capitalize ${
                      addSheet.tab === tab ? 'bg-[#45695a] text-white' : 'border border-current/15'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
            <input type="text" required autoFocus placeholder="Title" value={addSheet.title} onChange={e => setAddSheet({ ...addSheet, title: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`} />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={addSheet.date} onChange={e => setAddSheet({ ...addSheet, date: e.target.value })} className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`} />
              <input type="time" value={addSheet.startTime} onChange={e => setAddSheet({ ...addSheet, startTime: e.target.value })} className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`} />
            </div>
            {addSheet.tab === 'event' && (
              <div className="grid grid-cols-2 gap-2">
                <input type="time" value={addSheet.endTime} onChange={e => setAddSheet({ ...addSheet, endTime: e.target.value })} className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`} />
                <select value={addSheet.category} onChange={e => setAddSheet({ ...addSheet, category: e.target.value as EventCategory })} className={`rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`}>
                  <option value="study">Study / Class</option>
                  <option value="reading">Reading</option>
                  <option value="personal">Family / Personal</option>
                  <option value="work">Work / Ministry</option>
                </select>
              </div>
            )}
            {addSheet.tab === 'task' && (
              <select value={addSheet.priority} onChange={e => setAddSheet({ ...addSheet, priority: e.target.value as TaskPriority })} className={`w-full rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`}>
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            )}
            {addSheet.tab === 'reminder' && (
              <select value={addSheet.repeat} onChange={e => setAddSheet({ ...addSheet, repeat: e.target.value as ReminderRepeat })} className={`w-full rounded-xl border px-2.5 py-2 text-xs outline-none ${inputCls}`}>
                <option value="none">One-Time Alarm</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
              </select>
            )}
            <textarea rows={2} placeholder="Notes or location…" value={addSheet.notes} onChange={e => setAddSheet({ ...addSheet, notes: e.target.value })} className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddSheet(null)} className="rounded-full border border-current/20 px-4 py-1.5 text-xs font-semibold">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-4 py-1.5 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}
    </SpatialRoomShell>
  );
}
