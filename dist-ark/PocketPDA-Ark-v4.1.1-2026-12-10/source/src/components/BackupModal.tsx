import { useRef, useState } from 'react';
import { Download, Share2, Upload } from 'lucide-react';
import { CarrySyncCard } from './CarrySyncCard';
import { UsbArkCard } from './UsbArkCard';
import { SpatialRoomShell } from './SpatialRoomShell';
import { buildFullSnapshot, exportSnapshotLocally, restoreFullSnapshot } from '../lib/cloud-sync';
import type { Book } from '../lib/library-db';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

interface BackupModalProps {
  onClose: () => void;
  onSuccess: (message: string) => void;
  books?: Book[];
  onShareSnapshot?: (filename: string, content: string) => void;
}

export default function BackupModal({ onClose, onSuccess, books, onShareSnapshot }: BackupModalProps) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [backupError, setBackupError] = useState('');
  const backupRef = useRef<HTMLInputElement>(null);

  async function exportBackup() {
    setBackupError('');
    try {
      const snap = await buildFullSnapshot(books);
      exportSnapshotLocally(snap);
      onSuccess('Full backup snapshot saved (PDA + Memory Bank + Books).');
      onClose();
    } catch {
      setBackupError('Could not create backup file.');
    }
  }

  async function shareBackup() {
    setBackupError('');
    try {
      const snap = await buildFullSnapshot(books);
      const filename = `pocket-pda-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      onShareSnapshot?.(filename, JSON.stringify(snap, null, 2));
      onClose();
    } catch {
      setBackupError('Could not prepare snapshot for sharing.');
    }
  }

  async function restoreBackup(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBackupError('');
    try {
      const msg = await restoreFullSnapshot(await file.text(), books);
      onClose();
      onSuccess(msg);
    } catch {
      setBackupError('Please choose a valid Pocket backup (.json) file.');
    }
    if (backupRef.current) backupRef.current.value = '';
  }

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('backup')]}
      title={t('backupTitle')}
      subtitle={t('backupSubtitle')}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-xl flex-col gap-3 px-3.5 py-5 sm:px-6"
    >
      <div className={`rounded-2xl border p-5 ${
          isDark ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'
        }`}>
        <p className="mb-4 text-xs leading-5 opacity-75">
          Save your PDA tasks, calendar, notes, reminders, contacts, Wednesday Memory Bank, and book details/highlights into one snapshot file—or restore from Drive, OneDrive, or local storage.
        </p>
        {backupError && <p className="mb-3 rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{backupError}</p>}
        <input ref={backupRef} type="file" accept="application/json,.json" className="hidden" onChange={e => void restoreBackup(e.target.files)} />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void exportBackup()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#45695a] px-4 py-3 text-xs font-semibold text-white"
          >
            <Download size={15} /> {t('saveSnapshot')}
          </button>
          <button
            type="button"
            onClick={() => backupRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-current/20 px-4 py-3 text-xs font-semibold"
          >
            <Upload size={15} /> {t('restoreFile')}
          </button>
        </div>
        {onShareSnapshot && (
          <button
            type="button"
            onClick={() => void shareBackup()}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-current/20 px-4 py-2.5 text-xs font-semibold"
          >
            <Share2 size={14} /> {t('shareToCloud')}
          </button>
        )}
      </div>
      <UsbArkCard books={books} onSuccess={msg => { onClose(); onSuccess(msg); }} />
      <CarrySyncCard books={books} onRestored={msg => { onClose(); onSuccess(msg); }} />
    </SpatialRoomShell>
  );
}
