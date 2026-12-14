import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Calendar,
  CheckSquare,
  File as FileIcon,
  FileText,
  Folder,
  Mic,
  PenTool,
  Search,
  Users,
  Wallet,
  X,
  ArrowRight,
} from 'lucide-react';
import type {NavModule, PDADataSnapshot} from '../types/pda';
import {formatBytes} from '../lib/db';

interface SpotlightSearchProps {
  open: boolean;
  onClose: () => void;
  data: PDADataSnapshot;
  onNavigate: (module: NavModule, itemId?: string, folderId?: string | null) => void;
}

interface SearchResultItem {
  id: string;
  module: NavModule;
  folderId?: string | null;
  categoryLabel: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}

export const SpotlightSearch: React.FC<SpotlightSearchProps> = ({
  open,
  onClose,
  data,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResultItem[] = [];

    const matches = (...fields: string[]) =>
      !q || fields.some((f) => f && f.toLowerCase().includes(q));

    data.folders.forEach((f) => {
      if (matches(f.name)) {
        list.push({
          id: f.id,
          module: 'files',
          folderId: f.id,
          categoryLabel: 'Folder',
          title: f.name,
          subtitle: `${data.files.filter((fl) => fl.folderId === f.id).length} files stored`,
          icon: <Folder className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
        });
      }
    });

    data.files.forEach((f) => {
      if (matches(f.name, f.textPreview, f.notes, f.mimeType)) {
        list.push({
          id: f.id,
          module: 'files',
          folderId: f.folderId,
          categoryLabel: 'File',
          title: f.name,
          subtitle: `${formatBytes(f.sizeBytes)} · ${f.mimeType}`,
          icon: <FileIcon className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
        });
      }
    });

    data.events.forEach((ev) => {
      if (matches(ev.title, ev.location, ev.notes, ev.category, ev.date)) {
        list.push({
          id: ev.id,
          module: 'calendar',
          categoryLabel: 'Calendar',
          title: ev.title,
          subtitle: `${ev.date} · ${ev.startTime}–${ev.endTime}${ev.location ? ` · ${ev.location}` : ''}`,
          icon: <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />,
        });
      }
    });

    data.tasks.forEach((t) => {
      if (matches(t.title, t.notes, t.project, t.priority)) {
        list.push({
          id: t.id,
          module: 'tasks',
          categoryLabel: 'Task',
          title: t.title,
          subtitle: `${t.project} · ${t.completed ? 'Completed' : t.dueDate || 'No due date'}`,
          icon: <CheckSquare className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
        });
      }
    });

    data.notes.forEach((n) => {
      if (matches(n.title, n.content, n.folder, n.tags.join(' '))) {
        list.push({
          id: n.id,
          module: 'notes',
          categoryLabel: 'Note',
          title: n.title || 'Untitled Note',
          subtitle: `${n.folder}${n.tags.length ? ` · ${n.tags.join(', ')}` : ''}`,
          icon: <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
        });
      }
    });

    data.contacts.forEach((c) => {
      const fullName = `${c.firstName} ${c.lastName}`.trim();
      if (matches(fullName, c.company, c.role, c.phone, c.email, c.group, c.notes)) {
        list.push({
          id: c.id,
          module: 'contacts',
          categoryLabel: 'Contact',
          title: fullName,
          subtitle: [c.company || c.role, c.phone || c.email].filter(Boolean).join(' · '),
          icon: <Users className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />,
        });
      }
    });

    data.expenses.forEach((e) => {
      if (matches(e.title, e.category, e.method, e.note, e.date)) {
        list.push({
          id: e.id,
          module: 'ledger',
          categoryLabel: 'Ledger',
          title: e.title,
          subtitle: `${e.date} · ${e.category} · ${e.type === 'income' ? '+' : '-'}${data.preferences.currencySymbol}${e.amount.toFixed(2)}`,
          icon: <Wallet className="h-4 w-4 text-teal-600 dark:text-teal-400" />,
        });
      }
    });

    data.sketches.forEach((s) => {
      if (matches(s.title, s.paperStyle)) {
        list.push({
          id: s.id,
          module: 'sketch',
          categoryLabel: 'Sketch',
          title: s.title,
          subtitle: `${s.paperStyle} paper`,
          icon: <PenTool className="h-4 w-4 text-rose-600 dark:text-rose-400" />,
        });
      }
    });

    data.voiceMemos.forEach((v) => {
      if (matches(v.title, v.notes)) {
        list.push({
          id: v.id,
          module: 'voice',
          categoryLabel: 'Voice Memo',
          title: v.title,
          subtitle: `${Math.floor(v.durationSec / 60)}:${String(Math.floor(v.durationSec % 60)).padStart(2, '0')}`,
          icon: <Mic className="h-4 w-4 text-orange-600 dark:text-orange-400" />,
        });
      }
    });

    return list.slice(0, 18);
  }, [data, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, tasks, notes, contacts, expenses..."
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No local records match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.module}-${item.categoryLabel}-${item.id}`}
                type="button"
                onClick={() => {
                  onNavigate(
                    item.module,
                    item.categoryLabel === 'Folder' ? undefined : item.id,
                    item.folderId,
                  );
                  onClose();
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {item.categoryLabel} · {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 py-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Offline Local Index · {results.length} shown</span>
          <span>Press Esc to close</span>
        </div>
      </div>
    </div>
  );
};
