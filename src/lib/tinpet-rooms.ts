/**
 * ============================================================================
 * TINPET OS SOFTWARE ROOM CAPABILITIES
 * Target: src/lib/tinpet-rooms.ts
 * Wires room.notes.*, room.tasks.*, room.bible.*, and room.library.* onto TinpetBus
 * ============================================================================
 */

import { getBooks, type Book } from './library-db';
import { loadPdaStore, savePdaStore, toLocalDateIso, type PdaNote, type PdaTask } from './pda-db';
import type {
  A2UIPayload,
  BusExecutionResult,
  TinpetKernel,
  UnifiedBusCapability,
} from './tinpet-os';

const ALL_MODALITIES = [
  'POCKET_PDA',
  'CAR_DESK',
  'HEADLESS_VOICE',
  'POCKET_STATION_DOCK',
] as const;

function emitStoreUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('pocket-wednesday-action', { detail: { type: 'store-updated' } }),
    );
  }
}

function emitNavigate(target: string): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('pocket-wednesday-action', { detail: { type: 'navigate', target } }),
    );
  }
}

export function createPocketRoomCapabilities(): readonly UnifiedBusCapability[] {
  const notesList: UnifiedBusCapability<{ limit?: number }, readonly PdaNote[]> = {
    address: 'room.notes.list',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.notes',
    summary: 'List recent offline notes and journal entries.',
    keywords: ['notes', 'journal', 'recent', 'list', 'memo'],
    uriPatterns: ['/?tab=notes'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: [...ALL_MODALITIES],
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'integer', description: 'Max notes to return (default 5)', default: 5 },
      },
      required: [],
    },
    execute: async (args): Promise<BusExecutionResult<readonly PdaNote[]>> => {
      const limit = typeof args.limit === 'number' && args.limit > 0 ? Math.min(20, args.limit) : 5;
      const notes = loadPdaStore().notes.slice(0, limit);
      const top = notes[0];
      const ui: A2UIPayload = {
        cardType: 'room.notes.list',
        spoken: notes.length
          ? `You have ${notes.length} recent note${notes.length === 1 ? '' : 's'}. Latest is ${top?.title || 'Untitled'}.`
          : 'You have no saved notes yet.',
        glanceable: {
          headline: `${notes.length} Recent Note${notes.length === 1 ? '' : 's'}`,
          subline: top ? top.title : 'Tap to open Quick Notes',
          badge: 'NOTES',
          primaryAction: { label: 'Open Notes', address: 'room.notes.list', args: { limit } },
        },
        rich: { component: 'NotesListCard', props: { notes } },
      };
      return { ok: true, address: 'room.notes.list', data: notes, ui, latencyMs: 0 };
    },
  };

  const notesCreate: UnifiedBusCapability<{ title: string; body: string; tags?: string[] }, PdaNote> = {
    address: 'room.notes.create',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.notes',
    summary: 'Create and save a new offline quick note in Pocket PDA.',
    keywords: ['note', 'create', 'write', 'save', 'jot', 'voice note'],
    uriPatterns: ['/?action=scan-note'],
    riskTier: 'MUTATE_LOCAL',
    offlineCapable: true,
    allowedModalities: [...ALL_MODALITIES],
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Short note title' },
        body: { type: 'string', description: 'Note content body' },
        tags: { type: 'array', description: 'Optional tags array' },
      },
      required: ['title', 'body'],
    },
    execute: async (args): Promise<BusExecutionResult<PdaNote>> => {
      const st = loadPdaStore();
      const now = Date.now();
      const note: PdaNote = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `note_${now}`,
        title: String(args.title).trim(),
        body: String(args.body).trim(),
        kind: 'note',
        date: toLocalDateIso(),
        pinned: false,
        tags: Array.isArray(args.tags) ? args.tags.map(String) : ['tinpet-bus'],
        createdAt: now,
        updatedAt: now,
      };
      savePdaStore({ ...st, notes: [note, ...st.notes] });
      emitStoreUpdated();
      const ui: A2UIPayload = {
        cardType: 'room.notes.create',
        spoken: `Saved note titled ${note.title}.`,
        glanceable: {
          headline: 'Note Saved',
          subline: note.title,
          badge: 'SAVED',
        },
        rich: { component: 'NoteSavedCard', props: { note } },
      };
      return { ok: true, address: 'room.notes.create', data: note, ui, latencyMs: 0 };
    },
  };

  const tasksList: UnifiedBusCapability<{ includeDone?: boolean }, readonly PdaTask[]> = {
    address: 'room.tasks.list',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.tasks',
    summary: 'List open or completed Pocket PDA tasks.',
    keywords: ['tasks', 'todo', 'checklist', 'due', 'today'],
    uriPatterns: ['/?tab=calendar'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: [...ALL_MODALITIES],
    inputSchema: {
      type: 'object',
      properties: {
        includeDone: { type: 'boolean', description: 'Include completed tasks', default: false },
      },
      required: [],
    },
    execute: async (args): Promise<BusExecutionResult<readonly PdaTask[]>> => {
      const includeDone = Boolean(args.includeDone);
      const tasks = loadPdaStore().tasks.filter((t) => includeDone || !t.completed);
      const next = tasks[0];
      const ui: A2UIPayload = {
        cardType: 'room.tasks.list',
        spoken: tasks.length
          ? `You have ${tasks.length} open task${tasks.length === 1 ? '' : 's'}. Next is ${next?.title}.`
          : 'All tasks are clear.',
        glanceable: {
          headline: `${tasks.length} Open Task${tasks.length === 1 ? '' : 's'}`,
          subline: next ? next.title : 'Schedule clear',
          badge: 'TASKS',
        },
        rich: { component: 'TasksListCard', props: { tasks } },
      };
      return { ok: true, address: 'room.tasks.list', data: tasks, ui, latencyMs: 0 };
    },
  };

  const tasksCreate: UnifiedBusCapability<
    { title: string; dueDate?: string; priority?: 'low' | 'medium' | 'high' },
    PdaTask
  > = {
    address: 'room.tasks.create',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.tasks',
    summary: 'Add a new task to the Pocket PDA task list.',
    keywords: ['task', 'add', 'todo', 'reminder', 'schedule'],
    riskTier: 'MUTATE_LOCAL',
    offlineCapable: true,
    allowedModalities: [...ALL_MODALITIES],
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Task title' },
        dueDate: { type: 'string', description: 'ISO date YYYY-MM-DD' },
        priority: { type: 'string', description: 'Priority level', enum: ['low', 'medium', 'high'] },
      },
      required: ['title'],
    },
    execute: async (args): Promise<BusExecutionResult<PdaTask>> => {
      const st = loadPdaStore();
      const now = Date.now();
      const task: PdaTask = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `task_${now}`,
        title: String(args.title).trim(),
        notes: '',
        dueDate: typeof args.dueDate === 'string' && args.dueDate ? args.dueDate : toLocalDateIso(),
        dueTime: '',
        priority: args.priority ?? 'medium',
        completed: false,
        createdAt: now,
        updatedAt: now,
      };
      savePdaStore({ ...st, tasks: [task, ...st.tasks] });
      emitStoreUpdated();
      return {
        ok: true,
        address: 'room.tasks.create',
        data: task,
        ui: {
          cardType: 'room.tasks.create',
          spoken: `Added task: ${task.title}.`,
          glanceable: { headline: 'Task Added', subline: task.title, badge: task.priority.toUpperCase() },
        },
        latencyMs: 0,
      };
    },
  };

  const bibleLookup: UnifiedBusCapability<{ query?: string }, { reference: string; route: string }> = {
    address: 'room.bible.lookup',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.bible',
    summary: 'Open the offline Holy Bible room or look up a scripture reference.',
    keywords: ['bible', 'scripture', 'verse', 'gospel', 'genesis', 'psalm', 'prayer'],
    uriPatterns: ['/?action=bible'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: [...ALL_MODALITIES],
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Book/chapter/verse or topic (e.g. Genesis 1:1)' },
      },
      required: [],
    },
    execute: async (args): Promise<BusExecutionResult<{ reference: string; route: string }>> => {
      const reference =
        typeof args.query === 'string' && args.query.trim()
          ? args.query.trim()
          : 'Daily Scripture & Liturgy';
      emitNavigate('bible');
      return {
        ok: true,
        address: 'room.bible.lookup',
        data: { reference, route: '/?action=bible' },
        ui: {
          cardType: 'room.bible.lookup',
          spoken: `Opening Holy Bible for ${reference}.`,
          glanceable: { headline: 'Holy Bible', subline: reference, badge: 'KJV OFFLINE' },
        },
        latencyMs: 0,
      };
    },
  };

  const libraryList: UnifiedBusCapability<{ query?: string }, readonly Book[]> = {
    address: 'room.library.list',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.library',
    summary: 'List or filter offline books in the Pocket Library IndexedDB shelf.',
    keywords: ['library', 'books', 'pdf', 'shelf', 'read', 'reader'],
    uriPatterns: ['/library'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: ['POCKET_PDA', 'CAR_DESK', 'POCKET_STATION_DOCK'],
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional title/author filter' },
      },
      required: [],
    },
    execute: async (args): Promise<BusExecutionResult<readonly Book[]>> => {
      const all = await getBooks();
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const filtered = q
        ? all.filter(
            (b) =>
              b.title.toLowerCase().includes(q) ||
              (b.author || '').toLowerCase().includes(q) ||
              (b.genre || '').toLowerCase().includes(q),
          )
        : all;
      return {
        ok: true,
        address: 'room.library.list',
        data: filtered.slice(0, 25),
        ui: {
          cardType: 'room.library.list',
          spoken: `Found ${filtered.length} book${filtered.length === 1 ? '' : 's'} on your offline shelf.`,
          glanceable: {
            headline: `${filtered.length} Book${filtered.length === 1 ? '' : 's'}`,
            subline: filtered[0]?.title || 'Library Shelf',
            badge: 'LIBRARY',
          },
        },
        latencyMs: 0,
      };
    },
  };

  const libraryOpen: UnifiedBusCapability<{ bookId?: string }, { bookId: string; page: number }> = {
    address: 'room.library.open',
    sourceKind: 'SOFTWARE_ROOM',
    roomOrDeviceId: 'room.library',
    summary: 'Open the offline Library shelf or jump directly to a book in Reader.',
    keywords: ['open book', 'reader', 'resume reading', 'library'],
    riskTier: 'READ_ONLY',
    offlineCapable: true,
    allowedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK'],
    inputSchema: {
      type: 'object',
      properties: {
        bookId: { type: 'string', description: 'Optional Book ID to open directly' },
      },
      required: [],
    },
    execute: async (args): Promise<BusExecutionResult<{ bookId: string; page: number }>> => {
      if (typeof args.bookId === 'string' && args.bookId.trim() && typeof window !== 'undefined') {
        const books = await getBooks();
        const match = books.find((b) => b.id === args.bookId);
        const page = match?.currentPage || 1;
        window.dispatchEvent(
          new CustomEvent('pocket-wednesday-action', {
            detail: { type: 'open-book-page', bookId: args.bookId, page },
          }),
        );
        return {
          ok: true,
          address: 'room.library.open',
          data: { bookId: args.bookId, page },
          ui: {
            cardType: 'room.library.open',
            spoken: `Opening ${match?.title || 'book'} on page ${page}.`,
            glanceable: { headline: match?.title || 'Reader', subline: `Page ${page}`, badge: 'READER' },
          },
          latencyMs: 0,
        };
      }
      emitNavigate('/library');
      return {
        ok: true,
        address: 'room.library.open',
        data: { bookId: '', page: 1 },
        ui: {
          cardType: 'room.library.open',
          spoken: 'Opening Pocket Library.',
          glanceable: { headline: 'Pocket Library', subline: 'Offline Shelf', badge: 'LIBRARY' },
        },
        latencyMs: 0,
      };
    },
  };

  return [notesList, notesCreate, tasksList, tasksCreate, bibleLookup, libraryList, libraryOpen];
}

export function mountPocketRooms(kernel: TinpetKernel): void {
  for (const cap of createPocketRoomCapabilities()) {
    kernel.registerCapability(cap);
  }
}
