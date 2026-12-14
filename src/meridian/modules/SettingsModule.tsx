import React, {useMemo, useRef, useState} from 'react';
import {
  Car,
  Check,
  Cloud,
  Copy,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Tablet,
  Upload,
  Zap,
} from 'lucide-react';
import type {
  CaptureResolution,
  DeviceMode,
  PDADataSnapshot,
  RefreshRateTarget,
  ThemePreference,
  UserPreferences,
} from '../types/pda';
import {estimateSnapshotBytes, formatBytes, triggerFileDownload} from '../lib/db';
import {formatDateISO} from '../lib/seedData';
import {ACCENT_ORDER, ACCENT_THEMES} from '../lib/accents';
import {playTapSound} from '../lib/haptics';
import {
  type DetectedDeviceProfile,
  detectDisplayRefreshRate,
  REFRESH_RATE_SPECS,
  RESOLUTION_SPECS,
} from '../lib/performanceEngine';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {buildAudiQ5SdBootKit, getCarModeBootUrl} from '../lib/sdCardPack';

interface SettingsModuleProps {
  data: PDADataSnapshot;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onImportSnapshot: (snapshot: PDADataSnapshot) => void;
  onResetToSample: () => void;
  onWipeAllData: () => void;
  syncUser: {uid: string; email: string | null; displayName: string | null} | null;
  syncBusy: boolean;
  syncError: string | null;
  lastSyncedAt: number | null;
  onSignInSync: () => void;
  onSignOutSync: () => void;
  onPushLocalToCloud: () => void;
  detectedProfile?: DetectedDeviceProfile | null;
  onAutoDetectDevice?: () => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  data,
  onUpdatePreferences,
  onImportSnapshot,
  onResetToSample,
  onWipeAllData,
  syncUser,
  syncBusy,
  syncError,
  lastSyncedAt,
  onSignInSync,
  onSignOutSync,
  onPushLocalToCloud,
  detectedProfile,
  onAutoDetectDevice,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [detectedHz, setDetectedHz] = useState<number | null>(null);
  const [testingHz, setTestingHz] = useState(false);
  const [buildingSdKit, setBuildingSdKit] = useState(false);
  const [sdKitStatus, setSdKitStatus] = useState<string | null>(null);
  const [copiedCarUrl, setCopiedCarUrl] = useState(false);

  const carBootUrl = useMemo(() => getCarModeBootUrl(), []);

  const handleDownloadSdKit = async () => {
    setBuildingSdKit(true);
    setSdKitStatus(null);
    try {
      const res = await buildAudiQ5SdBootKit(data);
      setSdKitStatus(
        `Downloaded ${res.filename} (${res.fileCount} files: Pi kiosk boot scripts, Audi MMI .vcf contacts, offline backup & setup guide).`,
      );
    } catch {
      setSdKitStatus('Could not build the SD card kit right now.');
    } finally {
      setBuildingSdKit(false);
    }
  };

  const handleCopyCarUrl = async () => {
    try {
      await navigator.clipboard.writeText(carBootUrl);
      setCopiedCarUrl(true);
      setTimeout(() => setCopiedCarUrl(false), 2000);
    } catch {
      setSdKitStatus(`Auto-boot URL: ${carBootUrl}`);
    }
  };

  const handleMeasureHz = async () => {
    setTestingHz(true);
    try {
      const hz = await detectDisplayRefreshRate();
      setDetectedHz(hz);
    } finally {
      setTestingHz(false);
    }
  };

  const storageSize = useMemo(() => formatBytes(estimateSnapshotBytes(data)), [data]);

