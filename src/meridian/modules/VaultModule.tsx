import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {EncryptedVaultBundle, VaultCategory, VaultEntry} from '../types/pda';
import {decryptVaultEntries, encryptVaultEntries, generateSecurePassword} from '../lib/crypto';
import {
  clearTitanBiometricVault,
  enrollTitanBiometricVault,
  getTitanBiometricStatus,
  unlockTitanBiometricVault,
  type TitanBiometricStatus,
} from '../../lib/platform-bridge';
import { pegasusSentinel } from '../../lib/cyber-sentinel-64';

const VAULT_LOCKOUT_SECONDS = 30;

interface VaultModuleProps {
  vaultBundle: EncryptedVaultBundle | null;
  onSaveVaultBundle: (bundle: EncryptedVaultBundle) => void;
}

const VAULT_CATEGORIES: VaultCategory[] = [
  'Login',
  'PIN & Card',
  'Recovery Key',
  'Wi-Fi',
  'Secure Note',
];

export const VaultModule: React.FC<VaultModuleProps> = ({
  vaultBundle,
  onSaveVaultBundle,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [activePassphrase, setActivePassphrase] = useState('');
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [bioStatus, setBioStatus] = useState<TitanBiometricStatus | null>(() => getTitanBiometricStatus());
  const [bioMsg, setBioMsg] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    setBioStatus(getTitanBiometricStatus());
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const refreshBioStatus = () => setBioStatus(getTitanBiometricStatus());

  const handleBiometricUnlock = async () => {
    if (!vaultBundle || cooldownSec > 0) return;
    setError(null);
    setBioMsg(null);
    setBusy(true);
    try {
      const res = await unlockTitanBiometricVault();
      if (!res.ok || !res.passphrase) {
        setError(res.error || 'Hardware fingerprint unlock cancelled or unavailable.');
        refreshBioStatus();
        return;
      }
      const decrypted = await decryptVaultEntries(vaultBundle, res.passphrase);
      pegasusSentinel.resetAuthCounterOnSuccess();
      setCooldownSec(0);
      setEntries(decrypted);
      setActivePassphrase(res.passphrase);
      setUnlocked(true);
      setPassphrase('');
      refreshBioStatus();
    } catch {
      setError('Hardware key decrypted passphrase did not match current vault bundle.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnrollBiometric = async () => {
    if (!activePassphrase) return;
    setBioMsg(null);
    setError(null);
    setBusy(true);
    try {
      const res = await enrollTitanBiometricVault(activePassphrase);
      refreshBioStatus();
      if (res.ok) {
        setBioMsg(
          res.strongBoxBacked
            ? 'Vault key sealed in Pixel 6 Titan M2 StrongBox chip.'
            : 'Vault key sealed in hardware-backed Android KeyStore TEE.',
        );
      } else {
        setError(res.error || 'Could not enroll hardware fingerprint unlock.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleClearBiometric = () => {
    clearTitanBiometricVault();
    refreshBioStatus();
    setBioMsg('Hardware fingerprint key cleared from KeyStore.');
  };
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add Entry form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VaultCategory>('Login');
  const [username, setUsername] = useState('');
  const [secret, setSecret] = useState('');
  const [notes, setNotes] = useState('');

  // Password generator
  const [genLength, setGenLength] = useState(18);
  const [genSymbols, setGenSymbols] = useState(true);
  const [generatedPw, setGeneratedPw] = useState(() =>
    generateSecurePassword({
      length: 18,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    }),
  );

  const handleInitializeVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (passphrase.length < 6) {
      setError('Use at least 6 characters for your Master Passphrase.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      const bundle = await encryptVaultEntries([], passphrase);
      onSaveVaultBundle(bundle);
      setActivePassphrase(passphrase);
      setEntries([]);
      setUnlocked(true);
      setPassphrase('');
      setConfirmPassphrase('');
    } catch {
      setError('Encryption failed in this browser context.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultBundle) return;
    if (cooldownSec > 0) {
      setError(`Too many failed attempts. Vault unlock paused for ${cooldownSec}s.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const decrypted = await decryptVaultEntries(vaultBundle, passphrase);
      pegasusSentinel.resetAuthCounterOnSuccess();
      setCooldownSec(0);
      setEntries(decrypted);
      setActivePassphrase(passphrase);
      setUnlocked(true);
      setPassphrase('');
    } catch {
      const attempt = pegasusSentinel.registerFailedAuthAttempt('/aes-256-vault');
      setPassphrase('');
      if (attempt.triggerKaibaLockout) {
        setCooldownSec(VAULT_LOCKOUT_SECONDS);
        setError(
          `3 failed Master Passphrase attempts detected. Brute-force cooldown active for ${VAULT_LOCKOUT_SECONDS}s (${attempt.receipt?.incidentId ?? 'SEALED'}).`,
        );
      } else {
        setError('Incorrect Master Passphrase. Unable to decrypt local vault.');
      }
    } finally {
      setBusy(false);
    }
  };

  const persistEntries = async (next: VaultEntry[]) => {
    setEntries(next);
    const bundle = await encryptVaultEntries(next, activePassphrase);
    onSaveVaultBundle(bundle);
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !secret.trim()) return;
    const item: VaultEntry = {
      id: `vlt-${Date.now()}`,
      title: title.trim(),
      category,
      username: username.trim(),
      secret: secret.trim(),
      url: '',
      notes: notes.trim(),
      updatedAt: Date.now(),
    };
    await persistEntries([item, ...entries]);
    setTitle('');
    setUsername('');
    setSecret('');
    setNotes('');
  };

  const handleDeleteEntry = async (id: string) => {
    await persistEntries(entries.filter((e) => e.id !== id));
  };

  const handleLock = () => {
    setUnlocked(false);
    setEntries([]);
    setActivePassphrase('');
    setPassphrase('');
    setConfirmPassphrase('');
    setRevealedIds(new Set());
    setTitle('');
    setUsername('');
    setSecret('');
    setNotes('');
    setBioMsg(null);
    setError(null);
  };

  const handleCopy = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const refreshPassword = (len = genLength, syms = genSymbols) => {
    setGeneratedPw(
      generateSecurePassword({
        length: len,
        uppercase: true,
        lowercase: true,
        numbers: true,
        symbols: syms,
      }),
    );
  };

  if (!unlocked) {
    return (
      <div className="mx-auto max-w-md py-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 dark:bg-blue-600 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {vaultBundle ? 'Unlock Secure Vault' : 'Initialize Secure Vault'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                AES-256-GCM · PBKDF2 local device encryption
              </p>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {vaultBundle
              ? 'Enter your Master Passphrase to decrypt your stored credentials locally in memory.'
              : 'Create a Master Passphrase to protect PINs, recovery keys, and passwords. Because Meridian is 100% offline, this passphrase cannot be recovered if forgotten.'}
          </p>

          {vaultBundle && bioStatus?.supported && bioStatus?.hasWrappedKey && (
            <button
              type="button"
              disabled={busy || cooldownSec > 0}
              onClick={() => void handleBiometricUnlock()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Fingerprint className="h-4 w-4" />
              {bioStatus.strongBoxBacked
                ? 'Unlock with Titan M2 Fingerprint'
                : 'Unlock with Hardware Fingerprint'}
            </button>
          )}

          <form
            onSubmit={vaultBundle ? handleUnlock : handleInitializeVault}
            className="space-y-3.5"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Master Passphrase
              </label>
              <input
                type="password"
                required
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                placeholder="Enter passphrase"
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            {!vaultBundle && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Confirm Passphrase
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  placeholder="Re-enter passphrase"
                  className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            {cooldownSec > 0 && (
              <div
                role="alert"
                data-testid="vault-lockout-banner"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
              >
                Brute-force protection active: unlock disabled for {cooldownSec}s.
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={busy || (Boolean(vaultBundle) && cooldownSec > 0)}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Unlock className="h-4 w-4" />
              {busy
                ? 'Deriving Key...'
                : vaultBundle
                  ? cooldownSec > 0
                    ? `Locked (${cooldownSec}s)`
                    : 'Decrypt & Unlock'
                  : 'Create Encrypted Vault'}
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-5 py-3.5">
        <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="h-4 w-4" />
          <span>Vault Unlocked · {entries.length} encrypted items</span>
        </div>
        <button
          type="button"
          data-testid="button-lock-vault"
          onClick={handleLock}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 px-3.5 text-xs font-medium text-white hover:opacity-90 cursor-pointer"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock Vault
        </button>
      </div>

      {bioStatus?.supported && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 px-5 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Fingerprint className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                {bioStatus.strongBoxBacked ? 'Titan M2 StrongBox Hardware Key' : 'Hardware TEE Fingerprint Key'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {bioStatus.hasWrappedKey
                  ? 'Fingerprint unlock is armed. Plaintext is never stored on disk.'
                  : 'Wrap your passphrase inside Android KeyStore hardware security.'}
              </p>
              {bioMsg && <p className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{bioMsg}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleEnrollBiometric()}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {bioStatus.hasWrappedKey ? 'Re-Seal Fingerprint Key' : 'Enable Fingerprint Unlock'}
            </button>
            {bioStatus.hasWrappedKey && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClearBiometric}
                className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                Disable Hardware Key
              </button>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Add Entry + Password Generator */}
        <div className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleAddEntry}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5"
          >
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Store Encrypted Record
            </h3>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g., Home Wi-Fi or Safe PIN)"
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as VaultCategory)}
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 text-xs text-slate-900 dark:text-white focus:outline-none"
              >
                {VAULT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username / ID (optional)"
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Password, PIN, or secret key"
                className="h-10 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 font-mono text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSecret(generatedPw)}
                title="Use generated password"
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                Fill
              </button>
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Private notes (optional)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none resize-none"
            />
            <button
              type="submit"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Encrypt & Save
            </button>
          </form>

          {/* Offline Password Generator */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <KeyRound className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Password Generator
              </h3>
              <button
                type="button"
                onClick={() => refreshPassword()}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5">
              <code className="truncate text-xs font-mono text-slate-900 dark:text-white">
                {generatedPw}
              </code>
              <button
                type="button"
                onClick={() => handleCopy('gen', generatedPw)}
                className="shrink-0 text-slate-500 hover:text-blue-600 cursor-pointer"
                aria-label="Copy generated password"
              >
                {copiedId === 'gen' ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <label className="flex items-center gap-2">
                Length: <span className="font-mono font-semibold">{genLength}</span>
                <input
                  type="range"
                  min={10}
                  max={32}
                  value={genLength}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setGenLength(next);
                    refreshPassword(next, genSymbols);
                  }}
                  className="w-24 accent-blue-600"
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genSymbols}
                  onChange={(e) => {
                    setGenSymbols(e.target.checked);
                    refreshPassword(genLength, e.target.checked);
                  }}
                  className="accent-blue-600"
                />
                Symbols
              </label>
            </div>
          </section>
        </div>

        {/* Right: Stored Vault Entries */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800/80 lg:col-span-7">
          {entries.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Your encrypted vault is empty. Add your first secret on the left.
            </div>
          ) : (
            entries.map((entry) => {
              const revealed = revealedIds.has(entry.id);
              return (
                <div key={entry.id} className="p-4 lg:p-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {entry.category}
                        {entry.username ? ` · ${entry.username}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleReveal(entry.id)}
                        aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(entry.id, entry.secret)}
                        aria-label="Copy secret"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {copiedId === entry.id ? (
                          <Check className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        aria-label={`Delete ${entry.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200 break-all">
                    {revealed ? entry.secret : '••••••••••••••••••••'}
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{entry.notes}</p>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
};
