import type { Book } from './library-db';
import { getBooks, saveBook } from './library-db';
import {
  exportDownloadFile,
  loadDisplayPrefs,
  loadPdaStore,
  loadStudyPrefs,
  saveDisplayPrefs,
  savePdaStore,
  saveStudyPrefs,
  syncAllNativeReminders,
  type DisplayPrefs,
  type PdaStore,
  type StudyHelperPrefs,
} from './pda-db';
import { loadUsageStore, saveUsageStore, type UsageStore } from './usage-tracker';
import {
  loadWednesdayMemory,
  loadWednesdayPrefs,
  saveWednesdayMemory,
  saveWednesdayPrefs,
  type MemoryEntry,
  type WednesdayPrefs,
} from './wednesday-memory';

export interface CloudSyncConfig {
  googleClientId: string;
  googleAccessToken: string;
  onedriveClientId: string;
  onedriveAccessToken: string;
  lastCloudSyncAt?: number;
  lastProvider?: string;
}

export interface FullPocketSnapshot {
  version: 2;
  exportedAt: string;
  readerPrefs?: string | null;
  books: Array<{
    title: string;
    author: string;
    genre: string;
    tags: string[];
    totalPages: number;
    currentPage: number;
    addedAt: number;
    lastReadAt: number | null;
    notesRaw?: string | null;
  }>;
  pda: PdaStore;
  wednesdayMemory: MemoryEntry[];
  wednesdayPrefs: WednesdayPrefs;
  studyPrefs: StudyHelperPrefs;
  displayPrefs: DisplayPrefs;
  usage?: UsageStore;
}

const CLOUD_CONFIG_KEY = 'pocket-library-cloud-sync-v1';

export function loadCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      return {
        googleClientId: '',
        googleAccessToken: '',
        onedriveClientId: '',
        onedriveAccessToken: '',
        ...(JSON.parse(raw) as Partial<CloudSyncConfig>),
      };
    }
  } catch {}
  return {
    googleClientId: '',
    googleAccessToken: '',
    onedriveClientId: '',
    onedriveAccessToken: '',
  };
}

export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  try {
    localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg));
  } catch {}
}

export async function buildFullSnapshot(booksOverride?: Book[]): Promise<FullPocketSnapshot> {
  const shelf = booksOverride ?? (await getBooks());
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    readerPrefs: localStorage.getItem('pocket-library-reader-prefs'),
    books: shelf.map(b => ({
      title: b.title,
      author: b.author,
      genre: b.genre,
      tags: b.tags,
      totalPages: b.totalPages,
      currentPage: b.currentPage,
      addedAt: b.addedAt,
      lastReadAt: b.lastReadAt,
      notesRaw: localStorage.getItem(`pocket-library-notes-${b.id}`),
    })),
    pda: loadPdaStore(),
    wednesdayMemory: loadWednesdayMemory(),
    wednesdayPrefs: loadWednesdayPrefs(),
    studyPrefs: loadStudyPrefs(),
    displayPrefs: loadDisplayPrefs(),
    usage: loadUsageStore(),
  };
}

export async function restoreFullSnapshot(rawJson: string, booksOverride?: Book[]): Promise<string> {
  const parsed = JSON.parse(rawJson) as Partial<FullPocketSnapshot>;
  if (!Array.isArray(parsed.books) && !parsed.pda && !Array.isArray(parsed.wednesdayMemory)) {
    throw new Error('Invalid Pocket PDA snapshot file.');
  }

  if (parsed.readerPrefs) {
    try {
      localStorage.setItem('pocket-library-reader-prefs', parsed.readerPrefs);
    } catch {}
  }

  let pdaRestored = false;
  if (parsed.pda) {
    const restoredPda: PdaStore = {
      tasks: Array.isArray(parsed.pda.tasks) ? parsed.pda.tasks : [],
      events: Array.isArray(parsed.pda.events) ? parsed.pda.events : [],
      notes: Array.isArray(parsed.pda.notes) ? parsed.pda.notes : [],
      reminders: Array.isArray(parsed.pda.reminders) ? parsed.pda.reminders : [],
      contacts: Array.isArray(parsed.pda.contacts) ? parsed.pda.contacts : [],
      sessions: Array.isArray(parsed.pda.sessions) ? parsed.pda.sessions : [],
    };
    savePdaStore(restoredPda);
    syncAllNativeReminders(restoredPda.reminders);
    pdaRestored = true;
  }

  if (Array.isArray(parsed.wednesdayMemory) && parsed.wednesdayMemory.length > 0) {
    saveWednesdayMemory(parsed.wednesdayMemory);
  }
  if (parsed.wednesdayPrefs) saveWednesdayPrefs(parsed.wednesdayPrefs);
  if (parsed.studyPrefs) saveStudyPrefs(parsed.studyPrefs);
  if (parsed.displayPrefs) saveDisplayPrefs(parsed.displayPrefs);
  if (parsed.usage) saveUsageStore(parsed.usage);

  let restoredBooks = 0;
  if (Array.isArray(parsed.books)) {
    const shelf = booksOverride ?? (await getBooks());
    const byKey = new Map<string, FullPocketSnapshot['books'][number]>();
    const byTitle = new Map<string, FullPocketSnapshot['books'][number]>();
    for (const item of parsed.books) {
      if (!item?.title) continue;
      byKey.set(`${item.title.toLowerCase()}::${item.totalPages}`, item);
      byTitle.set(item.title.toLowerCase(), item);
    }
    for (const b of shelf) {
      const match = byKey.get(`${b.title.toLowerCase()}::${b.totalPages}`) || byTitle.get(b.title.toLowerCase());
      if (!match) continue;
      await saveBook({
        ...b,
        author: match.author || b.author,
        genre: match.genre || b.genre,
        tags: Array.isArray(match.tags) && match.tags.length > 0 ? match.tags : b.tags,
        currentPage: Math.min(b.totalPages, Math.max(1, match.currentPage || b.currentPage)),
        lastReadAt: match.lastReadAt ?? b.lastReadAt,
      });
      if (match.notesRaw) {
        try {
          localStorage.setItem(`pocket-library-notes-${b.id}`, match.notesRaw);
        } catch {}
      }
      restoredBooks++;
    }
  }

  const parts: string[] = [];
  if (pdaRestored) parts.push('PDA data');
  if (Array.isArray(parsed.wednesdayMemory)) parts.push('Wednesday Memory Bank');
  if (restoredBooks > 0) parts.push(`${restoredBooks} book${restoredBooks === 1 ? '' : 's'}`);
  return parts.length > 0 ? `Restored ${parts.join(' + ')}.` : 'Snapshot imported.';
}

