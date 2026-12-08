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

export interface UnifiedDayItem {
  key: string;
  layer: UnifiedScheduleLayer;
  title: string;
  timeLabel: string;
  sortKey: string;
  subtitle?: string;
  completed?: boolean;
  enabled?: boolean;
  isPrayer?: boolean;
  eventRef?: PdaEvent;
  taskRef?: PdaTask;
  reminderRef?: PdaReminder;
}

export interface MonthDayMarkerSummary {
  events: number;
  tasks: number;
  reminders: number;
}

function localDateIsoFromMs(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function localTimeHHMMFromMs(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function parseScheduleDateTimeToMs(dateIso: string, timeStr: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

/**
 * Non-destructive projection combining events, dated tasks, and active/scheduled reminders
 * for a single calendar date without mutating or merging their underlying stores.
 */
export function projectUnifiedDayItems(store: PdaStore, dateIso: string): UnifiedDayItem[] {
  const items: UnifiedDayItem[] = [];

  for (const ev of store.events) {
    if (ev.date !== dateIso) continue;
    items.push({
      key: `event-${ev.id}`,
      layer: 'schedule',
      title: ev.title,
      timeLabel: ev.endTime ? `${ev.startTime} – ${ev.endTime}` : ev.startTime,
      sortKey: `0-${ev.startTime || '00:00'}`,
      subtitle: ev.location || ev.notes || undefined,
      eventRef: ev,
    });
  }

  for (const t of store.tasks) {
    if (t.dueDate !== dateIso) continue;
    items.push({
      key: `task-${t.id}`,
      layer: 'task',
      title: t.title,
      timeLabel: t.dueTime || 'Anytime',
      sortKey: `1-${t.dueTime || '23:59'}`,
      subtitle: t.notes || undefined,
      completed: t.completed,
      taskRef: t,
    });
  }

  for (const rem of store.reminders) {
    const remDate = localDateIsoFromMs(rem.triggerAt);
    const matchesDate = remDate === dateIso || (rem.repeat === 'daily' && rem.enabled);
    if (!matchesDate) continue;
    // Skip duplicate event-mirror reminders if the parent event is already displayed on that day
    if (rem.id.startsWith('evt-')) {
      const parentId = rem.id.slice(4);
      if (store.events.some(ev => ev.id === parentId && ev.date === dateIso)) {
        continue;
      }
    }
    const hhmm = rem.dueTime || rem.prayerMeta?.prayerTime || localTimeHHMMFromMs(rem.triggerAt);
    items.push({
      key: `rem-${rem.id}`,
      layer: 'reminder',
      title: rem.title,
      timeLabel: hhmm,
      sortKey: `2-${hhmm}`,
      subtitle: rem.prayerMeta ? rem.prayerMeta.translation : rem.body || undefined,
      enabled: rem.enabled,
      isPrayer: Boolean(rem.prayerMeta || rem.kind === 'prayer'),
      reminderRef: rem,
    });
  }

  return items.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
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
  monthIndex: number
): Map<string, MonthDayMarkerSummary> {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const map = new Map<string, MonthDayMarkerSummary>();

  const bump = (iso: string, key: keyof MonthDayMarkerSummary) => {
    if (!iso.startsWith(prefix)) return;
    const cur = map.get(iso) || { events: 0, tasks: 0, reminders: 0 };
    cur[key] += 1;
    map.set(iso, cur);
  };

  for (const ev of store.events) bump(ev.date, 'events');
  for (const t of store.tasks) {
    if (!t.completed && t.dueDate) bump(t.dueDate, 'tasks');
  }
  for (const r of store.reminders) {
    if (!r.enabled || r.id.startsWith('evt-') || r.repeat === 'daily') continue;
    bump(localDateIsoFromMs(r.triggerAt), 'reminders');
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
