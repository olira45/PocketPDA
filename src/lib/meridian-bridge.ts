import {
  loadPdaStore,
  savePdaStore,
  type EventCategory as PdaEventCategory,
  type PdaContact,
  type PdaEvent,
  type PdaNote,
  type PdaStore,
  type PdaTask,
} from './pda-db';
import { loadPDASnapshot, savePDASnapshot } from '../meridian/lib/db';
import { runOfflineAssistantCommand, type AssistantMutations } from '../meridian/lib/assistantEngine';
import type {
  CalendarEvent,
  ContactItem,
  EventCategory,
  NoteItem,
  PDADataSnapshot,
  TaskItem,
} from '../meridian/types/pda';

let isSyncingMeridianToPda = false;

function mapPdaCategoryToMeridian(cat: PdaEventCategory): EventCategory {
  if (cat === 'work') return 'Work';
  if (cat === 'study' || cat === 'reading') return 'Milestone';
  return 'Personal';
}

function mapMeridianCategoryToPda(cat: EventCategory): PdaEventCategory {
  if (cat === 'Work') return 'work';
  if (cat === 'Milestone') return 'study';
  return 'personal';
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: 'Contact', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

/**
 * Merges PocketPDA tasks, events, notes, and contacts into Meridian's snapshot on load.
 */
export function mergePocketPdaIntoMeridianSnapshot(snapshot: PDADataSnapshot): PDADataSnapshot {
  try {
    const pda = loadPdaStore();

    const taskById = new Map<string, TaskItem>(snapshot.tasks.map((t) => [t.id, t]));
    for (const pt of pda.tasks) {
      if (!taskById.has(pt.id)) {
        taskById.set(pt.id, {
          id: pt.id,
          title: pt.title,
          notes: pt.notes || '',
          dueDate: pt.dueDate || '',
          priority: pt.priority || 'medium',
          project: pt.bookId ? 'Pocket Library' : 'PocketPDA',
          completed: pt.completed,
          subtasks: [],
          createdAt: pt.createdAt,
        });
      }
    }

    const eventById = new Map<string, CalendarEvent>(snapshot.events.map((e) => [e.id, e]));
    for (const pe of pda.events) {
      if (!eventById.has(pe.id)) {
        eventById.set(pe.id, {
          id: pe.id,
          title: pe.title,
          date: pe.date,
          startTime: pe.startTime || '09:00',
          endTime: pe.endTime || '10:00',
          location: pe.location || '',
          category: mapPdaCategoryToMeridian(pe.category),
          notes: pe.notes || '',
          createdAt: pe.createdAt,
        });
      }
    }

    const noteById = new Map<string, NoteItem>(snapshot.notes.map((n) => [n.id, n]));
    for (const pn of pda.notes) {
      const existing = noteById.get(pn.id);
      if (!existing || (pn.updatedAt && pn.updatedAt > existing.updatedAt)) {
        noteById.set(pn.id, {
          id: pn.id,
          title: pn.title || 'Untitled Note',
          content: pn.body || '',
          folder: pn.kind === 'journal' ? 'Journal' : 'PocketPDA',
          tags: Array.isArray(pn.tags) ? pn.tags : [],
          pinned: Boolean(pn.pinned),
          createdAt: pn.createdAt,
          updatedAt: pn.updatedAt || pn.createdAt,
        });
      }
    }

    const contactById = new Map<string, ContactItem>(snapshot.contacts.map((c) => [c.id, c]));
    for (const pc of pda.contacts) {
      if (!contactById.has(pc.id)) {
        const { firstName, lastName } = splitName(pc.name);
        contactById.set(pc.id, {
          id: pc.id,
          firstName,
          lastName,
          company: pc.org || '',
          role: pc.roleTag || '',
          phone: pc.phone || '',
          email: pc.email || '',
          address: '',
          birthday: '',
          group: 'Friends',
          favorite: Boolean(pc.favorite),
          notes: pc.notes || '',
          createdAt: pc.createdAt,
        });
      }
    }

    return {
      ...snapshot,
      tasks: Array.from(taskById.values()),
      events: Array.from(eventById.values()),
      notes: Array.from(noteById.values()),
      contacts: Array.from(contactById.values()),
    };
  } catch {
    return snapshot;
  }
}

/**
 * Syncs newly created or updated Meridian tasks, events, notes, and contacts back into PocketPDA.
 */
export function syncMeridianSnapshotToPocketPda(snapshot: PDADataSnapshot): void {
  if (isSyncingMeridianToPda || typeof localStorage === 'undefined') return;
  isSyncingMeridianToPda = true;
  try {
    const store: PdaStore = loadPdaStore();
    let changed = false;

    const pdaTaskIds = new Set(store.tasks.map((t) => t.id));
    const nextTasks: PdaTask[] = [...store.tasks];
    for (const mt of snapshot.tasks) {
      if (mt.id.startsWith('seed-') || pdaTaskIds.has(mt.id)) continue;
      nextTasks.unshift({
        id: mt.id,
        title: mt.title,
        notes: mt.notes || '',
        dueDate: mt.dueDate || '',
        dueTime: '',
        priority: mt.priority || 'medium',
        completed: Boolean(mt.completed),
        createdAt: mt.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
      changed = true;
    }

    const pdaEventIds = new Set(store.events.map((e) => e.id));
    const nextEvents: PdaEvent[] = [...store.events];
    for (const me of snapshot.events) {
      if (me.id.startsWith('seed-') || pdaEventIds.has(me.id)) continue;
      nextEvents.unshift({
        id: me.id,
        title: me.title,
        date: me.date,
        startTime: me.startTime || '09:00',
        endTime: me.endTime || '10:00',
        category: mapMeridianCategoryToPda(me.category),
        location: me.location || '',
        notes: me.notes || '',
        createdAt: me.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
      changed = true;
    }

    const pdaNoteMap = new Map(store.notes.map((n) => [n.id, n]));
    const nextNotes: PdaNote[] = [...store.notes];
    for (const mn of snapshot.notes) {
      if (mn.id.startsWith('seed-')) continue;
      const existing = pdaNoteMap.get(mn.id);
      if (!existing) {
        nextNotes.unshift({
          id: mn.id,
          title: mn.title,
          body: mn.content || '',
          kind: mn.folder === 'Journal' ? 'journal' : 'note',
          date: new Date(mn.createdAt || Date.now()).toISOString().slice(0, 10),
          pinned: Boolean(mn.pinned),
          tags: Array.isArray(mn.tags) ? mn.tags : [],
          createdAt: mn.createdAt || Date.now(),
          updatedAt: mn.updatedAt || Date.now(),
        });
        changed = true;
      } else if ((mn.updatedAt || 0) > (existing.updatedAt || 0)) {
        const idx = nextNotes.findIndex((n) => n.id === mn.id);
        if (idx >= 0) {
          nextNotes[idx] = {
            ...existing,
            title: mn.title,
            body: mn.content || '',
            pinned: Boolean(mn.pinned),
            tags: Array.isArray(mn.tags) ? mn.tags : existing.tags,
            updatedAt: mn.updatedAt,
          };
          changed = true;
        }
      }
    }

    const pdaContactIds = new Set(store.contacts.map((c) => c.id));
    const nextContacts: PdaContact[] = [...store.contacts];
    for (const mc of snapshot.contacts) {
      if (mc.id.startsWith('seed-') || pdaContactIds.has(mc.id)) continue;
      const fullName = `${mc.firstName || ''} ${mc.lastName || ''}`.trim() || 'Contact';
      nextContacts.unshift({
        id: mc.id,
        name: fullName,
        phone: mc.phone || '',
        email: mc.email || '',
        org: mc.company || '',
        roleTag: mc.role || '',
        notes: mc.notes || '',
        favorite: Boolean(mc.favorite),
        createdAt: mc.createdAt || Date.now(),
        updatedAt: Date.now(),
      });
      changed = true;
    }

    if (changed) {
      savePdaStore({
        ...store,
        tasks: nextTasks,
        events: nextEvents,
        notes: nextNotes,
        contacts: nextContacts,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pocket-wednesday-action', { detail: { type: 'store-updated' } }));
      }
    }
  } catch {
    // Non-fatal sync guard
  } finally {
    isSyncingMeridianToPda = false;
  }
}

const MERIDIAN_TOOL_COMMAND_RE =
  /^(?:convert\s+-?\d|spent\s+\$?\d|log\s+(?:expense|income)|add\s+(?:expense|income|habit)|track\s+habit|open\s+(?:vault|ledger|maps|toolbox|scanner|sketchpad|metro|desktop)|ledger\s+summary|monthly\s+spend)/i;

/**
 * Bridges Meridian deterministic utility commands (unit conversion, expense ledger,
 * habit tracking, and Meridian module jumps) into W.E.D.N.E.S.D.A.Y.
 */
export async function tryRunMeridianCommandForWednesday(
  rawInput: string,
): Promise<{ text: string; title: string; targetView?: string } | null> {
  const q = rawInput.trim();
  if (!MERIDIAN_TOOL_COMMAND_RE.test(q)) return null;

  try {
    let snap = await loadPDASnapshot();
    let mutated = false;
    let targetView: string | undefined;

    const mutations: AssistantMutations = {
      onNavigate: (module) => {
        targetView = module;
      },
      onGoHome: () => {
        targetView = 'start';
      },
      onGoBack: () => {
        targetView = 'today';
      },
      onReadScreen: () => ({ started: false, title: 'Meridian Bridge', chunkCount: 0 }),
      onPauseReading: () => {},
      onResumeReading: () => {},
      onStopReading: () => {},
      onStartVoiceMemo: () => {
        targetView = 'voice';
      },
      onStartTimer: () => {
        targetView = 'toolbox';
      },
      onStartStopwatch: () => {
        targetView = 'toolbox';
      },
      onSaveEvent: (ev) => {
        mutated = true;
        snap = {
          ...snap,
          events: [ev, ...snap.events.filter((e) => e.id !== ev.id)],
        };
      },
      onDeleteEvent: (id) => {
        mutated = true;
        snap = { ...snap, events: snap.events.filter((e) => e.id !== id) };
      },
      onSaveTask: (t) => {
        mutated = true;
        snap = {
          ...snap,
          tasks: [t, ...snap.tasks.filter((x) => x.id !== t.id)],
        };
      },
      onDeleteTask: (id) => {
        mutated = true;
        snap = { ...snap, tasks: snap.tasks.filter((t) => t.id !== id) };
      },
      onSaveHabit: (h) => {
        mutated = true;
        snap = {
          ...snap,
          habits: [h, ...snap.habits.filter((x) => x.id !== h.id)],
        };
      },
      onDeleteHabit: (id) => {
        mutated = true;
        snap = { ...snap, habits: snap.habits.filter((h) => h.id !== id) };
      },
      onToggleHabitToday: (id) => {
        mutated = true;
        const iso = new Date().toISOString().slice(0, 10);
        snap = {
          ...snap,
          habits: snap.habits.map((h) => {
            if (h.id !== id) return h;
            const has = h.completedDates.includes(iso);
            return {
              ...h,
              completedDates: has
                ? h.completedDates.filter((d) => d !== iso)
                : [...h.completedDates, iso],
            };
          }),
        };
      },
      onSaveNote: (n) => {
        mutated = true;
        snap = {
          ...snap,
          notes: [n, ...snap.notes.filter((x) => x.id !== n.id)],
        };
      },
      onDeleteNote: (id) => {
        mutated = true;
        snap = { ...snap, notes: snap.notes.filter((n) => n.id !== id) };
      },
      onSaveFolder: (f) => {
        mutated = true;
        snap = {
          ...snap,
          folders: [f, ...snap.folders.filter((x) => x.id !== f.id)],
        };
      },
      onDeleteFolder: (id) => {
        mutated = true;
        snap = { ...snap, folders: snap.folders.filter((f) => f.id !== id) };
      },
      onSaveFile: (item) => {
        mutated = true;
        snap = {
          ...snap,
          files: [item, ...snap.files.filter((f) => f.id !== item.id)],
        };
      },
      onDeleteFile: (id) => {
        mutated = true;
        snap = { ...snap, files: snap.files.filter((f) => f.id !== id) };
      },
      onSaveContact: (c) => {
        mutated = true;
        snap = {
          ...snap,
          contacts: [c, ...snap.contacts.filter((x) => x.id !== c.id)],
        };
      },
      onDeleteContact: (id) => {
        mutated = true;
        snap = { ...snap, contacts: snap.contacts.filter((c) => c.id !== id) };
      },
      onDeleteMemo: (id) => {
        mutated = true;
        snap = { ...snap, voiceMemos: snap.voiceMemos.filter((m) => m.id !== id) };
      },
      onSaveExpense: (ex) => {
        mutated = true;
        snap = {
          ...snap,
          expenses: [ex, ...snap.expenses.filter((x) => x.id !== ex.id)],
        };
      },
      onDeleteExpense: (id) => {
        mutated = true;
        snap = { ...snap, expenses: snap.expenses.filter((ex) => ex.id !== id) };
      },
      onUpdatePreferences: (patch) => {
        mutated = true;
        snap = { ...snap, preferences: { ...snap.preferences, ...patch } };
      },
      onSetTheme: (theme) => {
        mutated = true;
        snap = { ...snap, preferences: { ...snap.preferences, theme } };
      },
      onRecordBackupTime: (ts) => {
        mutated = true;
        snap = { ...snap, preferences: { ...snap.preferences, lastBackupAt: ts } };
      },
    };

    const reply = runOfflineAssistantCommand(q, snap, mutations);
    if (mutated) {
      await savePDASnapshot(snap);
    }

    if (!targetView && reply.links?.length) {
      targetView = reply.links[0].module;
    }
    return {
      title: reply.title,
      text: `${reply.title}${reply.body ? `\n${reply.body}` : ''}`,
      targetView,
    };
  } catch {
    return null;
  }
}
