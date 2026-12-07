import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearch } from 'wouter';
import {
  Bell,
  BellRing,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Home,
  Mail,
  MapPin,
  Moon,
  NotebookPen,
  Pencil,
  Phone,
  Pin,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import BackupModal from '../components/BackupModal';
import type { Book } from '../lib/library-db';
import { getBooks } from '../lib/library-db';
import {
  advanceReminderTime,
  cancelNativeReminder,
  isRunningInAndroidApp,
  loadPdaStore,
  savePdaStore,
  syncNativeReminder,
  toLocalDateIso,
  type EventCategory,
  type PdaContact,
  type PdaEvent,
  type PdaNote,
  type PdaReminder,
  type PdaStore,
  type PdaTask,
  type ReminderKind,
  type ReminderRepeat,
  type TaskPriority,
} from '../lib/pda-db';
import { useTheme } from '../lib/theme';

type PdaTab = 'today' | 'tasks' | 'calendar' | 'notes' | 'reminders' | 'contacts';

const TABS: Array<{ id: PdaTab; label: string; icon: typeof CheckSquare }> = [
  { id: 'today', label: 'Home', icon: Home },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'contacts', label: 'Contacts', icon: Users },
];

const PRIORITY_BADGE: Record<TaskPriority, { light: string; dark: string; label: string }> = {
  high: { light: 'bg-[#fbede7] text-[#9b3d2c]', dark: 'bg-[#4f241d] text-[#f5b4a7]', label: 'High' },
  medium: { light: 'bg-[#fef3c7] text-[#8a5b08]', dark: 'bg-[#4a3812] text-[#f8d57e]', label: 'Medium' },
  low: { light: 'bg-[#e8eadb] text-[#557567]', dark: 'bg-[#293c33] text-[#c7decb]', label: 'Low' },
};

const CATEGORY_BADGE: Record<EventCategory, { light: string; dark: string; label: string }> = {
  reading: { light: 'bg-[#dfe5cd] text-[#36594d]', dark: 'bg-[#293c33] text-[#cde3cf]', label: 'Reading' },
  study: { light: 'bg-[#e0f2fe] text-[#0c4a6e]', dark: 'bg-[#1b3a54] text-[#bae6fd]', label: 'Study' },
  personal: { light: 'bg-[#fef3c7] text-[#8a5b08]', dark: 'bg-[#4a3812] text-[#fde68a]', label: 'Personal' },
  work: { light: 'bg-[#ede9fe] text-[#5b21b6]', dark: 'bg-[#35265c] text-[#ddd6fe]', label: 'Work' },
};

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateTimeLocal(ms: number): { date: string; time: string } {
  const d = new Date(ms);
  const date = toLocalDateIso(d);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return { date, time };
}

function parseDateTimeToMs(dateIso: string, timeStr: string): number {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0).getTime();
}