export async function uploadSnapshotToGoogleDrive(token: string, snapshot: FullPocketSnapshot): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a Google Drive OAuth access token or use System File/Drive Picker.');
  const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  const boundary = 'pocket_pda_boundary_7421';
  const meta = JSON.stringify({ name: filename, mimeType: 'application/json' });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(snapshot, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  if (!res.ok) {
    throw new Error(`Google Drive returned status ${res.status}. If your school blocks third-party OAuth, use Save to Drive / File Picker instead.`);
  }
  const data = (await res.json()) as { id?: string; name?: string };
  return `Uploaded ${data.name || filename} to Google Drive.`;
}

export async function uploadSnapshotToOneDrive(token: string, snapshot: FullPocketSnapshot): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a OneDrive Graph access token or use System File/OneDrive Picker.');
  const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
  const res = await fetch(
    `https://graph.microsoft.com/v1.0/me/drive/root:/PocketPDA/${encodeURIComponent(filename)}:/content`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot, null, 2),
    }
  );
  if (!res.ok) {
    throw new Error(`OneDrive returned status ${res.status}. If your school policy restricts OAuth tokens, use Save to OneDrive / File Picker instead.`);
  }
  return `Uploaded ${filename} to OneDrive (/PocketPDA/${filename}).`;
}

export async function downloadLatestFromOneDrive(token: string): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a OneDrive Graph access token first.');
  const listRes = await fetch(
    'https://graph.microsoft.com/v1.0/me/drive/root:/PocketPDA:/children?$orderby=lastModifiedDateTime%20desc',
    { headers: { Authorization: `Bearer ${cleanToken}` } }
  );
  if (!listRes.ok) throw new Error(`OneDrive folder lookup failed (${listRes.status}).`);
  const listData = (await listRes.json()) as { value?: Array<{ id: string; name: string }> };
  const file = listData.value?.find(f => f.name.endsWith('.json'));
  if (!file) throw new Error('No .json snapshot found in OneDrive /PocketPDA.');
  const fileRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${file.id}/content`, {
    headers: { Authorization: `Bearer ${cleanToken}` },
  });
  if (!fileRes.ok) throw new Error(`Could not download ${file.name}.`);
  return await fileRes.text();
}

export async function downloadLatestFromGoogleDrive(token: string): Promise<string> {
  const cleanToken = token.trim();
  if (!cleanToken) throw new Error('Enter a Google Drive access token first.');
  const q = encodeURIComponent("name contains 'pocket-pda-snapshot' and mimeType='application/json' and trashed=false");
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=modifiedTime%20desc&pageSize=1&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${cleanToken}` } }
  );
  if (!listRes.ok) throw new Error(`Google Drive lookup failed (${listRes.status}).`);
  const listData = (await listRes.json()) as { files?: Array<{ id: string; name: string }> };
  const file = listData.files?.[0];
  if (!file) throw new Error('No pocket-pda-snapshot JSON found in Google Drive.');
  const fileRes = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`, {
    headers: { Authorization: `Bearer ${cleanToken}` },
  });
  if (!fileRes.ok) throw new Error(`Could not download ${file.name}.`);
  return await fileRes.text();
}

export function exportSnapshotLocally(snapshot: FullPocketSnapshot): void {
  exportDownloadFile(
    `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`,
    'application/json',
    JSON.stringify(snapshot, null, 2)
  );
}
