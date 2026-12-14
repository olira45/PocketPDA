import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowRight,
  Calendar,
  Car,
  Check,
  CheckSquare,
  CloudSun,
  Compass,
  FileText,
  Folder,
  Lock,
  Mic,
  Navigation,
  PenTool,
  Plus,
  ScanText,
  Search,
  Terminal,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import type {NavModule, PDADataSnapshot, UserPreferences} from '../types/pda';
import {formatDateISO, getDailyReflection} from '../lib/seedData';
import {formatBytes} from '../lib/db';
import {getAccentTheme} from '../lib/accents';
import {playTapSound} from '../lib/haptics';

interface WebDesktopHomeProps {
  data: PDADataSnapshot;
  onNavigate: (module: NavModule, opts?: {itemId?: string; folderId?: string | null}) => void;
  onOpenSearch: () => void;
  onOpenAssistant: () => void;
  onToggleTask: (id: string) => void;
  onToggleHabitToday: (id: string) => void;
  onQuickAddTask: (title: string) => void;
  onQuickAddNote: (title: string) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
}

const DESKTOP_TOOLS: Array<{
  id: NavModule;
  label: string;
  caption: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {id: 'maps', label: 'Maps & GPS', caption: 'Online + Offline GPS', icon: Navigation},
  {id: 'weather', label: 'Weather', caption: 'Live & cached forecast', icon: CloudSun},
  {id: 'scanner', label: 'Doc Scanner', caption: 'Photo + Word .docx', icon: ScanText},
  {id: 'files', label: 'Files & Reader', caption: 'PDF, EPUB, Office', icon: Folder},
  {id: 'sketch', label: 'Stylus Pad', caption: 'High-FPS ink canvas', icon: PenTool},
  {id: 'voice', label: 'Voice Memos', caption: 'Offline recorder', icon: Mic},
  {id: 'contacts', label: 'People Hub', caption: 'Directory & vCard', icon: Users},
  {id: 'ledger', label: 'Expense Ledger', caption: 'Budget & CSV', icon: Wallet},
  {id: 'toolbox', label: 'Toolbox', caption: 'Calc, units, timer', icon: Wrench},
  {id: 'vault', label: 'Secure Vault', caption: 'AES-256 local lock', icon: Lock},
];

