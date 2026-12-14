import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useLocation} from 'wouter';
import {ArrowLeft} from 'lucide-react';
import {onAuthStateChanged} from './lib/firebase';
import type {
  CalendarEvent,
  ContactItem,
  DeviceMode,
  EncryptedVaultBundle,
  ExpenseItem,
  FileFolder,
  HabitItem,
  NavModule,
  NoteItem,
  PDADataSnapshot,
  SketchItem,
  StoredFileItem,
  TaskItem,
  ThemePreference,
  UserPreferences,
  VoiceMemoItem,
} from './types/pda';
import {loadPDASnapshot, savePDASnapshot} from './lib/db';
import {createSeedSnapshot, DEFAULT_PREFERENCES, formatDateISO} from './lib/seedData';
import {playSuccessSound, playTapSound} from './lib/haptics';
import {
  type AssistantMutations,
  type AssistantReply,
  runOfflineAssistantCommand,
} from './lib/assistantEngine';
import {auth, signInForLiveSync, signOutLiveSync} from './lib/firebase';
import {
  clearKnownCloudDocs,
  deleteCloudSubdoc,
  ensureCloudWorkspace,
  subscribeToLiveCloudSync,
  syncContactToCloud,
  syncEventToCloud,
  syncExpenseToCloud,
  syncFileToCloud,
  syncFolderToCloud,
  syncHabitToCloud,
  syncNoteToCloud,
  syncPreferencesToCloud,
  syncSketchToCloud,
  syncTaskToCloud,
  syncVaultToCloud,
  syncVoiceMemoToCloud,
  uploadLocalSnapshotToCloud,
} from './lib/cloudSync';
import {
  pauseScreenReading,
  resumeScreenReading,
  type ScreenReadState,
  skipScreenReading,
  startReadingCurrentScreen,
  stopScreenReading,
  subscribeScreenReader,
} from './lib/screenReader';
import {NavigationShell, type OSView} from './components/NavigationShell';
import {MetroStartScreen} from './components/MetroStartScreen';
import {WebDesktopHome} from './components/WebDesktopHome';
import {CarDashboardHome} from './components/CarDashboardHome';
import {SpotlightSearch} from './components/SpotlightSearch';
import {AssistantDrawer} from './components/AssistantDrawer';
import {TodayModule} from './modules/TodayModule';
import {MapsModule} from './modules/MapsModule';
import {WeatherModule} from './modules/WeatherModule';
import {AssistantModule, createInitialAssistantHistory} from './modules/AssistantModule';
import {CalendarModule} from './modules/CalendarModule';
import {TasksModule} from './modules/TasksModule';
import {NotesModule} from './modules/NotesModule';
import {FilesModule} from './modules/FilesModule';
import {ScannerModule} from './modules/ScannerModule';
import {SketchpadModule} from './modules/SketchpadModule';
import {
  applyPerformanceAttributes,
  detectDeviceFormFactor,
  type DetectedDeviceProfile,
  detectOptimalDeviceProfile,
} from './lib/performanceEngine';
import {ContactsModule} from './modules/ContactsModule';
import {
  VoiceMemosModule,
  type VoiceMemoAutoRecordTrigger,
} from './modules/VoiceMemosModule';
import {LedgerModule} from './modules/LedgerModule';
import {
  ToolboxModule,
  type ToolboxCommandTrigger,
} from './modules/ToolboxModule';
import {VaultModule} from './modules/VaultModule';
import {SettingsModule} from './modules/SettingsModule';
import {useStewardVoice} from './hooks/useStewardVoice';
import {useGpsTracker} from './hooks/useGpsTracker';
import {formatSpeed, type LatLngPoint} from './lib/gpsEngine';
import {loadCachedWeather, type WeatherSnapshot} from './lib/weatherEngine';

interface SyncUserInfo {
  uid: string;
  email: string | null;
  displayName: string | null;
}

const INITIAL_SCREEN_READ: ScreenReadState = {
  status: 'idle',
  chunkIndex: 0,
  totalChunks: 0,
  currentText: '',
  sourceTitle: '',
};

const VALID_MERIDIAN_VIEWS: ReadonlySet<OSView> = new Set([
  'start', 'today', 'maps', 'weather', 'assistant', 'calendar', 'tasks',
  'notes', 'files', 'scanner', 'sketch', 'contacts', 'voice', 'ledger',
  'toolbox', 'vault', 'settings',
]);

function resolveInitialMeridianView(): OSView {
  if (typeof window === 'undefined') return 'start';
  const params = new URLSearchParams(window.location.search);
  const qView = params.get('view')?.toLowerCase() as OSView | undefined;
  if (qView && VALID_MERIDIAN_VIEWS.has(qView)) return qView;
  const parts = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/');
  if (parts[0] === 'meridian' && parts[1]) {
    const pView = parts[1].toLowerCase() as OSView;
    if (VALID_MERIDIAN_VIEWS.has(pView)) return pView;
  }
  return 'start';
}