export default function Pda() {
  const { isDark, toggleTheme } = useTheme();
  const search = useSearch();
  const initialTab = useMemo<PdaTab>(() => {
    const param = new URLSearchParams(search).get('tab');
    if (param === 'tasks' || param === 'calendar' || param === 'notes' || param === 'reminders' || param === 'contacts') {
      return param;
    }
    return 'today';
  }, [search]);
  const [tab, setTab] = useState<PdaTab>(initialTab);
  const [store, setStore] = useState<PdaStore>(loadPdaStore);
  const [books, setBooks] = useState<Book[]>([]);
  const [showBackup, setShowBackup] = useState(false);
  const [dueAlert, setDueAlert] = useState<PdaReminder | null>(null);
  const [toast, setToast] = useState('');
  const [notifPerm, setNotifPerm] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const isAndroid = useMemo(() => isRunningInAndroidApp(), []);
  const today = toLocalDateIso();

  // Task state
  const [taskFilter, setTaskFilter] = useState<'active' | 'all' | 'done' | 'high'>('active');
  const [taskModal, setTaskModal] = useState<Partial<PdaTask> | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');

  // Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [eventModal, setEventModal] = useState<Partial<PdaEvent> | null>(null);
  const [eventWithReminder, setEventWithReminder] = useState(true);

  // Notes / Journal state
  const [noteFilter, setNoteFilter] = useState<'all' | 'note' | 'journal'>('all');
  const [noteQuery, setNoteQuery] = useState('');
  const [noteModal, setNoteModal] = useState<Partial<PdaNote> | null>(null);

  // Reminders state
  const [remModal, setRemModal] = useState<{
    id?: string;
    title: string;
    body: string;
    date: string;
    time: string;
    repeat: ReminderRepeat;
    kind: ReminderKind;
  } | null>(null);

  // Contacts state
  const [contactQuery, setContactQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [contactModal, setContactModal] = useState<Partial<PdaContact> | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    void getBooks().then(setBooks).catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(t);
  }, [toast]);

  function updateStore(updater: (prev: PdaStore) => PdaStore) {
    setStore(prev => {
      const next = updater(prev);
      savePdaStore(next);
      return next;
    });
  }

  // Foreground reminder watcher (for Chrome / PWA and in-app banner)
  useEffect(() => {
    const checkDue = () => {
      const now = Date.now();
      let fired: PdaReminder | null = null;
      setStore(prev => {
        let changed = false;
        const reminders = prev.reminders.map(r => {
          if (r.enabled && r.triggerAt <= now && (!r.lastFiredAt || now - r.lastFiredAt > 30000)) {
            changed = true;
            fired = r;
            const next = advanceReminderTime(r, now);
            syncNativeReminder(next);
            return next;
          }
          return r;
        });
        if (!changed) return prev;
        const updated = { ...prev, reminders };
        savePdaStore(updated);
        return updated;
      });
      if (fired) {
        const rem = fired as PdaReminder;
        setDueAlert(rem);
        if (!isAndroid && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(rem.title, { body: rem.body || 'Pocket Library PDA Reminder', icon: '/icon-192.png' });
          } catch {}
        }
      }
    };
    checkDue();
    const id = window.setInterval(checkDue, 15000);
    return () => window.clearInterval(id);
  }, [isAndroid]);

  async function requestNotifications() {
    if (typeof Notification === 'undefined') {
      setToast('Browser notifications are not supported here.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      setToast(perm === 'granted' ? 'Notifications enabled.' : 'Notification permission not granted.');
    } catch {}
  }

  // Derived data
  const bookTitleMap = useMemo(() => new Map(books.map(b => [b.id, b.title])), [books]);
  const recentBook = useMemo(() => {
    if (!books.length) return null;
    return [...books].sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt))[0];
  }, [books]);

  const activeTasks = useMemo(() => store.tasks.filter(t => !t.completed), [store.tasks]);
  const todayTasks = useMemo(
    () => activeTasks.filter(t => !t.dueDate || t.dueDate <= today),
    [activeTasks, today]
  );
  const todayEvents = useMemo(
    () => store.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [store.events, today]
  );
  const upcomingReminders = useMemo(
    () => store.reminders.filter(r => r.enabled).sort((a, b) => a.triggerAt - b.triggerAt),
    [store.reminders]
  );

  // Quick Task add
  function handleQuickTask(e: FormEvent) {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    const item: PdaTask = {
      id: crypto.randomUUID(),
      title,
      notes: '',
      dueDate: today,
      dueTime: '',
      priority: 'medium',
      completed: false,
      createdAt: Date.now(),
    };
    updateStore(s => ({ ...s, tasks: [item, ...s.tasks] }));
    setQuickTaskTitle('');
    setToast('Task added for today.');
  }

  function toggleTask(id: string) {
    updateStore(s => ({
      ...s,
      tasks: s.tasks.map(t =>
        t.id === id ? { ...t, completed: !t.completed, completedAt: !t.completed ? Date.now() : null } : t
      ),
    }));
  }

  function saveTaskModal(e: FormEvent) {
    e.preventDefault();
    if (!taskModal) return;
    const title = (taskModal.title || '').trim();
    if (!title) return;
    const item: PdaTask = {
      id: taskModal.id || crypto.randomUUID(),
      title,
      notes: (taskModal.notes || '').trim(),
      dueDate: taskModal.dueDate || '',
      dueTime: taskModal.dueTime || '',
      priority: taskModal.priority || 'medium',
      completed: Boolean(taskModal.completed),
      bookId: taskModal.bookId || undefined,
      createdAt: taskModal.createdAt || Date.now(),
      completedAt: taskModal.completedAt ?? null,
    };
    updateStore(s => ({
      ...s,
      tasks: taskModal.id ? s.tasks.map(t => (t.id === item.id ? item : t)) : [item, ...s.tasks],
    }));
    setTaskModal(null);
    setToast('Task saved.');
  }

  function deleteTask(id: string) {
    updateStore(s => ({ ...s, tasks: s.tasks.filter(t => t.id !== id) }));
    setToast('Task deleted.');
  }

  function saveEventModal(e: FormEvent) {
    e.preventDefault();
    if (!eventModal) return;
    const title = (eventModal.title || '').trim();
    if (!title) return;
    const item: PdaEvent = {
      id: eventModal.id || crypto.randomUUID(),
      title,
      date: eventModal.date || selectedDate,
      startTime: eventModal.startTime || '09:00',
      endTime: eventModal.endTime || '10:00',
      category: eventModal.category || 'study',
      location: (eventModal.location || '').trim(),
      notes: (eventModal.notes || '').trim(),
      createdAt: eventModal.createdAt || Date.now(),
    };
    let createdRem: PdaReminder | null = null;
    if (!eventModal.id && eventWithReminder) {
      const triggerAt = parseDateTimeToMs(item.date, item.startTime);
      if (triggerAt > Date.now()) {
        createdRem = {
          id: `evt-${item.id}`,
          title: item.title,
          body: `${formatShortDate(item.date)} at ${item.startTime}${item.location ? ` · ${item.location}` : ''}`,
          triggerAt,
          repeat: 'none',
          enabled: true,
          kind: 'event',
          createdAt: Date.now(),
        };
      }
    }
    updateStore(s => ({
      ...s,
      events: eventModal.id ? s.events.map(ev => (ev.id === item.id ? item : ev)) : [...s.events, item],
      reminders: createdRem ? [createdRem, ...s.reminders] : s.reminders,
    }));
    if (createdRem) syncNativeReminder(createdRem);
    setEventModal(null);
    setToast(createdRem ? 'Event & reminder saved.' : 'Event saved.');
  }

  function deleteEvent(id: string) {
    cancelNativeReminder(`evt-${id}`);
    updateStore(s => ({
      ...s,
      events: s.events.filter(ev => ev.id !== id),
      reminders: s.reminders.filter(r => r.id !== `evt-${id}`),
    }));
    setToast('Event deleted.');
  }

  function saveNoteModal(e: FormEvent) {
    e.preventDefault();
    if (!noteModal) return;
    const body = (noteModal.body || '').trim();
    const title = (noteModal.title || '').trim();
    if (!body && !title) return;
    const now = Date.now();
    const item: PdaNote = {
      id: noteModal.id || crypto.randomUUID(),
      title: title || (noteModal.kind === 'journal' ? `Journal · ${formatShortDate(noteModal.date || today)}` : 'Quick Note'),
      body,
      kind: noteModal.kind || 'note',
      date: noteModal.date || today,
      pinned: Boolean(noteModal.pinned),
      tags: Array.isArray(noteModal.tags) ? noteModal.tags : [],
      createdAt: noteModal.createdAt || now,
      updatedAt: now,
    };
    updateStore(s => ({
      ...s,
      notes: noteModal.id ? s.notes.map(n => (n.id === item.id ? item : n)) : [item, ...s.notes],
    }));
    setNoteModal(null);
    setToast('Note saved.');
  }

  function togglePinNote(id: string) {
    updateStore(s => ({
      ...s,
      notes: s.notes.map(n => (n.id === id ? { ...n, pinned: !n.pinned } : n)),
    }));
  }

  function deleteNote(id: string) {
    updateStore(s => ({ ...s, notes: s.notes.filter(n => n.id !== id) }));
    setToast('Note deleted.');
  }

  function saveReminderModal(e: FormEvent) {
    e.preventDefault();
    if (!remModal) return;
    const title = remModal.title.trim();
    if (!title) return;
    let triggerAt = parseDateTimeToMs(remModal.date || today, remModal.time || '20:00');
    if (triggerAt <= Date.now() && remModal.repeat !== 'none') {
      const step = remModal.repeat === 'daily' ? 86400000 : 7 * 86400000;
      while (triggerAt <= Date.now()) triggerAt += step;
    }
    const item: PdaReminder = {
      id: remModal.id || crypto.randomUUID(),
      title,
      body: remModal.body.trim(),
      triggerAt,
      repeat: remModal.repeat,
      enabled: true,
      kind: remModal.kind,
      createdAt: Date.now(),
    };
    updateStore(s => ({
      ...s,
      reminders: remModal.id ? s.reminders.map(r => (r.id === item.id ? item : r)) : [item, ...s.reminders],
    }));
    syncNativeReminder(item);
    setRemModal(null);
    setToast('Reminder scheduled.');
  }

  function addPresetReminder(preset: 'daily-reading' | 'focus-break') {
    if (preset === 'daily-reading') {
      const target = new Date();
      target.setHours(20, 0, 0, 0);
      if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
      const item: PdaReminder = {
        id: crypto.randomUUID(),
        title: 'Daily Reading Time',
        body: recentBook ? `Continue "${recentBook.title}" (Page ${recentBook.currentPage})` : 'Time for a quiet reading session.',
        triggerAt: target.getTime(),
        repeat: 'daily',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      updateStore(s => ({ ...s, reminders: [item, ...s.reminders] }));
      syncNativeReminder(item);
      setToast('Daily reading reminder set for 8:00 PM.');
    } else {
      const item: PdaReminder = {
        id: crypto.randomUUID(),
        title: 'Study Focus Check-In',
        body: '25 minutes complete — review your highlights or take a break.',
        triggerAt: Date.now() + 25 * 60 * 1000,
        repeat: 'none',
        enabled: true,
        kind: 'reading',
        createdAt: Date.now(),
      };
      updateStore(s => ({ ...s, reminders: [item, ...s.reminders] }));
      syncNativeReminder(item);
      setToast('25-minute study timer reminder set.');
    }
  }

  function toggleReminder(id: string) {
    let toggled: PdaReminder | null = null;
    updateStore(s => ({
      ...s,
      reminders: s.reminders.map(r => {
        if (r.id !== id) return r;
        toggled = { ...r, enabled: !r.enabled };
        return toggled;
      }),
    }));
    if (toggled) syncNativeReminder(toggled);
  }

  function deleteReminder(id: string) {
    cancelNativeReminder(id);
    updateStore(s => ({ ...s, reminders: s.reminders.filter(r => r.id !== id) }));
    setToast('Reminder removed.');
  }

  function saveContactModal(e: FormEvent) {
    e.preventDefault();
    if (!contactModal) return;
    const name = (contactModal.name || '').trim();
    if (!name) return;
    const item: PdaContact = {
      id: contactModal.id || crypto.randomUUID(),
      name,
      phone: (contactModal.phone || '').trim(),
      email: (contactModal.email || '').trim(),
      org: (contactModal.org || '').trim(),
      notes: (contactModal.notes || '').trim(),
      favorite: Boolean(contactModal.favorite),
      createdAt: contactModal.createdAt || Date.now(),
    };
    updateStore(s => ({
      ...s,
      contacts: contactModal.id ? s.contacts.map(c => (c.id === item.id ? item : c)) : [item, ...s.contacts],
    }));
    setContactModal(null);
    setToast('Contact saved.');
  }

  function deleteContact(id: string) {
    updateStore(s => ({ ...s, contacts: s.contacts.filter(c => c.id !== id) }));
    setToast('Contact deleted.');
  }

  // Filtered lists
  const visibleTasks = useMemo(() => {
    const prioRank: Record<TaskPriority, number> = { high: 0, medium: 1, low: 2 };
    return store.tasks
      .filter(t => {
        if (taskFilter === 'active') return !t.completed;
        if (taskFilter === 'done') return t.completed;
        if (taskFilter === 'high') return !t.completed && t.priority === 'high';
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (prioRank[a.priority] !== prioRank[b.priority]) return prioRank[a.priority] - prioRank[b.priority];
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return b.createdAt - a.createdAt;
      });
  }, [store.tasks, taskFilter]);

  const calendarCells = useMemo(() => {
    const first = new Date(calMonth.year, calMonth.month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(calMonth.year, calMonth.month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; day: number | null }> = [];
    for (let i = 0; i < startOffset; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calMonth.year}-${String(calMonth.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calMonth]);

  const dayEvents = useMemo(
    () => store.events.filter(ev => ev.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [store.events, selectedDate]
  );
  const dayTasks = useMemo(
    () => store.tasks.filter(t => t.dueDate === selectedDate),
    [store.tasks, selectedDate]
  );

  const visibleNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    return store.notes
      .filter(n => {
        if (noteFilter !== 'all' && n.kind !== noteFilter) return false;
        if (!q) return true;
        return [n.title, n.body, ...n.tags].some(v => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [store.notes, noteFilter, noteQuery]);

  const visibleContacts = useMemo(() => {
    const q = contactQuery.trim().toLowerCase();
    return store.contacts
      .filter(c => {
        if (favoritesOnly && !c.favorite) return false;
        if (!q) return true;
        return [c.name, c.phone, c.email, c.org, c.notes].some(v => v.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [store.contacts, contactQuery, favoritesOnly]);

  const cardCls = isDark
    ? 'border-white/12 bg-[#1e2d26] text-[#e6e4d8]'
    : 'border-[#e4e2d8] bg-[#fffdf7] text-[#263e37]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  return (
    <main className="min-h-[100dvh] w-full overflow-x-clip pb-16">
      <div className="app-grain" aria-hidden="true" />

      <header
        className={`relative z-20 border-b backdrop-blur-sm ${
          isDark ? 'border-white/10 bg-[#15201b]/95' : 'border-[#e3e0d3] bg-[#f6f4ec]/95'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3.5 sm:px-8 sm:py-4">
          <button
            type="button"
            onClick={() => setTab('today')}
            className="flex min-w-0 items-center gap-2.5 text-left text-inherit"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[14px] bg-[#45695a] text-[#f5f3ec] shadow-sm sm:h-11 sm:w-11">
              <Home size={19} />
            </span>
            <span className="min-w-0">
              <span className="font-display block truncate text-[20px] leading-none sm:text-[22px]">Pocket PDA</span>
              <span className={`mt-1 block truncate text-[10px] font-bold uppercase tracking-[.16em] ${subText}`}>
                {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              data-testid="button-pda-backup"
              aria-label="Backup and restore"
              onClick={() => setShowBackup(true)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition sm:h-10 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              <Download size={14} />
              <span>Backup</span>
            </button>
            <button
              type="button"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
              className={`grid h-9 w-9 place-items-center rounded-full border transition sm:h-10 sm:w-10 ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#e6e4d8]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#557567]'
              }`}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium md:flex ${
                isDark ? 'border-white/15 bg-[#1e2d26] text-[#a4b2a9]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#687970]'
              }`}
            >
              <ShieldCheck size={14} className="text-[#557567]" />
              <span>On this device</span>
            </div>
          </div>
        </div>
      </header>

      <nav aria-label="PDA sections" className="relative z-20 mx-auto mt-3.5 max-w-6xl px-4 sm:mt-4 sm:px-8">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="pda-tab-today"
            onClick={() => setTab('today')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:py-2 ${
              tab === 'today'
                ? 'bg-[#45695a] text-white shadow-sm'
                : isDark
                  ? 'border border-white/12 bg-[#1e2d26] text-[#c8d4cb]'
                  : 'border border-[#e2e2d7] bg-[#fbfaf4] text-[#52685d]'
            }`}
          >
            <Home size={13} />
            <span>Home</span>
          </button>
          <Link
            href="/library"
            data-testid="pda-tab-library"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold no-underline transition sm:px-3.5 sm:py-2 ${
              isDark ? 'border-white/12 bg-[#1e2d26] text-[#c8d4cb]' : 'border-[#e2e2d7] bg-[#fbfaf4] text-[#52685d]'
            }`}
          >
            <BookOpen size={13} />
            <span>Library</span>
            {books.length > 0 && (
              <span className="rounded-full bg-[#45695a]/15 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#45695a]">
                {books.length}
              </span>
            )}
          </Link>
          {TABS.filter(item => item.id !== 'today').map(item => {
            const Icon = item.icon;
            const active = tab === item.id;
            const badge =
              item.id === 'tasks'
                ? activeTasks.length
                : item.id === 'reminders'
                  ? upcomingReminders.length
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`pda-tab-${item.id}`}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:py-2 ${
                  active
                    ? 'bg-[#45695a] text-white shadow-sm'
                    : isDark
                      ? 'border border-white/12 bg-[#1e2d26] text-[#c8d4cb]'
                      : 'border border-[#e2e2d7] bg-[#fbfaf4] text-[#52685d]'
                }`}
              >
                <Icon size={13} />
                <span>{item.label}</span>
                {badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      active ? 'bg-white/20 text-white' : 'bg-[#45695a]/15 text-[#45695a]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {dueAlert && (
        <div className="relative z-20 mx-auto mt-4 max-w-6xl px-4 sm:px-8">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#8da078] bg-[#45695a] p-4 text-white shadow-lg">
            <div className="flex items-start gap-3">
              <BellRing size={20} className="mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">Reminder Due</p>
                <p className="text-sm font-semibold">{dueAlert.title}</p>
                {dueAlert.body && <p className="mt-0.5 text-xs opacity-90">{dueAlert.body}</p>}
              </div>
            </div>
            <button type="button" onClick={() => setDueAlert(null)} className="rounded-full p-1 hover:bg-white/15">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <section className="relative z-10 mx-auto mt-5 max-w-6xl px-4 sm:px-8">
        {tab === 'today' && (
          <div className="space-y-5">
            <div>
              <p className={`mb-2.5 text-[10px] font-bold uppercase tracking-[.18em] ${subText}`}>Apps</p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                <Link
                  href="/library"
                  data-testid="app-tile-library"
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center no-underline transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#45695a] text-white shadow-sm">
                    <BookOpen size={20} />
                  </span>
                  <span className="text-xs font-semibold">Pocket Library</span>
                  <span className={`text-[10px] ${subText}`}>
                    {books.length} {books.length === 1 ? 'book' : 'books'}
                  </span>
                </Link>

                <button
                  type="button"
                  data-testid="app-tile-tasks"
                  onClick={() => setTab('tasks')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#617b63] text-white shadow-sm">
                    <CheckSquare size={20} />
                  </span>
                  <span className="text-xs font-semibold">Tasks</span>
                  <span className={`text-[10px] ${subText}`}>{activeTasks.length} open</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-calendar"
                  onClick={() => setTab('calendar')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#3d6d7a] text-white shadow-sm">
                    <CalendarIcon size={20} />
                  </span>
                  <span className="text-xs font-semibold">Calendar</span>
                  <span className={`text-[10px] ${subText}`}>{todayEvents.length} today</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-notes"
                  onClick={() => setTab('notes')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#8c6d46] text-white shadow-sm">
                    <NotebookPen size={20} />
                  </span>
                  <span className="text-xs font-semibold">Notes &amp; Journal</span>
                  <span className={`text-[10px] ${subText}`}>{store.notes.length} saved</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-reminders"
                  onClick={() => setTab('reminders')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#a66854] text-white shadow-sm">
                    <Bell size={20} />
                  </span>
                  <span className="text-xs font-semibold">Reminders</span>
                  <span className={`text-[10px] ${subText}`}>{upcomingReminders.length} active</span>
                </button>

                <button
                  type="button"
                  data-testid="app-tile-contacts"
                  onClick={() => setTab('contacts')}
                  className={`flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 text-center transition hover:-translate-y-0.5 ${cardCls}`}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#576075] text-white shadow-sm">
                    <Users size={20} />
                  </span>
                  <span className="text-xs font-semibold">Contacts</span>
                  <span className={`text-[10px] ${subText}`}>{store.contacts.length} people</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleQuickTask} className={`flex gap-2 rounded-2xl border p-3 shadow-sm ${cardCls}`}>
              <input
                type="text"
                value={quickTaskTitle}
                onChange={e => setQuickTaskTitle(e.target.value)}
                placeholder="Quick add a task for today…"
                className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none ${inputCls}`}
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={15} /> Add
              </button>
            </form>

            {recentBook && (
              <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${cardCls}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#45695a] text-white">
                    <BookOpen size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>Continue Reading</p>
                    <p className="truncate text-sm font-semibold">{recentBook.title}</p>
                    <p className={`text-xs ${subText}`}>
                      Page {recentBook.currentPage} of {recentBook.totalPages}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/read/${recentBook.id}`}
                  className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white no-underline"
                >
                  Open Book
                </Link>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg">Today&apos;s Tasks</h2>
                  <button
                    type="button"
                    onClick={() => setTab('tasks')}
                    className="text-xs font-semibold text-[#45695a] underline underline-offset-2"
                  >
                    Manage
                  </button>
                </div>
                {todayTasks.length === 0 ? (
                  <p className={`py-4 text-xs ${subText}`}>All caught up for today.</p>
                ) : (
                  <div className="space-y-2">
                    {todayTasks.slice(0, 5).map(t => (
                      <div key={t.id} className="flex items-center gap-2.5 rounded-xl border border-current/10 px-3 py-2">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={`Complete ${t.title}`}
                          className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-[#45695a]"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-medium">{t.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? PRIORITY_BADGE[t.priority].dark : PRIORITY_BADGE[t.priority].light
                          }`}
                        >
                          {PRIORITY_BADGE[t.priority].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-lg">Today&apos;s Schedule</h2>
                  <button
                    type="button"
                    onClick={() => setTab('calendar')}
                    className="text-xs font-semibold text-[#45695a] underline underline-offset-2"
                  >
                    Calendar
                  </button>
                </div>
                {todayEvents.length === 0 ? (
                  <p className={`py-4 text-xs ${subText}`}>No events scheduled for today.</p>
                ) : (
                  <div className="space-y-2">
                    {todayEvents.map(ev => (
                      <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{ev.title}</p>
                          <p className={`text-[11px] ${subText}`}>
                            {ev.startTime}–{ev.endTime}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? CATEGORY_BADGE[ev.category].dark : CATEGORY_BADGE[ev.category].light
                          }`}
                        >
                          {CATEGORY_BADGE[ev.category].label}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['active', 'high', 'all', 'done'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setTaskFilter(f)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                      taskFilter === f ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                    }`}
                  >
                    {f === 'high' ? 'High Priority' : f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="button-new-task"
                onClick={() => setTaskModal({ title: '', notes: '', dueDate: today, dueTime: '', priority: 'medium' })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={15} /> New Task
              </button>
            </div>

            {visibleTasks.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <CheckSquare size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No tasks here</p>
                <p className={`mt-1 text-xs ${subText}`}>Tap &ldquo;New Task&rdquo; to add a to-do or study goal.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleTasks.map(t => (
                  <div key={t.id} className={`flex items-start gap-3 rounded-2xl border p-3.5 ${cardCls}`}>
                    <button
                      type="button"
                      onClick={() => toggleTask(t.id)}
                      aria-label={t.completed ? 'Mark incomplete' : 'Mark complete'}
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${
                        t.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                      }`}
                    >
                      {t.completed && <Check size={13} />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-semibold ${t.completed ? 'line-through opacity-55' : ''}`}>
                          {t.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? PRIORITY_BADGE[t.priority].dark : PRIORITY_BADGE[t.priority].light
                          }`}
                        >
                          {PRIORITY_BADGE[t.priority].label}
                        </span>
                      </div>
                      {t.notes && <p className={`mt-1 text-xs ${subText}`}>{t.notes}</p>}
                      <div className={`mt-1.5 flex flex-wrap items-center gap-3 text-[11px] ${subText}`}>
                        {t.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarIcon size={11} />
                            {formatShortDate(t.dueDate)}
                            {t.dueTime ? ` · ${t.dueTime}` : ''}
                          </span>
                        )}
                        {t.bookId && bookTitleMap.get(t.bookId) && (
                          <Link href={`/read/${t.bookId}`} className="inline-flex items-center gap-1 text-[#45695a] underline">
                            <BookOpen size={11} />
                            {bookTitleMap.get(t.bookId)}
                          </Link>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Remind me"
                        onClick={() => {
                          setRemModal({
                            title: t.title,
                            body: t.notes || 'Task reminder',
                            date: t.dueDate || today,
                            time: t.dueTime || '09:00',
                            repeat: 'none',
                            kind: 'task',
                          });
                        }}
                        className="rounded-full p-2 opacity-70 hover:bg-black/5 hover:opacity-100"
                      >
                        <Bell size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Edit task"
                        onClick={() => setTaskModal(t)}
                        className="rounded-full p-2 opacity-70 hover:bg-black/5 hover:opacity-100"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete task"
                        onClick={() => deleteTask(t.id)}
                        className="rounded-full p-2 text-[#b24b3a] opacity-75 hover:bg-black/5 hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'calendar' && (
          <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
            <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
              <div className="mb-3 flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() =>
                    setCalMonth(m => (m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 }))
                  }
                  className="rounded-full p-2 hover:bg-black/5"
                >
                  <ChevronLeft size={16} />
                </button>
                <h2 className="font-display text-lg">
                  {new Date(calMonth.year, calMonth.month, 1).toLocaleDateString(undefined, {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h2>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() =>
                    setCalMonth(m => (m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 }))
                  }
                  className="rounded-full p-2 hover:bg-black/5"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className={`mb-2 grid grid-cols-7 text-center text-[10px] font-bold uppercase ${subText}`}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                  <span key={d}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {calendarCells.map((cell, idx) => {
                  if (!cell.iso || !cell.day) return <div key={`empty-${idx}`} className="h-11" />;
                  const iso = cell.iso;
                  const hasEvent = store.events.some(ev => ev.date === iso);
                  const hasTask = store.tasks.some(t => !t.completed && t.dueDate === iso);
                  const isSelected = selectedDate === iso;
                  const isToday = iso === today;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDate(iso)}
                      className={`relative flex h-11 flex-col items-center justify-center rounded-xl text-xs font-semibold transition ${
                        isSelected
                          ? 'bg-[#45695a] text-white'
                          : isToday
                            ? 'border border-[#45695a] text-[#45695a]'
                            : 'hover:bg-black/5'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {(hasEvent || hasTask) && (
                        <span className="mt-0.5 flex gap-0.5">
                          {hasEvent && <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-white' : 'bg-[#45695a]'}`} />}
                          {hasTask && <span className={`h-1 w-1 rounded-full ${isSelected ? 'bg-[#fef08a]' : 'bg-[#d97706]'}`} />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`min-w-0 rounded-2xl border p-4 ${cardCls}`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg">{formatShortDate(selectedDate)}</h2>
                  <p className={`text-[11px] ${subText}`}>
                    {dayEvents.length} event{dayEvents.length === 1 ? '' : 's'} · {dayTasks.length} task
                    {dayTasks.length === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="button-new-event"
                  onClick={() => {
                    setEventWithReminder(true);
                    setEventModal({
                      title: '',
                      date: selectedDate,
                      startTime: '09:00',
                      endTime: '10:00',
                      category: 'study',
                      location: '',
                      notes: '',
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Add Event
                </button>
              </div>

              <div className="space-y-2.5">
                {dayEvents.map(ev => (
                  <div key={ev.id} className="rounded-xl border border-current/10 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isDark ? CATEGORY_BADGE[ev.category].dark : CATEGORY_BADGE[ev.category].light
                          }`}
                        >
                          {CATEGORY_BADGE[ev.category].label}
                        </span>
                        <p className="mt-1 text-sm font-semibold">{ev.title}</p>
                        <p className={`mt-0.5 flex items-center gap-1 ${subText}`}>
                          <Clock size={11} /> {ev.startTime} – {ev.endTime}
                        </p>
                        {ev.location && (
                          <p className={`mt-0.5 flex items-center gap-1 ${subText}`}>
                            <MapPin size={11} /> {ev.location}
                          </p>
                        )}
                        {ev.notes && <p className="mt-1 opacity-80">{ev.notes}</p>}
                      </div>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => setEventModal(ev)} className="rounded-full p-1.5 hover:bg-black/5">
                          <Pencil size={13} />
                        </button>
                        <button type="button" onClick={() => deleteEvent(ev.id)} className="rounded-full p-1.5 text-[#b24b3a] hover:bg-black/5">
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {dayTasks.length > 0 && (
                  <div className="pt-2">
                    <p className={`mb-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>Tasks Due</p>
                    {dayTasks.map(t => (
                      <div key={t.id} className="mb-1.5 flex items-center gap-2 rounded-xl border border-current/10 px-3 py-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                            t.completed ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-[#45695a]'
                          }`}
                        >
                          {t.completed && <Check size={11} />}
                        </button>
                        <span className={t.completed ? 'line-through opacity-55' : ''}>{t.title}</span>
                      </div>
                    ))}
                  </div>
                )}

                {dayEvents.length === 0 && dayTasks.length === 0 && (
                  <p className={`py-8 text-center text-xs ${subText}`}>Nothing scheduled on this day yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'notes' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <label className="relative min-w-0 flex-1 basis-full sm:basis-auto sm:max-w-xs">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="search"
                    value={noteQuery}
                    onChange={e => setNoteQuery(e.target.value)}
                    placeholder="Search notes & journal…"
                    className={`w-full rounded-full border py-2 pl-9 pr-4 text-xs outline-none ${inputCls}`}
                  />
                </label>
                {(['all', 'note', 'journal'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setNoteFilter(f)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                      noteFilter === f ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                    }`}
                  >
                    {f === 'journal' ? 'Journal' : f}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setNoteModal({ title: `Journal · ${formatShortDate(today)}`, body: '', kind: 'journal', date: today, pinned: false })}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                >
                  <FileText size={14} /> Daily Journal
                </button>
                <button
                  type="button"
                  data-testid="button-new-note"
                  onClick={() => setNoteModal({ title: '', body: '', kind: 'note', date: today, pinned: false })}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={15} /> Quick Note
                </button>
              </div>
            </div>

            {visibleNotes.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <NotebookPen size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No notes yet</p>
                <p className={`mt-1 text-xs ${subText}`}>Capture quick thoughts or start today&apos;s journal entry.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleNotes.map(n => (
                  <article key={n.id} className={`flex flex-col justify-between rounded-2xl border p-4 ${cardCls}`}>
                    <div>
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                          {n.kind === 'journal' ? `Journal · ${formatShortDate(n.date)}` : 'Note'}
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            aria-label={n.pinned ? 'Unpin note' : 'Pin note'}
                            onClick={() => togglePinNote(n.id)}
                            className={`rounded-full p-1 ${n.pinned ? 'text-[#45695a]' : 'opacity-50 hover:opacity-100'}`}
                          >
                            <Pin size={13} />
                          </button>
                          <button type="button" onClick={() => setNoteModal(n)} className="rounded-full p-1 opacity-70 hover:opacity-100">
                            <Pencil size={13} />
                          </button>
                          <button type="button" onClick={() => deleteNote(n.id)} className="rounded-full p-1 text-[#b24b3a] opacity-75 hover:opacity-100">
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-sm font-semibold">{n.title}</h3>
                      <p className={`mt-1.5 whitespace-pre-wrap text-xs leading-relaxed ${subText}`}>{n.body}</p>
                    </div>
                    <p className={`mt-3 text-[10px] ${subText}`}>
                      Updated {new Date(n.updatedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'reminders' && (
          <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${cardCls}`}>
              <div>
                <p className="text-sm font-semibold">
                  {isAndroid ? 'Pixel Native Alarms Active' : 'Browser & In-App Reminders'}
                </p>
                <p className={`text-xs ${subText}`}>
                  {isAndroid
                    ? 'Scheduled reminders trigger real Android notifications on your Pixel even when the app is closed.'
                    : 'Enable browser notifications for background alerts while Pocket Library is open.'}
                </p>
              </div>
              {!isAndroid && notifPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void requestNotifications()}
                  className="rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                >
                  Enable Notifications
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => addPresetReminder('daily-reading')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                >
                  <BookOpen size={14} /> + Daily Reading (8 PM)
                </button>
                <button
                  type="button"
                  onClick={() => addPresetReminder('focus-break')}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${cardCls}`}
                >
                  <Clock size={14} /> + 25-min Study Timer
                </button>
              </div>
              <button
                type="button"
                data-testid="button-new-reminder"
                onClick={() => {
                  const def = formatDateTimeLocal(Date.now() + 60 * 60 * 1000);
                  setRemModal({
                    title: '',
                    body: '',
                    date: def.date,
                    time: def.time,
                    repeat: 'none',
                    kind: 'custom',
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={15} /> New Reminder
              </button>
            </div>

            {store.reminders.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <Bell size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No reminders scheduled</p>
                <p className={`mt-1 text-xs ${subText}`}>Add a daily reading alarm or custom reminder above.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {store.reminders
                  .slice()
                  .sort((a, b) => a.triggerAt - b.triggerAt)
                  .map(r => (
                    <div key={r.id} className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 ${cardCls}`}>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm font-semibold ${!r.enabled ? 'opacity-50' : ''}`}>{r.title}</span>
                          {r.repeat !== 'none' && (
                            <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                              {r.repeat}
                            </span>
                          )}
                        </div>
                        {r.body && <p className={`mt-0.5 text-xs ${subText}`}>{r.body}</p>}
                        <p className={`mt-1 text-[11px] ${subText}`}>
                          {new Date(r.triggerAt).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                          {!r.enabled ? ' · Paused / completed' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleReminder(r.id)}
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            r.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-70'
                          }`}
                        >
                          {r.enabled ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteReminder(r.id)}
                          className="rounded-full p-2 text-[#b24b3a] hover:bg-black/5"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === 'contacts' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <label className="relative min-w-0 flex-1 basis-full sm:basis-auto sm:max-w-xs">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                  <input
                    type="search"
                    value={contactQuery}
                    onChange={e => setContactQuery(e.target.value)}
                    placeholder="Search contacts…"
                    className={`w-full rounded-full border py-2 pl-9 pr-4 text-xs outline-none ${inputCls}`}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setFavoritesOnly(f => !f)}
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-xs font-semibold ${
                    favoritesOnly ? 'bg-[#45695a] text-white' : `border ${cardCls}`
                  }`}
                >
                  <Star size={13} /> Favorites
                </button>
              </div>
              <button
                type="button"
                data-testid="button-new-contact"
                onClick={() => setContactModal({ name: '', phone: '', email: '', org: '', notes: '', favorite: false })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
              >
                <UserPlus size={15} /> Add Contact
              </button>
            </div>

            {visibleContacts.length === 0 ? (
              <div className={`rounded-2xl border p-10 text-center ${cardCls}`}>
                <Users size={26} className="mx-auto opacity-50" />
                <p className="mt-2 font-display text-xl">No contacts saved</p>
                <p className={`mt-1 text-xs ${subText}`}>Keep study partners, professors, and personal contacts handy.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {visibleContacts.map(c => (
                  <article key={c.id} className={`rounded-2xl border p-4 ${cardCls}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold">{c.name}</h3>
                        {c.org && <p className={`text-xs ${subText}`}>{c.org}</p>}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateStore(s => ({
                              ...s,
                              contacts: s.contacts.map(x => (x.id === c.id ? { ...x, favorite: !x.favorite } : x)),
                            }))
                          }
                          className={`rounded-full p-1 ${c.favorite ? 'text-[#d97706]' : 'opacity-45 hover:opacity-100'}`}
                        >
                          <Star size={14} fill={c.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <button type="button" onClick={() => setContactModal(c)} className="rounded-full p-1 opacity-70 hover:opacity-100">
                          <Pencil size={14} />
                        </button>
                        <button type="button" onClick={() => deleteContact(c.id)} className="rounded-full p-1 text-[#b24b3a] opacity-75 hover:opacity-100">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1.5 text-xs">
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="flex items-center gap-2 text-[#45695a] no-underline hover:underline">
                          <Phone size={13} /> {c.phone}
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-[#45695a] no-underline hover:underline">
                          <Mail size={13} /> {c.email}
                        </a>
                      )}
                      {c.notes && <p className={`pt-1 ${subText}`}>{c.notes}</p>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Task Modal */}
      {taskModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setTaskModal(null)}>
          <form onSubmit={saveTaskModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{taskModal.id ? 'Edit Task' : 'New Task'}</h2>
              <button type="button" onClick={() => setTaskModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Task title"
                value={taskModal.title || ''}
                onChange={e => setTaskModal({ ...taskModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={taskModal.dueDate || ''}
                  onChange={e => setTaskModal({ ...taskModal, dueDate: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={taskModal.dueTime || ''}
                  onChange={e => setTaskModal({ ...taskModal, dueTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['low', 'medium', 'high'] as TaskPriority[]).map(p => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTaskModal({ ...taskModal, priority: p })}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      (taskModal.priority || 'medium') === p ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              {books.length > 0 && (
                <select
                  value={taskModal.bookId || ''}
                  onChange={e => setTaskModal({ ...taskModal, bookId: e.target.value || undefined })}
                  className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                >
                  <option value="">Link to a book (optional)</option>
                  {books.map(b => (
                    <option key={b.id} value={b.id}>{b.title}</option>
                  ))}
                </select>
              )}
              <textarea
                rows={2}
                placeholder="Notes (optional)"
                value={taskModal.notes || ''}
                onChange={e => setTaskModal({ ...taskModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setTaskModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Task</button>
            </div>
          </form>
        </div>
      )}

      {/* Event Modal */}
      {eventModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setEventModal(null)}>
          <form onSubmit={saveEventModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{eventModal.id ? 'Edit Event' : 'New Event'}</h2>
              <button type="button" onClick={() => setEventModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Event title"
                value={eventModal.title || ''}
                onChange={e => setEventModal({ ...eventModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="date"
                value={eventModal.date || selectedDate}
                onChange={e => setEventModal({ ...eventModal, date: e.target.value })}
                className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="time"
                  value={eventModal.startTime || '09:00'}
                  onChange={e => setEventModal({ ...eventModal, startTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={eventModal.endTime || '10:00'}
                  onChange={e => setEventModal({ ...eventModal, endTime: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['reading', 'study', 'personal', 'work'] as EventCategory[]).map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEventModal({ ...eventModal, category: c })}
                    className={`rounded-xl border py-1.5 text-[11px] font-semibold capitalize ${
                      (eventModal.category || 'study') === c ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Location (optional)"
                value={eventModal.location || ''}
                onChange={e => setEventModal({ ...eventModal, location: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <textarea
                rows={2}
                placeholder="Notes (optional)"
                value={eventModal.notes || ''}
                onChange={e => setEventModal({ ...eventModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              {!eventModal.id && (
                <label className="flex items-center gap-2 pt-1">
                  <input type="checkbox" checked={eventWithReminder} onChange={e => setEventWithReminder(e.target.checked)} />
                  <span>Also create a reminder notification at start time</span>
                </label>
              )}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEventModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Event</button>
            </div>
          </form>
        </div>
      )}

      {/* Note Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setNoteModal(null)}>
          <form onSubmit={saveNoteModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{noteModal.kind === 'journal' ? 'Daily Journal' : 'Quick Note'}</h2>
              <button type="button" onClick={() => setNoteModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-1.5">
                {(['note', 'journal'] as const).map(k => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setNoteModal({ ...noteModal, kind: k })}
                    className={`rounded-xl border py-1.5 text-xs font-semibold capitalize ${
                      (noteModal.kind || 'note') === k ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {k === 'journal' ? 'Daily Journal' : 'Quick Note'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="Title"
                value={noteModal.title || ''}
                onChange={e => setNoteModal({ ...noteModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <textarea
                rows={5}
                required
                placeholder="Write your note or daily reflection…"
                value={noteModal.body || ''}
                onChange={e => setNoteModal({ ...noteModal, body: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-xs leading-relaxed outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setNoteModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* Reminder Modal */}
      {remModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setRemModal(null)}>
          <form onSubmit={saveReminderModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">Schedule Reminder</h2>
              <button type="button" onClick={() => setRemModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Reminder title"
                value={remModal.title}
                onChange={e => setRemModal({ ...remModal, title: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="text"
                placeholder="Message / details (optional)"
                value={remModal.body}
                onChange={e => setRemModal({ ...remModal, body: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={remModal.date}
                  onChange={e => setRemModal({ ...remModal, date: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
                <input
                  type="time"
                  value={remModal.time}
                  onChange={e => setRemModal({ ...remModal, time: e.target.value })}
                  className={`w-full min-w-0 rounded-xl border px-3 py-2 outline-none ${inputCls}`}
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['none', 'daily', 'weekly'] as ReminderRepeat[]).map(rep => (
                  <button
                    key={rep}
                    type="button"
                    onClick={() => setRemModal({ ...remModal, repeat: rep })}
                    className={`rounded-xl border py-2 text-xs font-semibold capitalize ${
                      remModal.repeat === rep ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/15'
                    }`}
                  >
                    {rep === 'none' ? 'Once' : rep}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setRemModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Reminder</button>
            </div>
          </form>
        </div>
      )}

      {/* Contact Modal */}
      {contactModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={() => setContactModal(null)}>
          <form onSubmit={saveContactModal} onClick={e => e.stopPropagation()} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${cardCls}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">{contactModal.id ? 'Edit Contact' : 'New Contact'}</h2>
              <button type="button" onClick={() => setContactModal(null)}><X size={17} /></button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Full name"
                value={contactModal.name || ''}
                onChange={e => setContactModal({ ...contactModal, name: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2.5 text-sm outline-none ${inputCls}`}
              />
              <input
                type="tel"
                placeholder="Phone number"
                value={contactModal.phone || ''}
                onChange={e => setContactModal({ ...contactModal, phone: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <input
                type="email"
                placeholder="Email address"
                value={contactModal.email || ''}
                onChange={e => setContactModal({ ...contactModal, email: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <input
                type="text"
                placeholder="Organization / Role"
                value={contactModal.org || ''}
                onChange={e => setContactModal({ ...contactModal, org: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
              <textarea
                rows={2}
                placeholder="Notes"
                value={contactModal.notes || ''}
                onChange={e => setContactModal({ ...contactModal, notes: e.target.value })}
                className={`w-full rounded-xl border px-3 py-2 outline-none ${inputCls}`}
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setContactModal(null)} className="rounded-full px-4 py-2 text-xs font-semibold opacity-75">Cancel</button>
              <button type="submit" className="rounded-full bg-[#45695a] px-5 py-2 text-xs font-semibold text-white">Save Contact</button>
            </div>
          </form>
        </div>
      )}

      {showBackup && (
        <BackupModal
          books={books}
          onClose={() => setShowBackup(false)}
          onSuccess={msg => {
            setStore(loadPdaStore());
            setToast(msg);
          }}
        />
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#36594d] px-5 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </main>
  );
}
