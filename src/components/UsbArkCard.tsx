// UsbArkCard.tsx
// USB-C Ark — Tamper-Evident SHA-256 + Optional AES-GCM Hardware Folder / Cold Vault

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderSearch,
  HardDrive,
  Lock,
  ShieldCheck,
  Upload,
  Usb,
} from 'lucide-react';
import { buildFullSnapshot, restoreFullSnapshot } from '../lib/cloud-sync';
import type { Book } from '../lib/library-db';
import { useI18n } from '../lib/i18n';
import {
  auditDirectoryForAudiMmiAndArk,
  isFileSystemAccessSupported,
  type DirectoryAuditReport,
  type DirectoryHandleLike,
} from '../lib/pixelbook-hardware';
import {
  isAndroidAppRuntime,
  pickUsbOtgArkFolder,
  writeUsbOtgArkFile,
} from '../lib/platform-bridge';
import { useTheme } from '../lib/theme';

interface UsbArkEnvelope {
  format: 'pocket-pda-usb-ark-v1';
  createdAt: string;
  encrypted: boolean;
  sha256: string;
  payloadJson?: string;
  saltB64?: string;
  ivB64?: string;
  cipherB64?: string;
}

interface UsbArkCardProps {
  books?: Book[];
  onSuccess: (msg: string) => void;
}

function bufToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function sha256Text(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return bufToHex(hash);
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export const UsbArkCard: React.FC<UsbArkCardProps> = ({ books, onSuccess }) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [passphrase, setPassphrase] = useState('');
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [mmiAudit, setMmiAudit] = useState<DirectoryAuditReport | null>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  const handleLinkPixelOtgFolder = async () => {
    setErr('');
    setStatus('');
    setBusy(true);
    try {
      const res = await pickUsbOtgArkFolder();
      if (res.ok) {
        const msg = `✓ Linked Pixel 6 USB-C OTG Ark folder (${res.fileCount ?? 0} top-level files).`;
        setStatus(msg);
        onSuccess(msg);
      } else {
        setErr(res.error || 'Could not link USB-C OTG folder.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleWritePixelOtgArk = async () => {
    setErr('');
    setStatus('');
    setBusy(true);
    try {
      const { filename, content, sha256 } = await buildArkPackage();
      const res = await writeUsbOtgArkFile(filename, 'application/json', content);
      if (!res.ok) {
        setErr(res.error || 'Link a USB-C OTG Ark folder first.');
        return;
      }
      await writeUsbOtgArkFile(`${filename}.sha256`, 'text/plain', `${sha256}  ${filename}\n`);
      const msg = `✓ Wrote ${filename} + .sha256 directly to Pixel 6 USB-C OTG.`;
      setStatus(msg);
      onSuccess(msg);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'USB-C OTG Ark export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuditAudiMmiFolder = async () => {
    setErr('');
    setMmiAudit(null);
    try {
      const picker = (window as Window & { showDirectoryPicker?: (o?: { mode?: string }) => Promise<DirectoryHandleLike> }).showDirectoryPicker;
      if (!picker) return;
      const dir = await picker({ mode: 'read' });
      const report = await auditDirectoryForAudiMmiAndArk(dir);
      setMmiAudit(report);
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') {
        setErr(e instanceof Error ? e.message : 'Directory audit failed.');
      }
    }
  };

  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const buildArkPackage = async (): Promise<{ filename: string; content: string; sha256: string }> => {
    const snap = await buildFullSnapshot(books);
    const payloadJson = JSON.stringify(snap);
    const sha256 = await sha256Text(payloadJson);
    const dateTag = new Date().toISOString().slice(0, 10);

    let envelope: UsbArkEnvelope;
    if (passphrase.trim()) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveAesKey(passphrase.trim(), salt);
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        new TextEncoder().encode(payloadJson)
      );
      envelope = {
        format: 'pocket-pda-usb-ark-v1',
        createdAt: new Date().toISOString(),
        encrypted: true,
        sha256,
        saltB64: bytesToB64(salt),
        ivB64: bytesToB64(iv),
        cipherB64: bytesToB64(new Uint8Array(encrypted)),
      };
    } else {
      envelope = {
        format: 'pocket-pda-usb-ark-v1',
        createdAt: new Date().toISOString(),
        encrypted: false,
        sha256,
        payloadJson,
      };
    }

    return {
      filename: `pocket-pda-ark-${dateTag}.ark.json`,
      content: JSON.stringify(envelope, null, 2),
      sha256,
    };
  };

  const handleSaveToUsbFolder = async () => {
    setErr('');
    setStatus('');
    setBusy(true);
    try {
      const { filename, content, sha256 } = await buildArkPackage();
      const picker = (window as unknown as {
        showDirectoryPicker?: () => Promise<{
          getFileHandle: (
            name: string,
            opts: { create: boolean }
          ) => Promise<{
            createWritable: () => Promise<{ write: (data: string) => Promise<void>; close: () => Promise<void> }>;
          }>;
        }>;
      }).showDirectoryPicker;

      if (picker) {
        const dir = await picker();
        const fh = await dir.getFileHandle(filename, { create: true });
        const writable = await fh.createWritable();
        await writable.write(content);
        await writable.close();

        const hashFh = await dir.getFileHandle(`${filename}.sha256`, { create: true });
        const hw = await hashFh.createWritable();
        await hw.write(`${sha256}  ${filename}\n`);
        await hw.close();

        setStatus(`✓ Saved directly to folder (${filename}) · SHA-256: ${sha256.slice(0, 12)}…`);
      } else {
        const blob = new Blob([content], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        setStatus(`✓ Downloaded Ark (${filename}) · SHA-256: ${sha256.slice(0, 12)}…`);
      }
    } catch (e) {
      if ((e as { name?: string })?.name !== 'AbortError') {
        setErr('Could not write USB-C Ark file.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreArk = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErr('');
    setStatus('');
    setBusy(true);
    try {
      const raw = await file.text();
      const env = JSON.parse(raw) as UsbArkEnvelope;
      if (env.format !== 'pocket-pda-usb-ark-v1') {
        throw new Error('Not a valid .ark.json file.');
      }

      let payloadJson = env.payloadJson || '';
      if (env.encrypted) {
        if (!passphrase.trim()) {
          setErr('This Ark is encrypted — enter its passphrase above and select the file again.');
          return;
        }
        const salt = b64ToBytes(env.saltB64 || '');
        const iv = b64ToBytes(env.ivB64 || '');
        const cipher = b64ToBytes(env.cipherB64 || '');
        const key = await deriveAesKey(passphrase.trim(), salt);
        const plainBuf = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: iv as BufferSource },
          key,
          cipher as BufferSource
        );
        payloadJson = new TextDecoder().decode(plainBuf);
      }

      const computedHash = await sha256Text(payloadJson);
      if (computedHash !== env.sha256) {
        setErr('⚠ SHA-256 Seal MISMATCH! This file may have been corrupted or altered.');
        return;
      }

      const msg = await restoreFullSnapshot(payloadJson, books);
      onSuccess(`USB-C Ark verified (SHA-256 ✓) & restored: ${msg}`);
    } catch {
      setErr('Failed to unlock or verify USB-C Ark (check passphrase or file integrity).');
    } finally {
      setBusy(false);
      if (restoreRef.current) restoreRef.current.value = '';
    }
  };

  return (
    <div
      className={`space-y-3 rounded-2xl border p-5 ${
        isDark ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]' : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive size={18} className="text-[#b88635]" />
          <div>
            <h3 className="text-sm font-black">
              {copy('USB-C Ark · Offline Cold Vault', 'Arca USB-C · Bóveda Offline', 'Arche USB-C · Coffre Hors-Ligne')}
            </h3>
            <p className="text-[11px] opacity-75">
              {copy(
                'SHA-256 tamper-verified archive written directly to a USB-C drive or local folder.',
                'Archivo verificado con SHA-256 guardado directo en tu memoria USB-C.',
                'Archive vérifiée SHA-256 écrite directement sur clé USB-C ou dossier.'
              )}
            </p>
          </div>
        </div>
        <ShieldCheck size={16} className="shrink-0 text-[#45695a]" />
      </div>

      <label className="block space-y-1">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold opacity-80">
          <Lock size={11} />{' '}
          {copy(
            'Optional AES-256 Passphrase (leave blank for signed plain Ark)',
            'Contraseña AES-256 opcional',
            'Mot de passe AES-256 optionnel'
          )}
        </span>
        <input
          type="password"
          value={passphrase}
          onChange={e => setPassphrase(e.target.value)}
          placeholder="Optional cold-storage passphrase..."
          className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
            isDark ? 'border-white/15 bg-black/25' : 'border-[#d6d0bd] bg-white'
          }`}
        />
      </label>

      <input
        ref={restoreRef}
        type="file"
        accept=".json,.ark.json,application/json"
        className="hidden"
        onChange={e => void handleRestoreArk(e.target.files)}
      />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSaveToUsbFolder()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#b88635] px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#9c6f27] disabled:opacity-50"
        >
          <Download size={14} /> {copy('Seal to USB-C / Folder', 'Sellar en USB-C', 'Sceller sur USB-C')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => restoreRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-current/25 px-3 py-2.5 text-xs font-bold hover:bg-black/5 disabled:opacity-50"
        >
          <Upload size={14} /> {copy('Verify & Restore Ark', 'Verificar y Restaurar', 'Vérifier & Restaurer')}
        </button>
      </div>

      {(isAndroidAppRuntime() || isFileSystemAccessSupported()) && (
        <div className="space-y-2 rounded-xl border border-current/15 bg-black/[0.03] p-3 dark:bg-white/[0.03]">
          <div className="flex flex-wrap gap-2">
            {isAndroidAppRuntime() && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLinkPixelOtgFolder()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-2.5 py-1.5 text-[11px] font-bold hover:bg-black/5 disabled:opacity-50"
                >
                  <Usb size={13} /> Link Pixel 6 USB-C OTG Ark
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleWritePixelOtgArk()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#36594d] px-2.5 py-1.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Download size={13} /> Write Ark to USB-C OTG
                </button>
              </>
            )}
            {isFileSystemAccessSupported() && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAuditAudiMmiFolder()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-300"
              >
                <FolderSearch size={13} /> Audit Audi MMI 3G+ &amp; Ark Folder
              </button>
            )}
          </div>
          {mmiAudit && (
            <div className="space-y-1 text-[11px]">
              <p className="font-bold">
                {mmiAudit.rootName}: {mmiAudit.totalFiles} / 10,000 files · depth {mmiAudit.maxDepth} / 8 ·{' '}
                <span className={mmiAudit.audiMmiCompliant ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                  {mmiAudit.audiMmiCompliant ? 'MMI 3G+ COMPLIANT' : 'MMI 3G+ WARNING'}
                </span>
              </p>
              {mmiAudit.warnings.map((w, idx) => (
                <p key={idx} className="text-amber-600 dark:text-amber-400">
                  • {w}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5 rounded-xl border border-current/15 bg-black/[0.03] p-3 text-[11px] dark:bg-white/[0.03]">
        <p className="font-bold">
          {copy(
            'Full App Code + Git History + Bible Vault (Terminal USB-C Ark)',
            'Código Completo + Historial Git + Bóveda Bíblica (Terminal)',
            'Code Complet + Historique Git + Bible Hors-Ligne (Terminal)'
          )}
        </p>
        <p className="opacity-80">
          {copy(
            'The buttons above seal your personal notes, tasks & progress. To copy the entire Pocket PDA & Wednesday source code, full git history, offline Bible/dictionary packs, and live build onto a USB-C drive, plug in your drive (Share with Linux) and run:',
            'Los botones de arriba respaldan tus datos personales. Para copiar TODO el código de Pocket PDA, historial git, bóvedas bíblicas y la app compilada a tu USB-C, ejecuta:',
            'Pour copier TOUT le code source, l’historique Git, la Bible hors-ligne et le build complet sur clé USB-C, exécutez :'
          )}
        </p>
        <div className="flex items-center justify-between gap-2 rounded-lg border border-current/15 bg-black/10 px-2.5 py-1.5 font-mono text-[11px] font-bold dark:bg-black/35">
          <span>npm run ark</span>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText('npm run ark').catch(() => {});
              setStatus('Copied "npm run ark" command to clipboard.');
            }}
            className="rounded-md bg-[#45695a] px-2 py-0.5 font-sans text-[10px] font-bold text-white"
          >
            Copy
          </button>
        </div>
      </div>

      {status && (
        <p className="flex items-center gap-1.5 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#2f5244] dark:text-[#98d4b7]">
          <CheckCircle2 size={14} className="shrink-0" /> {status}
        </p>
      )}
      {err && (
        <p className="flex items-center gap-1.5 rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          <AlertTriangle size={14} className="shrink-0" /> {err}
        </p>
      )}
    </div>
  );
};