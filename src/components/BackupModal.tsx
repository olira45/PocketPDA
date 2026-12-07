import { useRef, useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import type { Book } from '../lib/library-db';
import { getBooks, saveBook } from '../lib/library-db';
import { exportDownloadFile, loadPdaStore, savePdaStore, syncAllNativeReminders, type PdaStore } from '../lib/pda-db';
import { useTheme } from '../lib/theme';

interface BackupBookMeta {
  title: string;
  author: string;
  genre: string;
  tags: string[];
  totalPages: number;
  currentPage: number;
  addedAt: number;
  lastReadAt: number | null;
  notesRaw?: string | null;
}

interface LibraryBackup {
  version: 1;
  exportedAt: string;
  readerPrefs?: string | null;
  books: BackupBookMeta[];
  pda?: PdaStore;
}

interface BackupModalProps {
  onClose: () => void;
  onSuccess: (message: string) => void;
  books?: Book[];
}

export default function BackupModal({ onClose, onSuccess, books }: BackupModalProps) {
  const { isDark } = useTheme();
  const [backupError, setBackupError] = useState('');
  const backupRef = useRef<HTMLInputElement>(null);

  async function exportBackup() {
    setBackupError('');
    try {
      const shelf = books ?? (await getBooks());
      const payload: LibraryBackup = {
        version: 1,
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
      };
      exportDownloadFile(
        `pocket-pda-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json',
        JSON.stringify(payload, null, 2)
      );
      onSuccess('Backup file saved.');
      onClose();
    } catch {
      setBackupError('Could not create backup file.');
    }
  }

  async function restoreBackup(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBackupError('');
    try {
      const parsed = JSON.parse(await file.text()) as Partial<LibraryBackup>;
      if (!Array.isArray(parsed.books)) throw new Error('Invalid backup file.');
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

      const shelf = books ?? (await getBooks());
      const byKey = new Map<string, BackupBookMeta>();
      const byTitle = new Map<string, BackupBookMeta>();
      for (const item of parsed.books) {
        if (!item?.title) continue;
        byKey.set(`${item.title.toLowerCase()}::${item.totalPages}`, item);
        byTitle.set(item.title.toLowerCase(), item);
      }
      let restored = 0;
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
        restored++;
      }
      onClose();
      if (restored > 0) {
        onSuccess(`Restored details & notes for ${restored} book${restored === 1 ? '' : 's'}${pdaRestored ? ' + PDA data' : ''}.`);
      } else if (pdaRestored) {
        onSuccess('Restored PDA tasks, calendar, notes, reminders & contacts.');
      } else {
        onSuccess('No matching books on shelf to restore.');
      }
    } catch {
      setBackupError('Please choose a valid Pocket backup (.json) file.');
    }
    if (backupRef.current) backupRef.current.value = '';
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl ${
          isDark ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'
        }`}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl">Backup &amp; Restore</h2>
          <button type="button" aria-label="Close backup" onClick={onClose} className="rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>
        <p className="mb-4 text-xs leading-5 opacity-75">
          Save your PDA tasks, calendar, notes, reminders, contacts, and book details/highlights into one small file—or restore them anytime.
        </p>
        {backupError && <p className="mb-3 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{backupError}</p>}
        <input ref={backupRef} type="file" accept="application/json,.json" className="hidden" onChange={e => void restoreBackup(e.target.files)} />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void exportBackup()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#45695a] px-4 py-3 text-xs font-semibold text-white"
          >
            <Download size={15} /> Save Backup
          </button>
          <button
            type="button"
            onClick={() => backupRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-4 py-3 text-xs font-semibold"
          >
            <Upload size={15} /> Restore Backup
          </button>
        </div>
      </div>
    </div>
  );
}
