import type {CalendarEvent, ContactItem, ExpenseItem, PDADataSnapshot} from '../types/pda';
import {createSeedSnapshot, DEFAULT_PREFERENCES} from './seedData';
import {
  mergePocketPdaIntoMeridianSnapshot,
  syncMeridianSnapshotToPocketPda,
} from '../../lib/meridian-bridge';

const DB_NAME = 'MeridianPDA_OfflineDB';
const DB_VERSION = 1;
const STORE_NAME = 'state';
const SNAPSHOT_KEY = 'pda_snapshot_v1';
const LOCAL_FALLBACK_KEY = 'meridian_pda_fallback_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeSnapshot(raw: Partial<PDADataSnapshot> | null | undefined): PDADataSnapshot {
  if (!raw) return createSeedSnapshot();
  const fallbackSeed = !Array.isArray(raw.folders) ? createSeedSnapshot() : null;
  return {
    version: 1,
    exportedAt: raw.exportedAt ?? Date.now(),
    events: Array.isArray(raw.events) ? raw.events : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    folders: Array.isArray(raw.folders) ? raw.folders : (fallbackSeed?.folders ?? []),
    files: Array.isArray(raw.files) ? raw.files : (fallbackSeed?.files ?? []),
    sketches: Array.isArray(raw.sketches) ? raw.sketches : [],
    contacts: Array.isArray(raw.contacts) ? raw.contacts : [],
    voiceMemos: Array.isArray(raw.voiceMemos) ? raw.voiceMemos : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    vaultBundle: raw.vaultBundle ?? null,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(raw.preferences ?? {}),
    },
  };
}

export async function loadPDASnapshot(): Promise<PDADataSnapshot> {
  try {
    const db = await openDB();
    const result = await new Promise<PDADataSnapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve(req.result as PDADataSnapshot | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();

    if (result) {
      return mergePocketPdaIntoMeridianSnapshot(normalizeSnapshot(result));
    }

    // First launch: seed and persist immediately
    const seeded = mergePocketPdaIntoMeridianSnapshot(createSeedSnapshot());
    await savePDASnapshot(seeded);
    return seeded;
  } catch {
    try {
      const cached = localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (cached) {
        return mergePocketPdaIntoMeridianSnapshot(
          normalizeSnapshot(JSON.parse(cached) as Partial<PDADataSnapshot>),
        );
      }
    } catch {
      // Ignore storage error
    }
    return mergePocketPdaIntoMeridianSnapshot(createSeedSnapshot());
  }
}

export async function savePDASnapshot(snapshot: PDADataSnapshot): Promise<void> {
  const payload: PDADataSnapshot = {
    ...snapshot,
    exportedAt: Date.now(),
  };

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload, SNAPSHOT_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota exceeded fallback error
    }
  }
  syncMeridianSnapshotToPocketPda(payload);
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportEventsToICS(events: CalendarEvent[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Meridian PDA//Offline Calendar 2026//EN',
  ];

  for (const ev of events) {
    const dateCompact = ev.date.replace(/-/g, '');
    const startCompact = ev.startTime.replace(':', '') + '00';
    const endCompact = ev.endTime.replace(':', '') + '00';
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@meridian.local`);
    lines.push(`DTSTART:${dateCompact}T${startCompact}`);
    lines.push(`DTEND:${dateCompact}T${endCompact}`);
    lines.push(`SUMMARY:${ev.title.replace(/\n/g, ' ')}`);
    if (ev.location) lines.push(`LOCATION:${ev.location.replace(/\n/g, ' ')}`);
    if (ev.notes) lines.push(`DESCRIPTION:${ev.notes.replace(/\n/g, '\\n')}`);
    lines.push(`CATEGORIES:${ev.category}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportContactsToVCard(contacts: ContactItem[]): string {
  return contacts
    .map((c) => {
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${c.lastName};${c.firstName};;;`,
        `FN:${[c.firstName, c.lastName].filter(Boolean).join(' ')}`,
      ];
      if (c.company) lines.push(`ORG:${c.company}`);
      if (c.role) lines.push(`TITLE:${c.role}`);
      if (c.phone) lines.push(`TEL;TYPE=CELL:${c.phone}`);
      if (c.email) lines.push(`EMAIL:${c.email}`);
      if (c.address) lines.push(`ADR:;;${c.address};;;;`);
      if (c.birthday) lines.push(`BDAY:${c.birthday}`);
      if (c.notes) lines.push(`NOTE:${c.notes.replace(/\n/g, '\\n')}`);
      lines.push('END:VCARD');
      return lines.join('\r\n');
    })
    .join('\r\n');
}

export function parseVCardImport(vcardText: string): ContactItem[] {
  const blocks = vcardText.split(/BEGIN:VCARD/i).slice(1);
  const imported: ContactItem[] = [];
  const now = Date.now();

  blocks.forEach((block, idx) => {
    const getField = (prefix: string) => {
      const regex = new RegExp(`^${prefix}[^:]*:(.*)$`, 'im');
      const match = block.match(regex);
      return match ? match[1].trim() : '';
    };

    const fn = getField('FN');
    const nField = getField('N');
    let firstName = '';
    let lastName = '';
    if (nField) {
      const parts = nField.split(';');
      lastName = parts[0]?.trim() || '';
      firstName = parts[1]?.trim() || '';
    }
    if (!firstName && fn) {
      const pieces = fn.split(' ');
      firstName = pieces[0] || 'Contact';
      lastName = pieces.slice(1).join(' ');
    }
    if (!firstName && !lastName) return;

    imported.push({
      id: `cnt-imp-${now}-${idx}`,
      firstName: firstName || 'Unknown',
      lastName,
      company: getField('ORG'),
      role: getField('TITLE'),
      phone: getField('TEL'),
      email: getField('EMAIL'),
      address: getField('ADR').replace(/;+/g, ' ').trim(),
      birthday: getField('BDAY'),
      group: 'Personal' === 'Personal' ? 'Friends' : 'Friends',
      favorite: false,
      notes: getField('NOTE').replace(/\\n/g, '\n'),
      createdAt: now + idx,
    });
  });

  return imported;
}

export function exportExpensesToCSV(expenses: ExpenseItem[]): string {
  const header = ['Date', 'Type', 'Title', 'Category', 'Method', 'Amount', 'Note'];
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = expenses.map((e) =>
    [e.date, e.type, e.title, e.category, e.method, e.amount.toFixed(2), e.note]
      .map(escape)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function estimateSnapshotBytes(snapshot: PDADataSnapshot): number {
  try {
    return new Blob([JSON.stringify(snapshot)]).size;
  } catch {
    return 0;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
