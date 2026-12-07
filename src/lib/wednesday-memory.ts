export type MemoryCategory = 'living-faith' | 'study-context' | 'language-level' | 'preference' | 'decision';

export interface MemoryEntry {
  id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  enabled: boolean;
  pinned: boolean;
  source: 'preloaded' | 'user' | 'wednesday';
  updatedAt: number;
}

export interface WednesdayPrefs {
  voiceOutputEnabled: boolean;
  autoSpeakResponses: boolean;
  allowReadMemory: boolean;
  allowWriteMemory: boolean;
  voiceRate: number;
  voicePitch: number;
}

const MEMORY_STORAGE_KEY = 'pocket-library-wednesday-memory-v1';
const WEDNESDAY_PREFS_KEY = 'pocket-library-wednesday-prefs-v1';

export const DEFAULT_WEDNESDAY_PREFS: WednesdayPrefs = {
  voiceOutputEnabled: true,
  autoSpeakResponses: true,
  allowReadMemory: true,
  allowWriteMemory: true,
  voiceRate: 1.02,
  voicePitch: 1.03,
};

export const LIVING_FAITH_PRELOADS: MemoryEntry[] = [
  {
    id: 'lf-orthopraxy',
    category: 'living-faith',
    title: 'A Living Faith (v3.4): Orthopraxy & 1% Better Daily',
    content:
      'Omar Lira (CBU Religious Studies & Philosophy / Peace Studies): "A Living Faith (Version 3.4): Making Sense of God, Adversity, the Providential Gospel, and Heaven on Earth." Faith is embodied through orthopraxy—faithfully getting 1% better every day in discipline, study, character, and love.',
    enabled: true,
    pinned: true,
    source: 'preloaded',
    updatedAt: 1,
  },
  {
    id: 'lf-tao-asymmetry',
    category: 'living-faith',
    title: 'The Tao & Cosmic Asymmetry of Good and Evil',
    content:
      'Goodness is original, self-sustaining, and foundational in God’s design (resonating with the Tao’s harmony); evil has no independent existence—it is parasitic and derivative, a privation or distortion of the good.',
    enabled: true,
    pinned: false,
    source: 'preloaded',
    updatedAt: 2,
  },
  {
    id: 'lf-living-translation',
    category: 'living-faith',
    title: 'Jesus as the Living Translation & Imago Dei',
    content:
      'Jesus Christ is the Living Translation of God into human history—full of grace and truth. Every human being bears the Imago Dei (the divine spark / image of God), deserving dignity, patience, and chivalrous respect.',
    enabled: true,
    pinned: true,
    source: 'preloaded',
    updatedAt: 3,
  },
  {
    id: 'lf-providence-second-causes',
    category: 'living-faith',
    title: 'Divine Providence & Second Causes',
    content:
      'God’s sovereign Providence works through natural and human Second Causes—giving redemptive purpose to adversity without making God the author of evil.',
    enabled: true,
    pinned: false,
    source: 'preloaded',
    updatedAt: 4,
  },
  {
    id: 'lf-kierkegaard-neighbor',
    category: 'living-faith',
    title: "Kierkegaard's Neighbor-Love & Blind Spots",
    content:
      'Authentic Christian love looks outward to the concrete neighbor right before us, while humbly examining our own cognitive, emotional, and moral blind spots.',
    enabled: true,
    pinned: false,
    source: 'preloaded',
    updatedAt: 5,
  },
  {
    id: 'lf-pillars-virtues-chain',
    category: 'living-faith',
    title: 'Five Pillars, Four Cardinal Virtues & Guarding Chain',
    content:
      'Build daily character through the Five Pillars of practice, the Four Cardinal Virtues (Prudence, Justice, Fortitude, Temperance), and the Guarding Chain: guard thoughts -> words -> habits -> character -> peace.',
    enabled: true,
    pinned: false,
    source: 'preloaded',
    updatedAt: 6,
  },
  {
    id: 'lf-irrefutables-63',
    category: 'living-faith',
    title: 'The Irrefutables (63 Principles) & Entry #63: The Ultimate Filter',
    content:
      '63 universal principles for wisdom and peacebuilding. Entry #63 (The Ultimate Filter): master the Art of Peace alongside the Art of War, and filter every strategy, strength, and decision through the Art of Love.',
    enabled: true,
    pinned: true,
    source: 'preloaded',
    updatedAt: 7,
  },
];

export function loadWednesdayPrefs(): WednesdayPrefs {
  try {
    const raw = localStorage.getItem(WEDNESDAY_PREFS_KEY);
    if (!raw) return DEFAULT_WEDNESDAY_PREFS;
    return { ...DEFAULT_WEDNESDAY_PREFS, ...(JSON.parse(raw) as Partial<WednesdayPrefs>) };
  } catch {
    return DEFAULT_WEDNESDAY_PREFS;
  }
}

export function saveWednesdayPrefs(prefs: WednesdayPrefs): void {
  try {
    localStorage.setItem(WEDNESDAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

export function loadWednesdayMemory(): MemoryEntry[] {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(LIVING_FAITH_PRELOADS));
      return LIVING_FAITH_PRELOADS;
    }
    const parsed = JSON.parse(raw) as MemoryEntry[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : LIVING_FAITH_PRELOADS;
  } catch {
    return LIVING_FAITH_PRELOADS;
  }
}

export function saveWednesdayMemory(entries: MemoryEntry[]): void {
  try {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {}
}

export function addMemoryEntry(
  input: Omit<MemoryEntry, 'id' | 'updatedAt'> & { id?: string }
): MemoryEntry[] {
  const existing = loadWednesdayMemory();
  const nextItem: MemoryEntry = {
    id: input.id || `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: input.category,
    title: input.title.trim(),
    content: input.content.trim(),
    enabled: input.enabled,
    pinned: input.pinned,
    source: input.source,
    updatedAt: Date.now(),
  };
  const next = [nextItem, ...existing.filter(e => e.id !== nextItem.id)];
  saveWednesdayMemory(next);
  return next;
}

export function updateMemoryEntry(id: string, patch: Partial<MemoryEntry>): MemoryEntry[] {
  const next = loadWednesdayMemory().map(e =>
    e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e
  );
  saveWednesdayMemory(next);
  return next;
}

export function deleteMemoryEntry(id: string): MemoryEntry[] {
  const next = loadWednesdayMemory().filter(e => e.id !== id);
  saveWednesdayMemory(next);
  return next;
}

export function resetLivingFaithDefaults(): MemoryEntry[] {
  const custom = loadWednesdayMemory().filter(e => e.source !== 'preloaded');
  const next = [...LIVING_FAITH_PRELOADS, ...custom];
  saveWednesdayMemory(next);
  return next;
}

export function buildMemoryContextBlock(): string {
  const prefs = loadWednesdayPrefs();
  if (!prefs.allowReadMemory) return '';
  const active = loadWednesdayMemory()
    .filter(e => e.enabled)
    .sort((a, b) => (a.pinned === b.pinned ? b.updatedAt - a.updatedAt : a.pinned ? -1 : 1));
  if (active.length === 0) return '';
  return active.map(e => `- [${e.category}] ${e.title}: ${e.content}`).join('\n');
}
