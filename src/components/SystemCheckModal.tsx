import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Circle,
  Copy,
  Cpu,
  Download,
  FileText,
  GraduationCap,
  Hammer,
  HardDrive,
  RefreshCw,
  RotateCcw,
  School,
  ShieldCheck,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { listVaultFiles } from '../lib/files-vault';
import type { Book } from '../lib/library-db';
import {
  ensureOfflinePacksUnpacked,
  getOfflineVaultStatus,
  requestPersistentStorageShield,
  type OfflineVaultStatus,
} from '../lib/offline-packs';
import { callAndroidAsync, exportDownloadFile, isRunningInAndroidApp, type PdaStore } from '../lib/pda-db';
import {
  LEARNER_POSITIONING,
  clearTestedFeatureMap,
  collectSystemCheckSnapshot,
  formatSystemCheckReport,
  loadTestedFeatureMap,
  toggleFeatureTested,
  type DiagnosticStatus,
  type FeatureDiagnosticItem,
} from '../lib/system-check';
import { useTheme } from '../lib/theme';

interface SystemCheckModalProps {
  store: PdaStore;
  books: Book[];
  onSaveToNotes?: (title: string, body: string) => void;
  onOpenSettings?: () => void;
  onOpenFeature?: (featureId: string) => void;
  onClose: () => void;
}

type DiagnosticFilter = 'all' | 'ready' | 'available' | 'needs-setup' | 'untested' | 'tested';

