import React, {useMemo, useState} from 'react';
import {Check, Plus, Search, Trash2, ChevronDown, ChevronRight} from 'lucide-react';
import type {HabitItem, TaskItem, TaskPriority} from '../types/pda';
import {formatDateISO, offsetDateISO} from '../lib/seedData';

interface TasksModuleProps {
  tasks: TaskItem[];
  habits: HabitItem[];
  onSaveTask: (task: TaskItem) => void;
  onDeleteTask: (id: string) => void;
  onSaveHabit: (habit: HabitItem) => void;
  onDeleteHabit: (id: string) => void;
}

export const TasksModule: React.FC<TasksModuleProps> = ({
  tasks,
  habits,
  onSaveTask,
  onDeleteTask,
  onSaveHabit,
  onDeleteHabit,
}) => {
  const [activeTab, setActiveTab] = useState<'tasks' | 'habits'>('tasks');
  const [filter, setFilter] = useState<'open' | 'today' | 'high' | 'completed' | 'all'>('open');
  const [search, setSearch] = useState('');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newSubtaskText, setNewSubtaskText] = useState('');

  // New Task Form
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(formatDateISO(new Date()));
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [project, setProject] = useState('Personal');

  // New Habit Form
  const [habitName, setHabitName] = useState('');
  const [habitCadence, setHabitCadence] = useState('Daily');

  const todayISO = formatDateISO(new Date());

  const last7Days = useMemo(() => {
    const arr: Array<{iso: string; dayLabel: string; numLabel: string}> = [];
    for (let i = -6; i <= 0; i++) {
      const iso = offsetDateISO(i);
      const d = new Date(`${iso}T12:00:00`);
      arr.push({
        iso,
        dayLabel: d.toLocaleDateString([], {weekday: 'short'}).slice(0, 2),
        numLabel: String(d.getDate()),
      });
    }
    return arr;
  }, []);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (filter === 'open' && t.completed) return false;
        if (filter === 'completed' && !t.completed) return false;
        if (filter === 'today' && (t.completed || t.dueDate !== todayISO)) return false;
        if (filter === 'high' && (t.completed || t.priority !== 'high')) return false;
        if (q && !`${t.title} ${t.project} ${t.notes}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pOrder = {high: 0, medium: 1, low: 2};
        if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [tasks, filter, search, todayISO]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveTask({
      id: `tsk-${Date.now()}`,
      title: title.trim(),
      notes: '',
      dueDate,
      priority,
      project: project.trim() || 'Personal',
      completed: false,
      subtasks: [],
      createdAt: Date.now(),
    });
    setTitle('');
  };

  const handleAddSubtask = (task: TaskItem) => {
    const t = newSubtaskText.trim();
    if (!t) return;
    onSaveTask({
      ...task,
      subtasks: [...task.subtasks, {id: `st-${Date.now()}`, title: t, completed: false}],
    });
    setNewSubtaskText('');
  };

  const handleToggleSubtask = (task: TaskItem, subId: string) => {
    onSaveTask({
      ...task,
      subtasks: task.subtasks.map((s) =>
        s.id === subId ? {...s, completed: !s.completed} : s,
      ),
    });
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    onSaveHabit({
      id: `hab-${Date.now()}`,
      name: habitName.trim(),
      cadence: habitCadence.trim() || 'Daily',
      completedDates: [],
      createdAt: Date.now(),
    });
    setHabitName('');
  };

  const toggleHabitDate = (habit: HabitItem, iso: string) => {
    const exists = habit.completedDates.includes(iso);
    onSaveHabit({
      ...habit,
      completedDates: exists
        ? habit.completedDates.filter((d) => d !== iso)
        : [...habit.completedDates, iso],
    });
  };

  const calculateStreak = (dates: string[]) => {
    let streak = 0;
    const cursor = new Date();
    const set = new Set(dates);
    if (!set.has(formatDateISO(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (set.has(formatDateISO(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'tasks'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Tasks ({tasks.filter((t) => !t.completed).length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('habits')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'habits'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Daily Habits ({habits.length})
          </button>
        </div>

        {activeTab === 'tasks' && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks..."
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {activeTab === 'tasks' ? (
        <>
          {/* Add Task Bar */}
          <form
            onSubmit={handleAddTask}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 grid grid-cols-1 gap-3 lg:grid-cols-12"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a new task..."
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none lg:col-span-5"
            />
            <input
              type="text"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              placeholder="Project"
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none lg:col-span-2"
            >
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </select>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap lg:col-span-1"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {id: 'open', label: 'Open'},
                {id: 'today', label: 'Due Today'},
                {id: 'high', label: 'High Priority'},
                {id: 'completed', label: 'Completed'},
                {id: 'all', label: 'All'},
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  filter === f.id
                    ? 'bg-slate-900 dark:bg-blue-600 text-white'
                    : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Task List */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredTasks.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No tasks match this view.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const expanded = expandedTaskId === task.id;
                const doneSub = task.subtasks.filter((s) => s.completed).length;
                return (
                  <div key={task.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => onSaveTask({...task, completed: !task.completed})}
                        aria-label={`Toggle ${task.title}`}
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                          task.completed
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-blue-500'
                        }`}
                      >
                        {task.completed && <Check className="h-3.5 w-3.5" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setExpandedTaskId(expanded ? null : task.id)}
                          className="flex items-center gap-1.5 text-left cursor-pointer"
                        >
                          {expanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`text-sm font-medium ${
                              task.completed
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {task.title}
                          </span>
                        </button>
                        <div className="mt-1 pl-5 text-xs text-slate-500 dark:text-slate-400">
                          {task.project}
                          {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                          {' · '}
                          <span
                            className={
                              task.priority === 'high'
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : task.priority === 'medium'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : ''
                            }
                          >
                            {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                          </span>
                          {task.subtasks.length > 0 && ` · ${doneSub}/${task.subtasks.length} steps`}
                        </div>

                        {expanded && (
                          <div className="mt-3 pl-5 space-y-3">
                            <textarea
                              rows={2}
                              value={task.notes}
                              onChange={(e) => onSaveTask({...task, notes: e.target.value})}
                              placeholder="Add task notes..."
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none resize-none"
                            />
                            <div className="space-y-1.5">
                              {task.subtasks.map((sub) => (
                                <div key={sub.id} className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSubtask(task, sub.id)}
                                    className={`flex h-5 w-5 items-center justify-center rounded border cursor-pointer ${
                                      sub.completed
                                        ? 'border-emerald-600 bg-emerald-600 text-white'
                                        : 'border-slate-300 dark:border-slate-600'
                                    }`}
                                  >
                                    {sub.completed && <Check className="h-3 w-3" />}
                                  </button>
                                  <span
                                    className={`text-xs ${
                                      sub.completed
                                        ? 'text-slate-400 line-through'
                                        : 'text-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    {sub.title}
                                  </span>
                                </div>
                              ))}
                              <div className="flex items-center gap-2 pt-1">
                                <input
                                  type="text"
                                  value={newSubtaskText}
                                  onChange={(e) => setNewSubtaskText(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddSubtask(task);
                                    }
                                  }}
                                  placeholder="Add a checklist step..."
                                  className="h-8 flex-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddSubtask(task)}
                                  className="h-8 rounded-md bg-slate-900 dark:bg-slate-700 px-3 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
                                >
                                  Add Step
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </section>
        </>
      ) : (
        /* Habits 7-Day Rolling Tracker */
        <div className="space-y-5">
          <form
            onSubmit={handleAddHabit}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={habitName}
              onChange={(e) => setHabitName(e.target.value)}
              placeholder="New habit (e.g., Read 20 minutes)"
              className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={habitCadence}
              onChange={(e) => setHabitCadence(e.target.value)}
              placeholder="Cadence (e.g., Daily)"
              className="h-10 sm:w-44 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add Habit
            </button>
          </form>

          <section className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Habit</th>
                  {last7Days.map((d) => (
                    <th key={d.iso} className="px-2 py-3 text-center font-mono tabular-nums">
                      <div>{d.dayLabel}</div>
                      <div className="text-[11px] text-slate-400">{d.numLabel}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Streak</th>
                  <th className="w-12 px-2 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {habits.map((habit) => (
                  <tr key={habit.id}>
                    <td className="px-4 py-3.5">
                      <div className="text-sm font-medium text-slate-900 dark:text-white">
                        {habit.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {habit.cadence}
                      </div>
                    </td>
                    {last7Days.map((d) => {
                      const checked = habit.completedDates.includes(d.iso);
                      return (
                        <td key={d.iso} className="px-2 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => toggleHabitDate(habit, d.iso)}
                            aria-label={`Toggle ${habit.name} for ${d.iso}`}
                            className={`mx-auto flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                              checked
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 hover:border-blue-500'
                            }`}
                          >
                            {checked && <Check className="h-4 w-4" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                      {calculateStreak(habit.completedDates)}d
                    </td>
                    <td className="px-2 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteHabit(habit.id)}
                        aria-label={`Delete ${habit.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {habits.length === 0 && (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-sm text-slate-500">
                      No habits tracked yet. Add your first daily practice above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
};
