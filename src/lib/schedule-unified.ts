import {
  cancelNativeReminder,
  computeAlarmRequestCode,
  syncNativeReminder,
  type PdaEvent,
  type PdaReminder,
  type PdaStore,
  type PdaTask,
} from './pda-db';

export type UnifiedScheduleLayer = 'schedule' | 'task' | 'reminder';

export type ScheduleViewMode = 'schedule' | 'day' | 'three-day' | 'week' | 'month';

export type ScheduleFilterLayer =
  | 'events'
  | 'tasks'
  | 'reminders'
  | 'study'
  | 'ministry'
  | 'family';

export const SCHEDULE_LAYER_META: ReadonlyArray<{
  id: ScheduleFilterLayer;
  label: string;
  color: string;
}> = [
  { id: 'events', label: 'Events', color: '#45695a' },
  { id: 'tasks', label: 'Tasks', color: '#b45309' },
  { id: 'reminders', label: 'Reminders', color: '#9f4e3f' },
  { id: 'study', label: 'Study / Classes', color: '#2b5f82' },
  { id: 'ministry', label: 'Ministry & Prayer', color: '#7c4d8b' },
  { id: 'family', label: 'Family & Birthdays', color: '#1f7a68' },
];

export interface UnifiedDayItem {
  key: string;
  layer: UnifiedScheduleLayer;
  filterLayer: ScheduleFilterLayer;
  dateIso: string;
  title: string;
  timeLabel: string;
  sortKey: string;
  isAllDay: boolean;
  startMinutes: number;
  durationMinutes: number;
  colorHex: string;
  subtitle?: string;
  completed?: boolean;
  enabled?: boolean;
  isPrayer?: boolean;
  isHoliday?: boolean;
  isBirthday?: boolean;
  eventRef?: PdaEvent;
  taskRef?: PdaTask;
  reminderRef?: PdaReminder;
}

export interface MonthDayMarkerSummary {
  events: number;
  tasks: number;
  reminders: number;
  pills: Array<{ key: string; title: string; colorHex: string }>;
}

export interface TimedBlockInput {
  key: string;
  startMinutes: number;
  durationMinutes: number;
}

export interface PackedTimedBlock<T extends TimedBlockInput> {
  item: T;
  colIndex: number;
  totalCols: number;
}

export function localDateIsoFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localDateIsoFromMs(ms: number): string {
  return localDateIsoFromDate(new Date(ms));
}

function localTimeHHMMFromMs(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function parseHHMMToMinutes(timeStr: string | undefined): number {
  if (!timeStr) return 9 * 60;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 9 * 60;
  const hh = Math.max(0, Math.min(23, Number(match[1])));
  const mm = Math.max(0, Math.min(59, Number(match[2])));
  return hh * 60 + mm;
}

export function parseScheduleDateTimeToMs(dateIso: string, timeStr: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export function addDaysIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  dt.setDate(dt.getDate() + deltaDays);
  return localDateIsoFromDate(dt);
}

export function getWeekDates(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  const sunday = new Date(dt);
  sunday.setDate(dt.getDate() - dt.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(sunday);
    cur.setDate(sunday.getDate() + i);
    return localDateIsoFromDate(cur);
  });
}

