export const CURRENT_SCHEMA_VERSION = 3;
const SCHEMA_META_KEY = 'pocket-library-schema-meta-v1';

export interface SchemaMeta {
  schemaVersion: number;
  appVersion?: string;
  migratedAt: number;
}

export function getLocalSchemaVersion(): number {
  try {
    const raw = localStorage.getItem(SCHEMA_META_KEY);
    if (!raw) return 1;
    const parsed = JSON.parse(raw) as Partial<SchemaMeta>;
    return typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;
  } catch {
    return 1;
  }
}

export function migrateLocalStorageSchemaIfNeeded(): SchemaMeta {
  const prev = getLocalSchemaVersion();
  if (prev < CURRENT_SCHEMA_VERSION) {
    // Cleanly forward-migrate any v1 / v2 PDA note records to guarantee arrays/timestamps exist
    try {
      const pdaRaw = localStorage.getItem('pocket-library-pda-v1');
      if (pdaRaw) {
        const parsed = JSON.parse(pdaRaw) as Record<string, unknown>;
        if (Array.isArray(parsed.notes)) {
          parsed.notes = parsed.notes.map((n: unknown) => {
            if (!n || typeof n !== 'object') return n;
            const note = n as Record<string, unknown>;
            return {
              ...note,
              tags: Array.isArray(note.tags) ? note.tags : [],
              pinned: Boolean(note.pinned),
              kind: note.kind === 'journal' ? 'journal' : 'note',
            };
          });
          localStorage.setItem('pocket-library-pda-v1', JSON.stringify(parsed));
        }
      }
    } catch {}
  }

  const next: SchemaMeta = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: '4.0.0',
    migratedAt: Date.now(),
  };
  try {
    localStorage.setItem(SCHEMA_META_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function migrateSnapshotForward<T extends Record<string, unknown>>(rawSnapshot: unknown): T & {
  version: 3;
  schemaVersion: number;
} {
  if (!rawSnapshot || typeof rawSnapshot !== 'object') {
    throw new Error('Snapshot payload must be a JSON object.');
  }
  const snap = rawSnapshot as Record<string, unknown>;
  const existingPda = (snap.pda && typeof snap.pda === 'object' ? snap.pda : {}) as Record<string, unknown>;
  const normalizedPda = {
    tasks: Array.isArray(existingPda.tasks) ? existingPda.tasks : [],
    events: Array.isArray(existingPda.events) ? existingPda.events : [],
    notes: Array.isArray(existingPda.notes)
      ? existingPda.notes.map((n: unknown) =>
          n && typeof n === 'object'
            ? {
                ...(n as Record<string, unknown>),
                tags: Array.isArray((n as Record<string, unknown>).tags)
                  ? (n as Record<string, unknown>).tags
                  : [],
              }
            : n
        )
      : [],
    reminders: Array.isArray(existingPda.reminders) ? existingPda.reminders : [],
    contacts: Array.isArray(existingPda.contacts) ? existingPda.contacts : [],
    sessions: Array.isArray(existingPda.sessions) ? existingPda.sessions : [],
  };

  return {
    ...(snap as T),
    version: 3,
    schemaVersion: Math.max(
      CURRENT_SCHEMA_VERSION,
      typeof snap.schemaVersion === 'number' ? snap.schemaVersion : 1
    ),
    pda: normalizedPda,
  };
}