export default function App() {
  const [, setLocation] = useLocation();
  const [data, setData] = useState<PDADataSnapshot | null>(null);
  const [activeView, setActiveView] = useState<OSView>(resolveInitialMeridianView);
  const [viewHistory, setViewHistory] = useState<OSView[]>([]);
  const [focusedNoteId, setFocusedNoteId] = useState<string | undefined>(undefined);
  const [focusedFolderId, setFocusedFolderId] = useState<string | null | undefined>(undefined);
  const [focusedFileId, setFocusedFileId] = useState<string | undefined>(undefined);
  const [voiceMemoTrigger, setVoiceMemoTrigger] = useState<VoiceMemoAutoRecordTrigger | null>(null);
  const [toolboxTrigger, setToolboxTrigger] = useState<ToolboxCommandTrigger | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);
  const [assistantHistory, setAssistantHistory] = useState<
    Array<{command: string; reply: AssistantReply}>
  >([]);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true,
  );

  // Full-display offline Screen Reader state
  const [screenRead, setScreenRead] = useState<ScreenReadState>(INITIAL_SCREEN_READ);
  const [detectedProfile, setDetectedProfile] = useState<DetectedDeviceProfile | null>(null);

  // Google Maps Platform Demo Key Quota Banner state (Tier 1 & Tier 2)
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Offline Hardware GPS & Cached/Live Weather state
  const gps = useGpsTracker(false);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(() => loadCachedWeather());
  const [weatherFocusTarget, setWeatherFocusTarget] = useState<{
    coords: LatLngPoint;
    label: string;
  } | null>(null);

  // Private Live Cross-Device Sync (Phone <-> Computer) state
  const [authReady, setAuthReady] = useState(false);
  const [syncUser, setSyncUser] = useState<SyncUserInfo | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const assistantInitializedRef = useRef(false);
  const autoTuneDoneRef = useRef(false);
  const dataRef = useRef<PDADataSnapshot | null>(null);
  const syncUserRef = useRef<SyncUserInfo | null>(null);
  const initialUploadActiveRef = useRef(false);
  const prefsSyncTimerRef = useRef<number | null>(null);
  const noteSyncTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    syncUserRef.current = syncUser;
  }, [syncUser]);

  // Listen for Google Maps Platform quota-exceeded events (Case A Demo Key)
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Boot offline IndexedDB store with instant form-factor + URL ?mode=car auto-boot awareness
  useEffect(() => {
    let active = true;
    loadPDASnapshot().then((snapshot) => {
      if (active) {
        const params = new URLSearchParams(window.location.search);
        const rawUrlMode =
          params.get('mode')?.toLowerCase() ||
          (window.location.hash.toLowerCase() === '#car' ? 'car' : null);
        const urlMode: DeviceMode | null =
          rawUrlMode === 'car' ||
          rawUrlMode === 'phone' ||
          rawUrlMode === 'tablet' ||
          rawUrlMode === 'web'
            ? rawUrlMode
            : null;

        const autoTune = urlMode ? false : snapshot.preferences.autoTunePerformance ?? true;
        const {recommendedMode} = detectDeviceFormFactor();
        const normalized: PDADataSnapshot = {
          ...snapshot,
          preferences: {
            ...DEFAULT_PREFERENCES,
            ...snapshot.preferences,
            autoTunePerformance: autoTune,
            deviceMode:
              urlMode ??
              (autoTune
                ? recommendedMode
                : snapshot.preferences.deviceMode ?? recommendedMode),
          },
        };
        setData(normalized);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to offline full-display screen reader state
  useEffect(() => {
    return subscribeScreenReader(setScreenRead);
  }, []);

  // Subscribe to Firebase Auth for private live cross-device sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u && u.uid) {
        setSyncUser({
          uid: u.uid,
          email: u.email ?? null,
          displayName: u.displayName ?? null,
        });
      } else {
        clearKnownCloudDocs();
        setSyncUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Cleanup debounce timers on unmount
  useEffect(() => {
    const timers = noteSyncTimersRef.current;
    return () => {
      if (prefsSyncTimerRef.current) clearTimeout(prefsSyncTimerRef.current);
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Watch OS color scheme for 'system' theme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const theme = data?.preferences.theme ?? 'dark';
  const isDarkResolved = theme === 'dark' || (theme === 'system' && systemDark);
  const deviceMode: DeviceMode = data?.preferences.deviceMode ?? 'web';
  const captureResolution = data?.preferences.captureResolution ?? '1080p';
  const refreshRateTarget = data?.preferences.refreshRateTarget ?? 90;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkResolved);
  }, [isDarkResolved]);

  useEffect(() => {
    applyPerformanceAttributes(captureResolution, refreshRateTarget);
  }, [captureResolution, refreshRateTarget]);

  const carGpsAutoStartedRef = useRef(false);
  // Auto-start hardware GPS telemetry once when entering Audi Q5 Car Display Mode
  useEffect(() => {
    if (deviceMode === 'car') {
      if (
        !carGpsAutoStartedRef.current &&
        !gps.isTracking &&
        gps.status !== 'denied' &&
        gps.status !== 'unavailable'
      ) {
        carGpsAutoStartedRef.current = true;
        gps.startTracking();
      }
    } else {
      carGpsAutoStartedRef.current = false;
    }
  }, [deviceMode, gps]);

  const runAutoDeviceDetection = useCallback(
    async (applyToPrefs: boolean) => {
      const profile = await detectOptimalDeviceProfile();
      setDetectedProfile(profile);
      if (applyToPrefs) {
        commitUpdate((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            autoTunePerformance: true,
            deviceMode: profile.recommendedMode,
            captureResolution: profile.recommendedResolution,
            refreshRateTarget: profile.recommendedHz,
          },
        }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Automatically probe device hardware, screen resolution & Hz once data boots
  useEffect(() => {
    if (!data || autoTuneDoneRef.current) return;
    autoTuneDoneRef.current = true;
    const shouldApply = data.preferences.autoTunePerformance ?? true;
    void runAutoDeviceDetection(shouldApply);
  }, [data, runAutoDeviceDetection]);

  // Global Cmd+K / Ctrl+K Spotlight Search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navigateToView = useCallback((next: OSView) => {
    setActiveView((current) => {
      if (current === next) return current;
      setViewHistory((hist) => [...hist.slice(-14), current]);
      return next;
    });
  }, []);

  const handleGoHome = useCallback(() => {
    setActiveView('start');
  }, []);

  const handleGoBack = useCallback(() => {
    setViewHistory((hist) => {
      if (hist.length === 0) {
        setActiveView('start');
        return hist;
      }
      const prev = hist[hist.length - 1];
      setActiveView(prev);
      return hist.slice(0, -1);
    });
  }, []);

  // Local state + IndexedDB persistence (never triggers cloud writes)
  const commitUpdate = useCallback((updater: (prev: PDADataSnapshot) => PDADataSnapshot) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        savePDASnapshot(next);
      }, 180);
      return next;
    });
  }, []);

  // Helper to safely run a targeted Firestore cloud write when signed in
  const pushCloud = useCallback((task: (uid: string) => Promise<void>) => {
    const uid = syncUserRef.current?.uid;
    if (!uid) return;
    task(uid)
      .then(() => {
        setLastSyncedAt(Date.now());
        setSyncError(null);
      })
      .catch((err) => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        console.error('Live sync write failed:', err);
        setSyncError('Live sync paused momentarily — changes are saved locally.');
      });
  }, []);

  // Attach real-time Firestore live listeners once authenticated & local DB booted
  useEffect(() => {
    if (!authReady || !syncUser?.uid || !dataRef.current) return;
    const uid = syncUser.uid;

    const unsubscribe = subscribeToLiveCloudSync(uid, {
      onWorkspacePrefs: (incoming) => {
        commitUpdate((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            ...incoming,
            // Preserve per-device Phone Mode vs Web Mode layout
            deviceMode: prev.preferences.deviceMode,
          },
        }));
      },
      onEvents: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, events: items}));
      },
      onTasks: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, tasks: items}));
      },
      onHabits: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, habits: items}));
      },
      onNotes: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, notes: items}));
      },
      onFolders: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, folders: items}));
      },
      onFiles: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => {
          const localById = new Map(prev.files.map((f) => [f.id, f]));
          const merged = items.map((cf) => {
            const local = localById.get(cf.id);
            return cf.dataUrl ? cf : {...cf, dataUrl: local?.dataUrl || ''};
          });
          return {...prev, files: merged};
        });
      },
      onContacts: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, contacts: items}));
      },
      onExpenses: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => ({...prev, expenses: items}));
      },
      onSketches: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => {
          const localById = new Map(prev.sketches.map((s) => [s.id, s]));
          const merged = items.map((cs) => {
            const local = localById.get(cs.id);
            return cs.dataUrl ? cs : {...cs, dataUrl: local?.dataUrl || ''};
          });
          return {...prev, sketches: merged};
        });
      },
      onVoiceMemos: (items) => {
        if (initialUploadActiveRef.current && items.length === 0) return;
        commitUpdate((prev) => {
          const localById = new Map(prev.voiceMemos.map((m) => [m.id, m]));
          const merged = items.map((cm) => {
            const local = localById.get(cm.id);
            return cm.audioDataUrl ? cm : {...cm, audioDataUrl: local?.audioDataUrl || ''};
          });
          return {...prev, voiceMemos: merged};
        });
      },
      onVault: (bundle) => {
        if (initialUploadActiveRef.current && !bundle) return;
        commitUpdate((prev) => ({...prev, vaultBundle: bundle ?? prev.vaultBundle}));
      },
      onSyncPulse: () => {
        setLastSyncedAt(Date.now());
        setSyncError(null);
      },
    });

    return () => {
      unsubscribe();
    };
  }, [authReady, syncUser?.uid, commitUpdate, Boolean(data)]);

  const handleSignInSync = useCallback(async () => {
    setSyncBusy(true);
    setSyncError(null);
    try {
      const user = await signInForLiveSync();
      const snapshot = dataRef.current;
      if (user && snapshot) {
        initialUploadActiveRef.current = true;
        try {
          const existed = await ensureCloudWorkspace(user.uid, snapshot.preferences);
          if (!existed) {
            await uploadLocalSnapshotToCloud(user.uid, snapshot);
          }
          setLastSyncedAt(Date.now());
        } finally {
          initialUploadActiveRef.current = false;
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to link device right now.';
      if (!msg.toLowerCase().includes('closed-by-user')) {
        setSyncError(msg);
      }
    } finally {
      setSyncBusy(false);
    }
  }, []);

  const handleSignOutSync = useCallback(async () => {
    setSyncBusy(true);
    setSyncError(null);
    try {
      await signOutLiveSync();
      clearKnownCloudDocs();
      setLastSyncedAt(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Failed to unlink device.');
    } finally {
      setSyncBusy(false);
    }
  }, []);

  const handlePushLocalToCloud = useCallback(async () => {
    const uid = syncUserRef.current?.uid;
    const snapshot = dataRef.current;
    if (!uid || !snapshot) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      initialUploadActiveRef.current = true;
      await uploadLocalSnapshotToCloud(uid, snapshot);
      setLastSyncedAt(Date.now());
      playSuccessSound(snapshot.preferences.soundEnabled ?? true);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Cloud push failed.');
    } finally {
      initialUploadActiveRef.current = false;
      setSyncBusy(false);
    }
  }, []);

  const handleUpdatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      let nextPrefs: UserPreferences | null = null;
      commitUpdate((prev) => {
        nextPrefs = {...prev.preferences, ...patch};
        return {
          ...prev,
          preferences: nextPrefs,
        };
      });

      // Keep device-specific layout & hardware tuning local per device
      const localOnlyKeys = new Set([
        'deviceMode',
        'autoTunePerformance',
        'captureResolution',
        'refreshRateTarget',
      ]);
      const patchKeys = Object.keys(patch);
      const onlyLocalPrefs = patchKeys.every((k) => localOnlyKeys.has(k));
      if (onlyLocalPrefs || !syncUserRef.current?.uid) return;

      if (prefsSyncTimerRef.current) clearTimeout(prefsSyncTimerRef.current);
      prefsSyncTimerRef.current = window.setTimeout(() => {
        const latest = dataRef.current?.preferences || nextPrefs;
        if (latest) {
          pushCloud((uid) => syncPreferencesToCloud(uid, latest));
        }
      }, 1200);
    },
    [commitUpdate, pushCloud],
  );

  const handleToggleTheme = () => {
    handleUpdatePreferences({theme: isDarkResolved ? 'light' : 'dark'});
  };

  const handleToggleSound = () => {
    const nextSound = !(data?.preferences.soundEnabled ?? true);
    handleUpdatePreferences({soundEnabled: nextSound});
    if (nextSound) playTapSound(true);
  };

  const handleChangeDeviceMode = useCallback(
    (mode: DeviceMode) => {
      handleUpdatePreferences({deviceMode: mode, autoTunePerformance: false});
    },
    [handleUpdatePreferences],
  );

  // Upsert / Delete handlers across modules (local IndexedDB + live Firestore sync)
  const handleSaveEvent = useCallback(
    (ev: CalendarEvent) => {
      commitUpdate((prev) => ({
        ...prev,
        events: prev.events.some((e) => e.id === ev.id)
          ? prev.events.map((e) => (e.id === ev.id ? ev : e))
          : [ev, ...prev.events],
      }));
      pushCloud((uid) => syncEventToCloud(uid, ev));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteEvent = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'events', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveTask = useCallback(
    (task: TaskItem) => {
      commitUpdate((prev) => ({
        ...prev,
        tasks: prev.tasks.some((t) => t.id === task.id)
          ? prev.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...prev.tasks],
      }));
      pushCloud((uid) => syncTaskToCloud(uid, task));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteTask = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'tasks', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleToggleTask = useCallback(
    (id: string) => {
      let updatedTask: TaskItem | null = null;
      commitUpdate((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (target && !target.completed) {
          playSuccessSound(prev.preferences.soundEnabled ?? true);
        } else {
          playTapSound(prev.preferences.soundEnabled ?? true);
        }
        const nextTasks = prev.tasks.map((t) => {
          if (t.id !== id) return t;
          updatedTask = {...t, completed: !t.completed};
          return updatedTask;
        });
        return {...prev, tasks: nextTasks};
      });
      if (updatedTask) {
        const taskToSync = updatedTask;
        pushCloud((uid) => syncTaskToCloud(uid, taskToSync));
      }
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveHabit = useCallback(
    (habit: HabitItem) => {
      commitUpdate((prev) => ({
        ...prev,
        habits: prev.habits.some((h) => h.id === habit.id)
          ? prev.habits.map((h) => (h.id === habit.id ? habit : h))
          : [...prev.habits, habit],
      }));
      pushCloud((uid) => syncHabitToCloud(uid, habit));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteHabit = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        habits: prev.habits.filter((h) => h.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'habits', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleToggleHabitToday = useCallback(
    (id: string) => {
      const today = formatDateISO(new Date());
      let updatedHabit: HabitItem | null = null;
      commitUpdate((prev) => {
        const target = prev.habits.find((h) => h.id === id);
        if (target && !target.completedDates.includes(today)) {
          playSuccessSound(prev.preferences.soundEnabled ?? true);
        } else {
          playTapSound(prev.preferences.soundEnabled ?? true);
        }
        return {
          ...prev,
          habits: prev.habits.map((h) => {
            if (h.id !== id) return h;
            const done = h.completedDates.includes(today);
            updatedHabit = {
              ...h,
              completedDates: done
                ? h.completedDates.filter((d) => d !== today)
                : [...h.completedDates, today],
            };
            return updatedHabit;
          }),
        };
      });
      if (updatedHabit) {
        const habitToSync = updatedHabit;
        pushCloud((uid) => syncHabitToCloud(uid, habitToSync));
      }
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveNote = useCallback(
    (note: NoteItem) => {
      commitUpdate((prev) => ({
        ...prev,
        notes: prev.notes.some((n) => n.id === note.id)
          ? prev.notes.map((n) => (n.id === note.id ? note : n))
          : [note, ...prev.notes],
      }));
      // Debounce note cloud writes per note ID so rapid typing stays fast & quota-friendly
      const existing = noteSyncTimersRef.current.get(note.id);
      if (existing) clearTimeout(existing);
      const timerId = window.setTimeout(() => {
        noteSyncTimersRef.current.delete(note.id);
        pushCloud((uid) => syncNoteToCloud(uid, note));
      }, 1200);
      noteSyncTimersRef.current.set(note.id, timerId);
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteNote = useCallback(
    (id: string) => {
      const pending = noteSyncTimersRef.current.get(id);
      if (pending) {
        clearTimeout(pending);
        noteSyncTimersRef.current.delete(id);
      }
      commitUpdate((prev) => ({
        ...prev,
        notes: prev.notes.filter((n) => n.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'notes', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveFolder = useCallback(
    (folder: FileFolder) => {
      commitUpdate((prev) => ({
        ...prev,
        folders: prev.folders.some((f) => f.id === folder.id)
          ? prev.folders.map((f) => (f.id === folder.id ? folder : f))
          : [...prev.folders, folder],
      }));
      pushCloud((uid) => syncFolderToCloud(uid, folder));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const reparentedFolders: FileFolder[] = [];
      const reparentedFiles: StoredFileItem[] = [];
      commitUpdate((prev) => {
        const target = prev.folders.find((f) => f.id === folderId);
        const nextParent = target?.parentId ?? null;
        const nextFolders = prev.folders
          .filter((f) => f.id !== folderId)
          .map((f) => {
            if (f.parentId !== folderId) return f;
            const updated = {...f, parentId: nextParent};
            reparentedFolders.push(updated);
            return updated;
          });
        const nextFiles = prev.files.map((fl) => {
          if (fl.folderId !== folderId) return fl;
          const updated = {...fl, folderId: nextParent};
          reparentedFiles.push(updated);
          return updated;
        });
        return {
          ...prev,
          folders: nextFolders,
          files: nextFiles,
        };
      });
      pushCloud(async (uid) => {
        await deleteCloudSubdoc(uid, 'folders', folderId);
        await Promise.all([
          ...reparentedFolders.map((f) => syncFolderToCloud(uid, f)),
          ...reparentedFiles.map((fl) => syncFileToCloud(uid, fl)),
        ]);
      });
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveFile = useCallback(
    (file: StoredFileItem) => {
      commitUpdate((prev) => ({
        ...prev,
        files: prev.files.some((f) => f.id === file.id)
          ? prev.files.map((f) => (f.id === file.id ? file : f))
          : [file, ...prev.files],
      }));
      pushCloud((uid) => syncFileToCloud(uid, file));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteFile = useCallback(
    (fileId: string) => {
      commitUpdate((prev) => ({
        ...prev,
        files: prev.files.filter((f) => f.id !== fileId),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'files', fileId));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveSketch = useCallback(
    (sketch: SketchItem) => {
      commitUpdate((prev) => ({
        ...prev,
        sketches: prev.sketches.some((s) => s.id === sketch.id)
          ? prev.sketches.map((s) => (s.id === sketch.id ? sketch : s))
          : [sketch, ...prev.sketches],
      }));
      pushCloud((uid) => syncSketchToCloud(uid, sketch));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteSketch = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        sketches: prev.sketches.filter((s) => s.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'sketches', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveContact = useCallback(
    (contact: ContactItem) => {
      commitUpdate((prev) => ({
        ...prev,
        contacts: prev.contacts.some((c) => c.id === contact.id)
          ? prev.contacts.map((c) => (c.id === contact.id ? contact : c))
          : [...prev.contacts, contact],
      }));
      pushCloud((uid) => syncContactToCloud(uid, contact));
    },
    [commitUpdate, pushCloud],
  );

  const handleImportContacts = useCallback(
    (imported: ContactItem[]) => {
      commitUpdate((prev) => ({
        ...prev,
        contacts: [...imported, ...prev.contacts],
      }));
      pushCloud(async (uid) => {
        await Promise.all(imported.slice(0, 100).map((c) => syncContactToCloud(uid, c)));
      });
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteContact = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'contacts', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveMemo = useCallback(
    (memo: VoiceMemoItem) => {
      commitUpdate((prev) => ({
        ...prev,
        voiceMemos: prev.voiceMemos.some((m) => m.id === memo.id)
          ? prev.voiceMemos.map((m) => (m.id === memo.id ? memo : m))
          : [memo, ...prev.voiceMemos],
      }));
      pushCloud((uid) => syncVoiceMemoToCloud(uid, memo));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteMemo = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        voiceMemos: prev.voiceMemos.filter((m) => m.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'voiceMemos', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveExpense = useCallback(
    (item: ExpenseItem) => {
      commitUpdate((prev) => ({
        ...prev,
        expenses: [item, ...prev.expenses],
      }));
      pushCloud((uid) => syncExpenseToCloud(uid, item));
    },
    [commitUpdate, pushCloud],
  );

  const handleDeleteExpense = useCallback(
    (id: string) => {
      commitUpdate((prev) => ({
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== id),
      }));
      pushCloud((uid) => deleteCloudSubdoc(uid, 'expenses', id));
    },
    [commitUpdate, pushCloud],
  );

  const handleSaveVaultBundle = useCallback(
    (bundle: EncryptedVaultBundle) => {
      commitUpdate((prev) => ({
        ...prev,
        vaultBundle: bundle,
      }));
      pushCloud((uid) => syncVaultToCloud(uid, bundle));
    },
    [commitUpdate, pushCloud],
  );

  const handleQuickAddTask = (title: string) => {
    handleSaveTask({
      id: `tsk-${Date.now()}`,
      title,
      notes: '',
      dueDate: formatDateISO(new Date()),
      priority: 'medium',
      project: 'Personal',
      completed: false,
      subtasks: [],
      createdAt: Date.now(),
    });
  };

  const handleQuickAddNote = (title: string) => {
    const now = Date.now();
    const note: NoteItem = {
      id: `note-${now}`,
      title,
      content: '',
      folder: 'Personal',
      tags: ['quick'],
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    handleSaveNote(note);
    setFocusedNoteId(note.id);
    navigateToView('notes');
  };

  const handleSaveDocumentToNotes = useCallback(
    (title: string, content: string) => {
      const now = Date.now();
      playSuccessSound(data?.preferences.soundEnabled ?? true);
      handleSaveNote({
        id: `note-${now}`,
        title,
        content,
        folder: 'Reference',
        tags: ['imported-doc'],
        pinned: false,
        createdAt: now,
        updatedAt: now,
      });
    },
    [handleSaveNote, data?.preferences.soundEnabled],
  );

  const handleDeepNavigate = useCallback(
    (module: NavModule, opts?: {itemId?: string; folderId?: string | null}) => {
      if (module === 'notes' && opts?.itemId) {
        setFocusedNoteId(opts.itemId);
      }
      if (module === 'files') {
        if (opts?.folderId !== undefined) setFocusedFolderId(opts.folderId);
        if (opts?.itemId) setFocusedFileId(opts.itemId);
      }
      navigateToView(module);
    },
    [navigateToView],
  );

  const handleStartVoiceMemo = useCallback(
    (title?: string) => {
      setAssistantDrawerOpen(false);
      stopScreenReading();
      setVoiceMemoTrigger({id: Date.now(), title});
      navigateToView('voice');
    },
    [navigateToView],
  );

  const handleStartTimer = useCallback(
    (seconds: number) => {
      setAssistantDrawerOpen(false);
      setToolboxTrigger({
        id: Date.now(),
        tool: 'timer',
        timerSec: seconds,
        autoStartTimer: true,
      });
      navigateToView('toolbox');
    },
    [navigateToView],
  );

  const handleStartStopwatch = useCallback(() => {
    setAssistantDrawerOpen(false);
    setToolboxTrigger({
      id: Date.now(),
      tool: 'timer',
      autoStartStopwatch: true,
    });
    navigateToView('toolbox');
  }, [navigateToView]);

  const handleReadScreen = useCallback(() => {
    setAssistantDrawerOpen(false);
    return startReadingCurrentScreen();
  }, []);

  const handlePauseReading = useCallback(() => {
    pauseScreenReading();
  }, []);

  const handleResumeReading = useCallback(() => {
    resumeScreenReading();
  }, []);

  const handleStopReading = useCallback(() => {
    stopScreenReading();
  }, []);

  const assistantMutations = useMemo<AssistantMutations>(
    () => ({
      onNavigate: handleDeepNavigate,
      onGoHome: handleGoHome,
      onGoBack: handleGoBack,
      onReadScreen: handleReadScreen,
      onPauseReading: handlePauseReading,
      onResumeReading: handleResumeReading,
      onStopReading: handleStopReading,
      onStartVoiceMemo: handleStartVoiceMemo,
      onStartTimer: handleStartTimer,
      onStartStopwatch: handleStartStopwatch,
      onSaveEvent: handleSaveEvent,
      onDeleteEvent: handleDeleteEvent,
      onSaveTask: handleSaveTask,
      onDeleteTask: handleDeleteTask,
      onSaveHabit: handleSaveHabit,
      onDeleteHabit: handleDeleteHabit,
      onToggleHabitToday: handleToggleHabitToday,
      onSaveNote: handleSaveNote,
      onDeleteNote: handleDeleteNote,
      onSaveFolder: handleSaveFolder,
      onDeleteFolder: handleDeleteFolder,
      onSaveFile: handleSaveFile,
      onDeleteFile: handleDeleteFile,
      onSaveContact: handleSaveContact,
      onDeleteContact: handleDeleteContact,
      onDeleteMemo: handleDeleteMemo,
      onSaveExpense: handleSaveExpense,
      onDeleteExpense: handleDeleteExpense,
      onUpdatePreferences: handleUpdatePreferences,
      onSetTheme: (nextTheme: ThemePreference) => handleUpdatePreferences({theme: nextTheme}),
      onRecordBackupTime: (ts: number) => handleUpdatePreferences({lastBackupAt: ts}),
    }),
    [
      handleDeepNavigate,
      handleGoHome,
      handleGoBack,
      handleReadScreen,
      handlePauseReading,
      handleResumeReading,
      handleStopReading,
      handleStartVoiceMemo,
      handleStartTimer,
      handleStartStopwatch,
      handleSaveEvent,
      handleDeleteEvent,
      handleSaveTask,
      handleDeleteTask,
      handleSaveHabit,
      handleDeleteHabit,
      handleToggleHabitToday,
      handleSaveNote,
      handleDeleteNote,
      handleSaveFolder,
      handleDeleteFolder,
      handleSaveFile,
      handleDeleteFile,
      handleSaveContact,
      handleDeleteContact,
      handleDeleteMemo,
      handleSaveExpense,
      handleDeleteExpense,
      handleUpdatePreferences,
    ],
  );

  // Initialize Assistant welcome briefing once local data finishes booting
  useEffect(() => {
    if (data && !assistantInitializedRef.current) {
      assistantInitializedRef.current = true;
      setAssistantHistory(createInitialAssistantHistory(data, assistantMutations));
    }
  }, [data, assistantMutations]);

  const runCommandCore = useCallback(
    (command: string): AssistantReply | null => {
      if (!data) return null;
      const reply = runOfflineAssistantCommand(command, data, assistantMutations);
      setAssistantHistory((prev) => [...prev, {command, reply}]);
      return reply;
    },
    [data, assistantMutations],
  );

  const stewardVoice = useStewardVoice({
    voiceRepliesEnabled: data?.preferences.voiceRepliesEnabled ?? true,
    soundEnabled: data?.preferences.soundEnabled ?? true,
    onCommand: runCommandCore,
  });

  const handleReadScreenAction = useCallback(() => {
    stewardVoice.stopSpeakingNow();
    startReadingCurrentScreen();
  }, [stewardVoice]);

  const handleExecuteAssistant = useCallback(
    (command: string, speakResponse = false) => {
      const reply = runCommandCore(command);
      if (reply && speakResponse) {
        stewardVoice.speakReply(reply);
      }
    },
    [runCommandCore, stewardVoice],
  );

  const handleToggleVoiceReplies = useCallback(() => {
    const next = !(data?.preferences.voiceRepliesEnabled ?? true);
    handleUpdatePreferences({voiceRepliesEnabled: next});
    if (!next) stewardVoice.stopSpeakingNow();
  }, [data?.preferences.voiceRepliesEnabled, handleUpdatePreferences, stewardVoice]);

  const handleSpotlightNavigate = (
    module: NavModule,
    itemId?: string,
    folderId?: string | null,
  ) => {
    handleDeepNavigate(module, {itemId, folderId});
  };

  const handleClickSyncBadge = useCallback(() => {
    if (syncUser) {
      navigateToView('settings');
    } else {
      handleSignInSync();
    }
  }, [syncUser, navigateToView, handleSignInSync]);

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7] dark:bg-[#05070B] text-slate-500 dark:text-slate-400">
        <div className="font-display text-sm font-medium">Booting Meridian OS...</div>
      </div>
    );
  }

  const speedDisplay = formatSpeed(gps.fix?.speedMps ?? null, gps.units);
  const carTelemetry = {
    speedLabel: gps.fix
      ? `${speedDisplay.value} ${speedDisplay.unit}`
      : gps.isTracking
        ? 'GPS Lock...'
        : 'GPS Ready',
    weatherLabel: weather?.current
      ? `${Math.round(weather.current.temperature)}°${weather.current.tempUnit}`
      : null,
  };

  return (
    <>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <NavigationShell
        activeView={activeView}
        canGoBack={viewHistory.length > 0}
        onGoHome={handleGoHome}
        onGoBack={handleGoBack}
        onSelectModule={navigateToView}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenAssistant={() => setAssistantDrawerOpen(true)}
        theme={data.preferences.theme}
        accentColor={data.preferences.accentColor ?? 'cobalt'}
        deviceMode={deviceMode}
        onChangeDeviceMode={handleChangeDeviceMode}
        soundEnabled={data.preferences.soundEnabled ?? true}
        wallpaperEnabled={data.preferences.wallpaperEnabled ?? true}
        isDarkResolved={isDarkResolved}
        onToggleTheme={handleToggleTheme}
        onToggleSound={handleToggleSound}
        voice={stewardVoice}
        screenRead={screenRead}
        onReadScreen={handleReadScreenAction}
        onPauseReadScreen={handlePauseReading}
        onResumeReadScreen={handleResumeReading}
        onSkipReadScreen={skipScreenReading}
        onStopReadScreen={handleStopReading}
        syncUserEmail={syncUser?.email ?? null}
        lastSyncedAt={lastSyncedAt}
        onClickSyncBadge={handleClickSyncBadge}
        navCounts={{
          openTasks: data.tasks.filter((t) => !t.completed).length,
          notes: data.notes.length,
          files: data.files.length,
          events: data.events.filter((e) => e.date >= formatDateISO(new Date())).length,
        }}
        carTelemetry={carTelemetry}
      >
        {activeView === 'start' &&
          (deviceMode === 'car' ? (
            <CarDashboardHome
              data={data}
              gps={gps}
              weather={weather}
              voice={stewardVoice}
              isDarkResolved={isDarkResolved}
              onNavigate={navigateToView}
              onStartVoiceMemo={() => handleStartVoiceMemo()}
              onReadScreen={handleReadScreenAction}
            />
          ) : deviceMode === 'web' ? (
            <WebDesktopHome
              data={data}
              onNavigate={handleDeepNavigate}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenAssistant={() => setAssistantDrawerOpen(true)}
              onToggleTask={handleToggleTask}
              onToggleHabitToday={handleToggleHabitToday}
              onQuickAddTask={handleQuickAddTask}
              onQuickAddNote={handleQuickAddNote}
              onUpdatePreferences={handleUpdatePreferences}
            />
          ) : (
            <MetroStartScreen
              data={data}
              isDarkResolved={isDarkResolved}
              deviceMode={deviceMode}
              onLaunchApp={navigateToView}
              onUpdatePreferences={handleUpdatePreferences}
            />
          ))}

        {activeView === 'maps' && (
          <MapsModule
            gps={gps}
            isDarkResolved={isDarkResolved}
            isCarMode={deviceMode === 'car'}
            soundEnabled={data.preferences.soundEnabled ?? true}
            onSelectLocationForWeather={(point, label) => {
              setWeatherFocusTarget({coords: point, label});
              navigateToView('weather');
            }}
          />
        )}

        {activeView === 'weather' && (
          <WeatherModule
            gps={gps}
            weather={weather}
            onWeatherUpdated={setWeather}
            focusTarget={weatherFocusTarget}
            soundEnabled={data.preferences.soundEnabled ?? true}
          />
        )}

        {activeView === 'today' && (
          <TodayModule
            data={data}
            onNavigate={navigateToView}
            onToggleTask={handleToggleTask}
            onToggleHabitToday={handleToggleHabitToday}
            onQuickAddTask={handleQuickAddTask}
            onQuickAddNote={handleQuickAddNote}
            onUpdatePreferences={handleUpdatePreferences}
          />
        )}

        {activeView === 'assistant' && (
          <AssistantModule
            data={data}
            mutations={assistantMutations}
            history={assistantHistory}
            onExecute={handleExecuteAssistant}
            onClearHistory={() =>
              setAssistantHistory(createInitialAssistantHistory(data, assistantMutations))
            }
            voiceRepliesEnabled={data.preferences.voiceRepliesEnabled ?? true}
            onToggleVoiceReplies={handleToggleVoiceReplies}
            voice={stewardVoice}
          />
        )}

        {activeView === 'calendar' && (
          <CalendarModule
            events={data.events}
            onSaveEvent={handleSaveEvent}
            onDeleteEvent={handleDeleteEvent}
          />
        )}

        {activeView === 'tasks' && (
          <TasksModule
            tasks={data.tasks}
            habits={data.habits}
            onSaveTask={handleSaveTask}
            onDeleteTask={handleDeleteTask}
            onSaveHabit={handleSaveHabit}
            onDeleteHabit={handleDeleteHabit}
          />
        )}

        {activeView === 'notes' && (
          <NotesModule
            notes={data.notes}
            sketches={data.sketches}
            captureResolution={captureResolution}
            initialSelectedId={focusedNoteId}
            onSaveNote={handleSaveNote}
            onDeleteNote={handleDeleteNote}
            onSaveSketch={handleSaveSketch}
            onOpenScanner={() => navigateToView('scanner')}
          />
        )}

        {activeView === 'files' && (
          <FilesModule
            folders={data.folders}
            files={data.files}
            initialFolderId={focusedFolderId}
            initialFileId={focusedFileId}
            onSaveFolder={handleSaveFolder}
            onDeleteFolder={handleDeleteFolder}
            onSaveFile={handleSaveFile}
            onDeleteFile={handleDeleteFile}
            onSaveToNotes={handleSaveDocumentToNotes}
          />
        )}

        {activeView === 'scanner' && (
          <ScannerModule
            folders={data.folders}
            files={data.files}
            resolution={captureResolution}
            refreshRateTarget={refreshRateTarget}
            soundEnabled={data.preferences.soundEnabled ?? true}
            onChangeResolution={(res) => handleUpdatePreferences({captureResolution: res})}
            onChangeRefreshRate={(hz) => handleUpdatePreferences({refreshRateTarget: hz})}
            onSaveFolder={handleSaveFolder}
            onSaveFile={handleSaveFile}
            onSaveNote={handleSaveNote}
            onNavigate={handleDeepNavigate}
          />
        )}

        {activeView === 'sketch' && (
          <SketchpadModule
            sketches={data.sketches}
            onSaveSketch={handleSaveSketch}
            onDeleteSketch={handleDeleteSketch}
          />
        )}

        {activeView === 'contacts' && (
          <ContactsModule
            contacts={data.contacts}
            onSaveContact={handleSaveContact}
            onImportContacts={handleImportContacts}
            onDeleteContact={handleDeleteContact}
          />
        )}

        {activeView === 'voice' && (
          <VoiceMemosModule
            memos={data.voiceMemos}
            onSaveMemo={handleSaveMemo}
            onDeleteMemo={handleDeleteMemo}
            autoRecordTrigger={voiceMemoTrigger}
          />
        )}

        {activeView === 'ledger' && (
          <LedgerModule
            expenses={data.expenses}
            currencySymbol={data.preferences.currencySymbol}
            monthlyBudget={data.preferences.monthlyBudget}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeView === 'toolbox' && <ToolboxModule commandTrigger={toolboxTrigger} />}

        {activeView === 'vault' && (
          <VaultModule
            vaultBundle={data.vaultBundle}
            onSaveVaultBundle={handleSaveVaultBundle}
          />
        )}

        {activeView === 'settings' && (
          <SettingsModule
            data={data}
            onUpdatePreferences={handleUpdatePreferences}
            onImportSnapshot={(snapshot) => {
              setData(snapshot);
              savePDASnapshot(snapshot);
              if (syncUserRef.current?.uid) {
                pushCloud((uid) => uploadLocalSnapshotToCloud(uid, snapshot));
              }
            }}
            onResetToSample={() => {
              const seeded = createSeedSnapshot();
              setData(seeded);
              savePDASnapshot(seeded);
              if (syncUserRef.current?.uid) {
                pushCloud((uid) => uploadLocalSnapshotToCloud(uid, seeded));
              }
            }}
            onWipeAllData={() => {
              const empty: PDADataSnapshot = {
                version: 1,
                exportedAt: Date.now(),
                events: [],
                tasks: [],
                habits: [],
                notes: [],
                folders: [],
                files: [],
                sketches: [],
                contacts: [],
                voiceMemos: [],
                expenses: [],
                vaultBundle: null,
                preferences: {
                  ...DEFAULT_PREFERENCES,
                  theme: data.preferences.theme,
                  deviceMode: data.preferences.deviceMode,
                },
              };
              setData(empty);
              savePDASnapshot(empty);
            }}
            syncUser={syncUser}
            syncBusy={syncBusy}
            syncError={syncError}
            lastSyncedAt={lastSyncedAt}
            onSignInSync={handleSignInSync}
            onSignOutSync={handleSignOutSync}
            onPushLocalToCloud={handlePushLocalToCloud}
            detectedProfile={detectedProfile}
            onAutoDetectDevice={() => void runAutoDeviceDetection(true)}
          />
        )}
      </NavigationShell>

      <AssistantDrawer
        open={assistantDrawerOpen}
        onClose={() => setAssistantDrawerOpen(false)}
        onExpandFull={() => navigateToView('assistant')}
        history={assistantHistory}
        onExecute={handleExecuteAssistant}
        mutations={assistantMutations}
        voiceRepliesEnabled={data.preferences.voiceRepliesEnabled ?? true}
        onToggleVoiceReplies={handleToggleVoiceReplies}
        voice={stewardVoice}
      />

      <SpotlightSearch
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        data={data}
        onNavigate={handleSpotlightNavigate}
      />

      <button
        type="button"
        data-testid="button-exit-meridian"
        onClick={() => setLocation('/')}
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-50 inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur hover:bg-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        PocketPDA
      </button>
    </>
  );
}
