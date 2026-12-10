import type { SubjectId } from './learning-hub';

export interface ActiveReaderContext {
  bookId: string;
  title: string;
  author?: string;
  currentPage: number;
  totalPages: number;
  pageText: string;
  highlightsOnPage: Array<{ text: string; note?: string }>;
}

export interface ActiveDeskSnapshot {
  activeView: string;
  activeModal?: string;
  sideClosetOpen?: boolean;
  openRoomCount?: number;
  activeRoomTitle?: string;
  readerBook?: ActiveReaderContext | null;
  activeNote?: { id: string; title: string; body: string } | null;
  activeSubject?: { id: SubjectId; title: string } | null;
  updatedAt: number;
}

export interface WednesdaySummonDetail {
  prompt?: string;
  autoSend?: boolean;
  roomTitle?: string;
  mode?: 'ask' | 'nudge' | 'teach-back';
}

export interface WednesdayUndoPayload {
  id: string;
  kind: 'task' | 'note' | 'reminder' | 'event' | 'memory' | 'flashcards';
  targetIds: string[];
  label: string;
}

export interface WednesdayActionChip {
  label: string;
  actionType?: {
    type: string;
    [key: string]: unknown;
  };
  prompt?: string;
}

export interface WednesdayFlashcardCandidate {
  id: string;
  front: string;
  back: string;
  deck: string;
  sourceBookId?: string;
  sourcePage?: number;
  citation?: string;
  selected: boolean;
}

export interface TurnContextMeta {
  gear?: 'errand' | 'lesson' | 'volley' | 'pastoral_brother';
  activeConcept?: string;
  keyPoints?: string[];
  citedSources?: string[];
  usedAnalogyIds?: string[];
}

export interface DeskTurnMessage {
  id: string;
  role: 'user' | 'wednesday';
  text: string;
  createdAt: number;
  usedAi?: boolean;
  modeLabel?: string;
  gear?: 'errand' | 'lesson' | 'volley' | 'pastoral_brother';
  turnMeta?: TurnContextMeta;
  undo?: WednesdayUndoPayload;
  undone?: boolean;
  actionChips?: WednesdayActionChip[];
  flashcardCandidates?: WednesdayFlashcardCandidate[];
}

export interface DeskThreadState {
  messages: DeskTurnMessage[];
  lastActiveTopic: string;
  lastReferencedSource: string;
  testMyGraspPending: boolean;
  restReminderShown?: boolean;
  updatedAt: number;
}

const MAX_THREAD_MESSAGES = 40; // 20 user + 20 Wednesday turns
const THREAD_DB_NAME = 'pocket-wednesday-desk-db';
const THREAD_STORE_NAME = 'desk';
const THREAD_KEY = 'active-thread';

const openRoomStack: string[] = [];

let activeDeskSnapshot: ActiveDeskSnapshot = {
  activeView: 'home',
  openRoomCount: 0,
  activeRoomTitle: '',
  readerBook: null,
  activeNote: null,
  activeSubject: null,
  updatedAt: Date.now(),
};

const deskListeners = new Set<(snap: ActiveDeskSnapshot) => void>();

export function getActiveDeskSnapshot(): ActiveDeskSnapshot {
  return activeDeskSnapshot;
}

export function setActiveDeskSnapshot(patch: Partial<ActiveDeskSnapshot>): void {
  activeDeskSnapshot = {
    ...activeDeskSnapshot,
    ...patch,
    updatedAt: Date.now(),
  };
  deskListeners.forEach(fn => {
    try {
      fn(activeDeskSnapshot);
    } catch {}
  });
}

export function registerSpatialRoom(roomTitle: string): () => void {
  openRoomStack.push(roomTitle);
  setActiveDeskSnapshot({
    openRoomCount: openRoomStack.length,
    activeRoomTitle: openRoomStack[openRoomStack.length - 1] || '',
  });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const idx = openRoomStack.lastIndexOf(roomTitle);
    if (idx >= 0) openRoomStack.splice(idx, 1);
    setActiveDeskSnapshot({
      openRoomCount: openRoomStack.length,
      activeRoomTitle: openRoomStack[openRoomStack.length - 1] || '',
    });
  };
}

export function summonWednesdayDrawer(detail?: WednesdaySummonDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<WednesdaySummonDetail>('pocket-wednesday-summon', { detail: detail ?? {} }));
}

export function subscribeActiveDesk(fn: (snap: ActiveDeskSnapshot) => void): () => void {
  deskListeners.add(fn);
  fn(activeDeskSnapshot);
  return () => {
    deskListeners.delete(fn);
  };
}

let threadState: DeskThreadState = {
  messages: [],
  lastActiveTopic: '',
  lastReferencedSource: '',
  testMyGraspPending: false,
  restReminderShown: false,
  updatedAt: Date.now(),
};

let threadHydrated = false;
const threadListeners = new Set<(state: DeskThreadState) => void>();

function notifyThreadListeners() {
  threadListeners.forEach(fn => {
    try {
      fn(threadState);
    } catch {}
  });
}

function openDeskDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(THREAD_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(THREAD_STORE_NAME)) {
          db.createObjectStore(THREAD_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function persistThreadToIdb(next: DeskThreadState, fromRemoteSync = false): Promise<void> {
  if (!fromRemoteSync && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: ['wednesday-thread'] } }));
  }
  const db = await openDeskDb();
  if (!db) return;
  try {
    await new Promise<void>(resolve => {
      const tx = db.transaction(THREAD_STORE_NAME, 'readwrite');
      tx.objectStore(THREAD_STORE_NAME).put(next, THREAD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

export async function initDeskThread(): Promise<DeskThreadState> {
  if (threadHydrated) return threadState;
  const db = await openDeskDb();
  if (!db) {
    threadHydrated = true;
    return threadState;
  }
  try {
    const saved = await new Promise<DeskThreadState | null>(resolve => {
      const tx = db.transaction(THREAD_STORE_NAME, 'readonly');
      const req = tx.objectStore(THREAD_STORE_NAME).get(THREAD_KEY);
      req.onsuccess = () => resolve((req.result as DeskThreadState | undefined) ?? null);
      req.onerror = () => resolve(null);
    });
    if (saved && Array.isArray(saved.messages) && threadState.messages.length === 0) {
      threadState = {
        messages: saved.messages.slice(-MAX_THREAD_MESSAGES),
        lastActiveTopic: saved.lastActiveTopic || '',
        lastReferencedSource: saved.lastReferencedSource || '',
        testMyGraspPending: Boolean(saved.testMyGraspPending),
        restReminderShown: Boolean(saved.restReminderShown),
        updatedAt: saved.updatedAt || Date.now(),
      };
      notifyThreadListeners();
    }
  } catch {}
  threadHydrated = true;
  return threadState;
}

export function getDeskThreadState(): DeskThreadState {
  return threadState;
}

export function replaceDeskThreadState(next: DeskThreadState): void {
  threadState = {
    messages: next.messages.slice(-MAX_THREAD_MESSAGES),
    lastActiveTopic: next.lastActiveTopic || '',
    lastReferencedSource: next.lastReferencedSource || '',
    testMyGraspPending: Boolean(next.testMyGraspPending),
    restReminderShown: Boolean(next.restReminderShown),
    updatedAt: next.updatedAt || Date.now(),
  };
  threadHydrated = true;
  notifyThreadListeners();
  void persistThreadToIdb(threadState, true);
}

export function subscribeDeskThread(fn: (state: DeskThreadState) => void): () => void {
  threadListeners.add(fn);
  fn(threadState);
  void initDeskThread();
  return () => {
    threadListeners.delete(fn);
  };
}

export function appendDeskTurn(
  userText: string,
  reply: {
    text: string;
    usedAi: boolean;
    modeLabel?: string;
    gear?: 'errand' | 'lesson' | 'volley' | 'pastoral_brother';
    turnMeta?: TurnContextMeta;
    topic?: string;
    referencedSource?: string;
    undo?: WednesdayUndoPayload;
    testMyGraspPending?: boolean;
    restReminderShown?: boolean;
    actionChips?: WednesdayActionChip[];
    flashcardCandidates?: WednesdayFlashcardCandidate[];
  }
): DeskThreadState {
  const now = Date.now();
  const userMsg: DeskTurnMessage = {
    id: `u-${now}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'user',
    text: userText.trim(),
    createdAt: now,
  };
  const wedMsg: DeskTurnMessage = {
    id: `w-${now + 1}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'wednesday',
    text: reply.text,
    createdAt: now + 1,
    usedAi: reply.usedAi,
    modeLabel: reply.modeLabel,
    gear: reply.gear,
    turnMeta: reply.turnMeta ?? {
      gear: reply.gear,
      activeConcept: reply.topic,
      citedSources: reply.referencedSource ? [reply.referencedSource] : [],
    },
    undo: reply.undo,
    undone: false,
    actionChips: reply.actionChips,
    flashcardCandidates: reply.flashcardCandidates,
  };

  const nextMessages = [...threadState.messages, userMsg, wedMsg].slice(-MAX_THREAD_MESSAGES);
  threadState = {
    messages: nextMessages,
    lastActiveTopic: reply.topic !== undefined ? reply.topic : threadState.lastActiveTopic,
    lastReferencedSource:
      reply.referencedSource !== undefined ? reply.referencedSource : threadState.lastReferencedSource,
    testMyGraspPending:
      reply.testMyGraspPending !== undefined ? reply.testMyGraspPending : false,
    restReminderShown: reply.restReminderShown ?? threadState.restReminderShown,
    updatedAt: now + 1,
  };
  notifyThreadListeners();
  void persistThreadToIdb(threadState);
  return threadState;
}

export function markDeskTurnUndone(messageId: string): DeskThreadState {
  threadState = {
    ...threadState,
    messages: threadState.messages.map(m => (m.id === messageId ? { ...m, undone: true } : m)),
    updatedAt: Date.now(),
  };
  notifyThreadListeners();
  void persistThreadToIdb(threadState);
  return threadState;
}

export function clearDeskThread(): DeskThreadState {
  threadState = {
    messages: [],
    lastActiveTopic: '',
    lastReferencedSource: '',
    testMyGraspPending: false,
    restReminderShown: false,
    updatedAt: Date.now(),
  };
  notifyThreadListeners();
  void persistThreadToIdb(threadState);
  return threadState;
}

export function getRecentUsedAnalogyIds(messages?: DeskTurnMessage[]): string[] {
  const list = messages ?? threadState.messages;
  const ids: string[] = [];
  for (const m of list.slice(-14)) {
    if (m.turnMeta?.usedAnalogyIds) {
      for (const id of m.turnMeta.usedAnalogyIds) {
        if (!ids.includes(id)) ids.push(id);
      }
    }
  }
  return ids;
}

export function formatFullThreadForNote(messages: DeskTurnMessage[]): string {
  return messages
    .map(m => {
      const speaker = m.role === 'user' ? 'You' : 'W.E.D.N.E.S.D.A.Y.';
      return `${speaker}:\n${m.text}`;
    })
    .join('\n\n---\n\n');
}
