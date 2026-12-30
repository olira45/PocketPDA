import { useState, type FormEvent } from 'react';
import { Calendar, CheckCircle2, Circle, Download, Plus, Trash2 } from 'lucide-react';
import type { PalmCalendarEvent, PalmDataV2 } from '../../lib/palm-data-v2';

interface PlannerAppProps {
  initialView?: 'events' | 'tasks';
  events: PalmCalendarEvent[];
  tasks: PalmDataV2['tasks'];
  onEventsChange: (events: PalmCalendarEvent[]) => void;
  onTasksChange: (tasks: PalmDataV2['tasks']) => void;
  onExportIcs: () => void;
}

export function PlannerApp({
  initialView = 'events',
  events,
  tasks,
  onEventsChange,
  onTasksChange,
  onExportIcs,
}: PlannerAppProps) {
  const [view, setView] = useState<'events' | 'tasks'>(initialView);
  const today = new Date().toISOString().slice(0, 10);

  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(today);
  const [evTime, setEvTime] = useState('09:00');
  const [taskTitle, setTaskTitle] = useState('');

  const addEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const next: PalmCalendarEvent[] = [
      ...events,
      { id: `ev-${Date.now()}`, title: evTitle.trim(), date: evDate || today, startTime: evTime || undefined },
    ].sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
    onEventsChange(next);
    setEvTitle('');
  };

  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onTasksChange([
      { id: `task-${Date.now()}`, title: taskTitle.trim(), completed: false, createdAt: Date.now() },
      ...tasks,
    ]);
    setTaskTitle('');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-2">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setView('events')}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view === 'events' ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            Date Book ({events.length})
          </button>
          <button
            type="button"
            onClick={() => setView('tasks')}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view === 'tasks' ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            To Do ({tasks.filter((t) => !t.completed).length})
          </button>
        </div>
        <button
          type="button"
          onClick={onExportIcs}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10"
        >
          <Download size={12} /> .ics
        </button>
      </div>

      {view === 'events' && (
        <div className="space-y-4">
          <form
            onSubmit={addEvent}
            className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3"
          >
            <input
              type="text"
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="New event title..."
              className="min-w-[160px] flex-1 rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <input
              type="date"
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#141820] px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <input
              type="time"
              value={evTime}
              onChange={(e) => setEvTime(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#141820] px-2.5 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
            >
              <Plus size={13} /> Add
            </button>
          </form>

          {events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
              No PalmPDA events yet. Add one above.
            </div>
          ) : (
            <div className="space-y-2">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1f2530] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Calendar size={15} className="text-sky-300" />
                    <div>
                      <div className="text-sm font-medium text-white">{ev.title}</div>
                      <div className="text-[11px] font-mono text-white/55">
                        {ev.date}
                        {ev.startTime ? ` · ${ev.startTime}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEventsChange(events.filter((x) => x.id !== ev.id))}
                    aria-label="Delete event"
                    className="rounded-lg p-1.5 text-white/45 hover:bg-white/10 hover:text-rose-300"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'tasks' && (
        <div className="space-y-4">
          <form
            onSubmit={addTask}
            className="flex gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="New task..."
              className="flex-1 rounded-lg border border-white/15 bg-[#141820] px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-300"
            >
              <Plus size={13} /> Add
            </button>
          </form>

          {tasks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-xs text-white/50">
              No tasks yet. Add your first to-do above.
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#1f2530] px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onTasksChange(
                        tasks.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t))
                      )
                    }
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    {task.completed ? (
                      <CheckCircle2 size={16} className="text-emerald-300" />
                    ) : (
                      <Circle size={16} className="text-white/40" />
                    )}
                    <span
                      className={`text-sm ${
                        task.completed ? 'text-white/40 line-through' : 'text-white'
                      }`}
                    >
                      {task.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onTasksChange(tasks.filter((t) => t.id !== task.id))}
                    aria-label="Delete task"
                    className="rounded-lg p-1.5 text-white/45 hover:bg-white/10 hover:text-rose-300"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