function nthWeekdayOfMonth(year: number, month0: number, weekday: number, nth: number): number {
  const firstDay = new Date(year, month0, 1).getDay();
  const offset = (weekday - firstDay + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

function lastWeekdayOfMonth(year: number, month0: number, weekday: number): number {
  const lastDate = new Date(year, month0 + 1, 0);
  const offset = (lastDate.getDay() - weekday + 7) % 7;
  return lastDate.getDate() - offset;
}

export function getHolidaysForDate(dateIso: string): string[] {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return [];
  const month0 = m - 1;
  const list: string[] = [];
  if (month0 === 0 && d === 1) list.push("New Year's Day");
  if (month0 === 0 && d === nthWeekdayOfMonth(y, 0, 1, 3)) list.push('Martin Luther King Jr. Day');
  if (month0 === 4 && d === lastWeekdayOfMonth(y, 4, 1)) list.push('Memorial Day');
  if (month0 === 5 && d === 19) list.push('Juneteenth');
  if (month0 === 6 && d === 4) list.push('Independence Day');
  if (month0 === 8 && d === nthWeekdayOfMonth(y, 8, 1, 1)) list.push('Labor Day');
  if (month0 === 10 && d === 11) list.push('Veterans Day');
  if (month0 === 10 && d === nthWeekdayOfMonth(y, 10, 4, 4)) list.push('Thanksgiving Day');
  if (month0 === 11 && d === 24) list.push('Christmas Eve');
  if (month0 === 11 && d === 25) list.push('Christmas Day');
  return list;
}

function detectContactBirthdaysForDate(store: PdaStore, dateIso: string): Array<{ key: string; name: string }> {
  const mmdd = dateIso.slice(5); // MM-DD
  const mmddSlash = mmdd.replace('-', '/');
  const results: Array<{ key: string; name: string }> = [];
  for (const c of store.contacts) {
    const notes = c.notes || '';
    if (!notes) continue;
    const isBdayText = /birthday|bday|born/i.test(notes) || /^\d{4}-\d{2}-\d{2}$/.test(notes.trim());
    if (isBdayText && (notes.includes(mmdd) || notes.includes(mmddSlash))) {
      results.push({ key: `bday-${c.id}-${dateIso}`, name: `${c.name}'s Birthday` });
    }
  }
  return results;
}

function classifyEventFilterLayer(ev: PdaEvent): { filterLayer: ScheduleFilterLayer; colorHex: string } {
  const text = `${ev.title} ${ev.notes}`.toLowerCase();
  if (/prayer|church|sermon|mass|ministry|bible|vespers|chapel/.test(text)) {
    return { filterLayer: 'ministry', colorHex: '#7c4d8b' };
  }
  if (/family|birthday|anniversary|home|dinner|kids|mom|dad/.test(text)) {
    return { filterLayer: 'family', colorHex: '#1f7a68' };
  }
  if (ev.category === 'study' || ev.category === 'reading') {
    return { filterLayer: 'study', colorHex: '#2b5f82' };
  }
  if (ev.category === 'personal') {
    return { filterLayer: 'family', colorHex: '#1f7a68' };
  }
  return { filterLayer: 'events', colorHex: '#45695a' };
}

/**
 * Sweep-line connected-component interval packer assigning { colIndex, totalCols }
 * so overlapping events render side by side cleanly in Day / 3-Day / Week grids.
 */
export function assignOverlapColumns<T extends TimedBlockInput>(items: T[]): PackedTimedBlock<T>[] {
  if (items.length === 0) return [];
  const normalized = items
    .map(item => {
      const start = Math.max(0, Math.min(1420, item.startMinutes));
      const end = Math.max(start + 20, Math.min(1440, start + Math.max(20, item.durationMinutes)));
      return { item, start, end };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end || a.item.key.localeCompare(b.item.key));

  const packed: PackedTimedBlock<T>[] = [];
  let cluster: Array<{ item: T; start: number; end: number }> = [];
  let clusterMaxEnd = -1;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    const colEnds: number[] = [];
    const assigned: Array<{ item: T; colIndex: number }> = [];
    for (const entry of cluster) {
      let colIndex = colEnds.findIndex(endMin => endMin <= entry.start);
      if (colIndex === -1) {
        colIndex = colEnds.length;
        colEnds.push(entry.end);
      } else {
        colEnds[colIndex] = entry.end;
      }
      assigned.push({ item: entry.item, colIndex });
    }
    const totalCols = Math.max(1, colEnds.length);
    for (const a of assigned) {
      packed.push({ item: a.item, colIndex: a.colIndex, totalCols });
    }
    cluster = [];
    clusterMaxEnd = -1;
  };

  for (const entry of normalized) {
    if (cluster.length > 0 && entry.start >= clusterMaxEnd) {
      flushCluster();
    }
    cluster.push(entry);
    if (entry.end > clusterMaxEnd) clusterMaxEnd = entry.end;
  }
  flushCluster();
  return packed;
}

/**
 * Non-destructive projection combining events, dated tasks, active/scheduled reminders,
 * holidays, and contact birthdays for a single calendar date without mutating stores.
 */
export function projectUnifiedDayItems(
  store: PdaStore,
  dateIso: string,
  enabledLayers?: Set<ScheduleFilterLayer>
): UnifiedDayItem[] {
  const items: UnifiedDayItem[] = [];
  const allow = (fl: ScheduleFilterLayer) => !enabledLayers || enabledLayers.has(fl);

  for (const holiday of getHolidaysForDate(dateIso)) {
    if (!allow('events')) continue;
    items.push({
      key: `holiday-${dateIso}-${holiday}`,
      layer: 'schedule',
      filterLayer: 'events',
      dateIso,
      title: holiday,
      timeLabel: 'All Day · Holiday',
      sortKey: '0-00:00',
      isAllDay: true,
      startMinutes: 0,
      durationMinutes: 60,
      colorHex: '#6b4c9a',
      isHoliday: true,
    });
  }

  for (const bday of detectContactBirthdaysForDate(store, dateIso)) {
    if (!allow('family')) continue;
    items.push({
      key: bday.key,
      layer: 'schedule',
      filterLayer: 'family',
      dateIso,
      title: bday.name,
      timeLabel: 'All Day · Birthday',
      sortKey: '0-00:01',
      isAllDay: true,
      startMinutes: 0,
      durationMinutes: 60,
      colorHex: '#1f7a68',
      isBirthday: true,
    });
  }

  for (const ev of store.events) {
    if (ev.date !== dateIso) continue;
    const { filterLayer, colorHex } = classifyEventFilterLayer(ev);
    if (!allow(filterLayer)) continue;
    const startMinutes = parseHHMMToMinutes(ev.startTime);
    const endMinutes = ev.endTime ? parseHHMMToMinutes(ev.endTime) : startMinutes + 60;
    const durationMinutes = Math.max(25, endMinutes > startMinutes ? endMinutes - startMinutes : 60);
    items.push({
      key: `event-${ev.id}`,
      layer: 'schedule',
      filterLayer,
      dateIso,
      title: ev.title,
      timeLabel: ev.endTime ? `${ev.startTime} – ${ev.endTime}` : ev.startTime,
      sortKey: `1-${ev.startTime || '00:00'}`,
      isAllDay: !ev.startTime,
      startMinutes,
      durationMinutes,
      colorHex,
      subtitle: ev.location || ev.notes || undefined,
      eventRef: ev,
    });
  }

  for (const t of store.tasks) {
    if (t.dueDate !== dateIso || !allow('tasks')) continue;
    const hasTime = Boolean(t.dueTime && t.dueTime.trim());
    items.push({
      key: `task-${t.id}`,
      layer: 'task',
      filterLayer: 'tasks',
      dateIso,
      title: t.title,
      timeLabel: hasTime ? t.dueTime : 'All Day Task',
      sortKey: `2-${t.dueTime || '00:02'}`,
      isAllDay: !hasTime,
      startMinutes: hasTime ? parseHHMMToMinutes(t.dueTime) : 0,
      durationMinutes: 30,
      colorHex: '#b45309',
      subtitle: t.notes || undefined,
      completed: t.completed,
      taskRef: t,
    });
  }

  for (const rem of store.reminders) {
    const remDate = localDateIsoFromMs(rem.triggerAt);
    const matchesDate = remDate === dateIso || (rem.repeat === 'daily' && rem.enabled);
    if (!matchesDate) continue;
    if (rem.id.startsWith('evt-')) {
      const parentId = rem.id.slice(4);
      if (store.events.some(ev => ev.id === parentId && ev.date === dateIso)) {
        continue;
      }
    }
    const isPrayer = Boolean(rem.prayerMeta || rem.kind === 'prayer');
    const filterLayer: ScheduleFilterLayer = isPrayer ? 'ministry' : 'reminders';
    if (!allow(filterLayer)) continue;
    const hhmm = rem.dueTime || rem.prayerMeta?.prayerTime || localTimeHHMMFromMs(rem.triggerAt);
    items.push({
      key: `rem-${rem.id}`,
      layer: 'reminder',
      filterLayer,
      dateIso,
      title: rem.title,
      timeLabel: hhmm,
      sortKey: `3-${hhmm}`,
      isAllDay: false,
      startMinutes: parseHHMMToMinutes(hhmm),
      durationMinutes: 25,
      colorHex: isPrayer ? '#7c4d8b' : '#9f4e3f',
      subtitle: rem.prayerMeta ? rem.prayerMeta.translation : rem.body || undefined,
      enabled: rem.enabled,
      isPrayer,
      reminderRef: rem,
    });
  }

  return items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
}

export function projectScheduleRange(
  store: PdaStore,
  startIso: string,
  daysCount: number,
  enabledLayers?: Set<ScheduleFilterLayer>
): Array<{ dateIso: string; items: UnifiedDayItem[] }> {
  const days: Array<{ dateIso: string; items: UnifiedDayItem[] }> = [];
  for (let i = 0; i < daysCount; i += 1) {
    const dateIso = addDaysIso(startIso, i);
    const items = projectUnifiedDayItems(store, dateIso, enabledLayers);
    if (items.length > 0 || i === 0) {
      days.push({ dateIso, items });
    }
  }
  return days;
}

export function getUnscheduledTasks(store: PdaStore): PdaTask[] {
  return store.tasks
    .filter(t => !t.dueDate || !t.dueDate.trim())
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return b.createdAt - a.createdAt;
    });
}