export default function SystemCheckModal({
  store,
  books,
  onSaveToNotes,
  onOpenSettings,
  onOpenFeature,
  onClose,
}: SystemCheckModalProps) {
  const { isDark } = useTheme();
  const [tab, setTab] = useState<'diagnostic' | 'positioning'>('diagnostic');
  const [filter, setFilter] = useState<DiagnosticFilter>('all');
  const [testedMap, setTestedMap] = useState<Record<string, number>>(loadTestedFeatureMap);
  const [vaultFilesCount, setVaultFilesCount] = useState<number | undefined>(undefined);
  const [vaultStatus, setVaultStatus] = useState<OfflineVaultStatus | null>(null);
  const [reloadingPacks, setReloadingPacks] = useState(false);
  const [storageEstimateMb, setStorageEstimateMb] = useState<{ usedMb: number; quotaMb: number } | undefined>(undefined);
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? navigator.onLine : true
  );
  const [tick, setTick] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    void listVaultFiles()
      .then(list => {
        if (!cancelled) setVaultFilesCount(list.length);
      })
      .catch(() => {});

    void getOfflineVaultStatus()
      .then(v => {
        if (!cancelled) setVaultStatus(v);
      })
      .catch(() => {});

    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      void navigator.storage
        .estimate()
        .then(est => {
          if (cancelled) return;
          if (typeof est.usage === 'number' && typeof est.quota === 'number') {
            setStorageEstimateMb({
              usedMb: Math.max(0.1, Number((est.usage / (1024 * 1024)).toFixed(1))),
              quotaMb: Math.max(1, Math.round(est.quota / (1024 * 1024))),
            });
          }
        })
        .catch(() => {});
    }

    const onOnlineChange = () => setOnline(navigator.onLine);
    window.addEventListener('online', onOnlineChange);
    window.addEventListener('offline', onOnlineChange);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnlineChange);
      window.removeEventListener('offline', onOnlineChange);
    };
  }, [tick]);

  const { capabilities, features } = useMemo(
    () =>
      collectSystemCheckSnapshot({
        store,
        books,
        vaultFilesCount,
        storageEstimateMb,
        online,
        testedMap,
      }),
    [store, books, vaultFilesCount, storageEstimateMb, online, testedMap, tick]
  );

  const readyCount = features.filter(f => f.autoStatus === 'ready').length;
  const availableCount = features.filter(f => f.autoStatus === 'available').length;
  const needsSetupCount = features.filter(f => f.autoStatus === 'needs-setup').length;
  const testedCount = features.filter(f => f.tested).length;
  const untestedCount = features.length - testedCount;

  const filteredFeatures = features.filter(f => {
    if (filter === 'ready') return f.autoStatus === 'ready';
    if (filter === 'available') return f.autoStatus === 'available';
    if (filter === 'needs-setup') return f.autoStatus === 'needs-setup';
    if (filter === 'untested') return !f.tested;
    if (filter === 'tested') return f.tested;
    return true;
  });

  function showNotice(msg: string) {
    setNotice(msg);
    window.setTimeout(() => setNotice(prev => (prev === msg ? '' : prev)), 2800);
  }

  async function requestNotifications() {
    try {
      if (isRunningInAndroidApp() && window.AndroidBridge?.requestNotificationPermission) {
        await callAndroidAsync(reqId => window.AndroidBridge?.requestNotificationPermission?.(reqId), 15000);
        setTick(t => t + 1);
        showNotice('Checked Android notification permission.');
        return;
      }
      if (typeof Notification !== 'undefined' && Notification.requestPermission) {
        const res = await Notification.requestPermission();
        setTick(t => t + 1);
        showNotice(`Browser notifications: ${res}.`);
        return;
      }
      showNotice('Notifications API is unavailable in this environment.');
    } catch {
      showNotice('Could not request notification permission.');
    }
  }

  function handleCopyReport() {
    const report = formatSystemCheckReport(capabilities, features);
    void navigator.clipboard
      ?.writeText(report)
      .then(() => showNotice('Copied System Check report to clipboard.'))
      .catch(() => showNotice('Clipboard copy blocked; use Save .txt instead.'));
  }

  function handleDownloadReport() {
    const report = formatSystemCheckReport(capabilities, features);
    exportDownloadFile(`pocket-pda-system-check-${new Date().toISOString().slice(0, 10)}.txt`, 'text/plain;charset=utf-8', report);
    showNotice('Saved System Check report (.txt).');
  }

  async function handleVerifyReloadPacks() {
    setReloadingPacks(true);
    try {
      await requestPersistentStorageShield();
      const res = await ensureOfflinePacksUnpacked(true);
      setVaultStatus(res);
      setTick(t => t + 1);
      showNotice(
        res.ready
          ? `Offline Vault verified (${res.totalPackMb} MB: ${res.bibleVerses.toLocaleString()} verses, ${res.lexiconEntries.toLocaleString()} lexicon entries, ${res.primerSubjects} primers).`
          : res.error || 'Could not reload offline packs.'
      );
    } finally {
      setReloadingPacks(false);
    }
  }

  function handleSavePositioningBrief() {
    if (!onSaveToNotes) return;
    const body = LEARNER_POSITIONING.map(
      sec => `## ${sec.title}\n${sec.subtitle}\n${sec.highlights.map(h => `- ${h}`).join('\n')}`
    ).join('\n\n');
    onSaveToNotes('Pocket PDA — K-12, College & Trade Positioning Brief', body);
    showNotice('Saved positioning brief to Notes.');
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  function statusBadge(status: DiagnosticStatus) {
    if (status === 'ready') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={11} /> Ready
        </span>
      );
    }
    if (status === 'available') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
          <Activity size={11} /> Available
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
        <AlertTriangle size={11} /> Needs Permission / Online
      </span>
    );
  }

  const audienceIcon = (id: 'k12' | 'college' | 'trade') => {
    if (id === 'k12') return <School size={16} className="text-[#45695a]" />;
    if (id === 'college') return <GraduationCap size={16} className="text-[#4e6b8a]" />;
    return <Hammer size={16} className="text-[#8c6d46]" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        {/* Header */}
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <ShieldCheck size={20} className="shrink-0 text-[#45695a]" />
              <div className="min-w-0">
                <h2 className="font-display truncate text-lg leading-tight">System Check &amp; Diagnostic</h2>
                <p className={`truncate text-[11px] ${subText}`}>
                  {capabilities.releaseLabel} · v{capabilities.appVersion} · {capabilities.runtimeMode} · {testedCount}/{features.length} tested
                </p>
              </div>
            </div>
            <button type="button" aria-label="Close System Check" onClick={onClose} className="shrink-0 rounded-full p-1.5 hover:bg-black/5 sm:hidden">
              <X size={17} />
            </button>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTick(t => t + 1)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
            >
              <RefreshCw size={11} /> Rescan
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold hover:bg-black/5"
            >
              <Copy size={11} /> Copy
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
            >
              <Download size={11} /> Save .txt
            </button>
            <button type="button" aria-label="Close System Check" onClick={onClose} className="hidden shrink-0 rounded-full p-1.5 hover:bg-black/5 sm:inline-flex">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('diagnostic')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                tab === 'diagnostic' ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80'
              }`}
            >
              Live Diagnostic ({features.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('positioning')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                tab === 'positioning' ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80'
              }`}
            >
              K-12 · College · Trade Summary
            </button>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="text-[11px] font-semibold text-[#45695a] underline underline-offset-2 dark:text-[#b7d6c6]"
            >
              Open Settings &amp; Keys
            </button>
          )}
        </div>

        {notice && (
          <div className="mb-3 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#36594d] dark:text-[#b7d6c6]">
            {notice}
          </div>
        )}

        <div className="flex-1 space-y-4 overflow-y-auto pr-1 text-xs">
          {tab === 'diagnostic' ? (
            <>
              {/* Device & Runtime Telemetry */}
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-current/15 p-3">
                  <p className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    <Cpu size={12} /> Runtime &amp; Network
                  </p>
                  <p className="mt-1 font-semibold">{capabilities.runtimeMode}</p>
                  <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${subText}`}>
                    {capabilities.online ? <Wifi size={11} className="text-emerald-600" /> : <WifiOff size={11} className="text-amber-600" />}
                    {capabilities.online ? 'Online' : 'Offline Mode Active'}
                  </p>
                </div>

                <div className="rounded-2xl border border-current/15 p-3">
                  <p className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    <Bell size={12} /> Notifications
                  </p>
                  <p className="mt-1 font-semibold capitalize">{capabilities.notificationStatus}</p>
                  {capabilities.notificationStatus !== 'granted' && capabilities.notificationStatus !== 'unsupported' ? (
                    <button
                      type="button"
                      onClick={() => void requestNotifications()}
                      className="mt-1 rounded-full bg-[#45695a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                    >
                      Grant Permission
                    </button>
                  ) : (
                    <p className={`mt-0.5 text-[11px] ${subText}`}>{capabilities.counts.prayerReminders}/5 prayer alerts synced</p>
                  )}
                </div>

                <div className="rounded-2xl border border-current/15 p-3">
                  <p className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    <Volume2 size={12} /> Speech &amp; OCR
                  </p>
                  <p className="mt-1 font-semibold">
                    TTS: {capabilities.ttsStatus} · STT: {capabilities.sttStatus}
                  </p>
                  <p className={`mt-0.5 text-[11px] ${subText}`}>
                    Page OCR: {capabilities.pageOcrStatus} · Ink ML Kit: {capabilities.handwritingOcr ? 'Ready' : 'Web'}
                  </p>
                </div>

                <div className="rounded-2xl border border-current/15 p-3">
                  <p className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    <HardDrive size={12} /> Local Storage &amp; DB
                  </p>
                  <p className="mt-1 font-semibold">
                    IndexedDB: {capabilities.indexedDbAvailable ? 'Active' : 'Missing'} · LS: {capabilities.localStorageAvailable ? 'OK' : 'Missing'}
                  </p>
                  <p className={`mt-0.5 text-[11px] ${subText}`}>
                    Persistent Lock: {vaultStatus?.persisted === true ? 'Locked' : vaultStatus?.persisted === false ? 'Standard' : 'Checking'} ·{' '}
                    {capabilities.storageEstimateMb
                      ? `${capabilities.storageEstimateMb.usedMb} MB used / ${capabilities.storageEstimateMb.quotaMb} MB quota`
                      : `Gemini Key: ${capabilities.geminiConfigured ? 'Set' : 'Not set'}`}
                  </p>
                </div>
              </div>

              {/* Offline Knowledge Vault Pack Telemetry */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3">
                <div>
                  <p className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    <ShieldCheck size={12} className="text-[#45695a]" /> Offline Knowledge Vault (v{vaultStatus?.version || '2.1.0'})
                  </p>
                  <p className="mt-1 text-xs font-semibold">
                    {vaultStatus?.ready
                      ? `${vaultStatus.totalPackMb} MB unpacked · ${vaultStatus.bibleBooks} Bible books (${vaultStatus.bibleVerses.toLocaleString()} verses) · ${vaultStatus.lexiconEntries.toLocaleString()} lexicon entries · ${vaultStatus.primerSubjects} subject primers`
                      : vaultStatus?.unpacking
                        ? 'Unpacking offline knowledge packs into IndexedDB…'
                        : 'Offline vault pending unpack'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={reloadingPacks}
                  onClick={() => void handleVerifyReloadPacks()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                >
                  <RefreshCw size={11} className={reloadingPacks ? 'animate-spin' : ''} /> Verify / Reload Offline Packs
                </button>
              </div>

              {/* Saved Entity Counts */}
              <div className="rounded-2xl border border-current/15 p-3">
                <p className={`mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  <BookOpen size={12} /> Live Saved Data Counts
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ['Memory Bank', String(capabilities.counts.memoryEntries)],
                    ['Library Books', String(capabilities.counts.books)],
                    ['Reminders', `${capabilities.counts.activeReminders} active / ${capabilities.counts.reminders}`],
                    ['Tasks', `${capabilities.counts.activeTasks} open / ${capabilities.counts.tasks}`],
                    ['Calendar Events', String(capabilities.counts.events)],
                    ['Notes & Journal', String(capabilities.counts.notes)],
                    ['Flashcards / Exams', `${capabilities.counts.flashcards} cards · ${capabilities.counts.examGoals} exams`],
                    ['Bible Verses', `${capabilities.counts.bibleVersesCompleted} / ${capabilities.counts.bibleCanonTotal.toLocaleString()}`],
                  ].map(([label, val]) => (
                    <div key={label} className="rounded-xl bg-black/[0.04] px-2.5 py-2 dark:bg-white/[0.04]">
                      <p className={`text-[10px] font-semibold ${subText}`}>{label}</p>
                      <p className="mt-0.5 text-xs font-bold">{val}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter & Mark Tested Progress Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ['all', `All (${features.length})`],
                    ['ready', `Ready (${readyCount})`],
                    ['available', `Available (${availableCount})`],
                    ['needs-setup', `Needs Setup (${needsSetupCount})`],
                    ['untested', `Untested (${untestedCount})`],
                    ['tested', `Tested (${testedCount})`],
                  ] as Array<[DiagnosticFilter, string]>).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setFilter(k)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        filter === k ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {testedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTestedMap(clearTestedFeatureMap());
                      showNotice('Reset manual test checkmarks.');
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[11px] font-semibold opacity-80 hover:opacity-100"
                  >
                    <RotateCcw size={11} /> Reset Tested
                  </button>
                )}
              </div>

              {/* Per-Feature Diagnostic List */}
              <div className="space-y-2">
                {filteredFeatures.map((item: FeatureDiagnosticItem) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (onOpenFeature) {
                        onClose();
                        onOpenFeature(item.id);
                      }
                    }}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition sm:flex-row sm:items-center ${
                      onOpenFeature ? 'cursor-pointer hover:border-[#45695a]/50' : ''
                    } ${
                      item.tested
                        ? 'border-emerald-600/35 bg-emerald-500/[0.05]'
                        : 'border-current/15'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider opacity-75 dark:bg-white/[0.08]">
                          {item.category}
                        </span>
                        {statusBadge(item.autoStatus)}
                        {!item.tested && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold opacity-75">
                            <Circle size={9} /> Untested
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className={`text-[11px] ${subText}`}>{item.summary}</p>
                      <p className="text-[11px] font-medium text-[#36594d] dark:text-[#b7d6c6]">{item.statusReason}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {onOpenFeature && (
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onClose();
                            onOpenFeature(item.id);
                          }}
                          className="rounded-full border border-current/20 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-black/5"
                        >
                          Open
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`toggle-tested-${item.id}`}
                        onClick={e => {
                          e.stopPropagation();
                          setTestedMap(toggleFeatureTested(item.id));
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                          item.tested
                            ? 'bg-emerald-700 text-white'
                            : 'border border-[#45695a]/40 text-[#45695a] hover:bg-[#45695a]/10 dark:text-[#b7d6c6]'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                        {item.tested ? 'Tested ✓' : 'Mark Tested'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3.5">
                <div>
                  <p className="text-sm font-bold">How Pocket PDA Serves Every Learner</p>
                  <p className={`text-[11px] ${subText}`}>
                    Offline-first architecture tailored for K-12 classrooms, university seminars, and skilled trades.
                  </p>
                </div>
                {onSaveToNotes && (
                  <button
                    type="button"
                    onClick={handleSavePositioningBrief}
                    className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    <FileText size={12} /> Save Brief to Notes
                  </button>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                {LEARNER_POSITIONING.map(sec => (
                  <div key={sec.id} className="space-y-2 rounded-2xl border border-current/15 p-4">
                    <div className="flex items-center gap-2">
                      {audienceIcon(sec.id)}
                      <div>
                        <h3 className="text-sm font-bold">{sec.title}</h3>
                        <p className={`text-[11px] ${subText}`}>{sec.subtitle}</p>
                      </div>
                    </div>
                    <ul className="space-y-1.5 pl-4 text-[11px] leading-relaxed list-disc">
                      {sec.highlights.map(item => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-current/15 p-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider opacity-75">
                  Complete Feature Inventory ({features.length} Modules)
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {features.map(f => (
                    <div key={f.id} className="rounded-xl border border-current/10 p-2.5">
                      <p className="font-semibold">{f.name}</p>
                      <p className={`mt-0.5 text-[11px] ${subText}`}>{f.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
