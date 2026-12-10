import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Brain,
  Cloud,
  Download,
  MessageSquare,
  Monitor,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { CarrySyncCard } from './CarrySyncCard';
import { ExportBridgeButton } from './ExportBridgeButton';
import type { SharePayload } from './ShareSheetModal';
import { buildNotesExportPayload, buildStudyPlanExportPayload } from '../lib/export-bridge';
import { loadDemoSafeMode, saveDemoSafeMode } from '../lib/demo-safe';
import { loadExamGoals, loadFlashcards } from '../lib/academic-db';
import { loadPdaStore, toLocalDateIso } from '../lib/pda-db';
import { LiveSyncCard } from './LiveSyncCard';
import { SpatialRoomShell } from './SpatialRoomShell';
import {
  buildFullSnapshot,
  downloadLatestFromGoogleDrive,
  downloadLatestFromOneDrive,
  exportSnapshotLocally,
  exportSnapshotWithNativePicker,
  getLastExternalBackupLabel,
  listRecoveryPoints,
  loadCloudSyncConfig,
  restoreFullSnapshot,
  restoreRecoveryPoint,
  saveCloudSyncConfig,
  uploadSnapshotToGoogleDrive,
  uploadSnapshotToOneDrive,
  type CloudSyncConfig,
  type RecoveryPointEntry,
} from '../lib/cloud-sync';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import type { Book } from '../lib/library-db';
import {
  ensureOfflinePacksUnpacked,
  getOfflineVaultStatus,
  isIosSafariPwa,
  requestPersistentStorageShield,
  type OfflineVaultStatus,
} from '../lib/offline-packs';
import { verifyGeminiConnection } from '../lib/study-helper';
import {
  applyPendingAppUpdate,
  checkForAppUpdate,
  checkLiveWorkerVersion,
  DEFAULT_OTA_ORIGIN,
  getNativeOtaStatus,
  loadOtaOrigin,
  resetOtaOrigin,
  saveOtaOrigin,
  syncAndroidOtaUpdate,
  type NativeOtaStatus,
} from '../lib/update-checker';
import {
  APP_RELEASE_LABEL,
  APP_VERSION,
  isRunningInAndroidApp,
  loadDisplayPrefs,
  loadGeminiApiKey,
  loadStudyPrefs,
  saveDisplayPrefs,
  saveGeminiApiKey,
  saveStudyPrefs,
  type DisplayPrefs,
  type StudyHelperPrefs,
} from '../lib/pda-db';
import { useTheme, type ThemeMode } from '../lib/theme';
import { loadWednesdayPrefs, saveWednesdayPrefs, type WednesdayPrefs } from '../lib/wednesday-memory';

interface SettingsModalProps {
  books: Book[];
  onClose: () => void;
  onOpenMemoryBank: () => void;
  onOpenUsageInsights: () => void;
  onOpenSystemCheck?: () => void;
  onOpenFeedback?: () => void;
  onOpenFieldManual?: () => void;
  onShare?: (payload: SharePayload) => void;
  onEnablePrayers: () => void;
  onSnapshotRestored: (msg: string) => void;
  onDisplayPrefsChange?: (prefs: DisplayPrefs) => void;
}