export const WebDesktopHome: React.FC<WebDesktopHomeProps> = ({
  data,
  onNavigate,
  onOpenSearch,
  onOpenAssistant,
  onToggleTask,
  onToggleHabitToday,
  onQuickAddTask,
  onQuickAddNote,
  onUpdatePreferences,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [quickTaskInput, setQuickTaskInput] = useState('');
  const [quickNoteInput, setQuickNoteInput] = useState('');
  const accent = getAccentTheme(data.preferences.accentColor);
  const soundEnabled = data.preferences.soundEnabled ?? true;

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const todayISO = formatDateISO(now);
  const reflection = useMemo(() => getDailyReflection(now), [now]);

  const greeting = useMemo(() => {
    const hr = now.getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, [now]);

  const upcomingEvents = useMemo(
    () =>
      data.events
        .filter((e) => e.date >= todayISO)
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
        .slice(0, 5),
    [data.events, todayISO],
  );

  const openTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => !t.completed)
        .sort((a, b) => {
          const rank = {high: 0, medium: 1, low: 2};
          return rank[a.priority] - rank[b.priority];
        }),
    [data.tasks],
  );

  const habitsDoneToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(todayISO)).length,
    [data.habits, todayISO],
  );

  const recentNotes = useMemo(
    () =>
      [...data.notes]
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.updatedAt - a.updatedAt;
        })
        .slice(0, 5),
    [data.notes],
  );

  const recentFiles = useMemo(
    () => [...data.files].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6),
    [data.files],
  );

  const netBalance = useMemo(() => {
    let inc = 0;
    let exp = 0;
    data.expenses.forEach((e) => {
      if (e.type === 'income') inc += e.amount;
      else exp += e.amount;
    });
    return {net: inc - exp, spent: exp};
  }, [data.expenses]);

  const handleSubmitQuickTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTaskInput.trim();
    if (!trimmed) return;
    onQuickAddTask(trimmed);
    setQuickTaskInput('');
  };

  const handleSubmitQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickNoteInput.trim();
    if (!trimmed) return;
    onQuickAddNote(trimmed);
    setQuickNoteInput('');
  };

  const launch = (mod: NavModule, opts?: {itemId?: string; folderId?: string | null}) => {
    playTapSound(soundEnabled);
    onNavigate(mod, opts);
  };

  return (
    <div className="space-y-6">
      {/* Desktop Command Header Banner */}
      <section className="flex flex-col gap-5 border-b border-slate-200 dark:border-slate-800 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {now.toLocaleDateString([], {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
            </span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            {greeting}, {data.preferences.ownerName}
          </h2>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {data.preferences.dailyFocus}
          </p>
        </div>

        {/* Primary Desktop Action Strip */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => launch('scanner')}
            className={`inline-flex h-10 items-center gap-2 rounded-lg px-4 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 ${accent.solidBg} ${accent.hoverBg}`}
          >
            <ScanText className="h-4 w-4" />
            Scan Class Notes
          </button>
          <button
            type="button"
            onClick={() => launch('notes')}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            Open Notes
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onUpdatePreferences({deviceMode: 'car', autoTunePerformance: false});
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Car className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Car Display
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onOpenAssistant();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Terminal className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Ask Steward
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onOpenSearch();
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] px-3.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Search</span>
            <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">Ctrl+K</kbd>
          </button>
        </div>
      </section>

      {/* 4-Column Crisp Key Overview Strip */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => launch('calendar')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Upcoming Schedule</span>
            <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
            {upcomingEvents.length}
          </div>
          <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
            {upcomingEvents[0]
              ? `Next: ${upcomingEvents[0].startTime} · ${upcomingEvents[0].title}`
              : 'No upcoming events'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => launch('tasks')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Open Tasks &amp; Habits</span>
            <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
            {openTasks.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Habits today: {habitsDoneToday} / {data.habits.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => launch('files')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Library &amp; Notebooks</span>
            <Folder className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
            {data.files.length + data.notes.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {data.files.length} files · {data.notes.length} notes · {data.folders.length} folders
          </div>
        </button>

        <button
          type="button"
          onClick={() => launch('ledger')}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 text-left hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Monthly Balance</span>
            <Wallet className="h-4 w-4 text-green-600 dark:text-green-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
            {netBalance.net < 0 ? '-' : ''}
            {data.preferences.currencySymbol}
            {Math.abs(netBalance.net).toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Spent {data.preferences.currencySymbol}
            {netBalance.spent.toFixed(0)} of {data.preferences.currencySymbol}
            {data.preferences.monthlyBudget}
          </div>
        </button>
      </section>

      {/* Main 12-Column Desktop Workspace Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left 8 Columns: Actionable Tasks/Habits, Upcoming Schedule & Recent Files Table */}
        <div className="space-y-6 xl:col-span-8">
          {/* Interactive Priority Tasks & Today's Schedule Split */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Priority Tasks Panel */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Priority Tasks
                </h3>
                <button
                  type="button"
                  onClick={() => launch('tasks')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  All Tasks
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
                {openTasks.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    All caught up. Add a task below.
                  </div>
                ) : (
                  openTasks.slice(0, 5).map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        aria-label={`Complete ${task.title}`}
                        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border border-slate-300 dark:border-slate-600 hover:border-blue-500 cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {task.project}
                          {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                          {task.priority === 'high' ? ' · High priority' : ''}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSubmitQuickTask}
                className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 p-3"
              >
                <input
                  type="text"
                  value={quickTaskInput}
                  onChange={(e) => setQuickTaskInput(e.target.value)}
                  placeholder="Add a quick task..."
                  className="h-9 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-slate-900 dark:bg-slate-700 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-slate-600 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </form>
            </section>

            {/* Upcoming Agenda & Daily Habits Panel */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Agenda &amp; Daily Habits
                </h3>
                <button
                  type="button"
                  onClick={() => launch('calendar')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Calendar
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {upcomingEvents.length === 0 ? (
                  <div className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                    No upcoming appointments scheduled.
                  </div>
                ) : (
                  upcomingEvents.slice(0, 4).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => launch('calendar')}
                      className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {ev.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {ev.date === todayISO ? 'Today' : ev.date}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                        {ev.startTime}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {data.habits.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3 space-y-2 mt-auto">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Today&apos;s Habits ({habitsDoneToday}/{data.habits.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.habits.map((h) => {
                      const done = h.completedDates.includes(todayISO);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => onToggleHabitToday(h.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            done
                              ? 'border-emerald-600/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {done && <Check className="h-3 w-3" />}
                          <span>{h.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* High-Density Desktop Files & Scanned Documents Table */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Recent Files &amp; Scanned Documents
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  PDF, EPUB, Word (.docx), Excel, PowerPoint &amp; Scanned Notes — click any file to open in the Universal Reader
                </p>
              </div>
              <button
                type="button"
                onClick={() => launch('files')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
              >
                File Cabinet
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {recentFiles.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No files stored yet. Scan paper notes or import any document into Files &amp; Reader.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="px-5 py-2.5 font-medium">File Name</th>
                      <th className="px-4 py-2.5 font-medium">Format</th>
                      <th className="px-4 py-2.5 font-medium text-right">Size</th>
                      <th className="px-5 py-2.5 font-medium text-right">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {recentFiles.map((file) => {
                      const ext = file.name.includes('.')
                        ? file.name.split('.').pop()?.toUpperCase() || 'FILE'
                        : 'FILE';
                      return (
                        <tr
                          key={file.id}
                          onClick={() =>
                            launch('files', {folderId: file.folderId, itemId: file.id})
                          }
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                        >
                          <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white max-w-[280px] truncate">
                            {file.name}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-slate-400">
                            {ext}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-right text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatBytes(file.sizeBytes)}
                          </td>
                          <td className="px-5 py-2.5 font-mono text-right text-slate-500 dark:text-slate-400 tabular-nums">
                            {new Date(file.updatedAt).toLocaleDateString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Recent Notes, Compact Desktop App Launcher & Daily Reflection */}
        <div className="space-y-6 xl:col-span-4">
          {/* Recent Notes Quick Panel */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Recent Notes
              </h3>
              <button
                type="button"
                onClick={() => launch('notes')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                All Notes
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentNotes.length === 0 ? (
                <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                  No notes yet. Create one below.
                </div>
              ) : (
                recentNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => launch('notes', {itemId: note.id})}
                    className="block w-full px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {note.title || 'Untitled Note'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {note.folder} · {new Date(note.updatedAt).toLocaleDateString()}
                    </div>
                  </button>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitQuickNote}
              className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 p-3"
            >
              <input
                type="text"
                value={quickNoteInput}
                onChange={(e) => setQuickNoteInput(e.target.value)}
                placeholder="Start a new note title..."
                className="h-9 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Create
              </button>
            </form>
          </section>

          {/* Compact Desktop Workspace Tools */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Workspace Tools
              </h3>
              <button
                type="button"
                onClick={() => launch('today')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5" />
                Today View
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DESKTOP_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => launch(tool.id)}
                    className="flex items-center gap-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800 p-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <Icon className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {tool.label}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {tool.caption}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Daily Reflection */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Daily Reflection</span>
              <span className="font-mono">{reflection.source}</span>
            </div>
            <p className="font-display text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              “{reflection.text}”
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
