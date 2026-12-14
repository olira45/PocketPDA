import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Folder,
  Mic,
  PenTool,
  Plus,
  RefreshCw,
  Terminal,
  Wallet,
} from 'lucide-react';
import type {NavModule, PDADataSnapshot} from '../types/pda';
import {formatDateISO, getDailyReflection, OFFLINE_REFLECTIONS} from '../lib/seedData';

interface TodayModuleProps {
  data: PDADataSnapshot;
  onNavigate: (module: NavModule) => void;
  onToggleTask: (taskId: string) => void;
  onToggleHabitToday: (habitId: string) => void;
  onQuickAddTask: (title: string) => void;
  onQuickAddNote: (title: string) => void;
  onUpdatePreferences: (patch: Partial<PDADataSnapshot['preferences']>) => void;
}

export const TodayModule: React.FC<TodayModuleProps> = ({
  data,
  onNavigate,
  onToggleTask,
  onToggleHabitToday,
  onQuickAddTask,
  onQuickAddNote,
  onUpdatePreferences,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [quickText, setQuickText] = useState('');
  const [quickMode, setQuickMode] = useState<'task' | 'note'>('task');
  const [reflectionOffset, setReflectionOffset] = useState(0);
  const [editingFocus, setEditingFocus] = useState(false);
  const [focusDraft, setFocusDraft] = useState(data.preferences.dailyFocus);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setFocusDraft(data.preferences.dailyFocus);
  }, [data.preferences.dailyFocus]);

  const todayISO = formatDateISO(now);

  const greeting = useMemo(() => {
    const h = now.getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, [now]);

  const todayEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.date === todayISO)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [data.events, todayISO],
  );

  const openTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => !t.completed)
        .sort((a, b) => {
          const order = {high: 0, medium: 1, low: 2};
          if (order[a.priority] !== order[b.priority]) return order[a.priority] - order[b.priority];
          return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
        }),
    [data.tasks],
  );

  const habitsDoneToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(todayISO)).length,
    [data.habits, todayISO],
  );

  const monthlySpent = useMemo(() => {
    const monthPrefix = todayISO.slice(0, 7);
    return data.expenses
      .filter((e) => e.type === 'expense' && e.date.startsWith(monthPrefix))
      .reduce((acc, e) => acc + e.amount, 0);
  }, [data.expenses, todayISO]);

  const activeReflection = useMemo(() => {
    if (reflectionOffset === 0) return getDailyReflection(now);
    const baseIdx = OFFLINE_REFLECTIONS.indexOf(getDailyReflection(now));
    const idx = (baseIdx + reflectionOffset) % OFFLINE_REFLECTIONS.length;
    return OFFLINE_REFLECTIONS[idx < 0 ? idx + OFFLINE_REFLECTIONS.length : idx];
  }, [now, reflectionOffset]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) return;
    if (quickMode === 'task') {
      onQuickAddTask(trimmed);
    } else {
      onQuickAddNote(trimmed);
    }
    setQuickText('');
  };

  const handleFocusSave = () => {
    onUpdatePreferences({dailyFocus: focusDraft.trim() || 'Steward today with clarity and focus.'});
    setEditingFocus(false);
  };

  const calculateStreak = (dates: string[]) => {
    let streak = 0;
    const cursor = new Date();
    const set = new Set(dates);
    if (!set.has(formatDateISO(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (set.has(formatDateISO(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  };

  return (
    <div className="space-y-6">
      {/* Primary Today Header Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 lg:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {now.toLocaleDateString([], {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}{' '}
              · {data.preferences.ownerName}
            </div>
            <h2 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {greeting}.
            </h2>
            {editingFocus ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={focusDraft}
                  onChange={(e) => setFocusDraft(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleFocusSave()}
                  className="w-full sm:w-96 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleFocusSave}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
                >
                  Save Focus
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingFocus(true)}
                className="text-left text-sm text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                title="Click to edit daily focus"
              >
                {data.preferences.dailyFocus}
              </button>
            )}
          </div>

          <div className="flex items-baseline gap-2 lg:text-right">
            <span className="font-mono text-3xl lg:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {now.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        </div>

        {/* Instant Quick Capture Bar */}
        <form
          onSubmit={handleQuickSubmit}
          className="mt-5 flex flex-col gap-2.5 border-t border-slate-200 dark:border-slate-800 pt-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1 shrink-0 self-start">
            <button
              type="button"
              onClick={() => setQuickMode('task')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickMode === 'task'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Quick Task
            </button>
            <button
              type="button"
              onClick={() => setQuickMode('note')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                quickMode === 'note'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Quick Memo
            </button>
          </div>
          <div className="flex flex-1 items-center gap-2">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder={
                quickMode === 'task'
                  ? 'Add a task due today...'
                  : 'Capture a quick memo to Notes...'
              }
              className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Save
            </button>
          </div>
        </form>
      </section>

      {/* 4-Column Summary Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Events Today</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {todayEvents.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {todayEvents[0] ? `Next at ${todayEvents[0].startTime}` : 'Clear schedule'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Open Tasks</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {openTasks.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {openTasks.filter((t) => t.priority === 'high').length} high priority
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Habits Done</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {habitsDoneToday}/{data.habits.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            Daily consistency
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ledger')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-500 dark:text-slate-400">Month Spent</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {data.preferences.currencySymbol}
            {monthlySpent.toFixed(0)}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            Budget {data.preferences.currencySymbol}
            {data.preferences.monthlyBudget.toLocaleString()}
          </div>
        </button>
      </section>

      {/* Main Two-Column Briefing Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Schedule & Priority Tasks */}
        <div className="space-y-6 lg:col-span-7">
          {/* Today's Agenda */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Today&apos;s Schedule
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                Open Calendar
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayEvents.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No appointments scheduled for today.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Schedule Event
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todayEvents.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-4 py-3.5">
                    <div className="w-24 shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400 pt-0.5 tabular-nums">
                      {ev.startTime} – {ev.endTime}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-white">
                        {ev.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {ev.category}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Priority Tasks */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Priority Tasks
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                All Tasks
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {openTasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                All tasks are complete.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {openTasks.slice(0, 6).map((task) => (
                  <div key={task.id} className="flex items-center gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Mark ${task.title} complete`}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-300 dark:border-slate-600 hover:border-blue-500 transition-colors cursor-pointer"
                    >
                      {task.completed && <Check className="h-3.5 w-3.5 text-blue-600" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {task.project}
                        {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                        {' · '}
                        <span
                          className={
                            task.priority === 'high'
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : task.priority === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {task.priority === 'high'
                            ? 'High priority'
                            : task.priority === 'medium'
                              ? 'Medium priority'
                              : 'Low priority'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Habits, Quick Launch & Daily Reflection */}
        <div className="space-y-6 lg:col-span-5">
          {/* Daily Habits Check-In */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily Habits
              </h3>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {habitsDoneToday} of {data.habits.length} done
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {data.habits.map((habit) => {
                const done = habit.completedDates.includes(todayISO);
                const streak = calculateStreak(habit.completedDates);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => onToggleHabitToday(habit.id)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`truncate text-sm font-medium ${
                            done
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {habit.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {habit.cadence}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {streak}d streak
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daily Wisdom & Personal Reflection */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily Reflection
              </h3>
              <button
                type="button"
                onClick={() => setReflectionOffset((n) => n + 1)}
                aria-label="Next reflection"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Next
              </button>
            </div>
            <blockquote className="mt-3.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              &ldquo;{activeReflection.text}&rdquo;
            </blockquote>
            <div className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              — {activeReflection.source}
            </div>

            <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
              <label
                htmlFor="daily-reflection-note"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Personal Note / Gratitude
              </label>
              <textarea
                id="daily-reflection-note"
                rows={3}
                value={data.preferences.reflectionNote}
                onChange={(e) => onUpdatePreferences({reflectionNote: e.target.value})}
                placeholder="Write a brief prayer, reflection, or intention for today..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none resize-none"
              />
            </div>
          </section>

          {/* Direct Instrument Shortcuts */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
              Quick Instruments
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {id: 'assistant' as NavModule, label: 'Assistant', icon: Terminal},
                {id: 'files' as NavModule, label: 'Files & Folders', icon: Folder},
                {id: 'sketch' as NavModule, label: 'Stylus Pad', icon: PenTool},
                {id: 'voice' as NavModule, label: 'Voice Memo', icon: Mic},
                {id: 'notes' as NavModule, label: 'Notes', icon: FileText},
                {id: 'ledger' as NavModule, label: 'Expense Ledger', icon: Wallet},
              ].map((shortcut) => {
                const Icon = shortcut.icon;
                return (
                  <button
                    key={shortcut.id}
                    type="button"
                    onClick={() => onNavigate(shortcut.id)}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{shortcut.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