export default function SettingsModal({
  books,
  onClose,
  onOpenMemoryBank,
  onOpenUsageInsights,
  onOpenSystemCheck,
  onOpenFeedback,
  onOpenFieldManual,
  onShare,
  onEnablePrayers,
  onSnapshotRestored,
  onDisplayPrefsChange,
}: SettingsModalProps) {
  const { isDark, themeMode, setThemeMode } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [studyPrefs, setStudyPrefs] = useState<StudyHelperPrefs>(loadStudyPrefs);
  const [wPrefs, setWPrefs] = useState<WednesdayPrefs>(loadWednesdayPrefs);
  const [dispPrefs, setDispPrefs] = useState<DisplayPrefs>(loadDisplayPrefs);
  const [apiKey, setApiKey] = useState<string>(loadGeminiApiKey);
  const [cloudCfg, setCloudCfg] = useState<CloudSyncConfig>(loadCloudSyncConfig);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestMsg, setGeminiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [vaultStatus, setVaultStatus] = useState<OfflineVaultStatus | null>(null);
  const [recoveryPoints, setRecoveryPoints] = useState<RecoveryPointEntry[]>([]);
  const [reloadingPacks, setReloadingPacks] = useState(false);
  const [otaOrigin, setOtaOrigin] = useState<string>(loadOtaOrigin);
  const [otaStatus, setOtaStatus] = useState<NativeOtaStatus | null>(() => getNativeOtaStatus());
  const [otaSyncing, setOtaSyncing] = useState(false);
  const [demoSafe, setDemoSafe] = useState<boolean>(loadDemoSafeMode);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void getOfflineVaultStatus().then(v => {
      if (!cancelled) setVaultStatus(v);
    });
    void listRecoveryPoints().then(list => {
      if (!cancelled) setRecoveryPoints(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function updateStudy(next: StudyHelperPrefs) {
    setStudyPrefs(next);
    saveStudyPrefs(next);
  }

  function updateW(next: WednesdayPrefs) {
    setWPrefs(next);
    saveWednesdayPrefs(next);
  }

  function updateDisp(next: DisplayPrefs) {
    setDispPrefs(next);
    saveDisplayPrefs(next);
    onDisplayPrefsChange?.(next);
  }

  function updateCloud(next: CloudSyncConfig) {
    setCloudCfg(next);
    saveCloudSyncConfig(next);
  }

  async function handleExportLocal() {
    setBusy(true);
    setStatusMsg('');
    try {
      const snap = await buildFullSnapshot(books);
      exportSnapshotLocally(snap);
      setStatusMsg('Full snapshot (PDA, Flashcards, Exams, Learning Hub, Bible Progress, Liturgy & Memory Bank) saved.');
    } catch (e) {
      setStatusMsg((e as Error).message || 'Export failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportNativePicker() {
    setBusy(true);
    setStatusMsg('');
    try {
      const snap = await buildFullSnapshot(books);
      const msg = await exportSnapshotWithNativePicker(snap);
      setStatusMsg(msg);
    } catch (e) {
      setStatusMsg((e as Error).message || 'Native Drive / iCloud save failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleImportFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const msg = await restoreFullSnapshot(await file.text(), books);
      onSnapshotRestored(msg);
      setStatusMsg(msg);
    } catch (e) {
      setStatusMsg((e as Error).message || 'Import failed.');
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = '';
    }
  }

  async function handleCloudUpload(provider: 'google' | 'onedrive') {
    setBusy(true);
    setStatusMsg('');
    try {
      const snap = await buildFullSnapshot(books);
      const msg =
        provider === 'google'
          ? await uploadSnapshotToGoogleDrive(cloudCfg.googleAccessToken, snap)
          : await uploadSnapshotToOneDrive(cloudCfg.onedriveAccessToken, snap);
      updateCloud({ ...cloudCfg, lastCloudSyncAt: Date.now(), lastProvider: provider });
      setStatusMsg(msg);
    } catch (e) {
      setStatusMsg((e as Error).message || 'Cloud upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCloudRestore(provider: 'google' | 'onedrive') {
    setBusy(true);
    setStatusMsg('');
    try {
      const raw =
        provider === 'google'
          ? await downloadLatestFromGoogleDrive(cloudCfg.googleAccessToken)
          : await downloadLatestFromOneDrive(cloudCfg.onedriveAccessToken);
      const msg = await restoreFullSnapshot(raw, books);
      onSnapshotRestored(msg);
      setStatusMsg(msg);
    } catch (e) {
      setStatusMsg((e as Error).message || 'Cloud restore failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckAppUpdate() {
    setStatusMsg('');
    if (isRunningInAndroidApp() && window.AndroidBridge?.checkAndApplyOtaUpdate) {
      setOtaSyncing(true);
      try {
        const cleanUrl = saveOtaOrigin(otaOrigin);
        setOtaOrigin(cleanUrl);
        const res = await syncAndroidOtaUpdate(cleanUrl);
        setOtaStatus(getNativeOtaStatus());
        if (!res.ok) {
          setStatusMsg(res.error || 'Could not reach live update server.');
          return;
        }
        if (res.updated) {
          const kb = Math.max(1, Math.round((res.downloadedBytes || 0) / 1024));
          setStatusMsg(`Synced latest build v${res.remoteVersion || APP_VERSION} (${res.downloadedFiles || 0} files · ${kb} KB). Refreshing cleanly…`);
          window.setTimeout(() => {
            void applyPendingAppUpdate();
          }, 900);
          return;
        }
        setStatusMsg(`Up to date on v${res.activeVersion || APP_VERSION} (${res.source === 'live_www' ? 'Live OTA Bundle' : 'APK Built-In'} · ${res.activeBuiltAt ? new Date(res.activeBuiltAt).toLocaleString() : 'verified'}).`);
      } finally {
        setOtaSyncing(false);
      }
      return;
    }
    const live = await checkLiveWorkerVersion();
    const upd = await checkForAppUpdate();
    if (upd.updateReady) {
      setStatusMsg(
        `Installed: v${live.installedVersion} · Latest Live: v${upd.remoteVersion}. Applying update safely…`
      );
      await applyPendingAppUpdate();
      return;
    }
    setStatusMsg(
      `Installed: v${live.installedVersion}${
        live.liveVersion ? ` · Latest Live: v${live.liveVersion}` : ''
      } — you are running the latest version.`
    );
  }

  async function handleReloadOfflinePacks() {
    setReloadingPacks(true);
    try {
      await requestPersistentStorageShield();
      const res = await ensureOfflinePacksUnpacked(true);
      setVaultStatus(res);
      setStatusMsg(
        res.ready
          ? `Offline Vault verified (${res.totalPackMb} MB · ${res.bibleVerses.toLocaleString()} Bible verses · ${res.lexiconEntries.toLocaleString()} lexicon entries).`
          : res.error || 'Could not verify offline packs.'
      );
    } finally {
      setReloadingPacks(false);
    }
  }

  async function handleRestoreRecoveryPoint(dateIso: string) {
    setBusy(true);
    try {
      const msg = await restoreRecoveryPoint(dateIso, books);
      onSnapshotRestored(msg);
      setStatusMsg(`Restored local recovery point (${dateIso}): ${msg}`);
    } catch (e) {
      setStatusMsg((e as Error).message || 'Could not restore recovery point.');
    } finally {
      setBusy(false);
    }
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  return (
    <SpatialRoomShell
      breadcrumbs={[t('home'), t('settingsSyncTitle')]}
      title={t('settingsTitle')}
      subtitle={t('settingsSubtitle')}
      onBack={onClose}
      contentClassName="mx-auto flex w-full max-w-3xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >

        {statusMsg && (
          <div className="mb-3 flex items-start justify-between gap-2 rounded-xl border border-[#45695a]/30 bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#285040] dark:border-[#8fd0b0]/35 dark:bg-[#45695a]/30 dark:text-[#ccf0dc]">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg('')}><X size={13} /></button>
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto pr-0.5 text-xs">
          {/* Theme & Language */}
          <div className="grid gap-3 rounded-2xl border border-current/15 p-3.5 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 font-bold">{t('themeModeLabel')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  ['auto', t('themeAuto'), Monitor],
                  ['light', t('themeLight'), Sun],
                  ['dark', t('themeDark'), Moon],
                ] as Array<[ThemeMode, string, typeof Sun]>).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setThemeMode(mode)}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border py-1.5 text-xs font-semibold ${
                      themeMode === mode ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm' : 'border-current/25 text-current opacity-90 hover:opacity-100'
                    }`}
                  >
                    <Icon size={12} /> {label}
                  </button>
                ))}
              </div>
              <p className={`mt-1 text-[10px] ${subText}`}>{t('themeAutoNote')}</p>
            </div>

            <div>
              <p className="mb-1.5 font-bold">{t('universalLanguage')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['en', 'es', 'fr'] as AppLang[]).map(code => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`rounded-xl border py-1.5 text-xs font-semibold ${
                      lang === code ? 'border-[#45695a] bg-[#45695a] text-white shadow-sm' : 'border-current/25 text-current opacity-90 hover:opacity-100'
                    }`}
                  >
                    {APP_LANG_LABELS[code].code} · {APP_LANG_LABELS[code].name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Wednesday & AI */}
          <div className="space-y-3 rounded-2xl border border-current/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-bold"><Sparkles size={14} className="text-[#45695a]" /> {t('wednesdayAiTitle')}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMemoryBank();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
              >
                <Brain size={12} /> {t('openMemoryBank')}
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => updateW({ ...wPrefs, voiceOutputEnabled: !wPrefs.voiceOutputEnabled })}
                className={`rounded-xl border px-3 py-2 text-left font-semibold ${
                  wPrefs.voiceOutputEnabled ? 'border-[#45695a] bg-[#45695a]/15 text-[#274e3e] dark:border-[#85cba8]/55 dark:bg-[#45695a]/30 dark:text-[#ccf0dc]' : 'border-current/25 opacity-90'
                }`}
              >
                {t('voiceOutputLabel')}: {wPrefs.voiceOutputEnabled ? t('onLabel') : t('mutedLabel')}
              </button>
              <button
                type="button"
                onClick={() => updateStudy({ ...studyPrefs, localOnly: !studyPrefs.localOnly })}
                className={`rounded-xl border px-3 py-2 text-left font-semibold ${
                  studyPrefs.localOnly ? 'border-[#45695a] bg-[#45695a]/15 text-[#274e3e] dark:border-[#85cba8]/55 dark:bg-[#45695a]/30 dark:text-[#ccf0dc]' : 'border-current/25 opacity-90'
                }`}
              >
                <Shield size={12} className="mr-1 inline" />
                {t('localOnlyMode')}: {studyPrefs.localOnly ? t('activeLabel') : t('offLabel')}
              </button>
            </div>

            {!studyPrefs.localOnly && (
              <div>
                <label className="mb-1 block font-semibold opacity-80">
                  {t('geminiKeyLabel')}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={e => {
                      setApiKey(e.target.value);
                      saveGeminiApiKey(e.target.value);
                      setGeminiTestMsg(null);
                    }}
                    placeholder={t('pasteGeminiPlaceholder')}
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={testingGemini || !apiKey.trim()}
                    onClick={() => {
                      setTestingGemini(true);
                      setGeminiTestMsg(null);
                      void verifyGeminiConnection(apiKey)
                        .then(r => setGeminiTestMsg({ ok: r.ok, text: r.message }))
                        .finally(() => setTestingGemini(false));
                    }}
                    className="shrink-0 rounded-xl border border-[#45695a] px-3 py-2 text-xs font-semibold text-[#274e3e] hover:bg-[#45695a]/15 disabled:opacity-50 dark:border-[#85cba8]/65 dark:text-[#c7ecd8] dark:hover:bg-[#45695a]/30"
                  >
                    {testingGemini ? t('testingEllipsis') : t('testConnection')}
                  </button>
                </div>
                {geminiTestMsg && (
                  <p className={`mt-1.5 text-[11px] font-semibold ${geminiTestMsg.ok ? 'text-[#2b5845] dark:text-[#9ee0bd]' : 'text-[#b24b3a] dark:text-[#f2a699]'}`}>
                    {geminiTestMsg.text}
                  </p>
                )}
              </div>
            )}
          </div>

          <LiveSyncCard onSyncApplied={msg => { setStatusMsg(msg); onSnapshotRestored(msg); }} />

          <details className="rounded-2xl border border-current/15 p-3">
            <summary className="cursor-pointer select-none text-xs font-bold opacity-85">
              Offline Manual Transfer (Sync Code / Peer-to-Peer)
            </summary>
            <div className="mt-2.5">
              <CarrySyncCard books={books} onRestored={msg => { setStatusMsg(msg); onSnapshotRestored(msg); }} />
            </div>
          </details>

          {/* Prayer, Display & Usage Shortcuts */}
          <div className="grid gap-3 rounded-2xl border border-current/15 p-3.5 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="font-bold">{t('landscapeDisplayTitle')}</p>
              <button
                type="button"
                onClick={() => updateDisp({ ...dispPrefs, wideLayout: !dispPrefs.wideLayout })}
                className="flex w-full items-center justify-between rounded-xl border border-current/15 px-3 py-2 font-semibold"
              >
                <span>{t('wideLandscapeLabel')}</span>
                <span className="text-[#2b5845] dark:text-[#9ee0bd]">{dispPrefs.wideLayout ? 'On' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateDisp({ ...dispPrefs, compactLandscape: !dispPrefs.compactLandscape })}
                className="flex w-full items-center justify-between rounded-xl border border-current/15 px-3 py-2 font-semibold"
              >
                <span>{t('compactLandscapeLabel')}</span>
                <span className="text-[#45695a]">{dispPrefs.compactLandscape ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="font-bold">{t('quickToolsLabel')}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUsageInsights();
                }}
                className="flex w-full items-center justify-between rounded-xl border border-current/15 px-3 py-2 font-semibold hover:bg-black/5"
              >
                <span className="flex items-center gap-1.5"><BarChart3 size={14} className="text-[#45695a]" /> Usage Insights</span>
                <span className={subText}>View</span>
              </button>
              {onOpenSystemCheck && (
                <button
                  type="button"
                  data-testid="button-settings-system-check"
                  onClick={() => {
                    onClose();
                    onOpenSystemCheck();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#45695a]/35 bg-[#45695a]/10 px-3 py-2 font-semibold text-[#36594d] hover:bg-[#45695a]/15 dark:text-[#b7d6c6]"
                >
                  <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-[#45695a]" /> System Check &amp; Diagnostic</span>
                  <span className="text-[#45695a]">Run</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onEnablePrayers();
                  setStatusMsg('Enabled 5-min-prior Christ-centered prayer reminders.');
                }}
                className="flex w-full items-center justify-between rounded-xl border border-current/15 px-3 py-2 font-semibold hover:bg-black/5"
              >
                <span>{t('enable5PrayerReminders')}</span>
                <span className="text-[#45695a]">Sync</span>
              </button>
              {onOpenFieldManual && (
                <button
                  type="button"
                  data-testid="button-settings-field-manual"
                  onClick={() => {
                    onClose();
                    onOpenFieldManual();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-current/15 px-3 py-2 font-semibold hover:bg-black/5"
                >
                  <span className="flex items-center gap-1.5"><BookOpen size={14} className="text-[#45695a]" /> Owner&apos;s Field Manual (EN/ES/FR)</span>
                  <span className="text-[#45695a]">Read</span>
                </button>
              )}
              {onOpenFeedback && (
                <button
                  type="button"
                  data-testid="button-settings-feedback"
                  onClick={() => {
                    onClose();
                    onOpenFeedback();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-[#45695a]/35 bg-[#45695a]/10 px-3 py-2 font-semibold text-[#36594d] hover:bg-[#45695a]/15 dark:text-[#b7d6c6]"
                >
                  <span className="flex items-center gap-1.5"><MessageSquare size={14} className="text-[#45695a]" /> Tester Feedback (olira@cbu.edu)</span>
                  <span className="text-[#45695a]">Send</span>
                </button>
              )}
            </div>
          </div>

          {/* Projector Demo-Safe Switch + 2-Tap Gemini / Drive Export */}
          <div className="space-y-2.5 rounded-2xl border border-current/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold">Projector Demo-Safe Mode (Jan 19 CBU Showcase)</p>
                <p className={`text-[11px] ${subText}`}>
                  Hides private personal notes &amp; tasks behind clean college sample entries without touching your real data.
                </p>
              </div>
              <button
                type="button"
                data-testid="toggle-demo-safe"
                onClick={() => {
                  const next = !demoSafe;
                  setDemoSafe(next);
                  saveDemoSafeMode(next);
                  setStatusMsg(next ? 'Projector Demo-Safe Mode ON (CBU samples shown; real data safely hidden).' : 'Projector Demo-Safe Mode OFF (real personal desk restored).');
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  demoSafe ? 'bg-amber-600 text-white shadow-sm' : 'border border-current/25 hover:bg-black/5'
                }`}
              >
                {demoSafe ? 'Demo Mode ON' : 'Demo Mode OFF'}
              </button>
            </div>

            {onShare && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                <span className="text-[11px] font-semibold opacity-80">
                  2-Tap Export for Gemini / Google Drive (.md, .txt, .csv):
                </span>
                <div className="flex flex-wrap gap-2">
                  <ExportBridgeButton
                    compact
                    label="Export Notes for Gemini / Drive"
                    onSelectFormat={format => {
                      const storeData = loadPdaStore();
                      onClose();
                      onShare(buildNotesExportPayload(storeData.notes, format, toLocalDateIso()));
                    }}
                  />
                  <ExportBridgeButton
                    compact
                    label="Export Study Plan for Gemini / Drive"
                    onSelectFormat={format => {
                      onClose();
                      onShare(
                        buildStudyPlanExportPayload({
                          cards: loadFlashcards(),
                          examGoals: loadExamGoals(),
                          format,
                          dateIso: toLocalDateIso(),
                        })
                      );
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* School Google Drive / OneDrive + Snapshots */}
          <div className="space-y-3 rounded-2xl border border-current/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-1.5 font-bold"><Cloud size={14} className="text-[#45695a]" /> Backup, Google Drive, OneDrive &amp; iCloud Drive</p>
                <p className={`text-[11px] ${subText}`}>
                  Complete snapshot: PDA, SM-2 Flashcards, Exam Goals, Learning Hub Book Assignments, Bible Progress, Liturgy &amp; Memory Bank. Token-free native saving works directly into Google Drive, OneDrive, and iCloud Drive folders.
                </p>
                <p className="mt-1 text-[11px] font-semibold text-[#45695a]">{getLastExternalBackupLabel()}</p>
              </div>
            </div>

            {recoveryPoints.length > 0 && (
              <div className="rounded-xl border border-current/12 p-2.5">
                <p className="font-semibold">Rolling 3-Day Auto Recovery Points (On-Device)</p>
                <p className={`text-[10px] ${subText}`}>Quiet daily snapshots stay in IndexedDB if you ever need to rewind accidentally deleted notes.</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {recoveryPoints.map(pt => (
                    <button
                      key={pt.dateIso}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestoreRecoveryPoint(pt.dateIso)}
                      className="rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                    >
                      Restore {pt.dateIso}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/12 p-2.5">
              <div>
                <p className="font-semibold">Offline Knowledge Vault Packs</p>
                <p className={`text-[10px] ${subText}`}>
                  {vaultStatus?.ready
                    ? `${vaultStatus.totalPackMb} MB cached (${vaultStatus.bibleVerses.toLocaleString()} verses · ${vaultStatus.lexiconEntries.toLocaleString()} lexicon · ${vaultStatus.primerSubjects} primers) · ${vaultStatus.persisted ? 'Persistent Vault Locked' : 'Local IndexedDB'}`
                    : 'Offline vault unpack pending'}
                </p>
                {isIosSafariPwa() && vaultStatus?.persisted === false && (
                  <p className={`mt-1 text-[10px] leading-snug text-[#45695a]`}>
                    iPhone/iPad Tip: Saving a periodic <code>.json</code> snapshot to iCloud Drive via <strong>Save to Drive / iCloud</strong> protects your notes from iOS 7-day inactive browser cache cleanup.
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={reloadingPacks}
                onClick={() => void handleReloadOfflinePacks()}
                className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
              >
                <RefreshCw size={11} className={reloadingPacks ? 'animate-spin' : ''} /> Verify / Reload Offline Packs
              </button>
            </div>

            <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={e => void handleImportFile(e.target.files)} />
            <div className="grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportLocal()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#45695a] px-3 py-2 font-semibold text-white disabled:opacity-50"
              >
                <Download size={14} /> Export Snapshot
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportNativePicker()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#45695a] px-3 py-2 font-semibold text-[#45695a] hover:bg-[#45695a]/10 disabled:opacity-50"
              >
                <Cloud size={14} /> Save to Drive / iCloud
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => importRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-current/20 px-3 py-2 font-semibold"
              >
                <Upload size={14} /> Import Snapshot
              </button>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-xl border border-current/12 p-2.5">
                <p className="font-semibold">Google Drive API Hook</p>
                <input
                  type="password"
                  value={cloudCfg.googleAccessToken}
                  onChange={e => updateCloud({ ...cloudCfg, googleAccessToken: e.target.value })}
                  placeholder="Optional Google OAuth Access Token…"
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${inputCls}`}
                />
                <div className="flex gap-1.5">
                  <button type="button" disabled={busy} onClick={() => void handleCloudUpload('google')} className="flex-1 rounded-lg bg-[#45695a] py-1 text-[11px] font-semibold text-white">
                    Upload
                  </button>
                  <button type="button" disabled={busy} onClick={() => void handleCloudRestore('google')} className="flex-1 rounded-lg border border-current/20 py-1 text-[11px] font-semibold">
                    Restore
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 rounded-xl border border-current/12 p-2.5">
                <p className="font-semibold">Microsoft OneDrive Graph Hook</p>
                <input
                  type="password"
                  value={cloudCfg.onedriveAccessToken}
                  onChange={e => updateCloud({ ...cloudCfg, onedriveAccessToken: e.target.value })}
                  placeholder="Optional Graph Access Token…"
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-[11px] outline-none ${inputCls}`}
                />
                <div className="flex gap-1.5">
                  <button type="button" disabled={busy} onClick={() => void handleCloudUpload('onedrive')} className="flex-1 rounded-lg bg-[#45695a] py-1 text-[11px] font-semibold text-white">
                    Upload
                  </button>
                  <button type="button" disabled={busy} onClick={() => void handleCloudRestore('onedrive')} className="flex-1 rounded-lg border border-current/20 py-1 text-[11px] font-semibold">
                    Restore
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* iPhone Install & E-Reader Export Tip */}
          <div className="rounded-2xl border border-current/15 p-3.5">
            <p className="font-bold">Install on iPhone &amp; E-Reader Export</p>
            <p className={`mt-1 text-[11px] leading-relaxed ${subText}`}>
              <strong>iPhone / iPad PWA:</strong> Open Pocket PDA in Safari &rarr; tap <strong>Share</strong> &rarr; <strong>Add to Home Screen</strong> for offline standalone launch, safe-area layout, and Files/iCloud Drive snapshot saving.
              <br />
              <strong>E-Reader / Desktop Export:</strong> Export study briefs, flashcards, or full snapshots as <code>.pdf</code>, <code>.docx</code>, <code>.pptx</code>, <code>.txt</code>, or <code>.json</code> into your device Files or Drive folder for any e-reader.
            </p>
          </div>

          {/* App Version & Seamless Over-The-Air Updates */}
          <div className="space-y-2.5 rounded-2xl border border-current/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold">{APP_RELEASE_LABEL} (v{otaStatus?.version || APP_VERSION})</p>
                <p className={`text-[11px] ${subText}`}>
                  {isRunningInAndroidApp()
                    ? `Bundle: ${otaStatus?.source === 'live_www' ? 'Live OTA Sync' : 'APK Built-In'}${otaStatus?.builtAt ? ` · Built ${new Date(otaStatus.builtAt).toLocaleString()}` : ''}`
                    : 'Service Worker PWA bundle check & offline cache refresh.'}
                </p>
                {otaStatus?.lastError && (
                  <p className="mt-0.5 text-[10px] font-semibold text-[#b24b3a]">Last OTA note: {otaStatus.lastError}</p>
                )}
              </div>
              <button
                type="button"
                disabled={otaSyncing}
                data-testid="button-sync-ota-update"
                onClick={() => void handleCheckAppUpdate()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 font-semibold text-white shadow-sm disabled:opacity-50"
              >
                <RefreshCw size={12} className={otaSyncing ? 'animate-spin' : ''} />
                {otaSyncing ? 'Syncing…' : 'Refresh App Update (Keep My Data)'}
              </button>
            </div>

            {isRunningInAndroidApp() && (
              <div className="space-y-1.5 border-t border-current/10 pt-2.5">
                <label className="block text-[10px] font-bold uppercase tracking-wider opacity-75">
                  Live Cloudflare OTA Host (Auto-Syncs on Launch)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="url"
                    value={otaOrigin}
                    onChange={e => setOtaOrigin(e.target.value)}
                    onBlur={() => setOtaOrigin(saveOtaOrigin(otaOrigin))}
                    placeholder={DEFAULT_OTA_ORIGIN}
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-[11px] outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const def = resetOtaOrigin();
                      setOtaOrigin(def);
                      setStatusMsg(`Reset live update host to ${def}`);
                    }}
                    className="shrink-0 rounded-xl border border-current/20 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-black/5"
                  >
                    Default
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
    </SpatialRoomShell>
  );
}