  const handleExportBackup = () => {
    const now = Date.now();
    const payload: PDADataSnapshot = {
      ...data,
      exportedAt: now,
      preferences: {...data.preferences, lastBackupAt: now},
    };
    triggerFileDownload(
      `meridian-pda-backup-${formatDateISO(new Date())}.meridian.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    onUpdatePreferences({lastBackupAt: now});
    setStatusMessage('Complete local HotSync backup exported.');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PDADataSnapshot;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.notes)) {
        setStatusMessage('Invalid backup file format.');
        return;
      }
      onImportSnapshot(parsed);
      setStatusMessage('Local HotSync archive restored successfully.');
    } catch {
      setStatusMessage('Could not read the selected backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Live Cross-Device OS Sync (Phone Mode <-> Web Mode) */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Cloud className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Live Phone &amp; Web OS Sync
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Private real-time link between Meridian OS on your phone and computer. Works offline-first and syncs changes automatically whenever connected—zero AI, zero web search.
            </p>
          </div>

          {syncUser && (
            <div className="text-right text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
              <div>Linked Live</div>
              {lastSyncedAt && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {new Date(lastSyncedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {syncUser ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {syncUser.displayName || 'Linked Workspace'}
                </div>
                <div className="text-slate-600 dark:text-slate-300 font-mono">
                  {syncUser.email}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={onPushLocalToCloud}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                  {syncBusy ? 'Syncing...' : 'Sync Local Data Now'}
                </button>
                <button
                  type="button"
                  onClick={onSignOutSync}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Unlink
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={syncBusy}
              onClick={onSignInSync}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {syncBusy ? 'Connecting...' : 'Sign In with Google to Link Devices'}
            </button>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Sign in with the same account on your phone and computer to stay synced live.
            </span>
          </div>
        )}

        {syncError && (
          <p className="text-xs font-medium text-amber-600 dark:text-amber-400">{syncError}</p>
        )}
      </section>

      {/* Local HotSync Backup & Restore */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              Local HotSync Backup & Restore
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Export your entire offline PDA database (including sketches, voice memos, and encrypted vault) into a portable archive file.
            </p>
          </div>
          <div className="text-right text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums shrink-0">
            <div>DB Size: {storageSize}</div>
            <div>
              {data.preferences.lastBackupAt
                ? `Last sync ${new Date(data.preferences.lastBackupAt).toLocaleDateString()}`
                : 'No backup yet'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export .meridian.json
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.meridian.json,application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Restore Archive
          </button>
        </div>

        {statusMessage && (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
            {statusMessage}
          </p>
        )}

        {/* Record Counts Summary */}
        <div className="grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 sm:grid-cols-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Files &amp; Folders</span>
            <div className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {data.files.length} / {data.folders.length}
            </div>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Events &amp; Tasks</span>
            <div className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {data.events.length + data.tasks.length}
            </div>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Notes &amp; Sketches</span>
            <div className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {data.notes.length + data.sketches.length}
            </div>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Contacts &amp; Voice</span>
            <div className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {data.contacts.length + data.voiceMemos.length}
            </div>
          </div>
        </div>
      </section>

      {/* Install Offline Standalone PWA */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Install Standalone Offline App
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Meridian caches its entire interface locally via a Service Worker so it opens instantly on phones, tablets, and desktops even with Wi-Fi and cellular turned off.
        </p>
        <div className="pt-1">
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* 2013 Audi Q5 & SD Card Auto-Boot Kiosk Package */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Car className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              2013 Audi Q5 &amp; SD Card Auto-Boot Kit
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Export a ready-to-copy SD card package with Raspberry Pi / Linux fullscreen auto-boot scripts (<span className="font-mono">?mode=car</span>), PC/Chromebook launchers, Audi MMI 3G+ <span className="font-mono">.vcf</span> contacts, and your complete offline PDA database.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={buildingSdKit}
            onClick={() => void handleDownloadSdKit()}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            {buildingSdKit ? 'Building SD Kit...' : 'Download SD Card Boot Kit (.zip)'}
          </button>

          <button
            type="button"
            onClick={() => {
              playTapSound(data.preferences.soundEnabled ?? true);
              onUpdatePreferences({deviceMode: 'car', autoTunePerformance: false});
            }}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
          >
            <Car className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Launch Car Display Now
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 shrink-0">Car Auto-Boot URL:</span>
          <code className="flex-1 truncate font-mono text-slate-800 dark:text-slate-200">
            {carBootUrl}
          </code>
          <button
            type="button"
            onClick={() => void handleCopyCarUrl()}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            {copiedCarUrl ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCarUrl ? 'Copied' : 'Copy'}
          </button>
        </div>

        {sdKitStatus && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{sdKitStatus}</p>
        )}
      </section>

      {/* Display, Camera Resolution & High-FPS Refresh Rate */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              Auto Device Tuning, Resolution &amp; Frame Rate
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically detects each device&apos;s screen, hardware, and native Hz to pick the best layout, resolution (480p–1080p), and FPS—or override manually below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onAutoDetectDevice && (
              <button
                type="button"
                onClick={() => {
                  playTapSound(data.preferences.soundEnabled ?? true);
                  onAutoDetectDevice();
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cyan-600 px-3 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" />
                Auto-Tune Now
              </button>
            )}
            <button
              type="button"
              disabled={testingHz}
              onClick={() => void handleMeasureHz()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testingHz ? 'animate-spin' : ''}`} />
              {detectedHz
                ? `Display: ${detectedHz} Hz`
                : detectedProfile
                  ? `${detectedProfile.measuredHz} Hz`
                  : testingHz
                    ? 'Measuring...'
                    : 'Check Hz'}
            </button>
          </div>
        </div>

        {/* Detected Device Summary + Auto-Tune Switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-4 py-3 text-xs">
          <div className="space-y-0.5">
            <div className="font-semibold text-slate-900 dark:text-white">
              {detectedProfile
                ? `Detected: ${detectedProfile.deviceLabel} (${detectedProfile.screenWidth}×${detectedProfile.screenHeight} · ${detectedProfile.measuredHz} Hz)`
                : 'Auto-adjust to best hardware conditions on launch'}
            </div>
            <div className="text-slate-500 dark:text-slate-400">
              {detectedProfile
                ? `Recommended: ${detectedProfile.recommendedMode.toUpperCase()} Mode · ${detectedProfile.recommendedResolution} · ${detectedProfile.recommendedHz === 120 ? 'Max (120+ Hz)' : `${detectedProfile.recommendedHz} Hz`}`
                : 'Adapts automatically across phones, tablets, Chromebooks, and desktops.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !(data.preferences.autoTunePerformance ?? true);
              onUpdatePreferences({autoTunePerformance: next});
              if (next && onAutoDetectDevice) onAutoDetectDevice();
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              (data.preferences.autoTunePerformance ?? true)
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {(data.preferences.autoTunePerformance ?? true) ? 'Auto-Adjust: On' : 'Auto-Adjust: Manual'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Scanner &amp; Canvas Resolution
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['480p', '720p', '1080p'] as CaptureResolution[]).map((res) => {
                const active = (data.preferences.captureResolution ?? '1080p') === res;
                const spec = RESOLUTION_SPECS[res];
                return (
                  <button
                    key={res}
                    type="button"
                    onClick={() => {
                      playTapSound(data.preferences.soundEnabled ?? true);
                      onUpdatePreferences({captureResolution: res});
                    }}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-cyan-600 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-900 dark:text-cyan-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-mono text-sm font-bold">{res}</div>
                    <div className="text-[11px] opacity-75">
                      {spec.width}×{spec.height}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Target Refresh Rate &amp; Camera FPS
            </label>
            <div className="grid grid-cols-3 gap-2">
              {REFRESH_RATE_SPECS.map((spec) => {
                const active = (data.preferences.refreshRateTarget ?? 90) === spec.hz;
                return (
                  <button
                    key={spec.hz}
                    type="button"
                    onClick={() => {
                      playTapSound(data.preferences.soundEnabled ?? true);
                      onUpdatePreferences({refreshRateTarget: spec.hz as RefreshRateTarget});
                    }}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="font-mono text-sm font-bold">{spec.label}</div>
                    <div className="text-[11px] opacity-75">{spec.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Device Preferences
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Workspace Label / Owner Name
            </label>
            <input
              type="text"
              value={data.preferences.ownerName}
              onChange={(e) => onUpdatePreferences({ownerName: e.target.value})}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Appearance
            </label>
            <div className="inline-flex w-full items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
              {(['light', 'dark', 'system'] as ThemePreference[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePreferences({theme: mode})}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize cursor-pointer ${
                    data.preferences.theme === mode
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Currency Symbol
            </label>
            <select
              value={data.preferences.currencySymbol}
              onChange={(e) => onUpdatePreferences({currencySymbol: e.target.value})}
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none"
            >
              <option value="$">$ (USD / CAD / AUD)</option>
              <option value="€">€ (EUR)</option>
              <option value="£">£ (GBP)</option>
              <option value="¥">¥ (JPY)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Monthly Spending Budget
            </label>
            <input
              type="number"
              min={0}
              value={data.preferences.monthlyBudget}
              onChange={(e) =>
                onUpdatePreferences({monthlyBudget: Math.max(0, Number(e.target.value) || 0)})
              }
              className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 font-mono text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Phone Mode vs Tablet Mode vs Web Mode Selector */}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              OS Display Mode (Phone · Tablet · Web Computer · Car Display)
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  {
                    id: 'phone' as DeviceMode,
                    label: 'Phone Mode',
                    desc: 'Handheld Windows Phone OS',
                    icon: Smartphone,
                  },
                  {
                    id: 'tablet' as DeviceMode,
                    label: 'Tablet Mode',
                    desc: 'Touch Live Tiles + quick rail',
                    icon: Tablet,
                  },
                  {
                    id: 'web' as DeviceMode,
                    label: 'Web Mode',
                    desc: 'Full desktop computer website',
                    icon: Monitor,
                  },
                  {
                    id: 'car' as DeviceMode,
                    label: 'Car Display',
                    desc: '2013 Audi Q5 dash cockpit',
                    icon: Car,
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = (data.preferences.deviceMode ?? 'web') === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      playTapSound(data.preferences.soundEnabled ?? true);
                      onUpdatePreferences({deviceMode: m.id, autoTunePerformance: false});
                    }}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 bg-blue-600/8 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {m.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
              Metro OS Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_ORDER.map((colorId) => {
                const cfg = ACCENT_THEMES[colorId];
                const active = (data.preferences.accentColor ?? 'cobalt') === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    onClick={() => {
                      playTapSound(data.preferences.soundEnabled ?? true);
                      onUpdatePreferences({accentColor: colorId});
                    }}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0"
                      style={{backgroundColor: cfg.swatchHex}}
                    />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Start Screen Wallpaper
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Architectural backdrop behind Live Tiles
                </div>
              </div>
              <input
                type="checkbox"
                checked={data.preferences.wallpaperEnabled ?? true}
                onChange={(e) => {
                  playTapSound(data.preferences.soundEnabled ?? true);
                  onUpdatePreferences({wallpaperEnabled: e.target.checked});
                }}
                className="h-4 w-4 accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Tactile OS Sounds
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Offline micro-clicks &amp; completion chimes
                </div>
              </div>
              <input
                type="checkbox"
                checked={data.preferences.soundEnabled ?? true}
                onChange={(e) => {
                  onUpdatePreferences({soundEnabled: e.target.checked});
                  if (e.target.checked) playTapSound(true);
                }}
                className="h-4 w-4 accent-blue-600 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 cursor-pointer">
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Steward Voice Replies
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Speak confirmations &amp; readings aloud offline
                </div>
              </div>
              <input
                type="checkbox"
                checked={data.preferences.voiceRepliesEnabled ?? true}
                onChange={(e) => {
                  playTapSound(data.preferences.soundEnabled ?? true);
                  onUpdatePreferences({voiceRepliesEnabled: e.target.checked});
                }}
                className="h-4 w-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </section>

      {/* Data Management */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          Local Storage Reset
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onResetToSample();
              setStatusMessage('Restored default starter data.');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Load Starter Sample Data
          </button>

          {!confirmWipe ? (
            <button
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 px-4 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
            >
              Start Completely Blank
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                Erase all local records?
              </span>
              <button
                type="button"
                onClick={() => {
                  onWipeAllData();
                  setConfirmWipe(false);
                  setStatusMessage('All local records cleared.');
                }}
                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
              >
                Confirm Erase
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