export function getMonthDayMarkers(
  store: PdaStore,
  year: number,
  monthIndex: number,
  enabledLayers?: Set<ScheduleFilterLayer>
): Map<string, MonthDayMarkerSummary> {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const map = new Map<string, MonthDayMarkerSummary>();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const items = projectUnifiedDayItems(store, iso, enabledLayers);
    // Avoid cluttering every day of month grid with daily-recurring prayer badges unless non-daily items exist or selected
    const monthPills = items.filter(it => !(it.reminderRef?.repeat === 'daily'));
    if (monthPills.length === 0) continue;
    map.set(iso, {
      events: monthPills.filter(i => i.layer === 'schedule').length,
      tasks: monthPills.filter(i => i.layer === 'task' && !i.completed).length,
      reminders: monthPills.filter(i => i.layer === 'reminder').length,
      pills: monthPills.slice(0, 3).map(i => ({ key: i.key, title: i.title, colorHex: i.colorHex })),
    });
  }
  return map;
}

export function syncTaskNativeAlarm(task: PdaTask): void {
  const alarmId = `task-${task.id}`;
  const reqCode = task.alarmRequestCode ?? computeAlarmRequestCode(alarmId);
  if (task.completed || !task.dueDate || !task.dueTime) {
    cancelNativeReminder(alarmId, reqCode);
    return;
  }
  const triggerAt = parseScheduleDateTimeToMs(task.dueDate, task.dueTime);
  if (!Number.isFinite(triggerAt) || triggerAt <= Date.now()) {
    cancelNativeReminder(alarmId, reqCode);
    return;
  }
  syncNativeReminder({
    id: alarmId,
    title: `Task Due: ${task.title}`,
    body: task.notes || `Scheduled for ${task.dueDate} at ${task.dueTime}`,
    triggerAt,
    repeat: 'none',
    enabled: true,
    kind: 'task',
    layer: 'task',
    dueTime: task.dueTime,
    alarmRequestCode: reqCode,
    createdAt: task.createdAt,
  });
}

export function cancelTaskNativeAlarm(taskId: string, explicitRequestCode?: number): void {
  const alarmId = `task-${taskId}`;
  cancelNativeReminder(alarmId, explicitRequestCode ?? computeAlarmRequestCode(alarmId));
}
